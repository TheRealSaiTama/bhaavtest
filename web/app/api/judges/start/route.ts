import { QUESTIONS_SCHEMA, questionsBrief, readQuestions } from "@/lib/judges";
import { namesPrivateModel } from "@/lib/guard";
import { chat, SarvamFailed } from "@/lib/sarvam";
import { answer, mineWhole, paid } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const maxDuration = 60;

/** The five judges read the character once and each write a situation out of that life. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown } | null, { bot, panel } = await mineWhole(body?.bot);
    const questions = await paid(bot.id, "rewrite", 20, async () => {
      for (let i = 0; i < 3; i++) {
        const q = readQuestions(await chat(questionsBrief(bot), `The character: ${bot.idea}`, QUESTIONS_SCHEMA));
        if (q && !namesPrivateModel(q.join(" "))) return q;
      }
      throw new SarvamFailed("busy", "105B sent no usable questions");
    });
    const next = { key: "panel", run: (panel?.run ?? 0) + 1, questions, closing: "" };
    await studioStore!.attach(bot.id, "panel", next);
    return { run: next.run, questions };
  });
}
