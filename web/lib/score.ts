import { VERIFIED, type Score } from "./results.ts";
import { blindSet, current, movement, type Bot, type Take } from "./studio.ts";

/** The five answers to "Did you believe them?", worst first. The vote saves 1 to 5. */
export const BELIEF = ["Not for a second", "Barely", "Halfway", "Mostly", "Completely"];
/** Belief votes sit beside the feeling votes under their own question ID, so the two never mix. */
export const SOLD = "sold-";
export type Tally = Record<string, number>;

export interface Judged { take: Take; tally: Tally; of: number; right: number }
export interface Appraisal {
  feelings: Judged[]; feeling: Score;
  /** `mean` runs from 1 to 5. */
  belief: { of: number; mean: number; tally: number[] };
  words: Score;
  /** Words a second in the slowest and fastest scene, for the latest model and for the oldest one. */
  pace: { slow: number; fast: number } | null; older: { slow: number; fast: number } | null;
  lufs: number | null;
  /** People who judged every part. */
  listeners: number; verified: boolean;
  /** Out of 100, or null until ten people have judged both the feeling and the character. */
  sold: number | null;
}

/** What each part is worth. People decide four fifths of it, because only people can. */
export const WEIGHTS = { feeling: 0.4, belief: 0.4, words: 0.2 };

const total = (t: Tally) => Object.values(t).reduce((a, b) => a + b, 0);
const pace = (takes: Take[]) => {
  const all = takes.map((t) => movement([], t.seconds, t.text).pace);
  return all.length > 1 ? { slow: Math.min(...all), fast: Math.max(...all) } : null;
};
/** The keys whose votes make up a bot's score. */
export const ballots = (bot: Bot) => [
  ...blindSet(bot.style).flatMap((d) => bot.takes[`blind-${d}`]?.key ?? []),
  ...bot.lines.flatMap((_, i) => { const t = current(bot, `line-${i}`); return t ? [SOLD + t.key] : []; }),
];

/** Did the voice sell the character? Feeling and belief come from people, and only the words from software. */
export function appraise(bot: Bot, votes: Record<string, Tally>): Appraisal {
  const feelings = Object.entries(bot.takes).filter(([slot]) => slot.startsWith("blind-")).map(([, take]): Judged => {
    const tally = votes[take.key] ?? {};
    return { take, tally, of: total(tally), right: tally[take.delivery] ?? 0 };
  });
  const scenes = bot.lines.flatMap((_, i) => current(bot, `line-${i}`) ?? []), checks = scenes.flatMap((t) => t.check ?? []);
  const old = bot.lines.flatMap((_, i) => current(bot, `compare-${i}-v3`) ?? []);
  const belief = [1, 2, 3, 4, 5].map((n) => scenes.reduce((s, t) => s + (votes[SOLD + t.key]?.[n] ?? 0), 0)), of = belief.reduce((a, b) => a + b, 0);
  const mean = of ? belief.reduce((s, n, i) => s + n * (i + 1), 0) / of : 0;
  const feeling = { right: feelings.reduce((s, f) => s + f.right, 0), of: feelings.reduce((s, f) => s + f.of, 0) };
  const words = { right: checks.filter((c) => c.words === "right").length, of: checks.length };
  const heard = feelings.length ? Math.min(...feelings.map((f) => f.of)) : 0, enough = heard >= VERIFIED && of >= VERIFIED;
  return {
    feelings, feeling, belief: { of, mean, tally: belief }, words, pace: pace(scenes), older: pace(old), lufs: scenes[0]?.lufs ?? null,
    listeners: Math.min(heard, of), verified: enough,
    sold: enough && words.of ? Math.round(100 * (WEIGHTS.feeling * (feeling.right / feeling.of) + WEIGHTS.belief * ((mean - 1) / 4) + WEIGHTS.words * (words.right / words.of))) : null,
  };
}
