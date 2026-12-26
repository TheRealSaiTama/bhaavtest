import type { Look, Portrait } from "./look.ts";
import type { Bhaav } from "./types.ts";
import { talk } from "./dialects.ts";
import { ended, english, FOUL, inScript, LATIN, RULES, scriptOf, shorten, tidy, type Bot, type Language, type Take } from "./studio.ts";
import faces from "../data/judges.json" with { type: "json" };

/** Five judges, played by Sarvam 105B. They read the words, the transcript and the measurements. They can't hear, and the page says so. */
export interface Judge {
  id: string; name: string; lens: string; bio: string; ink: string; on: string; look: Look; portrait?: Portrait;
  /** The feeling this judge tries to pull out. */
  wants: Bhaav;
  /** For 105B: who they are, and what they look for. */
  voice: string; eye: string; move: string;
}
const INK = "#16181a", LIGHT = "#fbfcfa";
const CAST: Omit<Judge, "portrait">[] = [
  { id: "kusum", name: "Masterni Kusum", lens: "Dialect", bio: "Retired Hindi teacher from Ballia. Hears a wrong vowel from three rooms away.", ink: "#f08c00", on: INK, wants: "angry",
    look: { age: "old", skin: "wheat", face: "long", hair: "bun", hairColor: "grey", beard: "none", headwear: "none", glasses: "square", extra: "bindi", clothes: "saree", color: "green" },
    voice: "a retired schoolteacher from Ballia who corrects everybody, even at funerals", eye: "whether the words smell of that one trade, or whether anybody at all could have said them", move: "You mark it like homework: a grudging gold star for the one word only this person would use, or a red circle around one lazy word that anybody could have said." },
  { id: "dard", name: "Ustad Dard", lens: "Emotional punch", bio: "Ghazal singer. Has cried at every wedding he's been paid to sing at.", ink: "#54709e", on: LIGHT, wants: "sad",
    look: { age: "old", skin: "wheat", face: "round", hair: "wavy", hairColor: "grey", beard: "moustache", headwear: "none", glasses: "none", extra: "none", clothes: "shawl", color: "plum" },
    voice: "a dramatic ghazal singer who is always one line away from tears", eye: "whether it lands in the chest, or only says that it's sad", move: "You overreact beautifully: you sigh, clutch your shawl and turn their line into heartbreak, or you're insulted by how dry it left you." },
  { id: "shinde", name: "Havaldar Shinde", lens: "Realism", bio: "Thirty years of listening to excuses at the same police chowki.", ink: "#d3a800", on: INK, wants: "fear",
    look: { age: "adult", skin: "brown", face: "square", hair: "short", hairColor: "black", beard: "handlebar", headwear: "cap", glasses: "none", extra: "whistle", clothes: "uniform", color: "mustard" },
    voice: "a tired constable who has heard every lie in Maharashtra and trusts nobody", eye: "whether a real person in that spot would say this, with real details, or whether it sounds made up", move: "You cross-examine: pounce on the one detail that proves they were there, or the one that proves they weren't." },
  { id: "taar", name: "DJ Taar", lens: "Delivery", bio: "Sound engineer. Trusts the meter, never the tears.", ink: "#0c7455", on: LIGHT, wants: "whisper",
    look: { age: "young", skin: "deep", face: "round", hair: "curly", hairColor: "henna", beard: "stubble", headwear: "none", glasses: "none", extra: "headphones", clothes: "jacket", color: "blue" },
    voice: "a deadpan sound engineer who talks in decibels and semitones", eye: "the measurements only: pitch movement, pace and loudness, and whether they fit the feeling that was asked for", move: "You read out one meter reading exactly as it's given and turn it into a dry joke about their performance." },
  { id: "googly", name: "Nani Googly", lens: "Curveball", bio: "Somebody's grandmother. Asks what nobody sane would ask.", ink: "#d43a08", on: LIGHT, wants: "happy",
    look: { age: "old", skin: "light", face: "round", hair: "bun", hairColor: "white", beard: "none", headwear: "none", glasses: "round", extra: "nose ring", clothes: "saree", color: "red" },
    voice: "a wicked grandmother who asks absurd things with a completely straight face", eye: "whether they stayed in character when the question made no sense, and whether it was funny", move: "You blurt out an outrageous offer, threat or piece of family gossip because of what they said." },
];
export const JUDGES: Judge[] = CAST.map((j) => ({ ...j, ...((faces as Record<string, object>)[j.id] as { portrait?: Portrait } | undefined) }));

