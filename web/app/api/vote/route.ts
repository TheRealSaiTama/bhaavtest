import { bank, heard } from "@/lib/bank";
import { keyOf } from "@/lib/questions";
import { listener } from "@/lib/listener";
import { store } from "@/lib/store";
import { SOLD } from "@/lib/score";
import { MODEL_NAMES } from "@/lib/studio";
import { blindTake, sceneTake } from "@/lib/studioServer";
import type { Reveal } from "@/lib/types";

const text = (v: unknown, most: number) => (typeof v === "string" && v.length <= most ? v : "");

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const question = text(body?.q, 40), answer = text(body?.answer, 20);
  // A studio voice isn't in the main set. Its clips are only ever asked about from its own page.
  const scene = question.startsWith(SOLD) && /^[1-5]$/.test(answer) ? await sceneTake(question.slice(SOLD.length)).catch(() => null) : null;
  const voice = scene ?? (body?.source === "bot" && !question.includes(".") ? await blindTake(question).catch(() => null) : null);
  const judged = scene ? { kind: "guess" as const, correct: Number(answer) >= 4, truth: answer, clip: null } : voice ? { kind: "guess" as const, correct: answer === voice.delivery, truth: voice.delivery, clip: null } : bank.judge(question, answer);
  if (!judged || !answer) return Response.json({ error: "That question doesn't exist." }, { status: 400 });

  const ms = typeof body?.ms === "number" && body.ms > 0 ? Math.min(Math.round(body.ms), 600_000) : null;
  const id = await listener();
  let tally: Reveal["tally"] = null, saved = false;
  if (store) {
    try {
      await store.save({ listener: id, question, kind: judged.kind, answer, correct: judged.correct,
                         source: scene ? "bot" : body?.source === "link" ? "link" : body?.source === "bot" ? "bot" : "arena", ms });
      saved = true;
      if (judged.kind !== "check") tally = await store.tally(question);
    } catch (e) {
      console.error(e);
    }
  }
  const { clip } = judged;
  return Response.json({
    saved, tally, check: judged.kind === "check", correct: judged.correct, truth: judged.truth,
    ...(clip ? { delivery: clip.delivery, words: clip.words, lang: clip.lang, model: clip.model_label, wordsRight: heard[keyOf(clip)]?.same ?? null }
      : { delivery: voice!.delivery, words: voice!.text, lang: voice!.lang, model: MODEL_NAMES[voice!.model], wordsRight: voice!.check ? voice!.check.words === "right" : null }),
  } satisfies Reveal);
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const question = text(body?.q, 40);
  if (!question || typeof body?.stray !== "boolean" || typeof body?.dropped !== "boolean")
    return Response.json({ error: "Missing details." }, { status: 400 });
  try {
    await store?.flag(await listener(), question, { stray: body.stray, dropped: body.dropped });
  } catch (e) {
    console.error(e);
    return Response.json({ saved: false }, { status: 502 });
  }
  return Response.json({ saved: Boolean(store) });
}
