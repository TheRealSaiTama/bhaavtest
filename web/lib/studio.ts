import { DIALECTS, talk } from "./dialects.ts";
import { LOOK, readLook, type Look, type Portrait } from "./look.ts";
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

export type Feeling = "angry" | "happy" | "sad" | "fear" | "whisper";
/** Characters cast before the stories came along have these four instead. */
type Older = "escalation" | "codeswitch" | "numbers" | "turns";
export type Kind = Feeling | Older;
export const STORIES: { id: Feeling; name: string; why: string }[] = [
  { id: "angry", name: "They snap", why: "The moment patience runs out." },
  { id: "happy", name: "Best day ever", why: "Good news they can't keep inside." },
  { id: "sad", name: "It still hurts", why: "The thing they don't talk about." },
  { id: "fear", name: "Did you hear that?", why: "Something is wrong, and it's close." },
  { id: "whisper", name: "Keep this between us", why: "Urgent, and nobody else should hear." },
];
export const KINDS: { id: Kind; name: string; why: string }[] = [...STORIES,
  { id: "escalation", name: "They snap", why: "The moment patience runs out." },
  { id: "codeswitch", name: "Two tongues, one breath", why: "Home language and English, tangled the way people really talk." },
  { id: "numbers", name: "Money comes up", why: "Rupees, said like they hurt." },
  { id: "turns", name: "All at once", why: "Quick bursts, no time to think." },
];

export interface Line { kind: Kind; text: string; en: string; delivery: string }
export interface Setup { look?: Look; air?: string; name: string; prompt: string; voice: string; greeting: string; greetingEn: string; style: string; lines: Line[] }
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
  /** Stories they've told before, in English, so a new telling is really new. */
  told?: string[];
  /** How they look, in one line for the painter. */
  air?: string;
  /** The drawn face, picked with the character. */
  look?: Look;
  /** Paintings of the same face, once they're ready. */
  portrait?: Portrait;
  /** Ready-made voices only: their face cut out, for lists. */
  still?: string;
  /** Ready-made voices only: other tellings of a story, by its place in `lines`. They're files, so a new telling costs nothing. */
  spare?: Record<string, { line: Line; take: Take }[]>;
  /** Clips by the job they do: "line-0", "greet-ta", "compare-0-v3", "blind-angry". */
  takes: Record<string, Take>;
}

export const DELIVERIES = BHAAV.map((b) => b.id as string);
export const LIMITS = { idea: 160, prompt: 700, line: 110, story: 170, name: 40 };

// Per day unless it says otherwise. Characters are what Sarvam charges for.
export const CAPS = { visitorBuilds: 3, addressBuilds: 12, allBuilds: 100, botChars: 1600, dayChars: 20_000, allChars: 50_000,
  /** Everything said in front of the judges for one voice: about three full runs. */
  judgeChars: 3600,
  /** The last part of each day's characters is kept for new castings. */
  castingFirst: 5000,
  /** Bulbul v4 Flash and v3 reading a live character's lines: about two stories for one voice, and about sixteen a day for everyone. */
  faceoffChars: 600, faceoffDay: 4000 };
export type Refusal = "visitor" | "day" | "total" | "bot" | "faceoff" | "closed";
export const REFUSALS: Record<Refusal, string> = {
  visitor: "You've built 3 voices today, which is the limit. Your saved voices still play, and so do the four ready-made ones.",
  day: "Today's live builds are used up. The four ready-made voices still play, and new builds open again at midnight.",
  total: "All the live builds for this hackathon are used up. The ready-made and published voices still play.",
  bot: "This voice has used all its tries. You can still play everything it has made.",
  faceoff: "Live face-offs are used up, for this voice or for today. The four ready-made voices have all of theirs saved, so try one of those.",
  closed: "Live building is switched off right now. The four ready-made voices work as usual.",
};

