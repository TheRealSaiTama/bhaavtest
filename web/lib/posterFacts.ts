import { sharpest } from "./clash.ts";
import { dialectOf } from "./dialects.ts";
import { finished, ruling, type Panel } from "./judges.ts";
import { faceUrl } from "./look.ts";
import { VERIFIED } from "./results.ts";
import { language, type Bot } from "./studio.ts";
import { bhaav } from "./types.ts";
import type { PosterFacts } from "./verdictPoster.ts";

/** Null until at least one bench has finished, because there's nothing to print before that. */
export function posterFacts(bot: Bot, panels: (Panel | null)[], ears: { sold: number | null; listeners: number }): PosterFacts | null {
  const done = panels.map((p) => (finished(p) ? p : null)), all = done.flatMap((p) => (p ? [ruling(p.turns)] : [])), roast = sharpest(done);
  if (!roast || !all.length) return null;
  const b = bhaav(bot.style), feelings = [bot.portrait?.happy, bot.portrait?.rest], how = dialectOf(bot.idea, bot.track)?.name ?? language(bot.track)!.name;
  return {
    name: bot.name, about: bot.tag ? `${bot.tag}, ${how}` : how, ink: b.ink, on: b.text, face: feelings.find(Boolean) ? faceUrl(feelings.find(Boolean)!) : null,
    roast: { say: roast.say, en: roast.en.replace(/\u201c/g, "\u2018").replace(/\u201d/g, "\u2019"), judge: roast.judge.name, town: roast.judge.town },
    ai: { total: Math.round(all.reduce((s, r) => s + r.total, 0) / all.length), yes: all.reduce((s, r) => s + r.yes, 0), of: all.length * 5 },
    ears: { ...ears, needed: VERIFIED }, path: bot.published ? `/bot/${bot.id}/test` : "/",
  };
}
