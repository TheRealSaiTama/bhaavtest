import "server-only";
import { createClient } from "@supabase/supabase-js";
import { dbFetch } from "./dbFetch";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Portrait } from "./look";
import { readPanels, type Panel } from "./judges";
import { CAPS, type Bot, type Refusal, type Take } from "./studio";

/** What we keep about a bot. Clips are kept beside it, so two that finish together can't overwrite each other. */
export type SavedBot = Omit<Bot, "takes" | "portrait">;
export interface Owned { bot: Bot; owner: string; hidden: boolean; /** One run for each bench of judges. */ panels: (Panel | null)[] }
/** Pictures and judge turns sit beside the clips, each in its own row, so things that finish at the same moment never overwrite each other. */
export interface Row { key: string }
export interface Spend { visitor: string; address: string; bot: string; kind: "build" | "rewrite" | "speech" | "text"; chars: number; dayBuilds: number; /** Leaves enough for the blind test, so nobody can use up a voice and then find it can't be published. */ spare?: number; /** The judges have an allowance of their own, so they never eat into a character's stories. */ purse?: "judges" | "faceoff" | undefined }
const FACEOFF = "/faceoff";
const allowance = (s: Spend) => (s.purse === "faceoff" ? { bot: s.bot + FACEOFF, most: CAPS.faceoffChars, day: CAPS.dayChars - CAPS.castingFirst } : s.purse === "judges" ? { bot: `${s.bot}/judges`, most: CAPS.judgeChars, day: CAPS.dayChars - CAPS.castingFirst } : { bot: s.bot, most: CAPS.botChars - (s.spare ?? 0), day: CAPS.dayChars });
/** A picture is booked as one character of text, which is also how they're counted. */
export const PICTURE = { kind: "text", chars: 1 } as const;

interface StudioStore {
  create(owner: string, bot: SavedBot): Promise<void>;
  get(id: string): Promise<Owned | null>;
  save(bot: SavedBot): Promise<void>;
  /** The newest published bots. */
  recent(n: number): Promise<{ id: string; name: string; idea: string; track: string; style: string }[]>;
  attach(bot: string, slot: string, row: Row): Promise<void>;
  /** A clip somebody already paid for, or null. */
  take(key: string): Promise<{ take: Take; blind: boolean; scene: boolean } | null>;
  /** Which frames of a face exist, even before there are enough to show. */
  faces(bot: string): Promise<Record<string, string>>;
  putPicture(key: string, data: Buffer, type: string): Promise<void>;
  picture(key: string): Promise<Buffer | null>;
  /** How many pictures were painted today, for everyone or for one voice ever. */
  pictures(bot?: string): Promise<number>;
  putAudio(key: string, wav: Buffer): Promise<void>;
  audio(key: string): Promise<Buffer | null>;
  /** Checks every cap and books the cost in one step, so requests arriving together can't slip past. */
  spend(s: Spend): Promise<{ id: string } | { why: Refusal }>;
  refund(id: string): Promise<void>;
}

/** Sorts a voice's rows into what each one is. */
function sorted(rows: { slot: string; take: unknown }[]) {
  const takes: Record<string, Take> = {}, portrait: Record<string, string> = {}, panel: Record<string, unknown> = {};
  for (const { slot, take } of rows) {
    if (slot.startsWith("face-")) portrait[slot.slice(5)] = (take as Row).key;
    else if (/^(?:panel|judge)-/.test(slot)) panel[slot] = take;
    else if (/^(?:panel|(?:ask|react|close)-)/.test(slot)) continue; // the judges' own voices, which their turns already carry
    else takes[slot] = take as Take;
  }
  return { takes, face: portrait.rest && portrait.talk ? { portrait: portrait as unknown as Portrait } : {}, panels: readPanels(panel) };
}

export const newId = () => [...randomBytes(10)].map((n) => "abcdefghjkmnpqrstuvwxyz23456789"[n % 31]).join("");

