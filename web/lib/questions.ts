import { BHAAV, type Clip, type LabLine, type Question, type Track } from "./types.ts";

export const keyOf = (c: Clip) => c.audio.replace(/^a\/|\.mp3$/g, "");

const ROUND = 8;
const MOST_PAIRS = 3;
const CHECKS = 2;
/** Every feeling at least once, two each for the five that get mixed up, and no sentence twice in one feeling. */
const TOGETHER = [
  ["hi-1", "happy"], ["hinglish-1", "sad"], ["hi-2", "angry"], ["hinglish-2", "fear"], ["en-1", "confused"], ["en-2", "whisper"],
  ["hi-1", "plain"], ["hinglish-1", "angry"], ["hi-2", "sad"], ["hinglish-2", "happy"], ["en-1", "fear"], ["en-2", "confused"],
];

export interface Judged { kind: "guess" | "who" | "check"; correct: boolean; truth: string; clip: Clip }

/** Builds and marks questions. It takes the clips as input so it can be tested. */
export class Bank {
  private byKey: Map<string, Clip>;
  private clips: Clip[];

  constructor(clips: Clip[]) {
    this.clips = clips.filter((c) => !c.silent);
    this.byKey = new Map(this.clips.map((c) => [keyOf(c), c]));
  }

  /** Neutral words only, so the answer can't be read off the sentence. */
  private canGuess(c: Clip) {
    return (c.suite === "neutral" || c.suite === "india") && (c.model === "latest" || c.model === "human");
  }

  tracks(): Track[] {
    return [...new Set(this.clips.filter((c) => this.canGuess(c)).map((c) => c.track))];
  }

  /** The clips behind a question ID, or null if it isn't a real question. */
  private find(q: string): { kind: "guess" | "who" | "check"; truth: string; clip: Clip } | null {
    const clips = q.split(".").map((k) => this.byKey.get(k));
    const [a, b] = clips;
    if (!a || clips.length > 2) return null;
    if (clips.length === 1) {
      if (a.suite === "checks") return { kind: "check", truth: a.delivery, clip: a };
      return this.canGuess(a) ? { kind: "guess", truth: a.delivery, clip: a } : null;
    }
    if (!b || a.suite !== b.suite || a.line !== b.line || a.delivery !== b.delivery || q !== pairId(a, b)) return null;
    const human = [a, b].find((c) => c.model === "human");
    if (!human || ![a, b].some((c) => c.model === "latest")) return null;
    return { kind: "who", truth: keyOf(human), clip: human };
  }

  /** Marks an answer, or returns null if the question or answer isn't real. */
  judge(q: string, answer: string): Judged | null {
    const found = this.find(q);
    if (!found) return null;
    const allowed = found.kind === "who" ? q.split(".") : BHAAV.map((b) => b.id as string);
    return allowed.includes(answer) ? { ...found, correct: answer === found.truth } : null;
  }

  /** The question behind a shared link. */
  question(q: string, random = Math.random): Question | null {
    const found = this.find(q);
    if (!found || found.kind === "check") return null;
    return { q, kind: found.kind, clips: shuffle(q.split("."), random) };
  }

  /** A round for someone who understands these languages. Least-answered questions come first. */
  round(tracks: Track[], answered: Record<string, number>, random = Math.random): Question[] {
    const mine = this.clips.filter((c) => tracks.includes(c.track));
    const need = (q: string) => (answered[q] ?? 0) + random();
    const pick = <T>(items: T[], q: (t: T) => string) =>
      items.map((t) => ({ t, n: need(q(t)) })).sort((x, y) => x.n - y.n).map((x) => x.t);

    // One question per line and delivery, so nobody hears the same thing twice.
    const used = new Set<string>();
    const fresh = (c: Clip) => {
      const id = `${c.line}/${c.delivery}`;
      return used.has(id) ? false : (used.add(id), true);
    };

    const people = mine.filter((c) => this.canGuess(c) && c.model === "human");
    const machines = mine.filter((c) => this.canGuess(c) && c.model === "latest");
    const pairs = people.flatMap((h) =>
      machines.filter((m) => m.line === h.line && m.delivery === h.delivery).map((m) => [h, m] as const));
    const who = pick(pairs, ([h, m]) => pairId(h, m)).filter(([h]) => fresh(h)).slice(0, MOST_PAIRS)
      .map(([h, m]): Question => ({ q: pairId(h, m), kind: "who", clips: shuffle([keyOf(h), keyOf(m)], random) }));

    // Pairs that were skipped above are free again for guessing.
    used.clear();
    who.forEach(({ q }) => { const c = this.byKey.get(q.split(".")[0]!)!; used.add(`${c.line}/${c.delivery}`); });
    const guess = pick([...machines, ...people], keyOf).filter(fresh).slice(0, ROUND - who.length)
      .map((c): Question => ({ q: keyOf(c), kind: "guess", clips: [keyOf(c)] }));

    // A single voice is the easiest thing to start on.
    const [first, ...rest] = guess;
    const round = first ? [first, ...shuffle([...who, ...rest], random)] : shuffle(who, random);
    // Checks exist in Hindi, Hinglish and English. Anyone else gets the English ones, like the rest of the page.
    const own = mine.filter((c) => c.suite === "checks");
    const checks = shuffle(own.length ? own : this.clips.filter((c) => c.suite === "checks" && c.track === "en"), random).slice(0, CHECKS);
    // One early and one late, never first, so a check doesn't greet anyone.
    checks.forEach((c, i) => {
      if (round.length >= 4) round.splice(i === 0 ? 2 : round.length - 1, 0, { q: keyOf(c), kind: "guess", clips: [keyOf(c)] });
    });
    return round;
  }

