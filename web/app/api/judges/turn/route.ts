import { BENCHES, type Judge } from "@/lib/bench";
import { swing } from "@/lib/form";
import { namesPrivateModel } from "@/lib/guard";
import { aloud, ASK_SCHEMA, askBrief, mood, REACTION_SCHEMA, reactionBrief, reactionFacts, readReaction, readReply, REPLY_SCHEMA, replyBrief, sameNews, type Evidence, type Turn } from "@/lib/judges";
import { readWav } from "@/lib/loudness";
import { speakUp } from "@/lib/judgeTalk";
import { chat, SarvamFailed } from "@/lib/sarvam";
import { language, movement, type Take } from "@/lib/studio";
import { answer, Bad, explain, make, mineWhole, paid } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";
import { trace } from "@/lib/trace";

export const maxDuration = 60;

type Clip = { take: Take; audio?: string };
/** Starts a recording and hands it over the moment it exists. Checking and saving carry on behind it. */
function record(go: (heard: (take: Take, wav: Buffer) => void) => Promise<Take>) {
  let first!: (c: Clip) => void, wav: Buffer | null = null;
  const early = new Promise<Clip>((ok) => { first = ok; }), done = go((take, w) => { wav = w; first({ take, audio: w.toString("base64") }); });
  done.catch(() => {});
  return { heard: Promise.race([early, done.then((take): Clip => ({ take }))]), done, wav: () => wav };
}

/** One judge's turn, sent as it happens: the judge asks, the character answers, and the judge says what they made of it. All of it out loud. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; bench?: unknown; judge?: unknown } | null;
    const { bot, panels } = await mineWhole(body?.bot), b = Number(body?.bench), i = Number(body?.judge), panel = panels[b], j = BENCHES[b]?.judges[i], l = language(bot.track)!;
    if (!panel || !j) throw new Bad("The judges haven't sat down yet. Press start.");
    if (panel.turns[i]) return { part: "turn", turn: panel.turns[i] };
    const moment = panel.moments[i]!, tongue = language(j.lang)!;
    // A judge who can't be recorded still asks, in writing. Only the character has to be heard.
    const voice = (slot: string, text: string, how: Judge["tone"]) => record((heard) => make(bot.id, `${slot}-${b}-${i}`, { text: aloud(text), track: j.lang, voice: j.speaker, model: "latest", delivery: how }, false, heard, 0, "judges"));

    const asks = () => paid(bot.id, "rewrite", 8, async () => {
      const said = await speakUp(j, () => chat(askBrief(j, bot), moment, ASK_SCHEMA, 0.6), 180, { fits: (en) => sameNews(moment, en) });
      if (said) return { say: said.say, en: said.en };
      throw new SarvamFailed("busy", "105B sent no usable question");
    }, 0, "judges");
    const replies = (ask: { en: string }) => paid(bot.id, "rewrite", 8, async () => {
      for (let n = 0; n < 3; n++) {
        const r = readReply(await chat(replyBrief(l, bot, j.wants), `${ask.en}\n(In short: ${moment})`, REPLY_SCHEMA), l, n === 2);
        if (r && !namesPrivateModel(`${r.reply} ${r.en}`)) return r;
      }
      throw new SarvamFailed("busy", "105B sent no usable reply");
    }, 0, "judges");

    const write = new TextEncoder(), row = (o: object) => write.encode(`${JSON.stringify(o)}\n`), quiet = (): { take: null } => ({ take: null });
    return new Response(new ReadableStream({
      async start(to) {
        const step = (name: string) => to.enqueue(row({ part: "step", step: name }));
        try {
          const ask = await asks(), asking = voice("ask", ask.say, j.tone), replying = replies(ask);
          replying.catch(() => {});
          step("asked");
          const asked = asking.heard.then((c) => c, quiet).then((c) => { to.enqueue(row({ part: "ask", ask: ask.say, askEn: ask.en, ...c })); });
          const said = await replying;
          step("replied");
          const answering = record((heard) => make(bot.id, `judge-${b}-${i}`, { text: said.reply, track: bot.track, voice: bot.voice, model: "latest", delivery: j.wants }, true, heard, 0, "judges"));
          const first = await answering.heard;
          await asked;
          to.enqueue(row({ part: "reply", ...said, ...first }));
          const take = await answering.done, evidence: Evidence = { heard: take.check?.heard ?? "", words: take.check?.words ?? null, semitones: null, pace: movement([], take.seconds, take.text).pace, swing: 0 };
          const sound = answering.wav() ?? await studioStore!.audio(take.key);
          if (sound) { const { audio, rate } = readWav(sound), t = trace(audio, rate); evidence.semitones = movement(t.pitch, take.seconds, take.text).semitones; evidence.swing = swing(t); }
          step("measured");
          let raw: unknown = null;
          const line = await speakUp(j, async () => (raw = await chat(reactionBrief(j), reactionFacts(bot, j, ask.en, said.reply, said.en, evidence), REACTION_SCHEMA)), 150, { reply: said.reply, e: evidence }).catch(() => null);
          raw = { ...(raw as object | null), line: line?.en, say: line?.say };
          step("marked");
          const marks = readReaction(raw, j, evidence, said.reply), reacting = voice("react", marks.reaction, mood(j, marks)), heard = await reacting.heard.catch(quiet);
          const [askTake, reactTake] = await Promise.all([asking.done.catch(() => null), reacting.done.catch(() => null)]);
          const turn: Omit<Turn, "take"> = { run: panel.run, ask: ask.say, askEn: ask.en, askTake, ...said, ...marks, reactTake };
          await studioStore!.attach(bot.id, `judge-${b}-${i}`, { ...take, turn } as { key: string });
          to.enqueue(row({ part: "turn", turn: { ...turn, take }, ...("audio" in heard ? { audio: heard.audio } : {}) }));
        } catch (e) { to.enqueue(row({ part: "lost", ...explain(e) })); }
        to.close();
      },
    }), { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" } });
  });
}