function supabase(url: string, key: string): StudioStore {
  const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: dbFetch } });
  const ok = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(`Supabase: ${error.message}`);
    return data;
  };
  return {
    async create(owner, bot) { ok(await db.from("bots").upsert({ id: bot.id, owner, data: bot, published: bot.published }, { onConflict: "id" })); },
    async get(id) {
      const [row, clips] = await Promise.all([
        db.from("bots").select("owner,data,published,hidden").eq("id", id).maybeSingle(),
        db.from("bot_clips").select("slot,take").eq("bot", id),
      ]);
      const r = ok(row);
      if (!r) return null;
      const { takes, face, panels } = sorted((ok(clips) ?? []) as { slot: string; take: unknown }[]);
      return { owner: r.owner, hidden: r.hidden, panels, bot: { ...(r.data as SavedBot), published: r.published, takes, ...face } };
    },
    async save(bot) { ok(await db.from("bots").update({ data: bot, published: bot.published }).eq("id", bot.id)); },
    async recent(n) {
      const rows = ok(await db.from("bots").select("id,data").eq("published", true).eq("hidden", false).order("created_at", { ascending: false }).limit(n)) ?? [];
      return rows.map(({ id, data }) => { const b = data as SavedBot; return { id, name: b.name, idea: b.idea, track: b.track, style: b.style }; });
    },
    async attach(bot, slot, take) { ok(await db.from("bot_clips").upsert({ bot, slot, key: take.key, take }, { onConflict: "bot,slot" })); },
    async take(key) {
      const rows = ok(await db.from("bot_clips").select("slot,take").eq("key", key).limit(20)) ?? [];
      return rows.length ? { take: rows[0]!.take as Take, blind: rows.some((r) => (r.slot as string).startsWith("blind-")), scene: rows.some((r) => (r.slot as string).startsWith("line-")) } : null;
    },
    async faces(bot) { return Object.fromEntries((ok(await db.from("bot_clips").select("slot,key").eq("bot", bot).like("slot", "face-%")) ?? []).map((r) => [(r.slot as string).slice(5), r.key as string])); },
    async putPicture(key, data, type) { ok(await db.storage.from("bot-clips").upload(`${key}.img`, data, { contentType: type, upsert: true })); },
    async picture(key) {
      const { data } = await db.storage.from("bot-clips").download(`${key}.img`);
      return data ? Buffer.from(await data.arrayBuffer()) : null;
    },
    async pictures(bot) {
      const q = db.from("studio_usage").select("id", { count: "exact", head: true }).eq("kind", PICTURE.kind).eq("chars", PICTURE.chars);
      const { count, error } = await (bot ? q.eq("bot", bot) : q.gte("at", midnight()));
      if (error) throw new Error(`Supabase: ${error.message}`);
      return count ?? 0;
    },
    async putAudio(key, wav) { ok(await db.storage.from("bot-clips").upload(`${key}.wav`, wav, { contentType: "audio/wav", upsert: true })); },
    async audio(key) {
      const { data } = await db.storage.from("bot-clips").download(`${key}.wav`);
      return data ? Buffer.from(await data.arrayBuffer()) : null;
    },
    async spend(s) {
      if (s.purse === "faceoff") { // face-offs have a daily limit of their own, on top of everybody's
        const today = ok(await db.from("studio_usage").select("chars").like("bot", `%${FACEOFF}`).gte("at", midnight())) ?? [];
        if (today.reduce((n, r) => n + (r.chars as number), 0) + s.chars > CAPS.faceoffDay) return { why: "faceoff" };
      }
      const a = allowance(s), r = ok(await db.rpc("studio_spend", { p_visitor: s.visitor, p_address: s.address, p_bot: a.bot, p_kind: s.kind, p_chars: s.chars,
        p_visitor_builds: CAPS.visitorBuilds, p_address_builds: CAPS.addressBuilds, p_day_builds: s.dayBuilds, p_all_builds: CAPS.allBuilds,
        p_bot_chars: a.most, p_day_chars: a.day, p_all_chars: CAPS.allChars })) as { id?: number; why?: Refusal };
      return r.why ? { why: named(r.why, s) } : { id: String(r.id) };
    },
    async refund(id) { ok(await db.from("studio_usage").delete().eq("id", Number(id))); },
  };
}

