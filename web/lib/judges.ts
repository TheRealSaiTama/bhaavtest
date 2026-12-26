import { BENCHES, type Judge, type Lens } from "./bench.ts";
import type { Bhaav } from "./types.ts";
import { talk } from "./dialects.ts";
import { ended, english, FOUL, language, LATIN, inScript, scriptOf, shorten, strays, tidy, type Bot, type Language, type Take } from "./studio.ts";

/** The judges read the words, the transcript and the measurements. They can't hear, and the page says so. */
export interface Turn {
  run: number;
  /** What the judge throws at them, in the judge's own tongue. */
  ask: string; askEn: string; askTake: Take | null;
  reply: string; en: string; take: Take | null;
  reaction: string; reactionEn: string; reactTake: Take | null;
  /** Out of 10. */
  feeling: number; belief: number;
}
export interface Panel { run: number; moments: string[]; turns: (Turn | null)[]; closing: string; closingEn: string; closeTake: Take | null }
export interface Evidence { heard: string; words: "right" | "wrong" | "unsure" | null; semitones: number | null; pace: number; swing: number }

/** Puts one bench's saved run back together. Turns left over from an earlier run don't count. */
export function readPanel(rows: Record<string, unknown>, bench: number): Panel | null {
  const top = rows[`panel-${bench}`] as Partial<Panel> | undefined, judges = BENCHES[bench]!.judges;
  if (!top?.run || top.moments?.length !== judges.length) return null;
  const turns = judges.map((_, i) => { const t = rows[`judge-${bench}-${i}`] as (Take & { turn?: Omit<Turn, "take"> }) | undefined; if (!t?.turn || t.turn.run !== top.run) return null; const { turn, ...take } = t; return { ...turn, take: take.key ? take : null }; });
  return { run: top.run, moments: top.moments, turns, closing: top.closing ?? "", closingEn: top.closingEn ?? "", closeTake: top.closeTake ?? null };
}
export const readPanels = (rows: Record<string, unknown>) => BENCHES.map((_, b) => readPanel(rows, b));
export interface Finished extends Panel { turns: Turn[] }
export const finished = (p: Panel | null | undefined): p is Finished => Boolean(p && p.turns.every(Boolean));

/* ---- What 105B is asked ---- */
const text = { type: "string" }, whole = { type: "integer", minimum: 1, maximum: 10 };
const object = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const MOMENTS = ["one", "two", "three", "four", "five"];
/** A judge's line is thought out in English first and put into their own tongue by a second call. Asked for both at once, the two drift apart. */
export const MOMENTS_SCHEMA = object(Object.fromEntries(MOMENTS.flatMap((k) => [[k, text], [`${k}_order`, text]])));
export const ASK_SCHEMA = object({ line: text });
export const REPLY_SCHEMA = object({ reply: text, meaning: text });
export const REACTION_SCHEMA = object({ line: text, feeling: whole, belief: whole });
export const CLOSING_SCHEMA = object({ line: text });
export const TONGUE_SCHEMA = object({ say: text });

const PUSH: Record<Bhaav, string> = { angry: "lose their temper: somebody has insulted or ruined what they're proudest of", sad: "hurt: somebody or something they loved is gone, and one small object proves it", fear: "properly scared: something impossible is happening right behind them", whisper: "whisper: they've seen something, and the wrong person is standing two steps away", happy: "burst with joy, for a reason that is completely absurd", confused: "baffled", plain: "calm" };
const ORDER: Record<Bhaav, string> = { angry: "Shout at", sad: "Talk to", fear: "Shout at", whisper: "Whisper to", happy: "Congratulate", confused: "Ask", plain: "Talk to" };
/** Five moments out of one character's life, written together so that no two are alike. `past` is what other benches have already used. */
export const momentsBrief = (b: Pick<Bot, "name" | "idea" | "prompt" | "scene">, judges: Judge[], past: string[] = []) => `You write improv challenges for an audition show. The actor has to stay in character as this person:
${b.name}. ${b.idea}. ${b.prompt}

Write five moments from this person's own life that force them to react out loud. Each has to make them:
${judges.map((j, i) => `${MOMENTS[i]}: ${PUSH[j.wants]}.`).join("\n")}

For each one:
the moment: 10 to 18 words, one sentence, always spoken to them as "you" and "your", never with their name. What has just happened, as a plain fact that ends in a full stop, with a named person or one particular object from their trade and place. Take one ordinary thing from their day and let exactly one thing be wrong with it, so anybody would see the picture at once. There is no "I" or "my" in it. Stop there: how they react is up to them. Never name the feeling, and never mention a judge, a show or an actor.
_order: 3 to 6 words, a command that names who or what in that moment to talk to, and starts with these words: ${judges.map((j, i) => `${MOMENTS[i]}_order "${ORDER[j.wants]}"`).join(", ")}.
Five moments with five different people and five different objects. Nobody has died. Plain spoken Indian English in Latin letters. Good for all ages: no swearing, no gods, temples or prayers, no caste, politics or police cases, nothing gross, no blood and no bodies, no real people or brands, and nothing about anyone's looks.${past.length ? `\nOther judges have already used these, so nothing like them, and none of their people or objects:\n${past.map((p) => `- ${p}`).join("\n")}` : ""}`;

