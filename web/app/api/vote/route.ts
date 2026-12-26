import { bank, heard } from "@/lib/bank";
import { keyOf } from "@/lib/questions";
import { listener } from "@/lib/listener";
import { store } from "@/lib/store";
import type { Reveal } from "@/lib/types";

const text = (v: unknown, most: number) => (typeof v === "string" && v.length <= most ? v : "");

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const question = text(body?.q, 40), answer = text(body?.answer, 20);
  const judged = bank.judge(question, answer);
  if (!judged || !answer) return Response.json({ error: "That question doesn't exist." }, { status: 400 });

  const ms = typeof body?.ms === "number" && body.ms > 0 ? Math.min(Math.round(body.ms), 600_000) : null;
  const id = await listener();
  let tally: Reveal["tally"] = null, saved = false;
  if (store) {
    try {
      await store.save({ listener: id, question, kind: judged.kind, answer, correct: judged.correct,
                         source: body?.source === "link" ? "link" : "arena", ms });
      saved = true;
      if (judged.kind !== "check") tally = await store.tally(question);
    } catch (e) {
      console.error(e);
    }
  }
  const { clip } = judged;
  return Response.json({
    saved, tally, check: judged.kind === "check", correct: judged.correct, truth: judged.truth,
    delivery: clip.delivery, words: clip.words, lang: clip.lang, model: clip.model_label,
    wordsRight: heard[keyOf(clip)]?.same ?? null,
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
