import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { APART, clash, HEARD, settled, sharpest, tallyLine } from "./clash.ts";
import { readPanels } from "./judges.ts";
import { posterFacts } from "./posterFacts.ts";
import { GHEE, MAYURA, MINUS_COUNT, PROOFS } from "./report.ts";
import { CAPS, clipUrl, type Bot } from "./studio.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
const bots = read("presets") as Bot[], saved = read("panels") as Record<string, Record<string, unknown>>;
const billa = bots[0]!, panels = readPanels(saved[billa.id]!), story = (i: number) => `sold-${billa.takes[`line-${i}`]!.key}`;

test("judges and ears are compared on one scale, and only once enough people have listened", () => {
  const at = (votes: Record<string, Record<string, number>>, feeling = "angry") => clash(billa, panels, votes).find((r) => r.feeling === feeling)!;
  const empty = at({});
  assert.deepEqual([empty.state, empty.ears, empty.marks], ["waiting", null, 3]);
  assert.equal(at({ [story(0)]: { 1: HEARD - 1 } }).state, "warming"); // a big gap, but too few people to call it one
  const no = at({ [story(0)]: { 1: HEARD } });
  assert.deepEqual([no.state, no.ears], ["judges", 0]);
  assert.equal(at({ [story(0)]: { 5: HEARD } }).ears, 100);
  assert.ok(Math.abs(at({ [story(0)]: { 4: HEARD } }).judges! - 75) < APART); assert.equal(at({ [story(0)]: { 4: HEARD } }).state, "agree");
  assert.equal(clash(billa, [null, null, null], {})[0]!.state, "unjudged");
});
test("the sentence never claims more than the votes do", () => {
  const rows = clash(billa, panels, {});
  assert.match(tallyLine(rows), /Nobody has listened yet/);
  assert.match(tallyLine(clash(billa, panels, { [story(0)]: { 3: 1 } })), /1 human vote is in, which is too few/);
  assert.deepEqual(settled(clash(billa, panels, { [story(0)]: { 1: 9 } })), { agree: 0, apart: 1, open: 4 });
});
test("the poster quotes the toughest judge, and leaves the human score empty until it's earned", () => {
  for (const b of bots) {
    const p = readPanels(saved[b.id]!), f = posterFacts(b, p, { sold: null, listeners: 3 })!, low = Math.min(...p.flatMap((x) => x!.turns.map((t) => t!.feeling + t!.belief)));
    const t = p.flatMap((x) => x!.turns).find((x) => x!.reaction === f.roast.say)!;
    assert.equal(t.feeling + t.belief, low); assert.equal(f.ears.sold, null); assert.equal(f.path, `/bot/${b.id}/test`); assert.ok(f.ai.total > 0 && f.ai.total <= 100);
  }
  assert.equal(sharpest([null, null, null]), null); assert.equal(posterFacts(billa, [null, null, null], { sold: null, listeners: 0 }), null);
});
test("every proof in the field report is a file, and its counts add up", () => {
  assert.equal(new Set(PROOFS.map((p) => p.key)).size, PROOFS.length);
  for (const p of PROOFS) { assert.ok(existsSync(new URL(`../public${clipUrl(p.key)}`, import.meta.url)), p.key); if (p.wrong) assert.ok(p.heard!.includes(p.wrong)); }
  for (const m of MINUS_COUNT) assert.ok(m.bad <= m.of);
  assert.equal(MAYURA.filter((m) => m.loop).length, 5); assert.equal(MAYURA.length, 9);
  assert.ok(GHEE.words.every((w) => w.with <= GHEE.any && w.without === 0));
  const heard = read("heard") as Record<string, { heard: string }>;
  for (const p of PROOFS) if (p.heard && heard[p.key]) assert.equal(p.heard, heard[p.key]!.heard);
});
test("ready-made characters have every model's take on file, and live face-offs stay small", () => {
  for (const b of bots) b.lines.forEach((_, i) => { for (const m of ["flash", "v3"]) { const t = b.takes[`compare-${i}-${m}`]!; assert.equal(t.text, b.lines[i]!.text); assert.ok(existsSync(new URL(`../public${clipUrl(t.key)}`, import.meta.url))); } });
  assert.ok(CAPS.faceoffChars < CAPS.botChars / 2 && CAPS.faceoffDay <= CAPS.dayChars / 5);
});
