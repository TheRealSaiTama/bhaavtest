import assert from "node:assert/strict";
import { test } from "node:test";
import { results, type Row } from "./results.ts";
import type { Clip } from "./types.ts";

const clip = (id: string, over: Partial<Clip>): Clip => ({
  id, suite: "neutral", line: "hi-1", track: "hi", lang: "hi-IN", model: "latest", model_label: "x", voice: "v", take: 1, delivery: "happy",
  expect: [], text: "t", words: "t", audio: `a/${id}.mp3`, duration: 2, lufs: -16, silent: false, level: null, scene: null, ...over,
});
const vote = (question: string, answer: string, n = 1, source = "arena"): Row => ({ question, kind: "guess", answer, source, n });
const clips = [clip("h", {}), clip("s", { delivery: "sad" }), clip("t", { suite: "india", track: "ta", delivery: "angry" }), clip("old", { suite: "fitting", model: "v3" })];
const ok = { heard: "t", same: true, by: "text" };
const heard = { h: ok, s: ok, t: ok, old: { heard: "u", same: false, by: "Prism" } };

test("words and feelings are counted apart", () => {
  const r = results(clips, heard, [vote("h", "happy", 3), vote("s", "happy", 2), vote("s", "sad")]);
  assert.deepEqual(r.words, { right: 3, of: 3 });
  assert.deepEqual(r.feeling, { right: 4, of: 6 });
  assert.deepEqual(r.matrix.find((m) => m.told === "sad"), { told: "sad", of: 3, heard: [2, 1, 0, 0, 0, 0, 0] });
});

test("shared links, checks and unknown clips don't count", () => {
  const r = results(clips, heard, [vote("h", "happy", 9, "link"), { ...vote("h", "happy", 9), kind: "check" }, vote("gone", "sad", 9), vote("old", "sad", 9)]);
  assert.deepEqual(r.feeling, { right: 0, of: 0 });
});

test("a missed feeling needs right words, three answers and a wrong majority", () => {
  const rows = [vote("s", "happy", 2), vote("s", "sad"), vote("h", "sad", 2), vote("t", "angry", 2), vote("t", "sad", 2)];
  assert.deepEqual(results(clips, heard, rows).missed.map((m) => [m.key, m.mostly, m.right, m.of]), [["s", "happy", 1, 3]]);
  assert.deepEqual(results(clips, { ...heard, s: { ...ok, same: false } }, rows).missed, []);
});

test("word faults cover every model, and each language gets a row", () => {
  const r = results(clips, heard, []);
  assert.deepEqual(r.faults.map((f) => f.key), ["old"]);
  assert.deepEqual(r.languages.map((l) => [l.id, l.clips]), [["hi", 2], ["ta", 1]]);
});