export interface Turn {
  run: number; question: string; reply: string; en: string; take: Take | null;
  reaction: string;
  /** Out of 10. */
  feeling: number; belief: number;
}
export interface Panel { run: number; questions: string[]; turns: (Turn | null)[]; closing: string }
export interface Evidence { heard: string; words: "right" | "wrong" | "unsure" | null; semitones: number | null; pace: number; swing: number }

/** Puts a saved run back together. Turns left over from an earlier run don't count. */
export function readPanel(rows: Record<string, unknown>): Panel | null {
  const top = rows.panel as { run?: number; questions?: string[]; closing?: string } | undefined;
  if (!top?.run || top.questions?.length !== JUDGES.length) return null;
  const turns = JUDGES.map((_, i) => { const t = rows[`judge-${i}`] as (Take & { turn?: Omit<Turn, "take"> }) | undefined; if (!t?.turn || t.turn.run !== top.run) return null; const { turn, ...take } = t; return { ...turn, take: take.key ? take : null }; });
  return { run: top.run, questions: top.questions, turns, closing: top.closing ?? "" };
}
export interface Finished extends Panel { turns: Turn[] }
export const finished = (p: Panel | null): p is Finished => Boolean(p && p.turns.every(Boolean));

/* ---- What 105B is asked ---- */
const text = { type: "string" }, whole = { type: "integer", minimum: 1, maximum: 10 };
const object = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const MOMENTS = ["one", "two", "three", "four", "five"];
export const QUESTIONS_SCHEMA = object(Object.fromEntries(MOMENTS.flatMap((k) => [[k, text], [`${k}_order`, text]])));
export const REPLY_SCHEMA = object({ reply: text, meaning: text });
export const REACTION_SCHEMA = object({ reaction: text, feeling: whole, belief: whole });
export const CLOSING_SCHEMA = object({ closing: text });

const PUSH: Record<Bhaav, string> = { angry: "lose their temper: somebody has insulted or ruined what they're proudest of", sad: "hurt: somebody or something they loved is gone, and one small object proves it", fear: "properly scared: something impossible is happening right behind them", whisper: "whisper: they've seen something, and the wrong person is standing two steps away", happy: "burst with joy, for a reason that is completely absurd", confused: "baffled", plain: "calm" };
export const questionsBrief = (b: Pick<Bot, "name" | "idea" | "prompt" | "scene">) => `You write improv challenges for an audition show. The actor has to stay in character as this person:
${b.name}. ${b.idea}. ${b.prompt}

Write five moments from this person's own life that force them to react out loud. Each has to make them:
${CAST.map((j, i) => `${MOMENTS[i]}: ${PUSH[j.wants]}.`).join("\n")}

For each one:
the moment: 10 to 18 words, one sentence, spoken to them as "you" or "your". What has just happened, as a fact, with a named person or one particular object from their trade and place. Vivid and a little ridiculous. Never name the feeling, and never mention a judge, a show or an actor.
_order: 3 to 7 words. A short command that says who to talk to, right now.
Five moments with five different people and five different objects. Plain spoken Indian English in Latin letters. Good for all ages: no swearing, no gods, temples or prayers, no caste, politics or police cases, nothing gross, no blood and no bodies, real people or brands, and nothing about anyone's looks.`;

export const replyBrief = (l: Language, b: Pick<Bot, "idea" | "prompt">, wants: Bhaav) => `You are this person, and you never step out of it: ${b.prompt}
How you talk: ${talk(b.idea, l.id)}
Write in ${scriptOf(l)}. Spell words the way they're spoken.${l.code === "hi-IN" ? " Every sentence is in Hindi or a kind of Hindi, with Hindi verbs." : ""}

A judge has just thrown a situation at you. It is really happening. React out loud, ${{ angry: "furious", sad: "hurt, quiet and true", fear: "scared", whisper: "in an urgent whisper", happy: "bursting with joy", confused: "baffled", plain: "calmly" }[wants]}.
reply: what you say to the person or thing in front of you, the second it happens. One or two short sentences, 8 to 15 words and never more than 110 letters in all, with one detail only you would know and full stops or exclamation marks where you'd breathe. The feeling has to be impossible to miss. React to exactly what happened, with the people and things in it, and not with your usual favourite words. Never explain yourself, and never mention a judge or a test.
meaning: what the reply means, as a natural English subtitle in real English words.
${RULES}`;

