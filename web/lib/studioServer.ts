import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import panelData from "@/data/panels.json";
import presetData from "@/data/presets.json";
import { namesPrivateModel } from "./guard";
import { readPanels, type Panel } from "./judges";
import { listener, seen } from "./listener";
import { level, readWav, writeWav } from "./loudness";
import { checkWords, connected, SarvamFailed, speak, unsafe } from "./sarvam";
import { language, REFUSALS, tagged, type Bot, type Refusal, type StudioModel, type Take, type Voice } from "./studio";
import { studioStore, type Owned, type Spend } from "./studioStore";
import type { Track } from "./types";

export const presets = presetData as unknown as Bot[];
const panels = panelData as unknown as Record<string, Record<string, unknown>>;
const presetTakes = new Map(presets.flatMap((b) => Object.entries(b.takes).map(([slot, take]) => [take.key, { take, blind: slot.startsWith("blind-"), scene: slot.startsWith("line-") }] as const)));

const dayBuilds = () => { const n = Number(process.env.STUDIO_DAILY_BUILDS ?? 40); return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0; };
/** Off without a key, a database or a daily allowance. The ready-made voices need none of them. */
export const open = () => Boolean(studioStore && connected() && dayBuilds() > 0);

export class Refused extends Error { why: Refusal; constructor(why: Refusal) { super(why); this.why = why; } }
export class Bad extends Error {}

