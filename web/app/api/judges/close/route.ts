import { BENCHES } from "@/lib/bench";
import { aloud, approves, CLOSING_SCHEMA, closingBrief, finished } from "@/lib/judges";
import { speakUp } from "@/lib/judgeTalk";
import { chat, unsafe } from "@/lib/sarvam";
import { answer, Bad, make, mineWhole, paid, staged } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const maxDuration = 45;

/** The head judge has the last word. The marks are added up on the page, so this is only the sentence that goes with them. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; bench?: unknown } | null, { bot, panels } = await mineWhole(body?.bot), b = Number(body?.bench), panel = panels[b], j = BENCHES[b]?.judges[0];
    if (!j || !finished(panel)) throw new Bad("The judges haven't finished.");
    if (panel.closing) return { closing: panel.closing, closingEn: panel.closingEn, take: panel.closeTake };
    return staged(async (tell) => {
    // Once a voice is published, anyone can watch its panel, so the whole run is read once more first.
    if (await unsafe(panel.turns.flatMap((t) => [t.askEn, t.en || t.reply, t.reactionEn]).join("\n")).catch(() => false)) {
      await studioStore!.attach(bot.id, `panel-${b}`, { key: "panel", run: panel.run + 1, moments: [] } as { key: string });
      throw new Bad("That run went too far for a public page, so we threw it away. Press start for new questions.");
    }
    const notes = panel.turns.map((t, i) => `${i + 1}. Told: ${t.askEn} The actor said: ${t.en || t.reply} That one ${approves(t) ? "worked" : "fell a bit flat"}.`).join("\n");
    const said = await paid(bot.id, "rewrite", 8, () =>
      speakUp(j, () => chat(closingBrief(j), `The actor is playing ${bot.idea}.\n${notes}`, CLOSING_SCHEMA), 200), 0, "judges");
    if (!said) return { closing: "", closingEn: "", take: null };
    tell({ step: "said" });
    let audio: string | undefined;
    const take = await make(bot.id, `close-${b}`, { text: aloud(said.say), track: j.lang, voice: j.speaker, model: "latest", delivery: j.tone === "sad" ? "sad" : "happy" }, false, (_, w) => { audio = w.toString("base64"); }, 0, "judges").catch(() => null);
    await studioStore!.attach(bot.id, `panel-${b}`, { key: "panel", run: panel.run, moments: panel.moments, closing: said.say, closingEn: said.en, closeTake: take } as { key: string });
    return { closing: said.say, closingEn: said.en, take, audio };
    });
  });
}
