import { clean, language, LIMITS } from "@/lib/studio";
import { allow, answer, Bad, mine, paid, staged } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";
import { write } from "@/lib/studioWrite";

export const maxDuration = 60;

/** New lines from an edited prompt, or in another language. The bot keeps its name and page. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; prompt?: unknown; track?: unknown } | null;
    const { takes, portrait, ...bot } = await mine(body?.bot), l = language(body?.track), prompt = clean(body?.prompt, LIMITS.prompt);
    if (!l || prompt.length < 8) throw new Bad("The prompt is empty. Say who the voice is and how it speaks.");
    return staged(async (tell) => {
    if (prompt !== bot.prompt) await allow(prompt);
    // Booked at 60 characters, so nobody can ask for new lines all day.
    const setup = await paid(bot.id, "rewrite", 60, () => write(l, bot.idea, `Keep this name: ${bot.name}\nFollow this system prompt: ${prompt}`, tell));
    const next = { ...bot, ...setup, name: bot.name, look: bot.look ?? setup.look, air: bot.look ? bot.air ?? "" : setup.air ?? "", prompt, track: l.id, voice: l.id === bot.track ? bot.voice : setup.voice, greetings: {}, published: false };
    await studioStore!.save(next);
    return { bot: { ...next, takes, ...(portrait && { portrait }) } };
    });
  });
}
