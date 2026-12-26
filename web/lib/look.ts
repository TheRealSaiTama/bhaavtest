import type { Bhaav } from "./types.ts";

/** Paintings of one face: at rest, mid-word with the eyes shut, and mid-word in each feeling. The site cuts them up and moves the parts. */
export type Portrait = { rest: string; talk: string } & Partial<Record<Bhaav, string>>;
/** Ready-made faces are plain files. */
export const faceUrl = (key: string) => (key.startsWith("/") ? key : `/api/face/${key}`);

/** What a character looks like, picked from parts the site can draw and move. Sarvam 105B casts it along with the character. */
export const LOOK = {
  age: ["young", "adult", "old"],
  skin: ["light", "wheat", "tan", "brown", "deep"],
  face: ["round", "long", "square"],
  hair: ["bald", "short", "curly", "long", "bun", "braid", "spiky", "wavy"],
  hairColor: ["black", "brown", "henna", "grey", "white"],
  beard: ["none", "stubble", "moustache", "handlebar", "goatee", "full"],
  headwear: ["none", "turban", "topi", "cap", "gamcha", "dupatta"],
  glasses: ["none", "round", "square", "shades"],
  extra: ["none", "headphones", "earrings", "nose ring", "bindi", "whistle", "garland", "mic"],
  clothes: ["kurta", "shirt", "tracksuit", "saree", "uniform", "vest", "shawl", "jacket"],
  color: ["red", "orange", "mustard", "green", "blue", "plum", "white"],
} as const;
export type Look = { -readonly [K in keyof typeof LOOK]: (typeof LOOK)[K][number] };

export const SKIN = { light: ["#f3cfa8", "#dca97c"], wheat: ["#e6b283", "#c98d5c"], tan: ["#cf935f", "#ab6f41"], brown: ["#a9693f", "#844c2a"], deep: ["#7c4a2e", "#5a321d"] } as const;
export const HAIR = { black: ["#24211f", "#3d3733"], brown: ["#4b3023", "#6a4735"], henna: ["#8f3a17", "#b4542b"], grey: ["#8d9490", "#b3b9b5"], white: ["#dfe3df", "#f6f7f5"] } as const;
export const CLOTH = { red: ["#c23410", "#8f230a"], orange: ["#f08c00", "#b86a00"], mustard: ["#d3a800", "#9c7c00"], green: ["#0c7455", "#07503a"], blue: ["#3f5f92", "#2c4469"], plum: ["#6d2f55", "#4a1e39"], white: ["#eef0ed", "#c3c8c4"] } as const;

const pick = <T extends string>(from: readonly T[], v: unknown, n: number): T => (from.includes(v as T) ? (v as T) : from[n % from.length]!);
function hash(s: string) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619); return h >>> 0; }

/** Reads a look and fills every gap from the character's name, so the same name always gets the same face. */
export function readLook(raw: unknown, name: string, woman: boolean): Look {
  const r = (raw ?? {}) as Record<string, unknown>, h = hash(name), at = (k: number) => (h >>> (k * 3)) & 1023;
  const look = Object.fromEntries((Object.keys(LOOK) as (keyof typeof LOOK)[]).map((k, i) => [k, pick(LOOK[k] as readonly string[], r[k], at(i))])) as unknown as Look;
  if (!(LOOK.beard as readonly unknown[]).includes(r.beard)) look.beard = woman ? "none" : pick(["moustache", "stubble", "handlebar", "none"], null, at(5));
  if (!(LOOK.hair as readonly unknown[]).includes(r.hair)) look.hair = woman ? pick(["bun", "braid", "long"], null, at(3)) : pick(["short", "wavy", "curly"], null, at(3));
  if (!(LOOK.headwear as readonly unknown[]).includes(r.headwear)) look.headwear = "none";
  if (!(LOOK.glasses as readonly unknown[]).includes(r.glasses)) look.glasses = "none";
  if (!(LOOK.extra as readonly unknown[]).includes(r.extra)) look.extra = woman ? "earrings" : "none";
  if (!(LOOK.hairColor as readonly unknown[]).includes(r.hairColor)) look.hairColor = "black";
  if (woman) look.beard = "none";
  return look;
}

/** Where each feeling pulls a face when nobody is speaking. Speech is added on top. Brows: up is negative. */
export interface Pose { inner: number; outer: number; lid: number; pupil: number; corner: number; wide: number; tilt: number; drop: number; look: [number, number] }
export const POSE: Record<Bhaav, Pose> = {
  happy: { inner: -7, outer: -5, lid: 0.86, pupil: 1.05, corner: -15, wide: 1.18, tilt: -4, drop: -4, look: [0, 0] },
  sad: { inner: -15, outer: 7, lid: 0.6, pupil: 1, corner: 13, wide: 0.86, tilt: 5, drop: 9, look: [0, 5] },
  angry: { inner: 15, outer: -11, lid: 0.7, pupil: 0.8, corner: 8, wide: 1.12, tilt: -2, drop: 5, look: [0, -1] },
  fear: { inner: -17, outer: -7, lid: 1.18, pupil: 0.55, corner: 6, wide: 0.8, tilt: 3, drop: -5, look: [0, 0] },
  confused: { inner: -3, outer: -15, lid: 0.9, pupil: 0.95, corner: 4, wide: 0.84, tilt: 8, drop: 0, look: [6, -5] },
  whisper: { inner: -3, outer: 2, lid: 0.62, pupil: 0.95, corner: -1, wide: 0.66, tilt: -7, drop: 6, look: [9, 1] },
  plain: { inner: 0, outer: 0, lid: 0.95, pupil: 1, corner: -2, wide: 1, tilt: 0, drop: 0, look: [0, 0] },
};
