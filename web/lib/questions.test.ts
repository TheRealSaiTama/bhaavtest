import assert from "node:assert/strict";
import { test } from "node:test";
import { Bank, keyOf, pairId } from "./questions.ts";
import type { Clip } from "./types.ts";

let n = 0;
const clip = (over: Partial<Clip>): Clip => ({
  id: `c${n}`, suite: "neutral", line: "hi-1", track: "hi", lang: "hi-IN", model: "latest", model_label: "x", voice: "v", take: 1,
  delivery: "happy", expect: ["happy"], text: "t", words: "t", audio: `a/k${String(n++).padStart(3, "0")}.mp3`,
  duration: 2, lufs: -16, silent: false, level: null, scene: null, ...over,
});
const FEEL = ["plain", "happy", "sad", "angry", "fear", "whisper"];
const machine = ["hi-1", "hi-2"].flatMap((line) => FEEL.flatMap((delivery) => [1, 2].map((take) => clip({ line, delivery, take }))));
const people = FEEL.map((delivery) => clip({ delivery, model: "human", voice: "K7QD" }));
const checks = ["sad", "angry", "happy"].map((delivery) => clip({ suite: "checks", line: delivery, delivery, model: "flash" }));
const bank = new Bank([...machine, ...people, ...checks]);

test("a round has 8 scored questions, 2 checks and no repeats", () => {
  for (let i = 0; i < 200; i++) {
    const round = bank.round(["hi"], {});
    assert.equal(round.length, 10);
    const judged = round.map((q) => bank.judge(q.q, q.kind === "who" ? q.clips[0]! : "sad")!);
    assert.equal(judged.filter((j) => j.kind === "check").length, 2);
    assert.ok(judged[0]!.kind !== "check");
    assert.equal(judged.filter((j) => j.kind === "who").length, 3);
    const heard = judged.filter((j) => j.kind !== "check").map((j) => `${j.clip.line}/${j.clip.delivery}`);
    assert.equal(new Set(heard).size, heard.length);
  }
});

test("without human recordings or checks a round is all guessing", () => {
  const round = new Bank(machine).round(["hi"], {});
  assert.equal(round.length, 8);
  assert.ok(round.every((q) => q.kind === "guess"));
});

test("the least-answered clips come first", () => {
  const rare = machine[5]!;
  const answered = Object.fromEntries(machine.filter((c) => c !== rare).map((c) => [keyOf(c), 10]));
  assert.ok(new Bank(machine).round(["hi"], answered).some((q) => q.q === keyOf(rare)));
});

test("marking", () => {
  const c = machine.find((m) => m.delivery === "angry")!;
  assert.equal(bank.judge(keyOf(c), "angry")!.correct, true);
  assert.equal(bank.judge(keyOf(c), "sad")!.correct, false);
  assert.equal(bank.judge(keyOf(c), "made-up"), null);
  assert.equal(bank.judge("nope", "sad"), null);
  const h = people[1]!, m = machine.find((x) => x.line === h.line && x.delivery === h.delivery)!;
  assert.equal(bank.judge(pairId(h, m), keyOf(h))!.correct, true);
  assert.equal(bank.judge(pairId(h, m), keyOf(m))!.correct, false);
  assert.equal(bank.judge(pairId(m, machine.find((x) => x.delivery === "sad")!), keyOf(m)), null);
});

test("shared links only open real questions", () => {
  assert.equal(bank.question(keyOf(machine[0]!))!.kind, "guess");
  assert.equal(bank.question(keyOf(checks[0]!)), null);
  assert.equal(bank.question("a.b.c"), null);
});

test("which one is human can't be read from the order", () => {
  const h = people[0]!, m = machine[0]!;
  let first = 0;
  for (let i = 0; i < 1000; i++) first += Number(bank.question(pairId(h, m))!.clips[0] === keyOf(h));
  assert.ok(first > 400 && first < 600);
});

test("the bench pairs each delivery with its plain twin", () => {
  const line = bank.bench().find((l) => l.id === "neutral-hi-1-happy")!;
  assert.deepEqual([line.plain.length, line.directed.length, line.human.length], [2, 2, 1]);
  assert.ok(bank.bench().every((l) => l.delivery !== "plain"));
});

test("someone who only speaks Tamil still gets attention checks", () => {
  const tamil = FEEL.map((delivery) => clip({ suite: "india", line: "ta-1", track: "ta", delivery }));
  const english = ["sad", "angry"].map((delivery) => clip({ suite: "checks", line: delivery, track: "en", delivery, model: "flash" }));
  const b = new Bank([...tamil, ...checks, ...english]), judged = b.round(["ta"], {}).map((q) => b.judge(q.q, "sad")!);
  assert.equal(judged.length, 8);
  assert.ok(judged.filter((j) => j.kind === "check").every((j) => j.clip.track === "en"));
  assert.deepEqual(b.tracks(), ["ta"]);
});

test("friends all hear the same voices, checks included, in their own order", () => {
  const all = ["hi-1", "hi-2", "hinglish-1", "hinglish-2", "en-1", "en-2"].flatMap((line) => [...FEEL, "confused"].map((delivery) => clip({ line, delivery })));
  const b = new Bank([...all, ...checks, clip({ suite: "checks", line: "sad", track: "en", delivery: "sad", model: "flash" })]);
  const rounds = Array.from({ length: 30 }, () => b.together().map((q) => q.q));
  assert.equal(rounds[0]!.length, 14);
  assert.ok(rounds.every((r) => [...r].sort().join() === [...rounds[0]!].sort().join()));
  assert.ok(new Set(rounds.map((r) => r.join())).size > 20);
  assert.ok(rounds.every((r) => b.judge(r[0]!, "sad")!.kind !== "check"));
});