const EYE: Record<Lens, string> = {
  Dialect: "whether the words smell of that one trade and place, or whether anybody at all could have said them",
  "Emotional punch": "whether it lands in the chest, or only says what it feels",
  Realism: "whether a real person in that spot would say this, with real details, or whether it sounds made up",
  Delivery: "the measurements only: pitch movement, pace and loudness, and whether they fit the feeling that was asked for",
  Curveball: "whether they stayed in character when it made no sense, and whether it was funny",
};
const CLEAN = "Good for all ages: no swearing, no gods, temples or prayers, nothing gross, nobody getting hurt, and nothing about anyone's looks, religion or caste, about women and girls, or about people from some other place.";
/** Who a judge is, for the English half. */
const who = (j: Judge) => `You are ${j.name}, from ${j.town} in ${j.state}: ${j.voice}. You are a judge on an audition show.`;
/** Puts a finished English line into the judge's own tongue. */
export const tongueBrief = (j: Judge) => { const l = language(j.lang)!; return `You turn film dialogue into the ${l.name} people really speak in ${j.town}, ${j.state}. You grew up there.
How they talk: ${talk(j.town, j.lang, true)}
Write in ${scriptOf(l)}. Spell words the way they're spoken.${l.code === "hi-IN" ? " Every sentence is in Hindi or a kind of Hindi, with Hindi verbs." : ""}

You get one line in English, said out loud to somebody by ${j.name}, ${j.voice}.
say: that line and nothing more, the way it would really be said there. The same people, the same things, and who did what to whom stays the same. "You" and "your" always mean the person listening, never the one speaking. Don't add a word that isn't in the English, except one small call at the start if it fits. Don't translate word for word: a sentence that sounds odd at home is wrong. Numbers stay as digits. It has to be a ${l.name} sentence, never English spelled out in ${scriptOf(l)}, but common English words that people really say are fine.`; };

export const askBrief = (j: Judge, b: Pick<Bot, "name" | "idea">) => `${who(j)}
In front of you sits ${b.name}, ${b.idea}. You get one moment that has just happened to ${b.name}, and you're the one who breaks the news.
line: that same news in your own temper, in plain spoken English. 12 to 20 words in one or two short sentences, never more than 120 letters. Use only what the moment says: the same people, the same things, the same trouble, and nothing else has happened. End with the very order the moment ends with. "You" is always ${b.name}, but don't say their name and don't call them names. Use only English words.
${CLEAN}`;

export const replyBrief = (l: Language, b: Pick<Bot, "idea" | "prompt">, wants: Bhaav) => `You are this person, and you never step out of it: ${b.prompt}
How you talk: ${talk(b.idea, l.id, true)}
Write in ${scriptOf(l)}. Spell words the way they're spoken.${l.code === "hi-IN" ? " Every sentence is in Hindi or a kind of Hindi, with Hindi verbs." : ""}

Somebody has just thrown a situation at you. It is really happening. React out loud, ${{ angry: "furious", sad: "hurt, quiet and true", fear: "scared", whisper: "in an urgent whisper", happy: "bursting with joy", confused: "baffled", plain: "calmly" }[wants]}.
reply: what you say to that person or thing, the second it happens. It has to make sense to somebody who only heard the news. One or two short sentences, 8 to 15 words and never more than 110 letters in all, with one true little detail from your work or your home and full stops or exclamation marks where you'd breathe. The feeling has to be impossible to miss. React to exactly what happened, with the people and things in it, and answer it straight. Nobody gets hurt or threatened. Never explain yourself, and never mention a judge or a test.
meaning: what the reply means, as a natural English subtitle in real English words.
${CLEAN} No OTP, PIN, password or card number.`;

