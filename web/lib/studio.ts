import { DIALECTS, talk } from "./dialects.ts";
import { BHAAV, type Track } from "./types.ts";

/** What the studio knows without calling anyone. Pure, so every rule here can be tested. */

export type StudioModel = "latest" | "flash" | "v3";
export const MODEL_NAMES: Record<StudioModel, string> = { latest: "Sarvam's latest TTS model", flash: "Bulbul v4 Flash", v3: "Bulbul v3" };

export interface Voice { id: string; name: string; v3: string }
export interface Language { id: Track; name: string; code: string; script: RegExp | null; guest?: boolean; voices: Voice[] }
const v = (id: string, name: string, v3 = id.split("_")[0]!): Voice => ({ id, name, v3 });

const HINDI = [
  v("ratan_hi_sports", "Ratan, sports"), v("shubh_hi_stories_dramatic", "Shubh, dramatic"), v("roopa_hi_companion", "Roopa, companion"),
  v("ritu_hi_customer_warm", "Ritu, warm support"), v("simran_hi_social_energetic", "Simran, energetic"), v("mukul_hi_suspense", "Mukul, suspense", "kabir"),
];
/** The latest model has no Punjabi or Tamil woman yet, so a Hindi voice reads those characters. */
const GUEST_WOMAN = v("roopa_hi_companion", "Roopa, Hindi voice");
const DEVANAGARI = /\p{Script=Devanagari}/u;
/** The names after the comma are Sarvam's own label for each voice. The first voice is the default. */
export const LANGUAGES: Language[] = [
  { id: "hinglish", name: "Hinglish", code: "hi-IN", script: DEVANAGARI, voices: HINDI },
  { id: "hi", name: "Hindi", code: "hi-IN", script: DEVANAGARI, voices: [HINDI[2]!, HINDI[0]!, HINDI[1]!, ...HINDI.slice(3)] },
  { id: "en", name: "English", code: "en-IN", script: null, voices: [v("simran_en_conversation", "Simran, conversation"), v("shubh_en_narration", "Shubh, narration"), v("aparna_en_companion", "Aparna, companion", "priya"), v("varun_en_suspense", "Varun, suspense"), v("ashwin_en_sports_energetic", "Ashwin, sports", "rohan")] },
  { id: "bn", name: "Bengali", code: "bn-IN", script: /\p{Script=Bengali}/u, voices: [v("roopa_bn_conversational", "Roopa, conversation"), v("arnab_bn_conversation", "Arnab, conversation", "rahul"), v("bimal_bn_suspense", "Bimal, suspense", "kabir")] },
  { id: "gu", name: "Gujarati", code: "gu-IN", script: /\p{Script=Gujarati}/u, voices: [v("pooja_gu_conversational", "Pooja, conversation"), v("bhavik_gu_conversation", "Bhavik, conversation", "rahul"), v("pooja_gu_customer", "Pooja, support")] },
  { id: "kn", name: "Kannada", code: "kn-IN", script: /\p{Script=Kannada}/u, voices: [v("chaitra_kn_conversation", "Chaitra, conversation", "kavya"), v("chetan_kn_conversation", "Chetan, conversation", "rahul"), v("suchitra_kn_narration", "Suchitra, narration", "priya")] },
  { id: "ml", name: "Malayalam", code: "ml-IN", script: /\p{Script=Malayalam}/u, guest: true, voices: [HINDI[2]!, HINDI[0]!] },
  { id: "mr", name: "Marathi", code: "mr-IN", script: DEVANAGARI, voices: [v("mukul_mr_stories", "Mukul, stories", "kabir"), v("ishita_mr_conversational", "Ishita, conversation"), v("nilesh_mr_conversation", "Nilesh, conversation", "rahul"), v("rupali_mr_stories", "Rupali, stories")] },
  { id: "od", name: "Odia", code: "od-IN", script: /\p{Script=Oriya}/u, guest: true, voices: [HINDI[2]!, HINDI[0]!] },
  { id: "pa", name: "Punjabi", code: "pa-IN", script: /\p{Script=Gurmukhi}/u, voices: [v("anand_pa_conversation", "Anand, conversation"), v("harpreet_pa_narration", "Harpreet, narration", "ratan"), v("jaspal_pa_banking", "Jaspal, banking", "sumit"), GUEST_WOMAN] },
  { id: "ta", name: "Tamil", code: "ta-IN", script: /\p{Script=Tamil}/u, voices: [v("vijay_ta_narration", "Vijay, narration"), v("aravind_ta_ads", "Aravind, ads", "gokul"), v("gokul_ta_narration", "Gokul, narration"), v("aravind_ta_suspense", "Aravind, suspense", "gokul"), GUEST_WOMAN] },
  { id: "te", name: "Telugu", code: "te-IN", script: /\p{Script=Telugu}/u, voices: [v("kavitha_te_conversation", "Kavitha, conversation"), v("tarun_te_narration", "Tarun, narration"), v("pooja_te_conversation", "Pooja, conversation")] },
];
export const language = (id: unknown) => LANGUAGES.find((l) => l.id === id) ?? null;
/** Another language's voice for the same character: a man stays a man. */
export const voiceLike = (l: Language, voice: string): Voice => l.voices.find((v) => woman(v.id) === woman(voice)) ?? l.voices[0]!;
/** Is a Hindi voice standing in, because this language has none that fits? */
export const borrowed = (l: Language, voice: string) => l.code !== "hi-IN" && voice.includes("_hi_");
/** Has a letter from a third script slipped in? Mayura once put a Hindi word into a Punjabi sentence. */
export const strays = (t: string, l: Language) => [...t].some((ch) => /\p{L}/u.test(ch) && !/\p{Script=Latin}/u.test(ch) && !l.script?.test(ch));
/** The ten the greeting is put into. Hinglish and English are ways of writing, not extra translations. */
export const TEN = LANGUAGES.filter((l) => l.id !== "hinglish" && l.id !== "en");