/** For your own computer: everything goes to web/.data/studio, which git ignores. */
function localFiles(): StudioStore {
  const dir = join(process.cwd(), ".data", "studio"), path = join(dir, "studio.json");
  interface Data { bots: Record<string, { owner: string; hidden: boolean; at: number; bot: SavedBot }>; clips: Record<string, Record<string, Row>>; usage: (Spend & { id: string; at: number })[] }
  const read = async (): Promise<Data> => { try { return JSON.parse(await readFile(path, "utf8")); } catch { return { bots: {}, clips: {}, usage: [] }; } };
  let queue: Promise<unknown> = Promise.resolve();
  const change = <T>(fn: (d: Data) => T): Promise<T> => {
    const job = queue.then(async () => {
      const d = await read(), out = fn(d);
      await mkdir(dir, { recursive: true });
      await writeFile(path + ".new", JSON.stringify(d, null, 1));
      await rename(path + ".new", path); // so nobody reads half a file
      return out;
    });
    queue = job.catch(() => {});
    return job;
  };
  return {
    create: (owner, bot) => change((d) => { d.bots[bot.id] = { owner, hidden: false, at: Date.now(), bot }; }),
    async get(id) { const d = await read(), r = d.bots[id]; if (!r) return null;
      const { takes, face, panels } = sorted(Object.entries(d.clips[id] ?? {}).map(([slot, take]) => ({ slot, take })));
      return { owner: r.owner, hidden: r.hidden, panels, bot: { ...r.bot, takes, ...face } }; },
    save: (bot) => change((d) => { if (d.bots[bot.id]) d.bots[bot.id]!.bot = bot; }),
    async recent(n) { return Object.values((await read()).bots).filter((b) => b.bot.published && !b.hidden).sort((a, b) => b.at - a.at).slice(0, n).map(({ bot: b }) => ({ id: b.id, name: b.name, idea: b.idea, track: b.track, style: b.style })); },
    attach: (bot, slot, take) => change((d) => { (d.clips[bot] ??= {})[slot] = take; }),
    async take(key) {
      const all = Object.values((await read()).clips).flatMap((c) => Object.entries(c)).filter(([, t]) => t.key === key);
      return all.length ? { take: all[0]![1] as Take, blind: all.some(([slot]) => slot.startsWith("blind-")), scene: all.some(([slot]) => slot.startsWith("line-")) } : null;
    },
    async faces(bot) { return Object.fromEntries(Object.entries((await read()).clips[bot] ?? {}).filter(([s]) => s.startsWith("face-")).map(([s, r]) => [s.slice(5), r.key])); },
    async putPicture(key, data) { await mkdir(join(dir, "faces"), { recursive: true }); await writeFile(join(dir, "faces", key), data); },
    async picture(key) { try { return await readFile(join(dir, "faces", key)); } catch { return null; } },
    async pictures(bot) { return (await read()).usage.filter((u) => u.kind === PICTURE.kind && u.chars === PICTURE.chars && (bot ? u.bot === bot : day(u.at) === day(Date.now()))).length; },
    async putAudio(key, wav) { await mkdir(join(dir, "audio"), { recursive: true }); await writeFile(join(dir, "audio", `${key}.wav`), wav); },
    async audio(key) { try { return await readFile(join(dir, "audio", `${key}.wav`)); } catch { return null; } },
    spend: (s) => change((d) => {
      const why = refuse(d.usage, s, Date.now());
      if (why) return { why: named(why, s) };
      const id = newId();
      d.usage.push({ ...s, bot: allowance(s).bot, id, at: Date.now() });
      return { id };
    }),
    refund: (id) => change((d) => { d.usage = d.usage.filter((u) => u.id !== id); }),
  };
}

/** When today began in India. */
const midnight = () => new Date(day(Date.now()) * 86_400_000 - 5.5 * 3600_000).toISOString();
/** Running out of face-offs is not the same as running out of stories. */
const named = (why: Refusal, s: Spend): Refusal => (s.purse === "faceoff" && (why === "bot" || why === "day") ? "faceoff" : why);
const day = (at: number) => Math.floor((at + 5.5 * 3600_000) / 86_400_000); // days turn over at midnight in India

/** The same rules as studio_spend() in supabase-studio.sql. */
function refuse(usage: (Spend & { at: number })[], s: Spend, now: number): Refusal | null {
  const today = usage.filter((u) => day(u.at) === day(now)), builds = (list: typeof usage) => list.filter((u) => u.kind === "build").length;
  const chars = (list: typeof usage) => list.reduce((n, u) => n + u.chars, 0);
  if (s.kind === "build") {
    if (builds(usage) >= CAPS.allBuilds) return "total";
    if (builds(today) >= s.dayBuilds) return "day";
    if (builds(today.filter((u) => u.visitor === s.visitor)) >= CAPS.visitorBuilds || builds(today.filter((u) => u.address === s.address)) >= CAPS.addressBuilds) return "visitor";
  } else if (chars(usage.filter((u) => u.bot === allowance(s).bot)) + s.chars > allowance(s).most) return "bot";
  if (chars(usage) + s.chars > CAPS.allChars) return "total";
  if (s.purse === "faceoff" && chars(today.filter((u) => u.bot.endsWith(FACEOFF))) + s.chars > CAPS.faceoffDay) return "faceoff";
  if (chars(today) + s.chars > allowance(s).day) return "day";
  return null;
}

const url = process.env.SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_KEY?.trim();
export const studioStore: StudioStore | null = url && key ? supabase(url, key) : process.env.VERCEL ? null : localFiles();
