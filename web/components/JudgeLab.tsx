"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { approves, finished, JUDGES, ruling, type Judge, type Panel, type Turn } from "@/lib/judges";
import { readLook } from "@/lib/look";
import { prime, unlock } from "@/lib/player";
import { BELIEF } from "@/lib/score";
import { language, woman, type Bot, type Take } from "@/lib/studio";
import { bhaav, type Bhaav } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { Face } from "./Face";
import { PlayIcon, StopIcon } from "./Icon";
import { Kinetic } from "./Kinetic";
import { Said } from "./Said";
import { Rolling } from "./Stage";
import { Voice3D } from "./Voice3D";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
type Step = "idle" | "sitting" | "asking" | "thinking" | "answering" | "marking" | "done";
interface Reply { reply: string; en: string; take: Take | null }
interface Job { voice: Promise<Reply>; turn: Promise<Turn> }
interface People { published: boolean; listeners: number; feeling: { right: number; of: number }; belief: { of: number; mean: number } }

async function post<T>(path: string, body: object): Promise<T> {
  const r = await fetch(`/api/judges/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) }).catch(() => null);
  const data = await r?.json().catch(() => null) as (T & { error?: string }) | null;
  if (!r?.ok || !data) throw new Error(data?.error ?? "The connection dropped. Press start to carry on.");
  return data;
}
/** One live turn. The voice comes first, and the judge's marks while it's playing. */
function ask(bot: string, judge: number): Job {
  let voice!: (r: Reply) => void, turn!: (t: Turn) => void, lost!: (e: Error) => void, mute!: (e: Error) => void;
  const job: Job = { voice: new Promise((ok, no) => { voice = ok; mute = no; }), turn: new Promise((ok, no) => { turn = ok; lost = no; }) };
  job.voice.catch(() => {}); job.turn.catch(() => {});
  void (async () => {
    try {
      const r = await fetch("/api/judges/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bot, judge }), signal: AbortSignal.timeout(45_000) });
      if (!r.ok || !r.body) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Sarvam is busy right now. Press start to carry on.");
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      const read = (line: string) => {
        if (!line.trim()) return;
        const m = JSON.parse(line) as Partial<Reply> & { audio?: string; turn?: Turn };
        if (m.take && m.audio) prime(m.take.key, m.audio);
        if (m.reply && m.take) voice({ reply: m.reply, en: m.en ?? "", take: m.take });
        if (m.turn) { voice(m.turn); turn(m.turn); }
      };
      for (;;) { const { value, done } = await reader.read(); text += value ?? ""; const lines = text.split("\n"); text = done ? "" : lines.pop()!; lines.forEach(read); if (done) break; }
      throw new Error("That judge lost their notes. Press start to carry on."); // only matters if the turn never came
    } catch (e) { const err = e instanceof Error && e.name === "Error" ? e : new Error("The connection dropped. Press start to carry on."); mute(err); lost(err); }
  })();
  return job;
}

/** Five judges against one voice. A saved run plays back without calling anyone. */
export function JudgeLab({ bot, panel: saved, live, back, people }: { bot: Bot; panel: Panel | null; live: boolean; back: { href: string; name: string }; people: People }) {
  const [panel, setPanel] = useState(saved), [step, setStep] = useState<Step>("idle"), [at, setAt] = useState(-1), [shown, setShown] = useState<(Turn | null)[]>(() => JUDGES.map(() => null));
  const [question, setQuestion] = useState(""), [reply, setReply] = useState<Reply | null>(null), [trouble, setTrouble] = useState("");
  const l = language(bot.track)!, look = useMemo(() => bot.look ?? readLook(null, bot.name, woman(bot.voice)), [bot]), run = useRef(0), rows = useRef<(HTMLLIElement | null)[]>([]);
  const deck = useDeck(useMemo(() => (reply?.take ? [reply.take.key] : []), [reply])), clip = deck.clips?.[0];

  // The reply starts by itself when it has loaded, and the judge waits until it's over.
  const show = useRef<{ state: "" | "wait" | "on"; end: () => void }>({ state: "", end: () => {} });
  useEffect(() => {
    const s = show.current;
    if (s.state === "wait" && deck.clips) { s.state = "on"; deck.play(0); } else if (s.state === "wait" && deck.failed) { s.state = ""; s.end(); } else if (s.state === "on" && !deck.playing) { s.state = ""; s.end(); }
  }, [deck]);
  useEffect(() => () => { run.current++; }, []);

  const jobs = useRef(new Map<number, Job>());
  const turnOf = useCallback((p: Panel, i: number): Job => {
    const t = p.turns[i];
    if (t) return { voice: Promise.resolve(t), turn: Promise.resolve(t) };
    let job = jobs.current.get(i);
    if (!job) { job = ask(bot.id, i); jobs.current.set(i, job); }
    return job;
  }, [bot.id]);

  async function start(fresh: boolean) {
    unlock();
    const me = ++run.current, gone = () => run.current !== me, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
    deck.stop(); setTrouble(""); setReply(null); setQuestion("");
    let p = panel, from = 0;
    try {
      if (live && (fresh || !p)) {
        setShown(JUDGES.map(() => null)); setAt(-1); setStep("sitting"); jobs.current.clear();
        const { run: n, questions } = await post<{ run: number; questions: string[] }>("start", { bot: bot.id });
        p = { run: n, questions, turns: JUDGES.map(() => null), closing: "" };
        if (gone()) return;
        setPanel(p);
      }
      if (!p) return;
      const marks: (Turn | null)[] = !fresh && !finished(p) ? [...p.turns] : JUDGES.map(() => null); // carry on from where it broke
      from = Math.max(0, marks.indexOf(null));
      setShown(marks);
      const keep: Panel = { ...p, turns: [...p.turns] };
      for (let i = from; i < JUDGES.length; i++) {
        const q = p.questions[i]!, job = turnOf(keep, i);
        setAt(i); setReply(null); setStep("asking");
        if (matchMedia("(max-width: 820px)").matches) rows.current[i]?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
        for (let n = 0; n <= q.length && !calm(); n += 2) { setQuestion(q.slice(0, n)); await wait(24); if (gone()) return; }
        setQuestion(q);
        await wait(Math.max(700, q.length * 14));
        if (gone()) return;
        setStep("thinking");
        const said = await job.voice;
        if (gone()) return;
        if (i + 1 < JUDGES.length) void job.turn.then(() => { if (!gone()) turnOf(keep, i + 1); }).catch(() => {}); // the next judge's turn is made while this one plays
        const over = new Promise<void>((end) => { show.current = { state: "wait", end }; });
        setReply(said); setStep("answering");
        if (said.take) await over; else await wait(1500);
        if (gone()) return;
        const turn = await job.turn;
        if (gone()) return;
        keep.turns[i] = turn; marks[i] = turn;
        setPanel({ ...keep, turns: [...keep.turns] }); setShown([...marks]); setStep("marking");
        await wait(1500 + turn.reaction.length * 32);
        if (gone()) return;
      }
      if (live && !keep.closing) {
        const { closing } = await Promise.race([post<{ closing: string }>("close", { bot: bot.id }).catch(() => ({ closing: "" })), wait(5000).then(() => ({ closing: "" }))]);
        if (gone()) return;
        keep.closing = closing; setPanel({ ...keep });
      }
      setReply(null); setAt(-1); setStep("done");
    } catch (e) { if (!gone()) { jobs.current.clear(); setTrouble(e instanceof Error ? e.message : "Something went wrong. Press start to carry on."); setStep("idle"); } }
  }
  function halt() { run.current++; show.current.state = ""; deck.stop(); setStep("idle"); setAt(-1); setReply(null); }

  const feeling = (step === "answering" || step === "marking" || step === "thinking" ? JUDGES[at]?.wants : null) ?? (step === "done" ? (ruling(shown.filter((t): t is Turn => Boolean(t))).yes >= 3 ? "happy" : "sad") : "plain") as Bhaav;
  const busy = step !== "idle" && step !== "done", all = shown.every(Boolean) ? (shown as Turn[]) : null, r = all && ruling(all), ready = live || panel;
  const label = !panel || !panel.turns.some(Boolean) ? "Start the interrogation" : finished(panel) ? (step === "done" ? "Watch it again" : "Start the interrogation") : "Carry on";

  return (
    <article className="lab" style={{ "--ink": bhaav(feeling).ink, "--on": bhaav(feeling).text } as React.CSSProperties} data-step={step}>
      <section className="ring-side" aria-label={bot.name}>
        <div className="lab-name"><Kinetic as="h1">{bot.name}</Kinetic><p>{bot.idea}</p></div>
        <div className="lab-voice"><Voice3D clip={clip} feeling={feeling} ground="#eef0ed" deck={deck} /></div>
        <div className="lab-face"><Face look={look} portrait={bot.portrait} feeling={feeling} mode={deck.playing ? "sound" : "still"} label={`${bot.name}'s face`} /></div>
        <div className="lab-said" aria-live="polite">
          {reply ? <><Said text={reply.reply} lang={l.code} clip={clip} deck={deck} />{reply.en && <p className="subtitle">{reply.en}</p>}</>
            : step === "thinking" ? <Rolling>{bot.name} is thinking on their feet</Rolling>
            : step === "sitting" ? <Rolling>The judges are reading the file</Rolling>
            : busy ? <p className="lab-hint">Listening to {JUDGES[at]?.name}</p>
            : !ready ? <p className="lab-hint">This voice hasn&apos;t faced the judges yet. Only the person who cast them can call the panel.</p>
            : step === "done" ? null : <p className="lab-hint">Five judges, one situation each. {bot.name} has to answer out loud and stay in character.</p>}
          {trouble && <p className="notice" role="alert">{trouble}</p>}
          {!busy && ready && <div className="row"><button className="lab-start" onClick={() => void start(false)}><PlayIcon />{label}</button>{live && finished(panel) && <button className="plain-button" onClick={() => void start(true)}>Bring new questions</button>}</div>}
          {busy && <button className="plain-button lab-stop" onClick={halt}><StopIcon /> Stop</button>}
        </div>
      </section>

      <section className="bench-side" aria-label="The judges">
        <ol className="panel-rows">
          {JUDGES.map((j, i) => <Seat key={j.id} j={j} ref={(n) => { rows.current[i] = n; }} on={at === i} step={step} question={at === i ? question : ""} turn={shown[i] ?? null} bot={bot.name} />)}
        </ol>
        {r && step === "done" && <div ref={(n) => { if (n && matchMedia("(max-width: 820px)").matches) n.scrollIntoView({ block: "end", behavior: calm() ? "auto" : "smooth" }); }} className="ruled" role="status"><p className="ruled-word">{r.word}</p><p className="ruled-votes">{r.yes} of 5 judges said yes</p>{panel?.closing && <p>{panel.closing}</p>}</div>}
      </section>

      <section className="sides" aria-label="The panel and the public">
        <div className="side ai">
          <h2>The AI panel</h2>
          {r ? <><p className="side-number"><strong>{r.total}</strong> of 100</p>
            <dl><div><dt>Feeling</dt><dd>{r.feeling.toFixed(1)} of 10</dd></div><div><dt>Believable</dt><dd>{r.belief.toFixed(1)} of 10</dd></div><div><dt>Would cast them</dt><dd>{r.yes} of 5 judges</dd></div></dl></> : <p className="side-none">No verdict yet. Press start and let them argue.</p>}
          <p>All five are Sarvam 105B. They read the words, what Saaras transcribed and what we measured. They can&apos;t hear, so their marks never touch the human score.</p>
        </div>
        <div className="side human">
          <h2>Real people</h2>
          {people.feeling.of || people.belief.of ? <><p className="side-number"><strong>{people.feeling.of ? `${Math.round((people.feeling.right / people.feeling.of) * 100)}%` : BELIEF[Math.round(people.belief.mean) - 1]}</strong> {people.feeling.of ? "named the feeling" : ""}</p>
            <dl><div><dt>Feeling</dt><dd>{people.feeling.right} of {people.feeling.of} blind guesses</dd></div><div><dt>Believable</dt><dd>{people.belief.of ? `${people.belief.mean.toFixed(1)} of 5, from ${people.belief.of}` : "Not judged yet"}</dd></div><div><dt>Judged every part</dt><dd>{people.listeners} {people.listeners === 1 ? "person" : "people"}</dd></div></dl></>
            : <p className="side-none">{people.published ? "Nobody has judged this voice yet. Your ears could be the first." : "Strangers can judge this voice once it's published."}</p>}
          <p>People listen blind, before they see a name or a word. This is the score that counts.</p>
          <div className="row">{people.published && <Link className="next" href={`/bot/${bot.id}/test`}>Judge it blind</Link>}<Link className="plain-button" href={back.href}>{back.name}</Link></div>
        </div>
      </section>
    </article>
  );
}

