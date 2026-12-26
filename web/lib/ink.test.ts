import assert from "node:assert/strict";
import { test } from "node:test";
import { ink, usualPitch } from "./ink.ts";
import type { Trace } from "./trace.ts";

const voice = (pitch: (i: number) => number | null): Trace =>
  ({ step: 0.02, duration: 2, loud: Array.from({ length: 100 }, () => -18), pitch: Array.from({ length: 100 }, (_, i) => pitch(i)) });

test("a higher note is drawn higher", () => {
  const k = ink(voice((i) => (i < 50 ? 200 : 300)), 245);
  assert.ok(k.points[80]!.y > 0.6 && k.points[20]!.y < 0.4);
});

test("a whisper is all specks and stays on the paper, even with a few stray notes", () => {
  const k = ink(voice((i) => (i % 25 === 0 ? 480 : null)), 200);
  assert.ok(k.points.every((p) => p.wet === 0));
  assert.ok(k.specks.length > 500 && k.specks.every((s) => s.y > 0.1 && s.y < 0.9));
});

test("a voice is drawn the same way every time", () => {
  const t = voice((i) => 200 + i);
  assert.deepEqual(ink(t, usualPitch(t), 7), ink(t, usualPitch(t), 7));
});
