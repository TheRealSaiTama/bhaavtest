import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { namesPrivateModel } from "./guard.ts";
import { level, LEVEL, lufs, readWav, writeWav } from "./loudness.ts";
import { blindSet, clean, clipUrl, compare, current, inScript, KINDS, language, LANGUAGES, readDraft, readSetup, strays, tagged, verdict, voiceLike, woman, type Bot, type Take } from "./studio.ts";

const asked = "धीरे बोलो, बच्चा अभी-अभी सोया है।";
test("words that match pass without asking Prism", () => {
  assert.equal(verdict(compare(asked, "धीरे बोलो बच्चा अभी अभी सोया है"), "x", null).words, "right");
});
test("Prism can't wave through a missing word", () => {
  const c = compare("चुपचाप weight उठा, वरना पकड़ लेगा।", "चुपचाप वेट उतार और अगर पकड़ लेगा");
  assert.ok(c.missed.length > 0);
  assert.equal(verdict(c, "x", 0.97).words, "unsure");
});
test("English words in another script are Prism's call, and it has to be sure", () => {
  const c = compare("उसका message आया है", "उसका मैसेज आया है");
  assert.deepEqual(c.missed, []);
  assert.equal(verdict(c, "x", 0.95).words, "right");
  assert.equal(verdict(c, "x", 0.84).words, "unsure"); // what it said about "₹5000" read out letter by letter
  assert.equal(verdict(c, "x", 0.2).words, "wrong");
  assert.equal(verdict(c, "x", null).words, "unsure");
  assert.equal(verdict(compare("हाँ", ""), "", null).words, "wrong");
});
test("a borrowed word with an Indian ending is left to Prism", () => {
  assert.deepEqual(compare("স্ক্রিনের ওই app-টা আসলে দরজা", "স্ক্রিনের ওই অ্যাপটা আসলে দরজা").missed, []);
  assert.deepEqual(compare("ছায়াকে তোর phone খেতে দেব", "ছায়াকে তোর ফোন খেতে দেবো").missed, []);
  assert.deepEqual(compare("तू train करने का वादा करे", "तू ट्रेन करने का वाक करे").missed, [4]); // v3 really did this
});
test("a doubled word written down as one word was still said", () => {
  assert.deepEqual(compare("गर्दी हळू-हळू पुढे सरकतीये", "गर्दी हळूहळू पुढे सरकतीये").missed, []);
  const c = compare("गर्दी हळू-हळू पुढे", "गर्दी हळू माइनस हळू पुढे");
  assert.equal(verdict(c, "x", 0.6).words, "unsure");
});
test("a character keeps their gender in every language, and a third script is caught", () => {
  for (const l of LANGUAGES) for (const v of ["ratan_hi_sports", "roopa_hi_companion"]) { const got = voiceLike(l, v); if (l.voices.some((x) => woman(x.id) === woman(v))) assert.equal(woman(got.id), woman(v)); }
  assert.ok(strays("ਤੁਹਾਡੇ ਗੋਡੇ ਰੋ ਰਹੇ हैं", language("pa")!));
  assert.ok(!strays("ਤੁਹਾਡੇ knees ਰੋ ਰਹੇ ਹਨ।", language("pa")!));
});
test("small spelling differences aren't missing words", () => {
  assert.deepEqual(compare("वो घर नहीं पहुँची!", "वो घर नहीं पहुंची").missed, []);
  assert.deepEqual(compare("அவர்கள் இங்கே, வெளியே நிற்கிறார்கள்.", "அவர்கள் இங்கே வெளியே நிற்கிறார்கள்").missed, []);
});

