import type { Judge } from "./bench";
import { namesPrivateModel } from "./guard";
import { readLine, readThought, TONGUE_SCHEMA, tongueBrief, type Evidence } from "./judges";
import { chat } from "./sarvam";
import { language } from "./studio";

export interface Spoken { say: string; en: string }
/** One line from a judge: thought out in English, then put into their own tongue. Null if nothing usable came back. */
export async function speakUp(j: Judge, think: () => Promise<unknown>, most: number, o: { reply?: string; e?: Evidence; fits?: (en: string) => boolean } = {}): Promise<Spoken | null> {
  const l = language(j.lang)!, late = Date.now() + 14_000;
  for (let n = 0; n < 4 && Date.now() < late; n++) {
    const raw = await think(), en = readThought(raw, most, o.e);
    if (!en || o.fits?.(en) === false) continue;
    for (let m = 0; m < 2; m++) {
      const own = await chat(tongueBrief(j), en, TONGUE_SCHEMA, 0.4) as { say?: unknown } | null, line = readLine(own?.say, en, l, most + 10, o.reply, o.e);
      if (line && !namesPrivateModel(`${line.say} ${line.en}`)) return line;
    }
  }
  return null;
}
