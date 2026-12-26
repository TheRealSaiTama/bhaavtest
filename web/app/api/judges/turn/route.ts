import { swing } from "@/lib/form";
import { namesPrivateModel } from "@/lib/guard";
import { JUDGES, REACTION_SCHEMA, reactionBrief, reactionFacts, readReaction, readReply, REPLY_SCHEMA, replyBrief, type Evidence, type Turn, usable } from "@/lib/judges";
import { readWav } from "@/lib/loudness";
import { chat, SarvamFailed } from "@/lib/sarvam";
import { language, movement } from "@/lib/studio";
import { answer, Bad, make, mineWhole, paid } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";
import { trace } from "@/lib/trace";

export const maxDuration = 60;

/** One judge's turn, sent as it happens: the reply, then the voice, then what the judge made of it. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; judge?: unknown } | null;
    const { bot, panel } = await mineWhole(body?.bot), i = Number(body?.judge), j = JUDGES[i], l = language(bot.track)!;
    if (!panel || !j) throw new Bad("The judges haven't sat down yet. Press start.");
    const done = panel.turns[i];
    if (done) return { turn: done };
    const question = panel.questions[i]!;
    const said = await paid(bot.id, "rewrite", 8, async () => {
      for (let n = 0; n < 3; n++) {
        const r = readReply(await chat(replyBrief(l, bot, j.wants), question, REPLY_SCHEMA), l, n === 2);
        if (r && !namesPrivateModel(`${r.reply} ${r.en}`)) return r;
      }
      throw new SarvamFailed("busy", "105B sent no usable reply");
    });

    let first!: (v: { take: object; audio: string }) => void, wav: Buffer | null = null;
    const ready = new Promise<{ take: object; audio?: string }>((ok) => { first = ok; });
    const voice = make(bot.id, `judge-${i}`, { text: said.reply, track: bot.track, voice: bot.voice, model: "latest", delivery: j.wants }, true, (take, w) => { wav = w; first({ take, audio: w.toString("base64") }); });
    const write = new TextEncoder(), row = (o: object) => write.encode(`${JSON.stringify(o)}\n`);
    const head = await Promise.race([ready, voice.then((take): { take: object; audio?: string } => ({ take }))]);
    return new Response(new ReadableStream({
      async start(to) {
        to.enqueue(row({ judge: i, question, ...said, ...head }));
        try {
          const take = await voice, evidence: Evidence = { heard: take.check?.heard ?? "", words: take.check?.words ?? null, semitones: null, pace: movement([], take.seconds, take.text).pace, swing: 0 };
          const sound = wav ?? await studioStore!.audio(take.key);
          if (sound) { const { audio, rate } = readWav(sound), t = trace(audio, rate); evidence.semitones = movement(t.pitch, take.seconds, take.text).semitones; evidence.swing = swing(t); }
          let raw: unknown = null;
          for (let n = 0; n < 3; n++) {
            raw = await chat(reactionBrief(j), reactionFacts(bot, j, question, said.reply, said.en, evidence), REACTION_SCHEMA).catch(() => null);
            if (usable((raw as { reaction?: unknown } | null)?.reaction, evidence, said.reply)) break;
          }
          const turn: Omit<Turn, "take"> = { run: panel.run, question, ...said, ...readReaction(raw, j, evidence, said.reply) };
          await studioStore!.attach(bot.id, `judge-${i}`, { ...take, turn } as { key: string });
          to.enqueue(row({ turn: { ...turn, take } }));
        } catch (e) { console.error(e); to.enqueue(row({ lost: true })); }
        to.close();
      },
    }), { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" } });
  });
}
