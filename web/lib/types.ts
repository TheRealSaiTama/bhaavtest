export type Track = "hi" | "hinglish" | "en" | "bn" | "gu" | "kn" | "ml" | "mr" | "od" | "pa" | "ta" | "te";
export type Model = "latest" | "flash" | "v3" | "human";

/** `guest` means the latest model has no voice for it yet, so its Hindi voice reads the line. */
export const TRACKS: { id: Track; name: string; guest?: boolean }[] = [
  { id: "hi", name: "Hindi" },
  { id: "hinglish", name: "Hinglish" },
  { id: "en", name: "English" },
  { id: "bn", name: "Bengali" },
  { id: "gu", name: "Gujarati" },
  { id: "kn", name: "Kannada" },
  { id: "ml", name: "Malayalam", guest: true },
  { id: "mr", name: "Marathi" },
  { id: "od", name: "Odia", guest: true },
  { id: "pa", name: "Punjabi" },
  { id: "ta", name: "Tamil" },
  { id: "te", name: "Telugu" },
];

/** What a round uses until someone picks their own languages. */
export const USUAL: Track[] = ["hi", "hinglish", "en"];

/**
 * The answers a listener can give, in keyboard order, each with its own ink.
 * Red for anger, dove grey-blue for sorrow, black for fear and yellow for wonder follow the
 * Natyashastra, the old text on performance that the word bhaav comes from.
 */
export const BHAAV = [
  { id: "happy", en: "Happy", hi: "खुश", ink: "#f08c00", text: "#16181a" },
  { id: "sad", en: "Sad", hi: "उदास", ink: "#54709e", text: "#fbfcfa" },
  { id: "angry", en: "Angry", hi: "गुस्सा", ink: "#d43a08", text: "#fbfcfa" },
  { id: "fear", en: "Scared", hi: "डरा हुआ", ink: "#16181a", text: "#fbfcfa" },
  { id: "confused", en: "Confused", hi: "उलझन", ink: "#c7a600", text: "#16181a" },
  { id: "whisper", en: "Whisper", hi: "फुसफुसाहट", ink: "#0c7455", text: "#fbfcfa" },
  { id: "plain", en: "Plain", hi: "सादा", ink: "#858c89", text: "#16181a" },
] as const;

export const bhaav = (id: string) => BHAAV.find((b) => b.id === id) ?? BHAAV[6];

export type Bhaav = (typeof BHAAV)[number]["id"];

export const bhaavName = (id: string) => BHAAV.find((b) => b.id === id)?.en ?? id;

/** "to sound angry", "to whisper", "to say it plainly" */
export const toDo = (id: string) =>
  id === "whisper" ? "to whisper" : id === "plain" ? "to say it plainly" : `to sound ${bhaavName(id).toLowerCase()}`;

export interface Clip {
  id: string;
  suite: string;
  line: string;
  track: Track;
  lang: string;
  model: Model;
  model_label: string;
  voice: string;
  take: number;
  delivery: string;
  expect: string[];
  text: string;
  words: string;
  audio: string;
  duration: number;
  lufs: number | null;
  silent: boolean;
  level: number | null;
  scene: string | null;
}

/** What the browser gets before answering. It never says what the answer is. */
export interface Question {
  q: string;
  kind: "guess" | "who" | "sold";
  clips: string[];
  /** Only for "sold". By then the words and the feeling aren't a secret. */
  scene?: { who: string; idea: string; text: string; lang: string; en: string; delivery: string };
}

export interface Reveal {
  saved: boolean;
  check: boolean;
  correct: boolean;
  /** guess: the intended delivery. who: the human clip. */
  truth: string;
  delivery: string;
  words: string;
  lang: string;
  model: string;
  /** Did Saaras write down every word? Null when the clip hasn't been checked. */
  wordsRight: boolean | null;
  /** Attentive listeners per answer, this one included. Null when votes aren't being saved. */
  tally: Record<string, number> | null;
}

/** One clip on the Crash Lab bench. Everything here is safe to show. */
export interface Channel {
  key: string;
  take: number;
  lufs: number | null;
  duration: number;
}

export interface LabLine {
  id: string;
  suite: string;
  track: Track;
  lang: string;
  words: string;
  delivery: string;
  expect: string[];
  level: number | null;
  scene: string | null;
  /** The text as sent, tags included. */
  sent: string;
  plain: Channel[];
  directed: Channel[];
  human: Channel[];
}