export type Kind = "escalation" | "codeswitch" | "numbers" | "whisper" | "turns";
export const KINDS: { id: Kind; name: string; why: string }[] = [
  { id: "escalation", name: "They snap", why: "The moment patience runs out." },
  { id: "codeswitch", name: "Two tongues, one breath", why: "Home language and English, tangled the way people really talk." },
  { id: "numbers", name: "Money comes up", why: "Rupees, said like they hurt." },
  { id: "whisper", name: "Keep this between us", why: "Urgent, and nobody else should hear." },
  { id: "turns", name: "All at once", why: "Quick bursts, no time to think." },
];

export interface Line { kind: Kind; text: string; en: string; delivery: string }
export interface Setup { name: string; prompt: string; voice: string; greeting: string; greetingEn: string; style: string; lines: Line[] }
export interface Verdict { heard: string; words: "right" | "wrong" | "unsure"; by: string; missed: number[] }
/** One generated clip. `ms` is how long Sarvam took to make it. */
export interface Take { key: string; text: string; lang: string; voice: string; model: StudioModel; delivery: string; seconds: number; ms: number; lufs: number | null; check: Verdict | null }
export interface Bot extends Setup {
  id: string; idea: string; track: Track; voice: string;
  /** The greeting in each language, filled in as people ask for them. */
  greetings: Partial<Record<Track, string>>;
  published: boolean;
  /** What is happening around them, in English. Voices made before auditions don't have one. */
  scene?: string;
  /** Ready-made voices only: who this is, in two words. */
  tag?: string;
  /** Clips by the job they do: "line-0", "greet-ta", "compare-0-v3", "blind-angry". */
  takes: Record<string, Take>;
}

export const DELIVERIES = BHAAV.map((b) => b.id as string);
export const LIMITS = { idea: 160, prompt: 700, line: 110, name: 40 };

// Per day unless it says otherwise. Characters are what Sarvam charges for.
export const CAPS = { visitorBuilds: 3, addressBuilds: 12, allBuilds: 100, botChars: 1600, dayChars: 20_000, allChars: 50_000 };
export type Refusal = "visitor" | "day" | "total" | "bot" | "closed";
export const REFUSALS: Record<Refusal, string> = {
  visitor: "You've built 3 voices today, which is the limit. Your saved voices still play, and so do the four ready-made ones.",
  day: "Today's live builds are used up. The four ready-made voices still play, and new builds open again at midnight.",
  total: "All the live builds for this hackathon are used up. The ready-made and published voices still play.",
  bot: "This voice has used all its tries. You can still play everything it has made.",
  closed: "Live building is switched off right now. The four ready-made voices work as usual.",
};