/** Every studio route goes through here, so nothing private can reach a visitor through an error. */
export async function answer(work: () => Promise<object | Response>): Promise<Response> {
  try {
    const out = await work();
    return out instanceof Response ? out : Response.json(out);
  } catch (e) {
    const { status, ...body } = explain(e);
    return Response.json(body, { status });
  }
}
export type Tell = (row: { step: string; [more: string]: unknown }) => void;
const TYPE = { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" };
/** For work people wait for. Every step is sent the moment it's really done, and the answer comes last. Set cookies before this, because the page has already begun by then. */
export function staged(work: (tell: Tell) => Promise<object>): Response {
  const write = new TextEncoder();
  return new Response(new ReadableStream({
    async start(to) {
      let open = true; // a visitor may leave halfway, and the work is still finished and saved
      const row = (o: object) => { if (open) try { to.enqueue(write.encode(`${JSON.stringify(o)}\n`)); } catch { open = false; } };
      try { row({ done: await work(row) }); } catch (e) { const { status, ...said } = explain(e); row({ ...said, retry: status >= 500 }); }
      if (open) try { to.close(); } catch { /* they left */ }
    },
  }), { headers: TYPE });
}
/** What a visitor may know about something that went wrong. */
export function explain(e: unknown): { error: string; why?: string; status: number } {
  if (e instanceof Bad) return { error: e.message, status: 400 };
  if (e instanceof Refused) return { error: REFUSALS[e.why], why: e.why, status: 429 };
  if (e instanceof SarvamFailed && e.kind === "closed") return { error: REFUSALS.closed, why: "closed", status: 503 };
  if (e instanceof SarvamFailed) return { error: "Sarvam is busy right now. Try again in a few seconds.", status: 503 };
  console.error(e);
  return { error: "Something went wrong on our side. Try again.", status: 500 };
}

/** What the three blind clips cost. Everything except publishing leaves this much untouched. */
const BLIND = 170;
/** Runs paid work only after its cost is booked, and gives the cost back if it fails. */
export async function paid<T>(bot: string, kind: Spend["kind"], chars: number, work: () => Promise<T>, spare = BLIND, purse?: Spend["purse"]): Promise<T> {
  if (!open()) throw new Refused("closed");
  const head = await headers(), from = (head.get("x-forwarded-for") ?? "local").split(",")[0]!.trim();
  // Scrambled with today's date and a server secret, so it can count but can't be traced back.
  const address = createHash("sha256").update(`${new Date().toISOString().slice(0, 10)}|${process.env.SUPABASE_SERVICE_KEY ?? ""}|${from}`).digest("hex").slice(0, 24);
  const booked = await studioStore!.spend({ visitor: await listener(), address, bot, kind, chars, dayBuilds: dayBuilds(), spare, purse });
  if ("why" in booked) throw new Refused(booked.why);
  try { return await work(); } catch (e) { await studioStore!.refund(booked.id).catch(() => {}); throw e; }
}

export async function mine(id: unknown): Promise<Bot> { return (await mineWhole(id)).bot; }
export async function mineWhole(id: unknown): Promise<Owned> {
  const found = typeof id === "string" && /^[a-z0-9]{10}$/.test(id) ? await studioStore?.get(id) : null;
  if (!found || found.owner !== await listener()) throw new Bad("That voice isn't yours to change. Build your own from the studio.");
  return found;
}
/** A page only its owner can see until it's published. Everyone else gets nothing. */
export async function visible(id: string): Promise<{ bot: Bot; panels: (Panel | null)[]; own: boolean } | null> {
  const f = await find(id);
  if (!f) return null;
  const own = Boolean(f.owner) && f.owner === await seen();
  return f.bot.published || own ? { bot: f.bot, panels: f.panels, own } : null;
}

/** Text a visitor wrote, checked before it's spoken or shown to anyone. */
export async function allow(text: string) {
  if (namesPrivateModel(text)) throw new Bad("Please leave model names out.");
  if (await unsafe(text)) throw new Bad("We can't build that one. Try a different idea, without real people, scams, hate or sexual content.");
}

export interface Ask { text: string; track: Track; voice: string; model: StudioModel; delivery: string }
/** `heard` gets the voice the moment it exists. Saving it and checking the words can happen while people listen. */
export async function make(bot: string, slot: string, a: Ask, check: boolean, heard?: (take: Take, wav: Buffer) => void, spare?: number, purse?: Spend["purse"]): Promise<Take> {
  const l = language(a.track)!, voice: Voice = l.voices.find((v) => v.id === a.voice) ?? l.voices[0]!, speaker = a.model === "v3" ? voice.v3 : voice.id;
  const delivery = a.model === "latest" ? a.delivery : "plain";
  const key = createHash("sha256").update([a.model, speaker, l.code, delivery, a.text].join("|")).digest("hex").slice(0, 24);
  const saved = await studioStore!.take(key);
  if (saved && (saved.take.check || !check)) { await studioStore!.attach(bot, slot, saved.take); return saved.take; }

  // Made before, but the word check never finished.
  const old = saved && check ? await studioStore!.audio(key) : null;
  let wav: Buffer, take: Take;
  if (saved && old) [wav, take] = [old, saved.take];
  else {
    [wav, take] = await paid(bot, "speech", tagged(a.text, delivery, a.model).length, async () => {
      const began = performance.now(), raw = await speak(a.text, { lang: l.code, voice: speaker, model: a.model, delivery }), ms = Math.round(performance.now() - began);
      const { audio, rate } = readWav(raw), even = level(audio, rate);
      return [writeWav(even.audio, rate), { key, text: a.text, lang: l.code, voice: voice.id, model: a.model, delivery, seconds: Math.round((audio.length / rate) * 100) / 100, ms, lufs: even.lufs, check: null }] as [Buffer, Take];
    }, spare, purse);
  }
  heard?.(take, wav);
  const [verdict] = await Promise.all([check ? checkWords(wav, a.text, l).catch(() => null) : null, old ? null : studioStore!.putAudio(key, wav)]);
  take = { ...take, check: verdict };
  await studioStore!.attach(bot, slot, take);
  return take;
}

/** A ready-made voice or a saved one. Hidden bots don't exist as far as anyone can tell. */
export async function find(id: string): Promise<Owned | null> {
  const ready = presets.find((p) => p.id === id);
  if (ready) return { bot: ready, owner: "", hidden: false, panels: readPanels(panels[id] ?? {}) };
  if (!/^[a-z0-9]{10}$/.test(id)) return null;
  const found = await studioStore?.get(id);
  return found && !found.hidden ? found : null;
}
const asked = async (key: string) => presetTakes.get(key) ?? (/^[0-9a-f]{24}$/.test(key) ? await studioStore?.take(key) : null) ?? null;
export async function blindTake(key: string): Promise<Take | null> { const t = await asked(key); return t?.blind ? t.take : null; }
/** One of a character's own scenes, which people are asked to believe or not. */
export async function sceneTake(key: string): Promise<Take | null> { const t = await asked(key); return t?.scene ? t.take : null; }