/* ---- Writing the bot ---- */
const delivery = { type: "string", enum: DELIVERIES };
const text = { type: "string" }, object = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
/** In the order a writer thinks: who this is, how they talk, what's happening, and only then what they say. Nothing here is a translation. */
export const roleSchema = (l: Language) => object({
  who: text, speaker: { type: "string", enum: ["man", "woman"] }, talk: text, scene: text, name: { type: "string", pattern: "^[A-Z][A-Za-z' -]{2,28}$" }, voice: { type: "string", enum: l.voices.map((v) => v.id) }, style: delivery, greeting: text,
  ...Object.fromEntries(STORIES.flatMap((k) => [[`${k.id}_twist`, text], [k.id, text]])), prompt: text,
});
/** What each story means, asked for afterwards, so English never shapes the story itself. Their face is cast in the same breath. */
export const MEANING_SCHEMA = object({ greeting: text, ...Object.fromEntries(STORIES.map((k) => [k.id, text])), air: text, ...Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [`look_${k}`, { type: "string", enum: v }])) });
export const RETELL_SCHEMA = object({ twist: text, story: text, meaning: text });

const WOMEN = ["roopa", "ritu", "simran", "aparna", "pooja", "chaitra", "suchitra", "ishita", "rupali", "kavitha"];
export const woman = (voice: string) => WOMEN.includes(voice.split("_")[0]!);

/** What sets each story off. The model copies whatever example it's given, so every request draws one at random, and none has a figure in it. */
const SPARKS: Record<Feeling, string[]> = {
  angry: ["somebody used their most precious tool for something disgusting", "the same person made the same mistake again, in front of everyone", "somebody took credit for their work", "somebody called their work easy", "a relative arrived with free advice", "somebody touched the one thing nobody may touch", "a cheap copy of them has opened next door", "somebody fell asleep in the middle of their best moment"],
  happy: ["the person who always doubted them just came to ask for help", "something they'd given up on suddenly worked", "the whole lane is talking about them today", "an old rival had to clap", "they got back something they lost years ago", "they beat somebody half their age", "somebody famous in their small world said their name", "the food came out exactly the way their mother made it"],
  sad: ["an old photo fell out of something they were cleaning", "the one person who understood their work isn't around any more", "nobody came to the thing they prepared for all week", "their old tool broke, and it was a gift", "they heard a song from the year everything changed", "their child called, and hung up too soon", "the place where they learned everything has been torn down", "somebody younger kindly told them to rest"],
  fear: ["something that was locked is now open", "they hear their own voice from the next room", "a sound that stops every time they stop", "the animal that is scared of nothing is hiding", "somebody they know is at the door, but that person left town years ago", "the light goes, and one thing in the room is still moving", "a thing they threw away this morning is back in its place", "somebody has written their name in the dust"],
  whisper: ["they know who really did it", "they've hidden something, and somebody is about to sit on it", "the important person in the room is a fraud", "they broke it, and somebody else is getting the blame", "they've seen what's in the box", "the secret behind their famous trick is embarrassing", "they overheard a plan that isn't meant to be heard", "somebody in this room is only pretending to be asleep"],
};
export const spark = (k: Feeling, random = Math.random) => SPARKS[k][Math.floor(random() * SPARKS[k].length)]!;
export const RULES = "Use things they can touch or smell, their tools, their food, a neighbour's name, a body part, an animal. Exaggerate wildly. Make people laugh out loud or make the hair stand up. No advice, no explaining, no customer-service politeness, no apps unless it's their job. Threats are ridiculous punishments, never bloody: no weapons, no wounds, nothing cut or broken off anyone. Only use a dialect word if you're sure what it means. No swear words, nothing gross, no curses on anyone's family, and nothing about gods, anyone's religion or caste, or how fat, thin, dark or pretty anyone is. They never ask for an OTP, a PIN, a password or a card number.";
const SHAPE = `A story is a tiny scene, said out loud to one person while it's happening. Two or three short sentences, 14 to 22 words and never more than 150 letters in all, with full stops, commas, question marks and exclamation marks so an actor knows where to breathe. First sentence: we're already in the middle, with a named person or object. Then something specific happens. The last sentence is the twist, and it's the shortest and the best.`;
const TWIST = "in English, under 12 words: the one detail nobody sees coming. Not the obvious ending, the second or third one you think of.";
export const scriptOf = (l: Language) => (l.id === "hinglish" ? "Hindi words in Devanagari, English words in Latin letters" : l.script ? `the ${l.name} script, with an English word in Latin letters only if this person would really say it in English` : "Latin letters");

