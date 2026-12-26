import assert from "node:assert/strict";
import { test } from "node:test";
import { trace } from "./trace.ts";

const RATE = 48000;
const make = (seconds: number, at: (t: number) => number) => Float32Array.from({ length: RATE * seconds }, (_, i) => at(i / RATE));

test("finds the note of a buzz with overtones", () => {
  for (const hz of [90, 140, 220, 380]) {
    const buzz = make(1, (t) => [1, 2, 3, 4].reduce((s, k) => s + Math.sin(2 * Math.PI * hz * k * t) / k, 0) * 0.1);
    const found = trace(buzz, RATE).pitch.filter((p): p is number => p !== null);
    assert.ok(found.length > 35, `${hz}: ${found.length} points`);
    assert.ok(found.every((p) => Math.abs(p - hz) / hz < 0.03), `${hz}: ${found.slice(0, 5)}`);
  }
});

test("breathy noise has no pitch", () => {
  const t = trace(make(1, () => (Math.random() - 0.5) * 0.2), RATE);
  assert.ok(t.pitch.filter((p) => p !== null).length <= 2);
});

test("loudness follows the level", () => {
  const t = trace(make(1, (s) => (s < 0.5 ? 0.5 : 0.05) * Math.sin(2 * Math.PI * 200 * s)), RATE);
  assert.ok(Math.abs(t.loud[10]! - t.loud[40]! - 20) < 0.5);
  assert.equal(t.duration, 1);
});