const draft = () => ({ scene: "", name: "Coach_Balwant", prompt: "You are a coach.", voice: "nobody", style: "angry", greeting: "Come on!", ...Object.fromEntries(KINDS.map((k) => [k.id, "Go down"])), turns_delivery: "fear", numbers_delivery: "angry" }) as Record<string, unknown>;
const said = () => ({ greeting: "चलो!", ...Object.fromEntries(KINDS.map((k) => [k.id, "नीचे <angry>जाओ"])) }) as Record<string, unknown>;
test("a reply is only used when it's complete, and tags in it are removed", () => {
  const l = language("hinglish")!, d = readDraft(draft(), l)!, s = readSetup(d, said(), l)!;
  assert.equal(s.name, "Coach Balwant");
  assert.equal(s.voice, l.voices[0]!.id);
  assert.equal(s.lines[0]!.text, "नीचे angry जाओ");
  assert.equal(s.lines.find((x) => x.kind === "whisper")!.delivery, "whisper");
  assert.equal(s.lines.find((x) => x.kind === "turns")!.delivery, "fear");
  assert.equal(s.lines.find((x) => x.kind === "numbers")!.delivery, "sad");
  assert.equal(readDraft({ ...draft(), turns: undefined }, l), null);
  assert.equal(readDraft({ ...draft(), numbers: "the bill was ₹450. _delivery: slow and heavy" }, l)!.lines.find((x) => x.kind === "numbers")!.en, "The bill was ₹450.");
  assert.equal(readDraft(null, l), null);
  assert.equal(readSetup(d, { ...said(), greeting: "<>" }, l), null);
  assert.equal(readSetup(readDraft(draft(), language("en")!)!, null, language("en")!)!.greeting, "Come on!");
});
test("Roman-script Tamil is caught, and mixed Hinglish is fine", () => {
  assert.ok(!inScript("Vanakkam, ungalukku udhavathaan", language("ta")!));
  assert.ok(inScript("भाई, posture सीधा रखो", language("hinglish")!));
  assert.ok(inScript("अपनी fitness app खोल और squat timer check कर", language("hinglish")!));
  assert.ok(inScript("Keep going", language("en")!));
});
test("only the latest model is sent tags", () => {
  assert.equal(tagged("a", "angry", "latest"), "<angry>a");
  assert.equal(tagged("a", "plain", "latest"), "a");
  assert.equal(tagged("a", "angry", "v3"), "a");
});
test("the blind test always has three different deliveries, with the bot's own first", () => {
  for (const s of ["plain", "happy", "sad", "angry", "fear", "confused", "whisper"]) { const b = blindSet(s); assert.equal(new Set(b).size, 3); assert.equal(b[0], s === "plain" ? "happy" : s); }
});
test("an edit makes the old clip out of date", () => {
  const take = { text: "a", voice: "v", delivery: "angry", model: "latest", key: "k" } as Take;
  const bot = { track: "hi", voice: "v", style: "angry", greeting: "g", greetings: {}, lines: [{ kind: "turns", text: "a", en: "", delivery: "angry" }], takes: { "line-0": take } } as unknown as Bot;
  assert.equal(current(bot, "line-0"), take);
  assert.equal(current({ ...bot, lines: [{ ...bot.lines[0]!, delivery: "sad" }] }, "line-0"), null);
  assert.equal(current({ ...bot, voice: "w" }, "line-0"), null);
});
test("clips are found where they live", () => {
  assert.equal(clipUrl("cb700454d4f7"), "/a/cb700454d4f7.mp3");
  assert.equal(clipUrl("p" + "0".repeat(23)), "/b/p" + "0".repeat(23) + ".mp3");
  assert.equal(clipUrl("a".repeat(24)), "/api/clip/" + "a".repeat(24));
});
test("every language has a voice, and names stay public", () => {
  for (const l of LANGUAGES) assert.ok(l.voices.length >= 2 && l.voices.every((v) => v.v3 && v.id.includes("_")));
  assert.equal(clean("  a <b> {c}\n d ", 20), "a b c d");
});

test("the private model name is caught however it's written, and public names aren't", () => {
  const id = "acme:v9-ultra";
  for (const t of ["acme v9 ultra", "ACME:V9-ULTRA", "I love v9 Ultra", "v9ultra", "acme_v9_ultra"]) assert.ok(namesPrivateModel(t, id), t);
  for (const t of ["acme v9 flash", "ultra marathon", "acme"]) assert.ok(!namesPrivateModel(t, id), t);
  assert.ok(!namesPrivateModel("anything", ""));
});

test("levelling brings a quiet and a loud clip together without clipping", () => {
  const tone = (a: number) => Float32Array.from({ length: 48000 }, (_, i) => a * Math.sin((2 * Math.PI * 440 * i) / 24000));
  assert.ok(Math.abs(lufs(tone(0.1), 24000)! + 23.2) < 0.6); // a 440 Hz tone at -23 dB RMS
  for (const a of [0.03, 0.9]) { const e = level(tone(a), 24000); assert.ok(Math.abs(lufs(e.audio, 24000)! - LEVEL) < 0.2); assert.ok(Math.max(...e.audio) < 0.9); }
  const back = readWav(writeWav(tone(0.5), 24000));
  assert.equal(back.rate, 24000); assert.ok(Math.abs(back.audio[100]! - tone(0.5)[100]!) < 0.001);
  assert.equal(level(new Float32Array(24000), 24000).lufs, null);
});
test("the settings file and the SQL agree on who can vote", () => {
  const sql = readFileSync(new URL("../supabase-studio.sql", import.meta.url), "utf8");
  assert.match(sql, /'arena', 'link', 'bot'/);
});
test("the ready-made voices are complete, up to date and need nothing from Sarvam", () => {
  const presets = JSON.parse(readFileSync(new URL("../data/presets.json", import.meta.url), "utf8")) as Bot[];
  assert.equal(presets.length, 4);
  for (const b of presets) {
    const wanted = [...b.lines.flatMap((_, i) => [`line-${i}`, `compare-${i}-flash`, `compare-${i}-v3`]), `greet-${b.track}`, ...Object.keys(b.greetings).map((t) => `greet-${t}`), ...blindSet(b.style).map((d) => `blind-${d}`)];
    for (const slot of wanted) {
      const take = b.takes[slot];
      assert.ok(take, `${b.name} ${slot}`);
      assert.ok(readFileSync(new URL(`../public${clipUrl(take.key)}`, import.meta.url)).length > 5000);
    }
    b.lines.forEach((_, i) => assert.ok(current(b, `line-${i}`), `${b.name} line ${i}`));
    assert.ok(!/otp|\bpin\b|password/i.test(b.lines.map((x) => x.en).join(" ")));
  }
});