export const reactionBrief = (j: Judge) => `You are ${j.name}, ${j.voice}, a judge on an audition show. You judge one thing: ${j.eye}.
You only have the written words${j.wants === "whisper" ? " and the meter readings" : ""}, so never say that you heard a tone, a voice or an accent.
reaction: what you blurt out to the actor, 7 to 18 words, spoken English with at most one Hindi word. In Latin letters, except a word you quote from their answer, which you copy exactly. ${j.move} You're talking straight to the actor, in one natural sentence that doesn't begin or end with "you". A roast or real praise, never a summary. Never say which language or dialect it is, never correct a fact about their town. Never write about spelling${j.wants === "whisper" ? ", and write numbers only as digits" : " or numbers"}. No swearing, and nothing about anyone's looks, religion or caste.
feeling: 1 to 10, how strongly the feeling comes through.
belief: 1 to 10, how much only this person could have said it.
Use the whole scale. 4 misses the feeling, 5 is forgettable, 6 is decent, 7 is good, 8 makes you clap, and 9 happens once a season. The two marks are often different.`;
export const reactionFacts = (b: Pick<Bot, "name" | "idea">, j: Judge, question: string, reply: string, en: string, e: Evidence) => `Character: ${b.name}, ${b.idea}
You said: ${question}
They had to be: ${{ angry: "furious", sad: "hurt", fear: "scared", whisper: "whispering", happy: "overjoyed", confused: "baffled", plain: "calm" }[j.wants]}
They answered: ${reply}
Which means: ${en}${j.id === "kusum" && e.words ? `\nWord check: ${{ right: "every word came through clearly", wrong: "some words got swallowed", unsure: "most words came through" }[e.words]}` : ""}${j.wants === "whisper" ? `\nMeter: ${measured(e).join(", ")}` : ""}`;
const measured = (e: Evidence) => [`${e.pace} words a second`, e.semitones === null ? "no steady note, all breath" : `pitch moves ${e.semitones} semitones`, `loudness swings ${e.swing} dB`];
export const closingBrief = `You speak for the panel at the end of an audition. You get what the actor was told and what they answered. Write closing: one or two witty spoken English sentences, 16 to 28 words, said to the actor by name. Praise one exact thing they said, and tease one exact thing they said. Never name a judge, no scores, no numbers, no swearing.`;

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
/** Judges like to invent things. A reaction is thrown away if it has a number we didn't measure, or quotes a word nobody said. */
export function usable(raw: unknown, e: Evidence, reply = ""): string | null {
  const said = shorten(tidy(raw), 150), known = new Set(measured(e).join(" ").match(/\d+(?:\.\d+)?/g) ?? []);
  return said.split(" ").length > 3 && inScript(said, LATIN, 0.6) && (said.match(/[\u0900-\u0d7f]+/g) ?? []).every((w) => reply.includes(w)) && !FOUL.test(said) && (said.match(/\d+(?:\.\d+)?/g) ?? []).every((n) => known.has(n)) && !/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|\w+teen|\w+ty|hundred)\b[\w\s.-]{0,24}\b(?:decibels?|db|semitones?|words? (?:a|per) second)\b/i.test(said) ? said : null;
}
export function readReaction(raw: unknown, j: Judge, e: Evidence, reply = ""): Pick<Turn, "reaction" | "feeling" | "belief"> {
  const r = raw as Record<string, unknown> | null, most = ceiling(j.wants, e), said = usable(r?.reaction, e, reply);
  return { reaction: said ?? { kusum: "Sit down. I'm still correcting it in my head.", dard: "Give me a minute. Somebody hold my shawl.", shinde: "I'm writing that down. Don't leave town.", taar: `${measured(e)[0]!.replace(/^./, (c) => c.toUpperCase())}. The meter has spoken.`, googly: "Arre, come here, let me look at you properly." }[j.id]!, feeling: mark(r?.feeling, most.feeling), belief: mark(r?.belief, most.belief) };
}
const stop = (t: string) => (/[.!?…]$/u.test(t) ? t : `${t}.`);
export function readQuestions(raw: unknown): string[] | null {
  const r = raw as Record<string, unknown> | null, all = MOMENTS.map((k) => { const what = tidy(r?.[k]), order = tidy(r?.[`${k}_order`]); return what && order ? shorten(`${stop(what)} ${stop(order)}`.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), 200) : ""; });
  return all.every((q) => q.split(" ").length > 6 && !/[\u0900-\u0d7f]/.test(q) && !FOUL.test(q)) ? all : null;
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