export function brief(l: Language, idea: string, random = Math.random): string {
  return `You write dialogue for Indian films. You grew up in this character's lane, so nobody you write ever sounds translated. You think in their tongue from the first word.

How this person talks: ${talk(idea, l.id)}
Write it in ${scriptOf(l)}. Spell words the way they're spoken.

Fill these in order.
who: in English. Their age, their place, their trade, and the one thing they care about far too much.
speaker: a man or a woman, the same as in who, and whatever the idea leads people to expect. Every verb they use about themselves has to match.
talk: six short phrases this person says all day, in their own tongue, separated by commas.
scene: in English, two short sentences, present tense. What is happening in front of them right now, and who is making it worse?
name: what people around them call them, in Latin letters, one to three words. Never a real person, a brand, or the word "bot".
voice: the one that fits: ${l.voices.map((v) => `${v.id} (${woman(v.id) ? "woman" : "man"}, ${v.name.split(", ")[1]})`).join("; ")}.
style: how they sound most of the time. Someone strict is angry, someone cheerful is happy, someone calm is plain, a ghost story is fear or whisper.
greeting: the first thing out of their mouth when somebody walks in. One breath, 5 to 13 words.
Now five stories from their life, each a different moment with different people and things in it. ${SHAPE}
Before each one, its _twist: ${TWIST}
angry: they snap, because ${spark("angry", random)}. Only someone in their trade could make this threat or this insult.
happy: they can't keep it inside, because ${spark("happy", random)}.
sad: quiet and true, no jokes, because ${spark("sad", random)}. The listener's throat should tighten.
fear: right now, close by: ${spark("fear", random)}.
whisper: they pull that person close, because ${spark("whisper", random)}.
Those are only the sparks. Turn each one into something that could only happen in this person's own trade and place.
prompt: in English, 40 to 60 words, starting "You are". Who they are, how they talk including the dialect, what makes them unforgettable, and one thing they'd never do.

Stay true to every word of the idea. ${RULES}`;
}

/** One new telling of one story, by somebody we already know. */
export const retellBrief = (l: Language, b: { idea: string; prompt: string }, k: Feeling, told: string[], random = Math.random) => `You write dialogue for Indian films, and you grew up in this character's lane. You think in their tongue from the first word.

The character: ${b.prompt}
How this person talks: ${talk(b.idea, l.id)}
Write in ${scriptOf(l)}. Spell words the way they're spoken.${l.code === "hi-IN" ? " Every sentence is in Hindi or a kind of Hindi, with Hindi verbs." : ""}

twist: ${TWIST}
story: one ${{ angry: "furious", happy: "overjoyed", sad: "sad, quiet and true", fear: "frightened", whisper: "whispered" }[k]} story from their life. ${SHAPE} What sets it off: ${spark(k, random)}. Turn that into something that could only happen in this person's own trade and place.
meaning: the same story as an English subtitle, first person, natural and just as sharp.
${told.length ? `They have already told these, so use a different event, different objects and a different ending:\n${told.map((t) => `- ${t}`).join("\n")}\n` : ""}
${RULES}`;

export const meaningBrief = (l: Language, r: Role) => `These are lines from an Indian film, spoken in ${l.name} by this character: ${r.who} The scene: ${r.scene}
For each one, write what it means as a subtitle: natural spoken English, first person, same joke, same anger, the same number of short sentences. Keep every ₹ amount in digits. Subtitles only, no notes, and no words from the original.
Then cast their face, the way a comic artist would.
air: in English, 14 to 24 words, for the painter. Start with the face shape, then hair, clothes with their colours and pattern, and the look in their eyes, then one thing from their trade that they always wear on the head, neck or chest. Only what a painter can draw, nothing about what it means.
The look_ fields say the same in fixed words. Skip the safe choice: no plain white shirts, and give them something on their head, face or neck if their trade allows it. A moustache or beard only if it suits a man like this, and headwear only if they'd really wear it there.`;

