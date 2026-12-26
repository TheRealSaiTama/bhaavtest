import { language, STORIES } from "@/lib/studio";
import { allow, answer, Bad, mine, paid } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";
import { retell } from "@/lib/studioWrite";

export const maxDuration = 60;

/** One story told again from nothing, in the same feeling. The old one makes way, and the page asks for its voice next. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; scene?: unknown } | null;
    const bot = await mine(body?.bot), i = Number(body?.scene), old = bot.lines[i], kind = STORIES.find((k) => k.id === old?.delivery)?.id;
    if (!old || !Number.isInteger(i)) throw new Bad("There's no such story.");
    if (!kind) throw new Bad("Pick angry, happy, sad, scared or whisper for this one first, and then ask for a new story.");
    const told = [old.en, ...(bot.told ?? [])].filter(Boolean).slice(0, 6); // so the next one is different
    const story = await paid(bot.id, "rewrite", 12, () => retell(language(bot.track)!, bot, kind, told));
    if (bot.published) await allow(story.en || story.text); // strangers can already hear this one
    const { takes: _, portrait: __, ...now } = await mine(bot.id); // it may have changed while the story was being written
    const line = { ...now.lines[i]!, ...story, kind, delivery: kind };
    await studioStore!.save({ ...now, told, lines: now.lines.map((x, n) => (n === i ? line : x)) });
    return { line };
  });
}
