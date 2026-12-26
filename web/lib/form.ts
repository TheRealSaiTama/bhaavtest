import { ink } from "./ink.ts";
import type { Trace } from "./trace.ts";

/**
 * A voice as a solid object, like something turned on a lathe. Each slice is a moment: its size is how loud the
 * voice was, its outline is the spectrum of that moment, and its height is the pitch. Nothing in it is made up.
 */
export const BANDS = 24;
/** Rows in `data`: size, height, voiced, then the outline. */
export const ROWS = 3 + BANDS;
export interface Form { n: number; seconds: number; data: Float32Array }

const FFT = 1024;

export function form(samples: Float32Array, rate: number, trace: Trace, usual?: number | null): Form {
  const n = Math.max(24, Math.min(140, Math.round(trace.duration * 24)));
  const points = ink(trace, usual ?? undefined).points, data = new Float32Array(n * ROWS);
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => 90 * (Math.min(7600, rate / 2.1) / 90) ** (i / BANDS));
  const re = new Float32Array(FFT), im = new Float32Array(FFT);
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) / n) * trace.duration, near = points.filter((p) => Math.abs(p.t - at) <= trace.duration / n) as typeof points;
    const p = near.length ? near : [points[Math.min(points.length - 1, Math.round(at / trace.step))]!];
    const mean = (f: (q: (typeof points)[number]) => number) => p.reduce((s, q) => s + f(q), 0) / p.length;
    data[i] = Math.min(1, Math.max(...p.map((q) => q.w)) ** 0.62);
    data[n + i] = mean((q) => q.y);
    data[2 * n + i] = mean((q) => q.wet);
    const start = Math.round(at * rate) - FFT / 2;
    for (let j = 0; j < FFT; j++) { re[j] = (samples[start + j] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / FFT)); im[j] = 0; }
    fft(re, im);
    const level = edges.slice(0, BANDS).map((lo, b) => {
      const from = Math.max(1, Math.floor((lo * FFT) / rate)), to = Math.max(from + 1, Math.ceil((edges[b + 1]! * FFT) / rate));
      let sum = 0;
      for (let k = from; k < to; k++) sum += re[k]! ** 2 + im[k]! ** 2;
      return 10 * Math.log10(sum / (to - from) + 1e-9);
    });
    const top = Math.max(...level);
    level.forEach((db, b) => { data[(3 + b) * n + i] = Math.max(0, Math.min(1, (db - top + 42) / 42)); });
  }
  return { n, seconds: trace.duration, data };
}

/** Radix-2, in place. */
function fft(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  for (let size = 2; size <= n; size *= 2) {
    const a = (-2 * Math.PI) / size, half = size / 2;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += size) {
        const j = i + half, x = re[j]! * c - im[j]! * s, y = re[j]! * s + im[j]! * c;
        re[j] = re[i]! - x; im[j] = im[i]! - y; re[i]! += x; im[i]! += y;
      }
    }
  }
}

/** Roughly when each word starts, by sharing the spoken sound out over the letters. Good enough to light words as they're said. */
export function cues(trace: Trace, text: string): number[] {
  const floor = Math.max(...trace.loud) - 30, said = trace.loud.map((db) => (db > floor ? 1 : 0.06));
  const total = said.reduce((a: number, b) => a + b, 0), words = text.split(" ").filter(Boolean), letters = words.reduce((s, w) => s + w.length + 1, 0);
  const out: number[] = [];
  let gone = 0, i = 0, sound = 0;
  for (const w of words) {
    while (i < said.length && sound < (gone / letters) * total) sound += said[i++]!;
    out.push(i * trace.step);
    gone += w.length + 1;
  }
  return out;
}
/** How far the loudness swings inside a clip, in decibels, leaving out the gaps. */
export function swing(trace: Trace): number {
  const top = Math.max(...trace.loud), said = trace.loud.filter((db) => db > top - 30).sort((a, b) => a - b);
  return Math.round(said[Math.floor(said.length * 0.95)]! - said[Math.floor(said.length * 0.1)]!);
}