/* ---- Writing the bot ---- */
const delivery = { type: "string", enum: DELIVERIES };
const text = { type: "string" }, object = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
/** The feelings each kind can have. They barely overlap, so five scenes never all come out angry. */
const FELT: Record<Kind, string[]> = { escalation: ["angry"], codeswitch: ["happy", "confused"], numbers: ["sad", "fear", "confused", "happy"], whisper: ["whisper"], turns: ["happy", "angry", "fear"] };
const felt = (k: Kind) => ({ type: "string", enum: FELT[k] });
/** In the order a writer thinks: who this is, how they talk, what's happening, and only then what they say. Nothing here is a translation. */
export const roleSchema = (l: Language) => object({
  who: text, speaker: { type: "string", enum: ["man", "woman"] }, talk: text, scene: text, name: { type: "string", pattern: "^[A-Z][A-Za-z' -]{2,28}$" }, voice: { type: "string", enum: l.voices.map((v) => v.id) }, style: delivery, greeting: text,
  escalation: text, codeswitch: text, codeswitch_delivery: felt("codeswitch"), numbers: text, numbers_delivery: felt("numbers"), whisper: text, turns: text, turns_delivery: felt("turns"), prompt: text,
});
/** What each line means, asked for afterwards, so English never shapes the line itself. */
export const MEANING_SCHEMA = object({ greeting: text, ...Object.fromEntries(KINDS.map((k) => [k.id, text])) });

const WOMEN = ["roopa", "ritu", "simran", "aparna", "pooja", "chaitra", "suchitra", "ishita", "rupali", "kavitha"];
export const woman = (voice: string) => WOMEN.includes(voice.split("_")[0]!);

/** The model copies whatever example it's given, so each request gets one way for money to come up, and no figures. */
const MONEY = ["a bet they lost", "what somebody standing nearby still owes them", "a price they beat down this morning", "the most anyone ever paid them", "what they'd pay to make this stop", "what the thing that just broke cost them", "a prize they won years ago and never shut up about", "what the rival next door dares to charge", "what they found in an old pocket", "what one hour of this is costing them"];

export function brief(l: Language, idea: string, random = Math.random): string {
  const script = l.id === "hinglish" ? "Hindi words in Devanagari, English words in Latin letters" : l.script ? `the ${l.name} script, with an English word in Latin letters only if this person would really say it in English` : "Latin letters";
  return `You write dialogue for Indian films. You grew up in this character's lane, so nobody you write ever sounds translated. You think in their tongue from the first word.

How this person talks: ${talk(idea, l.id)}
Write it in ${script}. Spell words the way they're spoken.

Fill these in order.
who: in English. Their age, their place, their trade, and the one thing they care about far too much.
speaker: a man or a woman, the same as in who. Every verb they use about themselves has to match.
talk: six short phrases this person says all day, in their own tongue, separated by commas.
scene: in English, two short sentences, present tense. What is happening in front of them right now, and who is making it worse?
name: what people around them call them, in Latin letters, one to three words. Never a real person, a brand, or the word "bot".
voice: the one that fits: ${l.voices.map((v) => `${v.id} (${woman(v.id) ? "woman" : "man"}, ${v.name.split(", ")[1]})`).join("; ")}.
style: how they sound most of the time. Someone strict is angry, someone cheerful is happy, someone calm is plain, a ghost story is fear or whisper.
Now they speak, to one person standing in front of them, in this scene:
greeting: the first thing out of their mouth when that person walks in.
escalation: they snap. Only someone in their trade could make this threat or this insult.
codeswitch: excited or baffled, and the English word everyone in their world uses slips out.
numbers: ${MONEY[Math.floor(random() * MONEY.length)]}, in a full sentence, with the sum as ₹ and digits. Pick a sum that's true to their life.
whisper: they pull that person close, because someone nearby must not hear this.
turns: something is happening fast. Three to five bursts of one to three words, each ending in a full stop or an exclamation mark.
The _delivery fields say how an actor plays that line.
prompt: in English, 40 to 60 words, starting "You are". Who they are, how they talk including the dialect, what makes them unforgettable, and one thing they'd never do.

Stay true to every word of the idea. A calm person stays calm until escalation, a nervous one stays nervous. Every line is one breath, 5 to 13 words, and could only belong to this person. Use things they can touch or smell, their tools, their food, a neighbour's name, a body part, an animal. Exaggerate wildly. Make people laugh or make the hair stand up. No advice, no explaining, no customer-service politeness, no bills, no apps unless it's their job. Threats are ridiculous, never bloody: no weapons, no wounds. No swear words, and nothing about anyone's religion or caste, or how fat, thin, dark or pretty anyone is. They never ask for an OTP, a PIN, a password or a card number.`;
}

