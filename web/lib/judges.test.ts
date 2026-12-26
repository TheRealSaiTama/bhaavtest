import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { approves, ceiling, finished, JUDGES, readPanel, readQuestions, readReaction, readReply, ruling, usable, type Evidence } from "./judges.ts";
import { faceUrl } from "./look.ts";
import { clipUrl, language } from "./studio.ts";

const e = (over: Partial<Evidence> = {}): Evidence => ({ heard: "", words: "right", semitones: 8, pace: 2.1, swing: 18, ...over });
const file = (url: string) => readFileSync(new URL(`../public${url}`, import.meta.url));

test("five judges, five different jobs, five different feelings", () => {
  assert.equal(JUDGES.length, 5);
  for (const k of ["id", "lens", "wants"] as const) assert.equal(new Set(JUDGES.map((j) => j[k])).size, 5);
  for (const j of JUDGES) for (const f of ["rest", "talk", "happy", "confused"] as const) assert.ok(file(faceUrl(j.portrait![f]!)).length > 5000, `${j.name} ${f}`);
});
test("a judge can't quote a number nobody measured", () => {
  assert.ok(usable("18 dB of swing and still no pulse, beta.", e()));
  assert.equal(usable("Whisper dies at that 60 dB nonsense.", e()), null);
  assert.equal(usable("Thirty six decibels and a dead drift, beta.", e()), null);
  assert.ok(usable("One lazy word that anybody could have said.", e())); // an ordinary "one" is fine
  assert.ok(usable("That मरदवा alone earns you a gold star.", e(), "अरे मरदवा, बैठ जा!")); // a word they really said
  assert.equal(usable("That घमंड alone earns you a gold star.", e(), "अरे मरदवा, बैठ जा!"), null);
  assert.notEqual(readReaction({ reaction: "60 dB of pure drama here", feeling: 9, belief: 9 }, JUDGES[3]!, e()).reaction, "60 dB of pure drama here");
});
test("what was measured puts a ceiling on the marks", () => {
  assert.deepEqual(ceiling("angry", e()), { feeling: 10, belief: 10 });
  assert.equal(ceiling("angry", e({ semitones: 2 })).feeling, 6);
  assert.equal(ceiling("whisper", e({ semitones: null })).feeling, 10);
  assert.equal(readReaction({ reaction: "That bell line got me good.", feeling: 10, belief: 10 }, JUDGES[0]!, e({ words: "wrong" })).belief, 5);
  assert.deepEqual((({ feeling, belief }) => [feeling, belief])(readReaction(null, JUDGES[0]!, e())), [5, 5]);
});
test("the verdict is plain arithmetic", () => {
  const t = (feeling: number, belief: number) => ({ feeling, belief });
  assert.ok(approves(t(7, 7))); assert.ok(!approves(t(7, 6)));
  assert.deepEqual(ruling([t(8, 8), t(8, 8), t(8, 8), t(8, 8), t(3, 3)]), { feeling: 7, belief: 7, total: 70, yes: 4, word: "Cast them" });
  assert.equal(ruling([t(8, 8), t(8, 8), t(8, 8), t(5, 5), t(5, 5)]).word, "Call them back");
  assert.equal(ruling([t(5, 5)]).word, "Not this time");
});
test("a question needs all five moments, and a reply needs the right script", () => {
  const all = Object.fromEntries(["one", "two", "three", "four", "five"].flatMap((k) => [[k, "your goat has just eaten the whole register"], [`${k}_order`, "Tell the goat"]]));
  assert.equal(readQuestions(all)![0], "Your goat has just eaten the whole register. Tell the goat.");
  assert.equal(readQuestions({ ...all, three_order: "" }), null);
  assert.deepEqual(readReply({ reply: "अरे बकरी, register वापस कर", meaning: "Goat, give it back!" }, language("hi")!), { reply: "अरे बकरी, register वापस कर।", en: "Goat, give it back!" });
  assert.equal(readReply({ reply: "Arre bakri wapas kar", meaning: "" }, language("hi")!), null);
});
test("turns from an older run never count", () => {
  const turn = (run: number) => ({ key: "k", turn: { run, question: "q", reply: "r", en: "", reaction: "x", feeling: 5, belief: 5 } });
  const rows = { panel: { run: 2, questions: ["", "", "", "", ""], closing: "" }, "judge-0": turn(2), "judge-1": turn(1) };
  assert.deepEqual(readPanel(rows)!.turns.map(Boolean), [true, false, false, false, false]);
  assert.equal(readPanel({}), null); assert.ok(!finished(readPanel(rows)));
});
test("the ready-made voices have already faced the judges, on file", () => {
  const panels = JSON.parse(readFileSync(new URL("../data/panels.json", import.meta.url), "utf8")) as Record<string, Record<string, unknown>>;
  assert.equal(Object.keys(panels).length, 4);
  for (const [id, rows] of Object.entries(panels)) {
    const p = readPanel(rows);
    assert.ok(finished(p), id); assert.ok(p.closing);
    for (const t of p.turns) { assert.ok(file(clipUrl(t.take!.key)).length > 5000); assert.ok(t.reaction && t.en && t.question); }
  }
});