const clean = (s: unknown, most: number) => (typeof s === "string" ? s.replace(/[<>[\]{}]/g, " ").replace(/\s+/g, " ").trim().slice(0, most) : "");
export { clean };

export const LATIN = { script: /\p{Script=Latin}/u } as Language;
/** Is this mostly in the script it should be? Roman-script Hindi is read differently, and it can't be checked word by word. */
export function inScript(text: string, l: Language, least = l.id === "hinglish" ? 0.25 : 0.4): boolean {
  if (!l.script) return true;
  const letters = [...text].filter((ch) => /[\p{L}\p{M}]/u.test(ch)), own = letters.filter((ch) => l.script!.test(ch)).length;
  return letters.length > 0 && own / letters.length >= least;
}

export interface Role extends Setup { who: string; scene: string }
/** The model sometimes writes a stage direction into the line itself. */
export const tidy = (t: unknown) => clean(clean(t, 400).replace(/[\s*(]*_?delivery:[^.!?।]*[.!?।]?/gi, "").replace(/\([^)]*\)/g, " ").replace(/\\n/g, " ").replace(/[*_\u200b\ufeff]/g, "").replace(/([.!?।])\s*[\/।]+/g, "$1 ").replace(/\s*\/\s*/g, " ").replace(/^["'“”\s]+|["'“”\s,]+$/g, "").replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, (d) => String((d.charCodeAt(0) - 0x966) % 0x80 % 10)).replace(/([\d,]*\d)\s*₹/g, "₹$1"), 260);
/** What the writer is asked. Mumbai pulls it into Marathi unless the last word is Hindi. */
export const casting = (l: Language, idea: string, more = "") => `The character: ${idea}${more && `\n${more}`}${l.code === "hi-IN" ? "\nEvery line they say is in Hindi or a kind of Hindi, with Hindi verbs." : ""}`;
/** Swear words that a rowdy character reaches for. A line with one is written again. */
export const FOUL = /चूति|सु[अव]र|सूअर|শু[য়ক][োর]?র?ের বাচ্চা|শুয়োর|मादर|बहन\s?चो|बहनचो|भोस|गांड|गाण्ड|लौड|लंड|रंडी|हराम|कुत्ती|साल[ाे]\s?कुत्त|புண்ட|ஓத்த|தேவடி|లంజ|దెంగ|ಸೂಳೆ|ಬೋಳಿ|পোঁদ|খানকি|মাগি|ਭੈਣ\s?ਚੋ|ਮਾਦਰ|\b(?:fuck|shit|bitch|bastard|ass(?:hole)?\b)/iu;
/** A story that just stops gets its full stop, because the voice reads one as a place to land. */
export const ended = (t: string, l: Language) => (!t || /[.!?।…]$/u.test(t) ? t : `${t}${l.script && (l.code === "hi-IN" || l.id === "mr") ? "।" : "."}`);
/** Reads the character, or null if anything is missing. Nothing the model writes is trusted. */
export function readRole(raw: unknown, l: Language): Role | null {
  const r = raw as Record<string, unknown> | null, style = r?.style as string;
  const lines = STORIES.map(({ id }): Line => ({ kind: id, text: ended(tidy(r?.[id]), l), en: "", delivery: id }));
  // The voice has to match who's speaking, if the language has one that does.
  const sex = l.voices.filter((v) => woman(v.id) === (r?.speaker === "woman")), fits = sex.length ? sex : l.voices, voice = (fits.find((v) => v.id === r?.voice) ?? fits[0]!).id;
  const role = { who: clean(r?.who, 300), scene: clean(r?.scene, 260), name: clean(r?.name, LIMITS.name).replace(/_/g, " "), prompt: shorten(clean(r?.prompt, 1200), LIMITS.prompt), voice, style: DELIVERIES.includes(style) ? style : "plain", greeting: tidy(r?.greeting), greetingEn: "", lines };
  return role.name && inScript(role.name, LATIN) && role.prompt && role.greeting && lines.every((x) => x.text) && !FOUL.test([role.name, role.greeting, ...lines.map((x) => x.text)].join(" ")) ? role : null;
}
/** Hindi typed in Latin letters isn't a subtitle. */
export const english = (t: string) => inScript(t, LATIN) && (t.match(/\b(?:hai|tha|thi|ke|ki|ka|mein|tera|teri|mera|meri|aur|nahi|sai|kar|ko|ne)\b/gi)?.length ?? 0) < 3;
/** Adds the subtitles. A line without a usable one simply has none, because the voice matters more than the caption. */
export function withMeaning(role: Role, raw: unknown): Role {
  const r = raw as Record<string, unknown> | null, say = (id: string) => { const t = tidy(r?.[id]); return english(t) && !FOUL.test(t) ? t.replace(/^\p{L}/u, (c) => c.toUpperCase()) : ""; };
  const look = readLook(Object.fromEntries(Object.keys(LOOK).map((k) => [k, r?.[`look_${k}`]])), role.name, woman(role.voice));
  return { ...role, look, air: say("air"), greetingEn: say("greeting"), lines: role.lines.map((x) => ({ ...x, en: say(x.kind) })) };
}
/** Lines worth asking for again: in the wrong script, or too long. */
export const untidy = (t: string, l: Language, most = LIMITS.line) => !inScript(t, l) || t.length > most;
/** Mumbai street Hindi keeps sliding into Marathi, which is a separate language here. */
const MARATHI = /आहे|नाही|झाल[ाेीं]|तुझ[ाीे]|माझ[ाीे]|तुला|येत[ोय]/;
export const marathi = (r: Role, l: Language) => l.code === "hi-IN" && MARATHI.test([r.greeting, ...r.lines.map((x) => x.text)].join(" "));
/** How far a character is from what was asked. 0 is ready to perform, and the lowest of a few tries wins. */
export function rough(r: Role, l: Language): number {
  const strayed = marathi(r, l), all = [r.greeting, ...r.lines.map((x) => x.text)];
  const copied = DIALECTS.some((d) => d.like.split(/[.?!।]/).some((x) => x.trim().length > 12 && all.some((t) => t.includes(x.trim()))));
  // "He" in the description but a woman's voice means the verbs may be wrong too.
  const he = r.who.match(/\b(?:he|his|him|man|uncle|father)\b/gi)?.length ?? 0, she = r.who.match(/\b(?:she|her|hers|woman|aunty|mother|mom|landlady)\b/gi)?.length ?? 0;
  const muddled = he !== she && woman(r.voice) !== (she > he) && l.voices.some((v) => woman(v.id) === (she > he));
  const words = (t: string) => t.split(" ").length;
  return (strayed ? 6 : 0) + (copied ? 3 : 0) + (words(r.greeting) < 3 ? 3 : 0) + (muddled ? 4 : 0) + (untidy(r.greeting, l) ? 3 : 0)
    + r.lines.filter((x) => untidy(x.text, l, LIMITS.story)).length * 3 + r.lines.filter((x) => words(x.text) < 8).length * 2 + r.lines.filter((x) => !/[.!?।…].*\S+.*[.!?।…]/u.test(x.text)).length;
}
/** The last resort for something too long: stop after the last sentence that fits, or else the last whole word. */
export function shorten(t: string, most = LIMITS.line): string {
  if (t.length <= most) return t;
  const cut = t.slice(0, most + 1), end = Math.max(...[...cut.matchAll(/[.!?।…](?=\s)/gu)].map((m) => m.index + 1), 0);
  return end > most * 0.5 ? cut.slice(0, end) : cut.replace(/[\s,;:–-]*\S*$/u, "");
}
/** Reads one new telling, or null if it can't be used. */
export function readTelling(raw: unknown, l: Language, trim = false): { text: string; en: string } | null {
  const r = raw as Record<string, unknown> | null, said = ended(shorten(tidy(r?.story), LIMITS.story), l), en = tidy(r?.meaning);
  if (!trim && tidy(r?.story).length > LIMITS.story) return null; // a cut story no longer matches its subtitle
  return said.split(" ").length > 4 && inScript(said, l) && !FOUL.test(`${said} ${en}`) && !(l.code === "hi-IN" && MARATHI.test(said)) ? { text: said, en: english(en) ? en : "" } : null;
}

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