export const meaningBrief = (l: Language, r: Role) => `These are lines from an Indian film, spoken in ${l.name} by this character: ${r.who} The scene: ${r.scene}
For each one, write what it means as a subtitle: natural spoken English, first person, same joke, same anger, one short sentence. Turn "turns" into the same number of tiny sentences. Keep every ₹ amount in digits. Subtitles only, no notes, and no words from the original.`;

const clean = (s: unknown, most: number) => (typeof s === "string" ? s.replace(/[<>[\]{}]/g, " ").replace(/\s+/g, " ").trim().slice(0, most) : "");
export { clean };

const LATIN = { script: /\p{Script=Latin}/u } as Language;
/** Is this mostly in the script it should be? Roman-script Hindi is read differently, and it can't be checked word by word. */
export function inScript(text: string, l: Language, least = l.id === "hinglish" ? 0.25 : 0.4): boolean {
  if (!l.script) return true;
  const letters = [...text].filter((ch) => /[\p{L}\p{M}]/u.test(ch)), own = letters.filter((ch) => l.script!.test(ch)).length;
  return letters.length > 0 && own / letters.length >= least;
}

export interface Role extends Setup { who: string; scene: string }
/** The model sometimes writes a stage direction into the line itself. */
const tidy = (t: unknown) => clean(clean(t, 400).replace(/[\s*(]*_?delivery:[^.!?।]*[.!?।]?/gi, "").replace(/\([^)]*\)/g, " ").replace(/\\n/g, " ").replace(/([.!?।])\s*[\/।]+/g, "$1 ").replace(/\s*\/\s*/g, " ").replace(/^["'“”\s]+|["'“”\s,]+$/g, "").replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, (d) => String((d.charCodeAt(0) - 0x966) % 0x80 % 10)).replace(/([\d,]*\d)\s*₹/g, "₹$1"), 200);
/** What the writer is asked. Mumbai pulls it into Marathi unless the last word is Hindi. */
export const casting = (l: Language, idea: string, more = "") => `The character: ${idea}${more && `\n${more}`}${l.code === "hi-IN" ? "\nEvery line they say is in Hindi or a kind of Hindi, with Hindi verbs." : ""}`;
/** Swear words that a rowdy character reaches for. A line with one is written again. */
const FOUL = /चूति|मादर|बहन\s?चो|बहनचो|भोस|गांड|गाण्ड|लौड|लंड|रंडी|हराम|कुत्ती|साल[ाे]\s?कुत्त|புண்ட|ஓத்த|தேவடி|లంజ|దెంగ|ಸೂಳೆ|ಬೋಳಿ|পোঁদ|খানকি|মাগি|ਭੈਣ\s?ਚੋ|ਮਾਦਰ|\b(?:fuck|shit|bitch|bastard|ass(?:hole)?\b)/iu;
/** Reads the character, or null if anything is missing. Nothing the model writes is trusted. */
export function readRole(raw: unknown, l: Language): Role | null {
  const r = raw as Record<string, unknown> | null, style = r?.style as string;
  const lines = KINDS.map(({ id }) => {
    const how = r?.[`${id}_delivery`] as string;
    return { kind: id, text: tidy(r?.[id]), en: "", delivery: FELT[id].includes(how) ? how : FELT[id][0]! };
  });
  // The voice has to match who's speaking, if the language has one that does.
  const sex = l.voices.filter((v) => woman(v.id) === (r?.speaker === "woman")), fits = sex.length ? sex : l.voices, voice = (fits.find((v) => v.id === r?.voice) ?? fits[0]!).id;
  const role = { who: clean(r?.who, 300), scene: clean(r?.scene, 260), name: clean(r?.name, LIMITS.name).replace(/_/g, " "), prompt: clean(r?.prompt, LIMITS.prompt), voice, style: DELIVERIES.includes(style) ? style : "plain", greeting: tidy(r?.greeting), greetingEn: "", lines };
  return role.name && inScript(role.name, LATIN) && role.prompt && role.greeting && lines.every((x) => x.text) && !FOUL.test([role.name, role.greeting, ...lines.map((x) => x.text)].join(" ")) ? role : null;
}
/** Adds the subtitles. A line without a usable one simply has none, because the voice matters more than the caption. */
export function withMeaning(role: Role, raw: unknown): Role {
  const r = raw as Record<string, unknown> | null, say = (id: string) => { const t = tidy(r?.[id]); return inScript(t, LATIN) && !FOUL.test(t) ? t.replace(/^\p{L}/u, (c) => c.toUpperCase()) : ""; };
  return { ...role, greetingEn: say("greeting"), lines: role.lines.map((x) => ({ ...x, en: say(x.kind) })) };
}
/** Lines worth asking for again: in the wrong script, or too long to say in one breath. */
export const untidy = (t: string, l: Language, kind?: Kind) => !inScript(t, l, kind === "codeswitch" ? 0.25 : undefined) || t.length > LIMITS.line;
export const anyUntidy = (s: Setup, l: Language) => untidy(s.greeting, l) || s.lines.some((x) => untidy(x.text, l, x.kind));
const bursts = (t: string) => t.match(/[^.!?।…]+[.!?।…]*/gu)?.filter((x) => /\p{L}/u.test(x)).length ?? 0;
/** Mumbai street Hindi keeps sliding into Marathi, which is a separate language here. */
export const marathi = (r: Role, l: Language) => l.code === "hi-IN" && /आहे|नाही|झाल[ाेीं]|तुझ[ाीे]|माझ[ाीे]|तुला|येत[ोय]/.test([r.greeting, ...r.lines.map((x) => x.text)].join(" "));
/** How far a character is from what was asked. 0 is ready to perform, and the lowest of a few tries wins. */
export function rough(r: Role, l: Language): number {
  const line = (k: Kind) => r.lines.find((x) => x.kind === k)!.text;
  const strayed = marathi(r, l), all = [r.greeting, ...r.lines.map((x) => x.text)];
  const copied = DIALECTS.some((d) => d.like.split(/[.?!।]/).some((x) => x.trim().length > 12 && all.some((t) => t.includes(x.trim()))));
  // "He" in the description but a woman's voice means the verbs may be wrong too.
  const he = r.who.match(/\b(?:he|his|him|man|uncle|father)\b/gi)?.length ?? 0, she = r.who.match(/\b(?:she|her|hers|woman|aunty|mother|mom|landlady)\b/gi)?.length ?? 0;
  const muddled = he !== she && woman(r.voice) !== (she > he) && l.voices.some((v) => woman(v.id) === (she > he));
  return (strayed ? 6 : 0) + (copied ? 3 : 0) + all.filter((t) => t.split(" ").length < 3).length * 3 + (muddled ? 4 : 0) + (untidy(r.greeting, l) ? 3 : 0) + r.lines.filter((x) => untidy(x.text, l, x.kind)).length * 3
    + (/₹\s?\d/.test(line("numbers")) ? 0 : 3) + (bursts(line("turns")) < 3 ? 2 : 0);
}
/** The last resort for a long line: stop at the last whole word that fits. */
export const shorten = (t: string) => (t.length <= LIMITS.line ? t : t.slice(0, LIMITS.line + 1).replace(/[\s,;:–-]*\S*$/u, ""));

/* ---- Checking the words ---- */
const letters = (s: string) => [...s.normalize("NFKD").toLowerCase().replace(/\u093c/g, "").normalize("NFC")].filter((ch) => /[\p{L}\p{M}\p{N}]/u.test(ch)).join("");
/** Saaras tidies dialect into standard spelling: लागण becomes लागन and सै becomes से. They sound the same, so they count as the same. */
const SOUND: Record<string, string> = { ण: "न", ळ: "ल", "ै": "े", "ौ": "ो", "ी": "ि", "ू": "ु", "ँ": "ं", ई: "इ", ऊ: "उ", ऐ: "ए", औ: "ओ" };
const fold = (s: string) => [...s].map((ch) => SOUND[ch] ?? ch).join("");
const split = (s: string) => s.split(/[\s\-–,.!?।…]+/u).map(letters).filter(Boolean);

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}
/** দেব and দেবো, இத and இதை: the same word with one more vowel written. */
const nearly = (a: string, b: string) => a !== b && Math.min(a.length, b.length) >= 2 && Math.abs(a.length - b.length) === 1 && (a.startsWith(b) || b.startsWith(a)) && /\p{M}/u.test((a.length > b.length ? a : b).slice(-1));
const alike = (a: string, b: string) => 1 - distance(a, b) / Math.max(a.length, b.length);

/**
 * Lines up what was asked with what was heard. `missed` are positions in `asked.split(" ")` that never turned up.
 * Latin words and digits are left out of `missed`, because Saaras may write them in another script. `loose` says there were some.
 */
export function compare(asked: string, heard: string): { same: boolean; missed: number[]; loose: boolean } {
  if (letters(asked) === letters(heard)) return { same: true, missed: [], loose: false };
  const shown = asked.split(" "), got = split(heard), used = new Set<number>(), missed: number[] = [];
  const joined = got.join("");
  let loose = false;
  shown.forEach((word, at) => {
    const whole = letters(word);
    if (/[-–]/.test(word) && joined.includes(whole)) { // "हळू-हळू" is often written down as one word
      got.forEach((g, i) => { if (!used.has(i) && whole.includes(g)) used.add(i); });
      return;
    }
    const mixed = /[a-z0-9]/i.test(word); // "app-টা" comes back as one Bengali word, so Prism has to judge it
    for (const part of split(word)) {
      if (mixed) {
        const hit = got.findIndex((g, i) => !used.has(i) && g === part);
        if (hit >= 0) used.add(hit); else loose = true;
        continue;
      }
      let best = -1, score = 0.6;
      got.forEach((g, i) => { const s = used.has(i) ? 0 : nearly(part, g) ? 0.99 : alike(fold(part), fold(g)); if (s > score) { score = s; best = i; } });
      if (best >= 0) { used.add(best); if (score < 0.72) loose = true; } // close, but Prism has to agree
      else if (!(part.length > 3 && joined.includes(part))) { missed.push(at); break; }
    }
  });
  return { same: false, missed: [...new Set(missed)], loose: loose || got.length !== used.size };
}

/** Prism alone was too kind: it passed "₹5000" read out letter by letter. So it has to be sure, and no word may be missing. */
export function verdict(c: { same: boolean; missed: number[]; loose?: boolean }, heard: string, sure: number | null, money = true): Pick<Verdict, "words" | "by"> {
  if (c.same || (heard && c.loose === false && !c.missed.length)) return { words: "right", by: "Saaras" };
  if (!heard) return { words: "wrong", by: "Saaras" };
  if (sure === null) return { words: "unsure", by: "Saaras" };
  if (sure >= (money ? 0.9 : 0.8) && !c.missed.length) return { words: "right", by: "Prism" };
  return { words: sure < 0.5 ? "wrong" : "unsure", by: "Prism" };
}

/* ---- The blind test ---- */
/** The bot's own lines give the feeling away, so listeners hear it say a neutral sentence three ways. */
export function blindSet(style: string): string[] {
  const own = style === "plain" ? "happy" : style;
  return [...new Set([own, own === "angry" ? "sad" : "angry", "whisper", "happy"])].slice(0, 3);
}

/** Speech text with its emotion tag. Only the latest model understands tags. */
export const tagged = (text: string, delivery: string, model: StudioModel) => (model === "latest" && delivery !== "plain" ? `<${delivery}>${text}` : text);

/** Where a clip lives. Ready-made voices are plain files, so they need no database and no Sarvam. */
export const clipUrl = (key: string) => (key.length === 12 ? `/a/${key}.mp3` : key.startsWith("p") ? `/b/${key}.mp3` : `/api/clip/${key}`);
export const isTakeKey = (k: string) => /^[0-9a-fp][0-9a-f]{23}$/.test(k);

/** The clip for one part of a bot, if it still matches what the bot says now. An edit makes the old clip out of date. */
export function current(bot: Bot, slot: string): Take | null {
  const take = bot.takes[slot];
  if (!take) return null;
  const [job, a, b] = slot.split("-"), line = bot.lines[Number(a)];
  if (job === "line") return line && take.text === line.text && take.voice === bot.voice && take.delivery === line.delivery ? take : null;
  if (job === "compare") return line && take.text === line.text && take.voice === bot.voice && take.model === b ? take : null;
  if (job === "greet") return take.text === (a === bot.track ? bot.greeting : bot.greetings[a as Track]) && take.delivery === bot.style && (a !== bot.track || take.voice === bot.voice) ? take : null;
  return take;
}

/** What a machine can measure about how a line was said. It says nothing about which feeling came across. */
export function movement(pitch: (number | null)[], seconds: number, text: string): { semitones: number | null; pace: number } {
  const notes = pitch.filter((p): p is number => p !== null).sort((a, b) => a - b);
  const at = (q: number) => notes[Math.floor((notes.length - 1) * q)]!;
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return { semitones: notes.length >= pitch.length * 0.25 ? Math.round(12 * Math.log2(at(0.9) / at(0.1))) : null, pace: Math.round((words / seconds) * 10) / 10 };
}
