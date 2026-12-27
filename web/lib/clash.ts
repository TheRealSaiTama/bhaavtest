import { BENCHES, type Judge } from "./bench.ts";
import type { Panel } from "./judges.ts";
import { SOLD, type Tally } from "./score.ts";
import { current, STORIES, type Bot, type Feeling } from "./studio.ts";

/** Listeners a story needs before we say whether people agreed with the judges. */
export const HEARD = 5;
/** Points out of 100 between the two sides before we call it a clash. */
export const APART = 20;
export type State = "unjudged" | "waiting" | "warming" | "agree" | "judges" | "ears";
export interface ClashRow {
  feeling: Feeling;
  /** Out of 100, where 0 is "not for a second" and 100 is "completely". */
  judges: number | null; marks: number;
  ears: number | null; people: number;
  state: State;
  /** The story people were asked about, and one answer the judges marked. Different recordings of one character with one feeling. */
  story: string | null; answer: string | null; judge: string | null;
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/**
 * Both sides were asked how far they believed the character, so that's what is compared.
 * Judges marked 1 to 10 from the words and the measurements. People marked 1 to 5 from the sound. Both are stretched to 0 to 100.
 */
export function clash(bot: Bot, panels: (Panel | null)[], votes: Record<string, Tally>): ClashRow[] {
  return STORIES.map(({ id }): ClashRow => {
    const turns = panels.flatMap((p, b) => (p?.turns ?? []).flatMap((t, i) => { const j: Judge = BENCHES[b]!.judges[i]!; return t && j.wants === id ? [{ t, j }] : []; }));
    const judges = turns.length ? Math.round(((mean(turns.map(({ t }) => t.belief)) - 1) / 9) * 100) : null;
    const stories = bot.lines.flatMap((l, i) => { const take = l.delivery === id ? current(bot, `line-${i}`) : undefined; return take ? [take.key] : []; });
    const given = stories.flatMap((k) => Object.entries(votes[SOLD + k] ?? {}).flatMap(([mark, n]) => Array.from({ length: n }, () => Number(mark)))).filter((n) => n >= 1 && n <= 5);
    const ears = given.length ? Math.round(((mean(given) - 1) / 4) * 100) : null;
    const typical = judges === null ? null : turns.toSorted((x, y) => Math.abs(x.t.belief - (1 + judges * 0.09)) - Math.abs(y.t.belief - (1 + judges * 0.09)))[0]!;
    const state: State = judges === null ? "unjudged" : ears === null ? "waiting" : given.length < HEARD ? "warming" : Math.abs(judges - ears) < APART ? "agree" : judges > ears ? "judges" : "ears";
    return { feeling: id, judges, marks: turns.length, ears, people: given.length, state, story: stories[0] ?? null, answer: typical?.t.take?.key ?? null, judge: typical?.j.name ?? null };
  });
}
/** How a whole set of rows went, for one sentence at the top. */
export const settled = (rows: ClashRow[]) => ({ agree: rows.filter((r) => r.state === "agree").length, apart: rows.filter((r) => r.state === "judges" || r.state === "ears").length, open: rows.filter((r) => r.state === "waiting" || r.state === "warming").length });

/** One sentence that is true at any number of votes. */
export function tallyLine(rows: ClashRow[]): string {
  const { agree, apart, open } = settled(rows), heard = rows.reduce((n, r) => n + r.people, 0);
  if (!heard) return "The judges have finished. Nobody has listened yet, so the human side is empty.";
  if (!agree && !apart) return `${heard} human ${heard === 1 ? "vote is" : "votes are"} in, which is too few to compare. It takes ${HEARD} people for each story.`;
  return `So far they agree on ${agree} and clash on ${apart}. ${open ? `${open} more ${open === 1 ? "is" : "are"} waiting for ears.` : "Every story has been heard."}`;
}

/** The line for the poster: the hardest mark's reaction, and the shortest of those. */
export function sharpest(panels: (Panel | null)[]): { say: string; en: string; judge: Judge } | null {
  const all = panels.flatMap((p, b) => (p?.turns ?? []).flatMap((t, i) => (t?.reactionEn ? [{ t, judge: BENCHES[b]!.judges[i]! }] : [])));
  const best = all.sort((x, y) => x.t.feeling + x.t.belief - (y.t.feeling + y.t.belief) || x.t.reactionEn.length - y.t.reactionEn.length)[0];
  return best ? { say: best.t.reaction, en: best.t.reactionEn, judge: best.judge } : null;
}
