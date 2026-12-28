import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { duel, encode, readResult, remark, versus, VOICES } from "./friends.ts";
import { Bank } from "./questions.ts";
import { BHAAV, type Clip } from "./types.ts";

const digit = (id: string) => String(BHAAV.findIndex((b) => b.id === id)), perfect = VOICES.map((v) => digit(v.truth)).join("");
const clips = JSON.parse(readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8")).clips as Clip[];

test("the judges were asked about the very voices people hear on /friends", () => {
  const bank = new Bank(clips);
  assert.deepEqual(VOICES.map((v) => v.key), bank.friends());
  for (const v of VOICES) assert.equal(bank.judge(v.key, v.truth)?.correct, true);
  const asked = bank.together().map((q) => q.q);
  assert.ok(VOICES.every((v) => asked.includes(v.key)));
});

test("answers survive the trip through a link", () => {
  const code = encode(new Map(VOICES.map((v) => [v.key, v.truth])))!;
  assert.equal(code, perfect);
  assert.equal(readResult(code)!.right, 12);
  assert.equal(encode(new Map([[VOICES[0]!.key, "happy"]])), null);
  for (const bad of ["", "12", "777777777777", "0123456789012", "abcdefabcdef"]) assert.equal(readResult(bad), null);
});

test("a perfect score has no worst feeling and an empty one has no best", () => {
  assert.equal(readResult(perfect)!.worst, null);
  const none = readResult([...perfect].map((d) => String((Number(d) + 1) % 7)).join(""))!;
  assert.deepEqual([none.right, none.best], [0, null]);
  assert.match(remark(none), /Guessing/);
});

test("the best and the worst are never the same feeling", () => {
  for (let n = 0; n < 3000; n++) {
    const r = readResult(Array.from({ length: 12 }, () => Math.floor(Math.random() * 7)).join(""))!;
    assert.equal(r.feelings.reduce((s, f) => s + f.right, 0), r.right);
    if (r.best && r.worst) assert.notEqual(r.best.feeling, r.worst.feeling);
  }
});

test("the judges' marks add up, and the wording follows them", () => {
  const r = readResult(perfect)!;
  assert.equal(r.judges.length, 15);
  assert.equal(r.mean, Math.round((r.judges.reduce((s, j) => s + j.right, 0) / 15) * 10) / 10);
  assert.equal(r.feelings.reduce((s, f) => s + f.ai.right, 0), r.judges.reduce((s, j) => s + j.right, 0));
  assert.equal(versus(r), "You beat all 15 AI judges");
  assert.match(duel(9, 7), /beat your friend, 9 to 7/);
  assert.match(duel(6, 7), /leads, 7 to 6/);
});