function Seat({ j, on, step, question, turn, bot, ref }: { j: Judge; on: boolean; step: Step; question: string; turn: Turn | null; bot: string; ref: (n: HTMLLIElement | null) => void }) {
  const [chatter, setChatter] = useState(false), marking = on && step === "marking", asking = on && step === "asking";
  useEffect(() => { if (!marking) return; setChatter(true); const t = setTimeout(() => setChatter(false), 1700); return () => { clearTimeout(t); setChatter(false); }; }, [marking]);
  const face: Bhaav = turn && (marking || step === "done" || !on) ? (approves(turn) ? "happy" : "confused") : "plain";
  return (
    <li ref={ref} className="seat" data-on={on || undefined} data-done={turn ? true : undefined} style={{ "--ink": j.ink, "--on": j.on } as React.CSSProperties}>
      <div className="seat-face"><Face look={j.look} portrait={j.portrait} feeling={face} mode={asking || chatter ? "talk" : "still"} label={j.name} rings={false} /></div>
      <div className="seat-body">
        <p className="seat-name"><strong>{j.name}</strong> <span>{j.lens}</span></p>
        {on && !marking ? <p className="bubble">{question || "\u00a0"}</p> : turn ? <p className={marking ? "bubble verdict-bubble" : "seat-note"}>{turn.reaction}</p> : <p className="seat-note">{j.bio}</p>}
      </div>
      {turn && <dl className="seat-marks" aria-label={`${j.name}'s marks for ${bot}`}><Mark10 name="Feeling" n={turn.feeling} /><Mark10 name="Believed" n={turn.belief} /></dl>}
    </li>
  );
}
/** A row of ten lamps, like the meter on a tape deck. */
const Mark10 = ({ name, n }: { name: string; n: number }) => <div><dt>{name}</dt><dd><strong>{n}</strong><span className="lamps" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} data-lit={i < n || undefined} style={{ "--i": i } as React.CSSProperties} />)}</span></dd></div>;
