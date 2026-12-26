import { clean, DELIVERIES, language, LIMITS } from "@/lib/studio";
import { allow, answer, Bad, mine } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const maxDuration = 30;

/** Saves what the owner changed. New words are checked first. */
export async function PATCH(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; name?: unknown; voice?: unknown; style?: unknown; lines?: { text?: unknown; delivery?: unknown }[] } | null;
    const { takes, portrait, ...bot } = await mine(body?.bot), l = language(bot.track)!;
    const name = body?.name === undefined ? bot.name : clean(body.name, LIMITS.name);
    const lines = bot.lines.map((x, i) => {
      const n = body?.lines?.[i], text = n?.text === undefined ? x.text : clean(n.text, LIMITS.story);
      return { ...x, text, en: text === x.text ? x.en : "", delivery: DELIVERIES.includes(n?.delivery as string) ? (n!.delivery as string) : x.delivery };
    });
    if (!name || lines.some((x) => x.text.length < 2)) throw new Bad("A line can't be empty.");
    const fresh = [name === bot.name ? "" : name, ...lines.filter((x, i) => x.text !== bot.lines[i]!.text).map((x) => x.text)].filter(Boolean);
    if (fresh.length) await allow(fresh.join("\n"));
    const next = { ...bot, name, lines, voice: l.voices.some((v) => v.id === body?.voice) ? (body!.voice as string) : bot.voice, style: DELIVERIES.includes(body?.style as string) ? (body!.style as string) : bot.style };
    // A published voice that changes has to be published again, so listeners never judge an old version.
    if (next.voice !== bot.voice || next.style !== bot.style) next.published = false;
    await studioStore!.save(next);
    return { bot: { ...next, takes, ...(portrait && { portrait }) } };
  });
}
