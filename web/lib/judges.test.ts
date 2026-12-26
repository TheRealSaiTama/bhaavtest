import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BENCHES, firstBench, SEATS } from "./bench.ts";
import { dialectOf } from "./dialects.ts";
import { aloud, approves, ceiling, finished, momentsBrief, mood, readLine, readMoments, readPanel, readReact, readReaction, readReply, readThought, ruling, sameNews, tongueBrief, type Evidence } from "./judges.ts";
import { faceUrl } from "./look.ts";
import { clipUrl, language } from "./studio.ts";

const e = (over: Partial<Evidence> = {}): Evidence => ({ heard: "", words: "right", semitones: 8, pace: 2.1, swing: 18, ...over });
const file = (url: string) => readFileSync(new URL(`../public${url}`, import.meta.url));
const all = BENCHES.flatMap((b) => b.judges), kusum = all.find((j) => j.id === "kusum")!, taar = all.find((j) => j.id === "taar")!, dard = all.find((j) => j.id === "dard")!;

test("three benches of five, and nobody shares a face, a voice or a temper", () => {
  assert.equal(BENCHES.length, 3);
  for (const k of ["id", "name", "speaker", "voice", "move"] as const) assert.equal(new Set(all.map((j) => j[k])).size, 15, k);
  for (const { judges } of BENCHES) {
    assert.equal(judges.length, SEATS);
    for (const k of ["lens", "state", "wants"] as const) assert.equal(new Set(judges.map((j) => j[k])).size, SEATS, k);
    assert.ok(new Set(judges.map((j) => j.lang)).size >= 4);
  }
});
test("every judge speaks a language that has their voice, and has a face", () => {
  for (const j of all) {
    const l = language(j.lang)!;
    assert.ok(l.voices.some((v) => v.id === j.speaker), `${j.name} ${j.speaker}`);
    assert.deepEqual(readLine(j.stock.say, j.stock.en, l, 150), j.stock, j.name);
    for (const f of ["rest", "talk", "happy", "confused"] as const) assert.ok(file(faceUrl(j.portrait![f]!)).length > 5000, `${j.name} ${f}`);
    assert.match(tongueBrief(j), new RegExp(`${l.name} people really speak in ${j.town}`));
  }
  assert.equal(dialectOf("Rohtak", "hi")!.name, "Haryanvi");
  assert.ok(BENCHES[firstBench("kavin-mani")]!.judges.every((j) => j.state !== "Tamil Nadu")); // nobody opens in front of a judge from home
});
test("a judge can't quote a number nobody measured, or a word nobody said", () => {
  const say = (say: string, line: string, reply = "") => readReact({ say, line }, kusum, e(), reply);
  assert.ok(say("18 dB के झूला, बाकिर जान ना बा बाबू।", "18 dB of swing and still no life, boy."));
  assert.equal(say("60 dB के नाटक करत बाड़ऽ बाबू।", "60 dB of pure drama, boy."), null);
  assert.equal(say("बहुत बढ़िया सुर बा बाबू।", "Thirty six decibels of beauty, boy."), null);
  assert.equal(say("Wah beta, kya line thi yaar", "Wow, what a line that was!"), null); // she writes in her own script
  assert.ok(say("ई மாப்ள शब्द त चौचक बा बाबू।", "That word is a gem, boy.", "ஏய் மாப்ள, வா!")); // quoting what they really said
  assert.equal(say("ई மாப்ள शब्द त चौचक बा बाबू।", "That word is a gem, boy.", "अरे बाबू!"), null);
  assert.equal(readReaction({ say: "60 dB के नाटक करत बाड़ऽ बाबू।", line: "60 dB of drama, boy!", feeling: 9, belief: 9 }, kusum, e()).reaction, kusum.stock.say);
  assert.equal(readThought({ line: "18 dB of swing and still no life, boy" }, 110, e()), "18 dB of swing and still no life, boy.");
  assert.equal(readThought({ line: "60 dB of swing and still no life, boy" }, 110, e()), null);
  assert.equal(readThought({ line: "बहुत बढ़िया line बा बाबू" }, 110), null); // the subtitle is English
  assert.equal(aloud("18 dB और 2.5dB"), "18 decibel और 2.5 decibel");
});
test("what was measured puts a ceiling on the marks", () => {
  assert.deepEqual(ceiling("angry", e()), { feeling: 10, belief: 10 });
  assert.equal(ceiling("angry", e({ semitones: 2 })).feeling, 6);
  assert.equal(ceiling("whisper", e({ semitones: null })).feeling, 10);
  assert.equal(readReaction({ feeling: 10, belief: 10 }, kusum, e({ words: "wrong" })).belief, 5);
  assert.deepEqual((({ feeling, belief }) => [feeling, belief])(readReaction(null, kusum, e())), [5, 5]);
  assert.equal(mood(taar, { feeling: 8, belief: 8 }), "happy"); assert.equal(mood(dard, { feeling: 8, belief: 8 }), "sad");
});
test("the verdict is plain arithmetic", () => {
  const t = (feeling: number, belief: number) => ({ feeling, belief });
  assert.ok(approves(t(7, 7))); assert.ok(!approves(t(7, 6)));
  assert.deepEqual(ruling([t(8, 8), t(8, 8), t(8, 8), t(8, 8), t(3, 3)]), { feeling: 7, belief: 7, total: 70, yes: 4, word: "Cast them" });
  assert.equal(ruling([t(8, 8), t(8, 8), t(8, 8), t(5, 5), t(5, 5)]).word, "Call them back");
  assert.equal(ruling([t(5, 5)]).word, "Not this time");
});
test("moments need all five, and a reply needs the right script", () => {
  const five = Object.fromEntries(["one", "two", "three", "four", "five"].flatMap((k) => [[k, "your goat has just eaten the whole register"], [`${k}_order`, "Tell the goat"]]));
  assert.equal(readMoments(five)![0], "Your goat has just eaten the whole register. Tell the goat.");
  assert.equal(readMoments({ ...five, three_order: "" }), null);
  assert.match(momentsBrief({ name: "Tau", idea: "a coach", prompt: "You are Tau." }, BENCHES[1]!.judges, ["The goat ate the register."]), /The goat ate the register\./); // so another bench asks something else
  assert.deepEqual(readReply({ reply: "अरे बकरी, register वापस कर", meaning: "Goat, give it back!" }, language("hi")!), { reply: "अरे बकरी, register वापस कर।", en: "Goat, give it back!" });
  assert.equal(readReply({ reply: "Arre bakri wapas kar", meaning: "" }, language("hi")!), null);
});
test("a judge has to break the news they were given", () => {
  const moment = "A monkey has walked across your finished loan files with muddy feet, and then it yawned. Shout at the monkey.";
  assert.ok(sameNews(moment, "Muddy monkey feet, all over your finished loan files! Shout at that monkey!"));
  assert.ok(!sameNews(moment, "Your stamp pad is lost. Wash it right now."));
});
test("turns from an older run, or another bench, never count", () => {
  const turn = (run: number) => ({ key: "k", turn: { run, ask: "q", askEn: "q", reply: "r", en: "", reaction: "x", feeling: 5, belief: 5 } });
  const rows = { "panel-1": { run: 2, moments: ["", "", "", "", ""] }, "judge-1-0": turn(2), "judge-1-1": turn(1), "judge-0-2": turn(2) };
  assert.deepEqual(readPanel(rows, 1)!.turns.map(Boolean), [true, false, false, false, false]);
  assert.equal(readPanel(rows, 0), null); assert.ok(!finished(readPanel(rows, 1)));
});
test("the ready-made voices have already faced all three benches, out loud and on file", () => {
  const panels = JSON.parse(readFileSync(new URL("../data/panels.json", import.meta.url), "utf8")) as Record<string, Record<string, unknown>>;
  assert.equal(Object.keys(panels).length, 4);
  for (const [id, rows] of Object.entries(panels)) {
    const seen = new Set<string>();
    BENCHES.forEach(({ name, judges }, b) => {
      const p = readPanel(rows, b);
      assert.ok(finished(p), `${id} ${name}`); assert.ok(p.closing && p.closingEn);
      p.moments.forEach((m) => { assert.ok(!seen.has(m)); seen.add(m); });
      p.turns.forEach((t, i) => {
        assert.equal(t.askTake!.voice, judges[i]!.speaker);
        for (const c of [t.askTake!, t.take!, t.reactTake!]) assert.ok(file(clipUrl(c.key)).length > 5000);
        assert.ok(t.ask && t.askEn && t.en && t.reaction && t.reactionEn);
      });
      assert.ok(file(clipUrl(p.closeTake!.key)).length > 5000);
    });
  }
});
