import { language, voiceLike, type StudioModel } from "@/lib/studio";
import { answer, Bad, make, mine, type Ask } from "@/lib/studioServer";
import type { Track } from "@/lib/types";

export const maxDuration = 60;

/** Speaks one part of a saved bot. It never takes text from the request, so everything spoken has already been checked. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; slot?: unknown } | null;
    const bot = await mine(body?.bot), slot = typeof body?.slot === "string" ? body.slot : "";
    const [job, a, b] = slot.split("-");
    let ask: Ask | null = null, check = true;
    const line = bot.lines[Number(a)];
    if (job === "line" && line && b === undefined) ask = { text: line.text, track: bot.track, voice: bot.voice, model: "latest", delivery: line.delivery };
    if (job === "compare" && line && (b === "flash" || b === "v3")) ask = { text: line.text, track: bot.track, voice: bot.voice, model: b as StudioModel, delivery: "plain" };
    if (job === "greet" && b === undefined && language(a)) {
      const own = a === bot.track, text = own ? bot.greeting : bot.greetings[a as Track];
      if (text) ask = { text, track: a as Track, voice: own ? bot.voice : voiceLike(language(a)!, bot.voice).id, model: "latest", delivery: bot.style };
      check = false;
    }
    if (!ask) throw new Bad("There's nothing to say there.");
    return { slot, take: await make(bot.id, slot, ask, check) };
  });
}
