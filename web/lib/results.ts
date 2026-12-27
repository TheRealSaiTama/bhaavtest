import { BHAAV, TRACKS, type Clip, type Track } from "./types.ts";

/** What Saaras wrote down for one clip, from web/data/heard.json. */
export interface Heard { heard: string; same: boolean; by: string }
/** Attentive listeners who gave one answer to one question. */
export interface Row { question: string; kind: string; answer: string; source: string; n: number }

export const ENOUGH = 20;     // answers before a percentage means anything
export const VERIFIED = 10;   // listeners before a clip counts as human-verified
const FEW = 3;                // answers before we say a clip's feeling was missed

export interface Score { right: number; of: number }
export interface Missed { key: string; words: string; lang: string; delivery: string; mostly: string; right: number; of: number }
export interface Fault { key: string; asked: string; heard: string; lang: string; model: string }

const key = (c: Clip) => c.audio.replace(/^a\/|\.mp3$/g, "");

/** Puts what software can check next to what people heard. Takes its data as input so it can be tested. */
export function results(clips: Clip[], heard: Record<string, Heard>, rows: Row[]) {
  const asked = clips.filter((c) => !c.silent && c.model === "latest" && (c.suite === "neutral" || c.suite === "india"));
  const byKey = new Map(asked.map((c) => [key(c), c]));
  // Shared links carry the post around them, so only blind rounds count here.
  const votes = rows.filter((r) => r.kind === "guess" && r.source === "arena" && byKey.has(r.question));

  const words = (list: Clip[]): Score => {
    const seen = list.flatMap((c) => heard[key(c)] ?? []);
    return { right: seen.filter((h) => h.same).length, of: seen.length };
  };
  const feeling = (list: Clip[]): Score => {
    const mine = new Set(list.map(key));
    const all = votes.filter((v) => mine.has(v.question));
    return { right: sum(all.filter((v) => v.answer === byKey.get(v.question)!.delivery)), of: sum(all) };
  };

  const matrix = BHAAV.map((told) => {
    const mine = votes.filter((v) => byKey.get(v.question)!.delivery === told.id);
    return { told: told.id as string, of: sum(mine), heard: BHAAV.map((b) => sum(mine.filter((v) => v.answer === b.id))) };
  });

  // For every hole on the board, the clip most people put there.
  const samples: Record<string, Record<string, string>> = {};
  for (const v of [...votes].sort((a, b) => a.n - b.n)) (samples[byKey.get(v.question)!.delivery] ??= {})[v.answer] = v.question;

  const languages = TRACKS.flatMap((t) => {
    const mine = asked.filter((c) => c.track === t.id);
    return mine.length ? [{ id: t.id as Track, name: t.name, clips: mine.length, words: words(mine), feeling: feeling(mine), guest: Boolean(t.guest) }] : [];
  });

  const perClip = asked.map((c) => ({ c, ...feeling([c]) }));
  const missed: Missed[] = perClip
    .filter(({ c, right, of }) => of >= FEW && right * 2 < of && heard[key(c)]?.same)
    .sort((a, b) => a.right / a.of - b.right / b.of || b.of - a.of)
    .map(({ c, right, of }) => {
      const other = votes.filter((v) => v.question === key(c) && v.answer !== c.delivery).sort((a, b) => b.n - a.n)[0]!;
      return { key: key(c), words: c.words, lang: c.lang, delivery: c.delivery, mostly: other.answer, right, of };
    });

  const faults: Fault[] = clips.flatMap((c) => {
    const h = heard[key(c)];
    return h && !h.same ? [{ key: key(c), asked: c.words, heard: h.heard, lang: c.lang, model: c.model_label }] : [];
  });

  return { words: words(asked), feeling: feeling(asked), everyClip: words(clips), matrix, samples, languages, missed, faults,
           verified: perClip.filter((p) => p.of >= VERIFIED).length, clips: asked.length };
}

const sum = (rows: { n: number }[]) => rows.reduce((a, r) => a + r.n, 0);
