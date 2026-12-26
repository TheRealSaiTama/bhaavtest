import { BENCHES } from "@/lib/bench";
import { MOMENTS_SCHEMA, momentsBrief, readMoments } from "@/lib/judges";
import { namesPrivateModel } from "@/lib/guard";
import { chat, SarvamFailed } from "@/lib/sarvam";
import { answer, Bad, mineWhole, paid } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const maxDuration = 60;

/** A bench sits down, reads the character once, and gets five moments from that life which no other bench has used. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; bench?: unknown } | null, { bot, panels } = await mineWhole(body?.bot), b = Number(body?.bench), judges = BENCHES[b]?.judges;
    if (!judges) throw new Bad("There's no such bench.");
    const past = panels.flatMap((p) => p?.moments ?? []);
    const moments = await paid(bot.id, "rewrite", 20, async () => {
      for (let i = 0; i < 5; i++) {
        const q = readMoments(await chat(momentsBrief(bot, judges, past), `The character: ${bot.idea}`, MOMENTS_SCHEMA));
        if (q && !namesPrivateModel(q.join(" "))) return q;
      }
      throw new SarvamFailed("busy", "105B sent no usable moments");
    }, 0, "judges");
    const next = { key: "panel", run: Date.now(), moments, closing: "", closingEn: "", closeTake: null };
    await studioStore!.attach(bot.id, `panel-${b}`, next);
    return { run: next.run, moments };
  });
}
