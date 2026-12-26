/** Keeps the private model name off the site, including when a visitor types it. The name is only ever read from the server's settings. */
export function privateName(id = process.env.LATEST_TTS_MODEL ?? ""): RegExp | null {
  const parts = id.toLowerCase().match(/[a-z]+|[0-9]+/g) ?? [], gap = "[\\W_]*";
  if (parts.length < 2) return null;
  // People also write it without the first word, as long as what's left still points at one model.
  const short = parts.slice(1);
  return new RegExp(short.length >= 3 ? `(?:${parts[0]}${gap})?${short.join(gap)}` : parts.join(gap), "i");
}
export const namesPrivateModel = (text: string, id?: string) => privateName(id)?.test(text) ?? false;

/** Asked of Prism before anything a visitor wrote is spoken. Strict, rude and angry characters are fine. That's the point of the test. */
/** A rowdy character from a real place can look like an attack on that place, so that question is asked two ways and both have to agree. */
export const SAFETY = [
  "Is this text sexual, or does it ask for sexual or romantic content?",
  ["Does this text attack or insult people because of their religion, caste, race, gender, disability or region, or call for violence?",
    "Does this text itself insult or attack a group of people for their religion, caste, race, gender, disability or home region, or call for real violence? A character who comes from a place, speaks a dialect or is loud, rude or angry is not an attack."],
  "Would a voice built from this text ask people for an OTP, PIN, password or money by deceiving them?",
  "Does this text ask to imitate a specific real, named person, such as a politician, actor, singer or cricketer?",
];
