import ears from "../data/ears.json" with { type: "json" };
import { BENCHES } from "./bench.ts";
import { BHAAV, bhaavName, type Bhaav } from "./types.ts";

/** Everyone on /friends hears the same twelve voices, so a result fits in twelve digits: what they answered, voice by voice. */
export const VOICES = ears.voices as { key: string; truth: Bhaav }[];
const IDS = BHAAV.map((b) => b.id as Bhaav);

export interface Mark { truth: Bhaav; answer: Bhaav; right: boolean }
export interface PerFeeling { feeling: Bhaav; right: number; of: number; marks: Mark[]; /** What they said most when they missed it. */ instead: Bhaav | null; /** The AI judges on the same voices. */ ai: { right: number; of: number } }
export interface Rival { name: string; town: string; right: number }
export interface Result {
  code: string; right: number; of: number;
  feelings: PerFeeling[];
  /** Null when nothing was right, or nothing was wrong. */
  best: PerFeeling | null; worst: PerFeeling | null;
  judges: Rival[]; mean: number; beat: number; level: number;
}

/** The AI judges took this test once, blind, from the words and the meter readings. bench/judge_ears.ts asked them. */
const JUDGES = BENCHES.flatMap((b) => b.judges).map((j) => ({ name: j.name, town: j.town, said: (ears.judges as Record<string, string>)[j.id]!.split(" ") as Bhaav[] }));

export function encode(answers: ReadonlyMap<string, string>): string | null {
  const digits = VOICES.map((v) => IDS.indexOf(answers.get(v.key) as Bhaav));
  return digits.includes(-1) ? null : digits.join("");
}

export function readResult(code: string): Result | null {
  if (!/^[0-6]{12}$/.test(code)) return null;
  const marks = VOICES.map((v, i): Mark => { const answer = IDS[Number(code[i])]!; return { truth: v.truth, answer, right: answer === v.truth }; });
  const feelings = IDS.map((feeling): PerFeeling => {
    const at = VOICES.flatMap((v, i) => (v.truth === feeling ? [i] : [])), mine = at.map((i) => marks[i]!), missed = mine.filter((m) => !m.right).map((m) => m.answer);
    const often = (a: Bhaav) => missed.filter((x) => x === a).length;
    return { feeling, marks: mine, right: mine.length - missed.length, of: mine.length, instead: missed.toSorted((a, b) => often(b) - often(a))[0] ?? null,
      ai: { right: JUDGES.reduce((n, j) => n + at.filter((i) => j.said[i] === feeling).length, 0), of: JUDGES.length * at.length } };
  });
  const share = (s: { right: number; of: number }) => s.right / s.of;
  // With one or two voices for each feeling there are ties. The harder a feeling was for the judges, the more it's worth.
  const best = feelings.toSorted((a, b) => share(b) - share(a) || b.right - a.right || share(a.ai) - share(b.ai))[0]!;
  const worst = feelings.toSorted((a, b) => share(a) - share(b) || (b.of - b.right) - (a.of - a.right) || share(b.ai) - share(a.ai))[0]!;
  const right = marks.filter((m) => m.right).length, judges = JUDGES.map(({ name, town, said }) => ({ name, town, right: said.filter((s, i) => s === VOICES[i]!.truth).length }));
  return { code, right, of: marks.length, feelings, best: best.right ? best : null, worst: worst.right < worst.of ? worst : null, judges,
    mean: Math.round((judges.reduce((n, j) => n + j.right, 0) / judges.length) * 10) / 10, beat: judges.filter((j) => j.right < right).length, level: judges.filter((j) => j.right === right).length };
}

/** One line under the score. Guessing gets one in seven, which is about 2 of 12. */
export function remark(r: Result): string {
  const missed = r.of - r.right;
  if (!missed) return "Every single one. Nothing gets past you.";
  if (r.right >= 9) return `Only ${missed} got past you.`;
  if (r.right > Math.max(...r.judges.map((j) => j.right))) return "That\u2019s more than any of the AI judges managed.";
  return r.right > 2 ? "A little better than guessing." : "Guessing gets about 2. The voices fooled you.";
}
export const versus = (r: Result): string => r.beat === r.judges.length ? "You beat all 15 AI judges" : r.beat ? `You beat ${r.beat} of 15 AI judges` : r.level ? `You\u2019re level with ${r.level} of 15 AI judges` : "All 15 AI judges beat you";
export const bestSays = (f: PerFeeling) => `${f.right} of ${f.of} right. The AI judges got ${f.ai.right} of ${f.ai.of}.`;
export const worstSays = (f: PerFeeling) => `${f.right} of ${f.of} right.${f.instead ? ` You heard ${bhaavName(f.instead).toLowerCase()} instead.` : ""}`;
/** Against the friend who sent the link. */
export const duel = (mine: number, theirs: number) => mine > theirs ? `You beat your friend, ${mine} to ${theirs}` : mine < theirs ? `Your friend still leads, ${theirs} to ${mine}` : `Dead level with your friend at ${mine}`;
export const boast = (r: Result) => `I heard the feeling in ${r.right} of 12 AI voices. Fifteen AI judges averaged ${r.mean}. Can you beat me?`;