export const reactionBrief = (j: Judge) => `${who(j)}
You judge one thing: ${EYE[j.lens]}.
You only have the written words${j.lens === "Delivery" ? " and the meter readings" : ""}, so never say that you heard a tone, a voice or an accent.
line: what you blurt out to the actor, in plain spoken English. One natural sentence of 7 to 16 words, never more than 110 letters. ${j.move} A roast or real praise, never a summary, and always about one exact thing in their answer that you can point at. It has to make sense, and be funny, to somebody who has just heard that answer. Never say which language it is and never write about spelling.${j.lens === "Delivery" ? " Write numbers only as digits." : " No numbers from any meter."} Use only English words.
feeling: 1 to 10, how strongly the feeling comes through.
belief: 1 to 10, how much only this person could have said it.
Use the whole scale. 4 misses the feeling, 5 is forgettable, 6 is decent, 7 is good, 8 makes you clap, and 9 happens once a season. The two marks are often different.
${CLEAN}`;
export const reactionFacts = (b: Pick<Bot, "name" | "idea">, j: Judge, ask: string, reply: string, en: string, e: Evidence) => `Character: ${b.name}, ${b.idea}
You said: ${ask}
They had to be: ${{ angry: "furious", sad: "hurt", fear: "scared", whisper: "whispering", happy: "overjoyed", confused: "baffled", plain: "calm" }[j.wants]}
They answered: ${reply}
Which means: ${en}${j.lens === "Dialect" && e.words ? `\nWord check: ${{ right: "every word came through clearly", wrong: "some words got swallowed", unsure: "most words came through" }[e.words]}` : ""}${j.lens === "Delivery" ? `\nMeter: ${measured(e).join(", ")}` : ""}`;
const measured = (e: Evidence) => [`${e.pace} words a second`, e.semitones === null ? "no steady note, all breath" : `pitch moves ${e.semitones} semitones`, `loudness swings ${e.swing} dB`];
export const closingBrief = (j: Judge) => `${who(j)}
You are the head judge, speaking for all five at the end of an audition. You get what the actor was told and what they answered.
line: what you say, in plain spoken English. One or two short sentences, 12 to 22 words and never more than 150 letters, said straight to the actor, without their name. Praise one exact thing they said and tease another exact thing they said, both picked from their own answers. No scores, no numbers, and never name another judge.
${CLEAN}`;

