import { CLOSING_SCHEMA, closingBrief, finished } from "@/lib/judges";
import { namesPrivateModel } from "@/lib/guard";
import { chat, unsafe } from "@/lib/sarvam";
import { clean, FOUL, inScript, LATIN } from "@/lib/studio";
import { answer, Bad, mineWhole, paid } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const maxDuration = 30;

/** The panel's last word. The marks are added up on the page, so this is only the sentence that goes with them. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown } | null, { bot, panel } = await mineWhole(body?.bot);
    if (!finished(panel)) throw new Bad("The judges haven't finished.");
    if (panel.closing) return { closing: panel.closing };
    // Once a voice is published, anyone can watch its panel, so the whole run is read once more first.
    if (await unsafe([...panel.questions, ...panel.turns.flatMap((t) => [t.en || t.reply, t.reaction])].join("\n")).catch(() => false)) {
      await studioStore!.attach(bot.id, "panel", { key: "panel", run: panel.run + 1, questions: [] } as { key: string });
      throw new Bad("That run went too far for a public page, so we threw it away. Press start for new questions.");
    }
    const notes = panel.turns.map((t, i) => `${i + 1}. Told: ${t.question} The actor said: ${t.en || t.reply} That one ${t.feeling + t.belief >= 14 ? "worked" : "fell a bit flat"}.`).join("\n");
    const names = bot.name.toLowerCase().split(/\s+/);
    const closing = await paid(bot.id, "rewrite", 6, async () => {
      for (let i = 0; i < 3; i++) {
        const raw = await chat(closingBrief, `The actor's name is ${bot.name}. They are ${bot.idea}.\n${notes}`, CLOSING_SCHEMA) as { closing?: string } | null, said = clean(raw?.closing, 260);
        // It once called a character by somebody else's name.
        if (said && names.some((n) => said.toLowerCase().includes(n)) && inScript(said, LATIN, 0.8) && !FOUL.test(said) && !namesPrivateModel(said)) return said;
      }
      return "";
    });
    if (closing) await studioStore!.attach(bot.id, "panel", { key: "panel", run: panel.run, questions: panel.questions, closing } as { key: string });
    return { closing };
  });
}
