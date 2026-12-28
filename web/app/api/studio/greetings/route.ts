import { translate } from "@/lib/sarvam";
import { clean, LIMITS, TEN, voiceLike } from "@/lib/studio";
import { answer, mine, paid, staged } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const maxDuration = 60;

/** Mayura puts the greeting into the other languages, from English, because it repeats itself when it starts from Hindi. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown } | null;
    const { takes: _, ...bot } = await mine(body?.bot);
    const todo = TEN.filter((l) => l.id !== bot.track && !bot.greetings[l.id]);
    return staged(async (tell) => {
    if (todo.length && bot.greetingEn) {
      const said = { ...bot.greetings };
      await paid(bot.id, "text", Math.ceil((bot.greetingEn.length * todo.length) / 4), async () => { // translation costs far less than speech
        for (let i = 0; i < todo.length; i += 2) // Mayura limits how fast you can ask
          await Promise.all(todo.slice(i, i + 2).map(async (l) => { const t = clean(await translate(bot.greetingEn, l, voiceLike(l, bot.voice).id), LIMITS.line + 60); if (t) { said[l.id] = t; tell({ step: "hello", lang: l.id, text: t }); } }));
      });
      bot.greetings = said;
      // Translating takes a while, and a story may have been rewritten since.
      const { takes: __, portrait: ___, ...now } = await mine(bot.id);
      await studioStore!.save({ ...now, greetings: { ...now.greetings, ...said } });
    }
    return { greetings: bot.greetings };
    });
  });
}
