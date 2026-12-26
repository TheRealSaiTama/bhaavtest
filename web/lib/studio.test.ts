import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { appraise, ballots } from "./score.ts";
import { faceUrl, LOOK, readLook } from "./look.ts";
import { DIALECTS, dialectOf } from "./dialects.ts";
import { namesPrivateModel } from "./guard.ts";
import { level, LEVEL, lufs, readWav, writeWav } from "./loudness.ts";
import { blindSet, brief, clean, clipUrl, compare, current, inScript, KINDS, language, LANGUAGES, LIMITS, readRole, readTelling, retellBrief, rough, shorten, STORIES, strays, tagged, verdict, voiceLike, withMeaning, woman, type Bot, type Take } from "./studio.ts";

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
test("dialect that Saaras spelled the standard way was still said", () => {
  const right = (a: string, b: string, sure: number | null = null) => verdict(compare(a, b), b, sure, /\d/.test(a)).words;
  assert.equal(right("इब यो घी तेरे बदन में कोन्या पचै, लट्ठ तोड़ण लाग रही सै", "इब यो घी तेरे बदन में कोन्या पचे लट्ठ तोड़न लाग रही सै"), "right");
  assert.equal(right("अरे यो squat क्यूँ बिगाड़ दिया", "अरे यो स्क्वाड क्यों बिगाड़ दिया", 0.87), "right");
  assert.equal(right("अभी ₹5000 दो", "अभी पाँच शून्य शून्य शून्य दो", 0.84), "unsure"); // money needs more certainty
  assert.equal(right("ज़्यादा मज़बूत घुटने भी", "ज़्यादा मज़बूत घुटने ही", 0.88), "unsure");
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

const role = (more = {}) => ({ who: "A man of 45 from Rohtak who coaches wrestlers.", speaker: "man", talk: "", scene: "A boy bends his back.", name: "Tau Coach", voice: "nobody", style: "angry", greeting: "अरे रै छोरे, यो के सै?",
  angry: "बैठ जा सीधा! तेरा squat देख कै भैंस भी हाँस पड़ी सै। इब तू उसतै माफी माँग!", happy: "छोरे नै आज ₹५०० की शर्त जीत ली सै! पूरी गली नाचै सै, अर मैं सबतै आगै!", sad: "पुराना संदूक खोल्या था। भीतर बाबू का जूता मिल्या सै। आज भी उसमें मिट्टी सै।", fear: "रै, यो ताला किसनै खोल्या? भीतर कोए सांस लेवै सै। मेरी सीटी बी गायब सै!", whisper: "चुप, ताऊ सुण लेगा। लाड्डू मन्ने खाए सैं। दोष बिल्ली पै गेर दे।", prompt: "You are Tau Coach.", ...more }) as Record<string, unknown>;
const hing = language("hinglish")!;
test("a character is only used when it's complete, clean and in one voice", () => {
  const r = readRole(role(), hing)!;
  assert.equal(r.voice, "ratan_hi_sports");
  assert.equal(readRole(role({ speaker: "woman", who: "A woman of 60." }), hing)!.voice, "roopa_hi_companion");
  assert.deepEqual(r.lines.map((x) => [x.kind, x.delivery]), STORIES.map((k) => [k.id, k.id]));
  assert.ok(r.lines[1]!.text.includes("₹500"));
  assert.equal(rough(r, hing), 0);
  assert.equal(readRole(role({ whisper: undefined }), hing), null);
  assert.equal(readRole(role({ name: "ताऊ पहलवान" }), hing), null);
  assert.equal(readRole(null, hing), null);
  assert.equal(readRole(role({ greeting: "<angry>आ जा (laughs) _delivery: loud" }), hing)!.greeting, "angry आ जा");
});
test("the best try is the one that sounds most like the person", () => {
  const n = (more: object) => rough(readRole(role(more), hing)!, hing);
  assert.ok(n({ sad: "बाबू का जूता।" }) > 0);
  assert.ok(n({ happy: "Aaj toh kamaal ho gaya bhai! Poori gali naach rahi hai! Sabse aage main!" }) > 0);
  assert.ok(n({ angry: "तू काय करतोस, माझी गाडी आहे? बाजूला हो!" }) >= 6); // Marathi, when Mumbai Hindi was asked for
  assert.ok(n({ greeting: "रै छोरे, यो के करण लाग रह्या सै?" }) > 0); // copied from the guide
  assert.ok(n({ who: "She is a woman of 60 from Pune." }) > 0);
});
test("subtitles are English or nothing, and they never touch the line", () => {
  const r = readRole(role(), hing)!, s = withMeaning(r, { greeting: "hey boy, what is this?", angry: "तन्ने बेरा सै", happy: "The boy won a ₹500 bet!", sad: "Father's shoe still has mud on it.", fear: "Who opened this lock?", whisper: "tera mera ye sab hai aur kya", look_beard: "full", look_hat: "crown" });
  assert.equal(s.greetingEn, "Hey boy, what is this?");
  assert.equal(s.lines[0]!.en, "");
  assert.equal(s.lines[4]!.en, ""); // Hindi typed in English letters isn't a subtitle
  assert.equal(s.look!.beard, "full");
  assert.deepEqual(s.lines.map((x) => x.text), r.lines.map((x) => x.text));
});
test("a story that runs long ends on a whole sentence", () => {
  const t = "एक बात सुण। भैंस नै आज मेरी सीटी खा ली सै! इब जद भी वा सांस लेवै सै, पूरी गली squat मारण लाग जावै सै।";
  assert.equal(shorten(t, 60), "एक बात सुण। भैंस नै आज मेरी सीटी खा ली सै!");
  assert.equal(shorten(t, 500), t);
});
test("a new telling is checked like everything else they say", () => {
  const good = { twist: "", story: "भैंस नै मेरी सीटी खा ली सै! इब वा सांस लेवै तो गली squat मारै सै", meaning: "The buffalo ate my whistle!" };
  assert.deepEqual(readTelling(good, hing), { text: `${good.story}।`, en: good.meaning });
  assert.equal(readTelling({ ...good, story: "Bhains ne meri seeti kha li hai bhai log" }, hing), null);
  assert.equal(readTelling({ ...good, story: `${good.story} `.repeat(4) }, hing), null); // cut short, it wouldn't match its subtitle
  assert.ok(readTelling({ ...good, story: `${good.story}। `.repeat(4) }, hing, true)!.text.length <= LIMITS.story);
  assert.equal(readTelling(null, hing), null);
  assert.match(retellBrief(hing, { idea: "a Haryanvi coach", prompt: "You are Tau." }, "sad", ["He lost his shoe."], () => 0), /He lost his shoe\./);
});
test("every character gets a face, even when 105B forgets parts of it", () => {
  for (const name of ["Tau", "Billa Coach", "Dadi Champa", "x"]) for (const w of [true, false]) {
    const l = readLook({ hair: "a crown", clothes: "saree" }, name, w);
    for (const [k, all] of Object.entries(LOOK)) assert.ok((all as readonly string[]).includes(l[k as keyof typeof LOOK]), `${name} ${k}`);
    assert.equal(l.clothes, "saree"); if (w) assert.equal(l.beard, "none");
    assert.deepEqual(readLook(null, name, w), readLook(null, name, w));
  }
});
test("naming a place changes how they talk", () => {
  assert.equal(dialectOf("A Haryanvi gym coach", "hinglish")!.name, "Haryanvi");
  assert.equal(dialectOf("A tea stall uncle in Madurai", "ta")!.name, "Madurai Tamil");
  assert.equal(dialectOf("A tea stall uncle in Madurai", "hi"), null);
  for (const l of LANGUAGES) assert.ok(brief(l, "a tailor", () => 0.99).includes("How this person talks: "));
  for (const d of DIALECTS) for (const t of d.track) assert.ok(inScript(d.like, language(t)!), d.name);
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
    assert.deepEqual(b.lines.map((x) => x.kind), STORIES.map((k) => k.id));
    // A new telling is a file too, so asking for one calls nobody.
    b.lines.forEach((x, i) => b.spare![i]!.forEach((o) => { assert.notEqual(o.line.text, x.text); assert.equal(o.line.delivery, x.delivery); assert.ok(current({ ...b, lines: b.lines.map((y, k) => (k === i ? o.line : y)), takes: { [`line-${i}`]: o.take } }, `line-${i}`)); assert.ok(readFileSync(new URL(`../public${clipUrl(o.take.key)}`, import.meta.url)).length > 5000); }));
    for (const f of ["rest", "talk", ...STORIES.map((k) => k.id)] as const) assert.ok(readFileSync(new URL(`../public${faceUrl(b.portrait![f as "rest"]!)}`, import.meta.url)).length > 5000);
    assert.deepEqual(readLook(b.look, b.name, woman(b.voice)), b.look);
    assert.ok(!/otp|\bpin\b|password/i.test(b.lines.map((x) => x.en).join(" ")));
  }
});

const spoken = (over: Partial<Take>): Take => ({ key: "k", text: "a b c d", lang: "hi-IN", voice: "v", model: "latest", delivery: "angry", seconds: 2, ms: 900, lufs: -18, check: { heard: "", words: "right", by: "Saaras", missed: [] }, ...over });
const cast = { id: "x", idea: "", name: "Tau", prompt: "", track: "hinglish", voice: "v", style: "angry", greeting: "", greetingEn: "", greetings: {}, published: true, lines: [{ kind: "turns", text: "a b c d", en: "", delivery: "angry" }],
  takes: { "line-0": spoken({ key: "scene" }), "blind-angry": spoken({ key: "one" }), "blind-sad": spoken({ key: "two", delivery: "sad" }) } } as unknown as Bot;
test("no score until ten people have judged the feeling and the character", () => {
  assert.equal(appraise(cast, {}).sold, null);
  assert.equal(appraise(cast, { one: { angry: 10 }, two: { sad: 10 } }).sold, null); // nobody was asked if they believed it
  assert.equal(appraise(cast, { one: { angry: 10 }, two: { sad: 9 }, "sold-scene": { 5: 12 } }).sold, null);
  const best = appraise(cast, { one: { angry: 10 }, two: { sad: 10 }, "sold-scene": { 5: 10 } });
  assert.equal(best.sold, 100); assert.ok(best.verified); assert.equal(best.belief.mean, 5);
  // Half the feelings heard and a middling belief, with every word right: 20 + 20 + 20.
  assert.equal(appraise(cast, { one: { angry: 5, sad: 5 }, two: { sad: 5, plain: 5 }, "sold-scene": { 3: 10 } }).sold, 60);
  assert.deepEqual(ballots(cast), ["one", "two", "sold-scene"]);
});