/* ---- Marks ---- */
/** 105B is a generous judge, so what was measured puts a ceiling on what it can give. */
export function ceiling(wants: Bhaav, e: Evidence): { feeling: number; belief: number } {
  let feeling = 10, belief = 10;
  if (e.words === "wrong") belief = 5; else if (e.words === "unsure") belief = 8;
  const flat = e.semitones !== null && e.semitones < 4;
  if ((wants === "angry" || wants === "happy" || wants === "fear") && flat) feeling = 6;
  if (wants === "sad" && e.pace > 4.2) feeling = 7;
  if (wants === "whisper" && e.semitones !== null && e.semitones > 9) feeling = 7;
  return { feeling, belief };
}
const mark = (n: unknown, most: number) => Math.min(most, Math.max(1, Math.round(typeof n === "number" && Number.isFinite(n) ? n : 5)));
const SPELLED = /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|\w+teen|\w+ty|hundred)\b[\w\s.-]{0,24}\b(?:decibels?|db|semitones?|words? (?:a|per) second)\b/i;
/** The English half of a judge's line, or null if it can't be used. */
export function readThought(raw: unknown, most: number, e?: Evidence): string | null {
  const en = ended(tidy((raw as { line?: unknown } | null)?.line), language("en")!), known = new Set((e ? measured(e).join(" ") : "").match(/\d+(?:\.\d+)?/g) ?? []);
  if (en.length > most || en.split(" ").length < 4 || !english(en) || FOUL.test(en) || SPELLED.test(en)) return null;
  return e && (en.match(/\d+(?:\.\d+)?/g) ?? []).some((n) => !known.has(n)) ? null : en;
}
const stems = (t: string) => new Set((t.toLowerCase().match(/[a-z]{4,}/g) ?? []).map((w) => w.slice(0, 5)));
/** Is this still the moment they were given? Judges get carried away and break other news instead. */
export const sameNews = (moment: string, line: string) => { const said = stems(line), all = [...stems(moment)]; return all.filter((w) => said.has(w)).length >= Math.min(5, Math.ceil(all.length * 0.4)); };
/** Something a judge said, or null if it can't be used. Judges like to invent things, so it's thrown away if it has a number we didn't measure, or a word in some third script that nobody said. */
export function readLine(said: unknown, meaning: unknown, l: Language, most: number, reply = "", e?: Evidence): { say: string; en: string } | null {
  const long = tidy(said), say = ended(long, l), en = tidy(meaning), known = new Set((e ? measured(e).join(" ") : "").match(/\d+(?:\.\d+)?/g) ?? []);
  if (long.length > most || say.split(" ").length < 3 || !inScript(say, l) || !english(en) || en.split(" ").length < 3 || FOUL.test(`${say} ${en}`)) return null;
  if ((en.match(/\d+(?:\.\d+)?/g) ?? []).some((n) => !say.includes(n))) return null;
  if (say.split(" ").some((w) => strays(w, l) && !reply.includes(w.replace(/[^\p{L}\p{M}]/gu, "")))) return null;
  if (e && (`${say} ${en}`.match(/\d+(?:\.\d+)?/g) ?? []).some((n) => !known.has(n)) || SPELLED.test(en)) return null;
  return { say, en };
}
export interface Reaction { reaction: string; reactionEn: string; feeling: number; belief: number }
export const readReact = (raw: unknown, j: Judge, e: Evidence, reply: string) => { const r = raw as Record<string, unknown> | null; return readLine(r?.say, r?.line, language(j.lang)!, 150, reply, e); };
export function readReaction(raw: unknown, j: Judge, e: Evidence, reply = ""): Reaction {
  const r = raw as Record<string, unknown> | null, most = ceiling(j.wants, e), said = readReact(raw, j, e, reply) ?? j.stock;
  return { reaction: said.say, reactionEn: said.en, feeling: mark(r?.feeling, most.feeling), belief: mark(r?.belief, most.belief) };
}
/** Voices read "18 dB" better when it's a word. */
export const aloud = (t: string) => t.replace(/(\d+(?:\.\d+)?)\s*dB\b/gi, "$1 decibel");
/** Pleased judges sound pleased, except the ones who live for sorrow. */
export const mood = (j: Judge, t: Pick<Turn, "feeling" | "belief">): Bhaav => (j.tone !== "sad" && approves(t) ? "happy" : j.tone);
const stop = (t: string) => (/[.!?…]$/u.test(t) ? t : `${t}.`);
export function readMoments(raw: unknown): string[] | null {
  const r = raw as Record<string, unknown> | null, all = MOMENTS.map((k) => { const what = tidy(r?.[k]).replace(/,? so (?:you|you're|you are)\b[^.!?]*:?\W*$/i, "").replace(/[:;,\s]+$/, ""), order = tidy(r?.[`${k}_order`]); return what && order ? shorten(`${stop(what)} ${stop(order)}`.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), 200) : ""; });
  return all.every((q) => q.split(" ").length > 6 && !/[\u0900-\u0d7f]|\b(?:my|mine|I)\b/.test(q) && !FOUL.test(q)) ? all : null;
}
export function readReply(raw: unknown, l: Language, trim = false): { reply: string; en: string } | null {
  const r = raw as Record<string, unknown> | null, reply = ended(shorten(tidy(r?.reply), 140), l), en = tidy(r?.meaning);
  if (!trim && tidy(r?.reply).length > 140) return null;
  return reply.split(" ").length > 1 && inScript(reply, l) && !FOUL.test(`${reply} ${en}`) ? { reply, en: english(en) ? en : "" } : null;
}

export interface Ruling { feeling: number; belief: number; total: number; yes: number; word: string }
/** The panel's verdict is plain arithmetic, so anyone can check it. */
export function ruling(turns: Pick<Turn, "feeling" | "belief">[]): Ruling {
  const mean = (f: (t: Pick<Turn, "feeling" | "belief">) => number) => Math.round((turns.reduce((s, t) => s + f(t), 0) / Math.max(1, turns.length)) * 10) / 10;
  const feeling = mean((t) => t.feeling), belief = mean((t) => t.belief), yes = turns.filter(approves).length;
  return { feeling, belief, total: Math.round(turns.reduce((s, t) => s + t.feeling + t.belief, 0) / Math.max(1, turns.length) * 5), yes, word: yes >= 4 ? "Cast them" : yes === 3 ? "Call them back" : "Not this time" };
}
export const approves = (t: Pick<Turn, "feeling" | "belief">) => t.feeling + t.belief >= 14;
