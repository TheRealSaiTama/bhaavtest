/** What the pens draw: loudness and pitch over time, worked out in the browser. */
export interface Trace {
  /** Seconds between points. */
  step: number;
  duration: number;
  /** Decibels, 0 is as loud as a file can be. */
  loud: number[];
  /** Hertz, or null where there is no clear note, such as in a whisper or a pause. */
  pitch: (number | null)[];
}

const STEP = 0.02;
const FLOOR = -60;

export function trace(samples: Float32Array, rate: number): Trace {
  const hop = Math.round(rate * STEP), half = hop; // each point listens to 40 ms
  const points = Math.max(1, Math.ceil(samples.length / hop));
  const raw: number[] = [];
  for (let i = 0; i < points; i++) {
    let sum = 0, n = 0;
    for (let j = Math.max(0, i * hop - half); j < Math.min(samples.length, i * hop + half); j++) { sum += samples[j]! ** 2; n++; }
    raw.push(n ? Math.max(FLOOR, 10 * Math.log10(sum / n + 1e-12)) : FLOOR);
  }
  // A pen has weight, so neighbouring points are averaged.
  const loud = raw.map((_, i) => mean(raw.slice(Math.max(0, i - 1), i + 2)));

  const small = slower(samples, rate);
  const loudest = Math.max(...loud);
  const pitch = loud.map((db, i) => (db < loudest - 30 ? null : note(small.samples, small.rate, i * STEP)));
  return { step: STEP, duration: samples.length / rate, loud, pitch: tidy(pitch) };
}

/** Average down to about 8 kHz. Voices sing below 500 Hz, so nothing is lost and it runs much faster. */
function slower(samples: Float32Array, rate: number) {
  const by = Math.max(1, Math.round(rate / 8000));
  const out = new Float32Array(Math.floor(samples.length / by));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let j = 0; j < by; j++) sum += samples[i * by + j]!;
    out[i] = sum / by;
  }
  return { samples: out, rate: rate / by };
}

/** The strongest repeat between 70 and 500 Hz, by normalised autocorrelation. */
function note(x: Float32Array, rate: number, at: number): number | null {
  const size = Math.round(rate * 0.04), start = Math.round(at * rate - size / 2);
  const shortest = Math.floor(rate / 500), longest = Math.ceil(rate / 70);
  if (start < 0 || start + size + longest >= x.length) return null;
  const score: number[] = [];
  let best = 0;
  for (let lag = shortest; lag <= longest; lag++) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = start; i < start + size; i++) { const a = x[i]!, b = x[i + lag]!; xy += a * b; xx += a * a; yy += b * b; }
    const r = xy / Math.sqrt(xx * yy + 1e-12);
    score.push(r);
    best = Math.max(best, r);
  }
  if (best < 0.7) return null;
  // The first strong peak is the note. Later ones are the same note an octave down.
  for (let i = 1; i < score.length - 1; i++) {
    const [a, b, c] = [score[i - 1]!, score[i]!, score[i + 1]!];
    if (b >= best * 0.9 && b >= a && b >= c) {
      const nudge = (a - c) / (2 * (a - 2 * b + c) || 1);
      return rate / (shortest + i + nudge);
    }
  }
  return null;
}

/** Drop single stray points, which are nearly always mistakes. */
const tidy = (p: (number | null)[]) =>
  p.map((v, i) => {
    if (v === null) return null;
    const near = [p[i - 1], p[i + 1]].filter((n): n is number => typeof n === "number");
    return near.some((n) => Math.abs(Math.log2(n / v)) < 0.25) ? v : null;
  });

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