  /** One attention check in this language. */
  check(track: Track, random = Math.random): string | null {
    const c = shuffle(this.clips.filter((x) => x.suite === "checks" && x.track === track), random)[0];
    return c ? keyOf(c) : null;
  }

  /** The twelve voices on /friends, always in this order. Result links count on it. */
  friends(): string[] {
    return TOGETHER.flatMap(([line, delivery]) => {
      const c = this.clips.find((x) => this.canGuess(x) && x.model === "latest" && x.line === line && x.delivery === delivery && x.take === 1);
      return c ? [keyOf(c)] : [];
    });
  }

  /** The same voices for everyone who opens it, in a different order each time, so answers pile up on a few clips. */
  together(random = Math.random): Question[] {
    const ask = (c: Clip): Question => ({ q: keyOf(c), kind: "guess", clips: [keyOf(c)] });
    const round = shuffle(this.friends().map((k) => this.byKey.get(k)!), random).map(ask);
    const checks = (["hi", "en"] as const).flatMap((t) => this.clips.find((c) => c.suite === "checks" && c.track === t) ?? []);
    checks.forEach((c, i) => { if (round.length >= 4) round.splice(i === 0 ? 3 : round.length - 2, 0, ask(c)); });
    return round;
  }

  /** One sentence in every feeling it was read in, plus a stroke to show before anyone plays. */
  oneSentence(asked = "") {
    const mine = this.clips.filter((c) => c.suite === "neutral" && c.model === "latest");
    const lines = [...new Set(mine.map((c) => c.line))].map((line) => mine.filter((c) => c.line === line));
    const best = lines.sort((a, b) => new Set(b.map((c) => c.delivery)).size - new Set(a.map((c) => c.delivery)).size)[0];
    if (!best) return null;
    const clips = [...new Map([...best].reverse().map((c) => [c.delivery, c])).values()].map((c) => ({ delivery: c.delivery, key: keyOf(c) }));
    // The sample must not be the voice people are about to be asked about.
    const now = this.byKey.get(asked)?.delivery;
    const other = ["happy", "confused"].filter((d) => d !== now).flatMap((d) => mine.filter((c) => c.delivery === d))[0];
    return { words: best[0]!.words, clips, sample: other && { key: keyOf(other), delivery: other.delivery } };
  }

  /** Lines on the Crash Lab bench: the same words plain, directed and human. */
  bench(): LabLine[] {
    const channel = (c: Clip) => ({ key: keyOf(c), take: c.take, lufs: c.lufs, duration: c.duration });
    const byTake = (a: Clip, b: Clip) => a.take - b.take;
    const groups = new Map<string, Clip[]>();
    for (const c of this.clips) {
      if (c.model !== "latest" || c.delivery === "plain") continue;
      const id = `${c.suite}-${c.line}-${c.delivery}`;
      groups.set(id, [...(groups.get(id) ?? []), c]);
    }
    return [...groups].map(([id, directed]) => {
      const one = directed[0]!;
      const same = (c: Clip) => c.suite === one.suite && c.line === one.line;
      return {
        id, suite: one.suite, track: one.track, lang: one.lang, words: one.words, delivery: one.delivery, expect: one.expect,
        level: one.level, scene: one.scene, sent: one.text,
        plain: this.clips.filter((c) => same(c) && c.model === "latest" && c.delivery === "plain").sort(byTake).map(channel),
        directed: directed.sort(byTake).map(channel),
        human: this.clips.filter((c) => same(c) && c.model === "human" && c.delivery === one.delivery).sort(byTake).map(channel),
      };
    }).filter((l) => l.plain.length > 0);
  }
}

/** Sorted, so the ID never hints at which one is human. */
export const pairId = (a: Clip, b: Clip) => [keyOf(a), keyOf(b)].sort().join(".");

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
