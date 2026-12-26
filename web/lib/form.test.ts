import assert from "node:assert/strict";
import { test } from "node:test";
import { BANDS, cues, form, ROWS, swing } from "./form.ts";
import { trace } from "./trace.ts";

const RATE = 24000, tone = (hz: number, seconds: number, size: (t: number) => number) => Float32Array.from({ length: RATE * seconds }, (_, i) => size(i / RATE) * Math.sin((2 * Math.PI * hz * i) / RATE));
const row = (f: ReturnType<typeof form>, r: number) => [...f.data.slice(r * f.n, (r + 1) * f.n)];

test("a louder moment makes a bigger slice", () => {
  const x = tone(220, 2, (t) => (t < 1 ? 0.05 : 0.5)), f = form(x, RATE, trace(x, RATE)), size = row(f, 0);
  assert.equal(f.data.length, f.n * ROWS);
  assert.ok(size[Math.round(f.n * 0.75)]! > size[Math.round(f.n * 0.25)]! + 0.2);
});
test("the outline is the spectrum, so a low note and a high one look different", () => {
  const peak = (hz: number) => { const x = tone(hz, 1, () => 0.4), f = form(x, RATE, trace(x, RATE)), at = Math.round(f.n / 2), bands = Array.from({ length: BANDS }, (_, b) => row(f, 3 + b)[at]!); return bands.indexOf(Math.max(...bands)); };
  assert.ok(peak(200) < peak(1000) && peak(1000) < peak(4000));
});
test("words light up in order and wait for the voice", () => {
  const x = tone(200, 3, (t) => (t < 1 ? 0 : 0.4)), at = cues(trace(x, RATE), "one two three four");
  assert.equal(at.length, 4);
  assert.ok(at.every((t, i) => !i || t >= at[i - 1]!) && at[1]! > 1 && at[3]! < 3);
});
test("the loudness swing is measured, and silence doesn't count", () => {
  const x = tone(200, 2, (t) => (t < 1 ? 0.05 : 0.5)); // 20 dB apart
  assert.ok(Math.abs(swing(trace(x, RATE)) - 20) <= 2);
});
