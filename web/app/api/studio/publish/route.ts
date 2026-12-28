import { clips } from "@/lib/bank";
import { blindSet } from "@/lib/studio";
import { allow, answer, Bad, make, mine, staged } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";
import type { Track } from "@/lib/types";

export const maxDuration = 60;

const neutral = (t: Track) => clips.find((c) => (c.suite === "neutral" || c.suite === "india") && c.track === t && c.model === "latest")?.words;

/** Puts the bot on its own page after a last safety check, and makes the three neutral clips that strangers will judge. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown } | null;
    const { takes, portrait, ...bot } = await mine(body?.bot), text = neutral(bot.track);
    if (!text) throw new Bad("There's no blind test in this language yet.");
    return staged(async (tell) => {
    await allow([bot.name, bot.prompt, bot.greetingEn, ...bot.lines.map((x) => x.en || x.text)].join("\n"));
    tell({ step: "safe" });
    const made = await Promise.all(blindSet(bot.style).map(async (delivery) => { const take = await make(bot.id, `blind-${delivery}`, { text, track: bot.track, voice: bot.voice, model: "latest", delivery }, true, undefined, 0); tell({ step: "take" }); return [`blind-${delivery}`, take] as const; }));
    const next = { ...bot, published: true };
    await studioStore!.save(next);
    return { bot: { ...next, takes: { ...takes, ...Object.fromEntries(made) }, ...(portrait && { portrait }) } };
    });
  });
}
