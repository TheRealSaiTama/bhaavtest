"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BENCHES, SEATS, type Judge } from "@/lib/bench";
import { approves, finished, ruling, type Panel, type Turn } from "@/lib/judges";
import { readLook } from "@/lib/look";
import { load, prime, unlock } from "@/lib/player";
import { posterFacts } from "@/lib/posterFacts";
import { BELIEF } from "@/lib/score";
import { language, woman, type Bot, type Take } from "@/lib/studio";
import { bhaav, type Bhaav } from "@/lib/types";
import { staged } from "@/lib/staged";
import { useCue } from "@/lib/useCue";
import { Cues, Pen, type Cue as Line } from "./Cues";
import { Face } from "./Face";
import { PlayIcon, StopIcon } from "./Icon";
import { Kinetic } from "./Kinetic";
import { PosterMaker } from "./PosterMaker";
import { Said } from "./Said";
import { Voice3D } from "./Voice3D";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, narrow = () => matchMedia("(max-width: 820px)").matches;
type Step = "idle" | "sitting" | "asking" | "thinking" | "answering" | "weighing" | "marking" | "closing" | "done";
interface Ask { ask: string; askEn: string; askTake: Take | null }
interface Reply { reply: string; en: string; take: Take | null }
/** `steps` is what the server has finished for this turn so far. */
interface Job { steps: string[]; news: (() => void) | null; ask: Promise<Ask>; reply: Promise<Reply>; turn: Promise<Turn> }
interface Close { closing: string; closingEn: string; take: Take | null; audio?: string }
interface People { published: boolean; listeners: number; sold: number | null; feeling: { right: number; of: number }; belief: { of: number; mean: number } }
type Cue = ReturnType<typeof useCue>;

/** How long a turn may go without any news before it counts as broken. */
const QUIET = 25_000;
/** One live turn. Each part can be used the moment it arrives, while the next is still being made. */
function call(bot: string, bench: number, judge: number): Job {
  const later = <T,>() => { let ok!: (v: T) => void, no!: (e: Error) => void; const p = new Promise<T>((a, b) => { ok = a; no = b; }); p.catch(() => {}); return { p, ok, no }; };
  const ask = later<Ask>(), reply = later<Reply>(), turn = later<Turn>(), job: Job = { steps: [], news: null, ask: ask.p, reply: reply.p, turn: turn.p };
  const stop = new AbortController();
  let bell = setTimeout(() => stop.abort(), QUIET);
  void (async () => {
    try {
      const r = await fetch("/api/judges/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bot, bench, judge }), signal: stop.signal });
      if (!r.ok || !r.body) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Sarvam is busy right now. Press the button to carry on.");
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      const read = (line: string) => {
        if (!line.trim()) return;
        clearTimeout(bell); bell = setTimeout(() => stop.abort(), QUIET);
        const m = JSON.parse(line) as { part: string; step?: string; audio?: string; take?: Take | null; turn?: Turn; error?: string } & Partial<Ask & Reply>;
        if (m.step) { job.steps.push(m.step); job.news?.(); return; }
        const take = m.part === "turn" ? m.turn?.reactTake : m.take;
        if (take && m.audio) prime(take.key, m.audio);
        if (m.part === "ask") ask.ok({ ask: m.ask!, askEn: m.askEn!, askTake: m.take ?? null });
        else if (m.part === "reply") reply.ok({ reply: m.reply!, en: m.en ?? "", take: m.take ?? null });
        else if (m.turn) { ask.ok(m.turn); reply.ok(m.turn); turn.ok(m.turn); }
        else if (m.error) throw new Error(m.error);
      };
      for (;;) { const { value, done } = await reader.read(); text += value ?? ""; const lines = text.split("\n"); text = done ? "" : lines.pop()!; lines.forEach(read); if (done) break; }
      throw new Error("That judge lost their notes. Press the button to carry on."); // only matters if the turn never came
    } catch (e) { const err = e instanceof Error && e.name === "Error" ? e : new Error(stop.signal.aborted ? "Sarvam went quiet in the middle of a sentence. Press the button to carry on." : "The connection dropped. Press the button to carry on."); ask.no(err); reply.no(err); turn.no(err); }
    clearTimeout(bell);
  })();
  return job;
}
const blank = (): (Turn | null)[] => Array.from({ length: SEATS }, () => null);

/** Three benches of five against one voice, all of them out loud. A saved run plays back without calling anyone. */
export function JudgeLab({ bot, panels: saved, live, edited, first, back, people }: { bot: Bot; panels: (Panel | null)[]; live: boolean; edited: boolean; first: number; back: { href: string; name: string }; people: People }) {
  const [panels, setPanels] = useState(saved), [bench, setBench] = useState(first), panel = panels[bench] ?? null, judges = BENCHES[bench]!.judges;
  const [step, setStep] = useState<Step>("idle"), [at, setAt] = useState(-1), [shown, setShown] = useState(blank), [trouble, setTrouble] = useState(""), [steps, setSteps] = useState<string[]>([]), [seated, setSeated] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null), [reply, setReply] = useState<Reply | null>(null), star = useCue(), judge = useCue();
  const l = language(bot.track)!, look = useMemo(() => bot.look ?? readLook(null, bot.name, woman(bot.voice)), [bot]), run = useRef(0), rows = useRef<(HTMLLIElement | null)[]>([]), jobs = useRef(new Map<string, Job>());
  const { deck, clip } = star;
  useEffect(() => () => { run.current++; }, []);

  const jobOf = useCallback((p: Panel, b: number, i: number): Job => {
    const t = p.turns[i];
    if (t) { for (const c of [t.askTake, t.take, t.reactTake]) if (c) void load(c.key).catch(() => {}); return { steps: [], news: null, ask: Promise.resolve(t), reply: Promise.resolve(t), turn: Promise.resolve(t) }; }
    const key = `${b}-${i}`;
    let job = jobs.current.get(key);
    if (!job) { job = call(bot.id, b, i); jobs.current.set(key, job); }
    return job;
  }, [bot.id]);
  function clear() { star.clear(); judge.clear(); setAsk(null); setReply(null); }

  async function start(b: number, fresh: boolean) {
    unlock();
    const me = ++run.current, gone = () => run.current !== me, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), read = (t: string) => wait(900 + t.length * 38), seats = BENCHES[b]!.judges;
    clear(); setTrouble(""); setBench(b);
    let p = panels[b] ?? null;
    const save = (next: Panel) => setPanels((all) => all.map((x, n) => (n === b ? next : x)));
    try {
      if (live && (fresh || !p)) {
        setShown(blank()); setAt(-1); setStep("sitting"); setSteps([]); setSeated(0); jobs.current.clear();
        const { run: n, moments } = await staged<{ run: number; moments: string[] }>("/api/judges/start", { bot: bot.id, bench: b }, (s) => { if (gone()) return; setSteps((all) => [...all, s.step]); if (s.step === "seat") setSeated(Number(s.ready)); });
        p = { run: n, moments, turns: blank(), closing: "", closingEn: "", closeTake: null };
        if (gone()) return;
        save(p);
      }
      if (!p) return;
      const marks = finished(p) ? blank() : [...p.turns]; // carry on from where it broke
      setShown([...marks]);
      const keep: Panel = { ...p, turns: [...p.turns] };
      for (let i = Math.max(0, marks.indexOf(null)); i < seats.length; i++) {
        const job = jobOf(keep, b, i);
        judge.clear(); setAsk(null); setReply(null); setAt(i); setStep("asking");
        if (narrow()) rows.current[i]?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
        job.news = () => { if (!gone()) setSteps([...job.steps]); };
        job.news();
        const q = await job.ask;
        if (gone()) return;
        setAsk(q);
        if (q.askTake) { await judge.say(q.askTake); await wait(260); } else await read(q.ask);
        if (gone()) return;
        setStep("thinking");
        const said = await job.reply;
        if (gone()) return;
        if (i + 1 < seats.length) void job.turn.then(() => { if (!gone()) jobOf(keep, b, i + 1); }).catch(() => {}); // the next turn is made while this one plays
        setReply(said); setStep("answering");
        if (said.take) await star.say(said.take); else await read(said.reply);
        if (gone()) return;
        setStep("weighing");
        const turn = await job.turn;
        if (gone()) return;
        keep.turns[i] = turn; marks[i] = turn;
        save({ ...keep, turns: [...keep.turns] }); setShown([...marks]); setStep("marking");
        if (turn.reactTake) { await judge.say(turn.reactTake); await wait(650); } else await read(turn.reaction);
        if (gone()) return;
      }
      if (live && !keep.closing) {
        setAt(-1); setAsk(null); setReply(null); setSteps([]); setStep("closing");
        const late: Close = { closing: "", closingEn: "", take: null }, c = await Promise.race([staged<Close>("/api/judges/close", { bot: bot.id, bench: b }, (s) => { if (!gone()) setSteps((all) => [...all, s.step]); }), wait(9000).then(() => late)]);
        if (gone()) return;
        if (c.take && c.audio) prime(c.take.key, c.audio);
        Object.assign(keep, { closing: c.closing, closingEn: c.closingEn, closeTake: c.take }); save({ ...keep });
      }
      setAsk(null); setReply(null); setAt(-1); setStep("done");
      if (keep.closeTake) await judge.say(keep.closeTake);
    } catch (e) { if (!gone()) { jobs.current.clear(); clear(); setTrouble(e instanceof Error ? e.message : "Something went wrong. Press the button to carry on."); setAt(-1); setStep("idle"); } }
  }
  function halt() { run.current++; clear(); setStep("idle"); setAt(-1); }
  function choose(b: number) { halt(); setTrouble(""); setBench(b); setShown(blank()); }

  const turns = shown.filter((t): t is Turn => Boolean(t)), r = turns.length === SEATS ? ruling(turns) : null, busy = step !== "idle" && step !== "done", ready = live || panel;
  const feeling: Bhaav = step === "answering" || step === "marking" || step === "thinking" || step === "weighing" ? judges[at]?.wants ?? "plain" : step === "done" && r ? (r.yes >= 3 ? "happy" : "sad") : "plain";
  const label = finished(panel) ? (trouble ? "Try again" : step === "done" ? "Watch it again" : "Start the interrogation") : panel?.turns.some(Boolean) ? "Carry on" : trouble ? "Try again" : "Start the interrogation";
  // The running order for whatever is being made right now. Every tick comes from the server or from the show itself.
  const has = (s: string) => steps.includes(s), on = judges[at];
  const order: { lines: Line[]; at: number } | null = step === "sitting" ? { at: !has("file") ? 0 : seated < SEATS ? 1 : 2, lines: [{ id: "file", text: `Opening ${bot.name}\u2019s file` }, { id: "seat", text: "Five judges are writing their questions", parts: judges.map((j, i) => ({ name: j.id[0]!.toUpperCase() + j.id.slice(1), ink: j.ink, on: j.on, done: i < seated })) }, { id: "in", text: `Calling ${bot.name} in` }] }
    : !on && step !== "closing" ? null
    : step === "asking" && !ask ? { at: has("asked") ? 1 : 0, lines: [{ id: "ask", text: `${on!.name} is finding the words` }, { id: "say", text: `Saying it out loud in ${on!.speaks}` }] }
    : step === "thinking" ? { at: has("replied") ? 2 : 1, lines: [{ id: "heard", text: `${bot.name} got the question` }, { id: "think", text: "Finding an answer, still in character" }, { id: "say", text: "Recording the answer" }] }
    : step === "weighing" && !deck.playing ? { at: has("marked") ? 2 : has("measured") ? 1 : 0, lines: [{ id: "words", text: "Saaras checks every word" }, { id: "mark", text: `${on!.name} is marking` }, { id: "say", text: "Recording the verdict" }] }
    : step === "closing" ? { at: has("said") ? 2 : 1, lines: [{ id: "marks", text: "All five marks are in" }, { id: "close", text: `${judges[0]!.name} reads the answers once more` }, { id: "say", text: "Recording the last word" }] } : null;
  const next = step === "done" ? [1, 2].map((n) => (bench + n) % BENCHES.length).find((b) => live || panels[b]) : undefined;
  const poster = step === "done" ? posterFacts(bot, panels.map((p, b) => (b === bench ? p : null)), people) : null;
  const past = panels.flatMap((p, b) => (finished(p) && (b !== bench || step === "done") ? [{ b, ...ruling(p.turns) }] : []));

  return (
    <article className="lab" style={{ "--ink": bhaav(feeling).ink, "--on": bhaav(feeling).text } as React.CSSProperties} data-step={step}>
      <section className="ring-side" aria-label={bot.name}>
        <div className="lab-name"><Kinetic as="h1">{bot.name}</Kinetic><p>{bot.idea}</p></div>
        <div className="lab-voice"><Voice3D clip={clip} feeling={feeling} ground="#eef0ed" deck={deck} /></div>
        <div className="lab-face"><Face look={look} portrait={bot.portrait} feeling={feeling} mode={deck.playing ? "sound" : "still"} label={`${bot.name}'s face`} /></div>
        <div className="lab-said" aria-live="polite">
          {order ? <Cues key={`${step}${at}`} className="lab-cues" cues={order.lines} at={order.at} /> : reply && busy ? <><Said text={reply.reply} lang={l.code} clip={clip} deck={deck} />{reply.en && <p className="subtitle">{reply.en}</p>}</>
            : busy ? <p className="lab-hint">Listening to {judges[at]?.name}, in {judges[at]?.speaks}</p>
            : !ready ? <p className="lab-hint">This voice hasn&apos;t faced these five yet. Only the person who cast them can call the bench.</p>
            : step === "done" ? null : <p className="lab-hint">Five judges from five states, each in their own language. {bot.name} answers out loud and has to stay in character.</p>}
          {trouble && <p className="notice" role="alert">{trouble}</p>}
          {!busy && <div className="row">
            {next !== undefined && <button className="lab-start" onClick={() => void start(next, false)}><PlayIcon />Face the next bench</button>}
            {ready && <button className={next === undefined ? "lab-start" : "plain-button"} onClick={() => void start(bench, Boolean(trouble) && finished(panel))}>{next === undefined && <PlayIcon />}{label}</button>}
            {live && finished(panel) && <button className="plain-button" onClick={() => void start(bench, true)}>Bring new questions</button>}
            {poster && <PosterMaker facts={poster} />}</div>}
          {busy && <div className="lab-stop"><button className="plain-button" onClick={() => { judge.skip(); star.skip(); }} disabled={!deck.playing && !judge.deck.playing}>Skip ahead</button><button className="plain-button" onClick={halt}><StopIcon /> Stop</button></div>}
        </div>
      </section>

      <section className="bench-side" aria-label="The judges">
        <div className="benches" role="group" aria-label="Pick a bench">
          {BENCHES.map((x, b) => <button key={x.name} aria-pressed={b === bench} disabled={busy} onClick={() => choose(b)}><strong>{x.name}</strong><span>{finished(panels[b]) ? "Ready to watch" : live ? "New questions" : "Not called yet"}</span></button>)}
        </div>
        <ol className="panel-rows" key={bench}>
          {judges.map((j, i) => <Seat key={j.id} j={j} ref={(n) => { rows.current[i] = n; }} on={at === i} step={step} ask={at === i ? ask : null} turn={shown[i] ?? null} bot={bot.name} sitting={step === "sitting" ? i < seated ? "ready" : "reading" : null} cue={judge} closing={step === "done" && i === 0 && judge.deck.playing} />)}
        </ol>
        {r && step === "done" && <div ref={(n) => { if (n && narrow()) n.scrollIntoView({ block: "end", behavior: calm() ? "auto" : "smooth" }); }} className="ruled" role="status"><p className="ruled-word">{r.word}</p><p className="ruled-votes">{r.yes} of 5 judges said yes</p>{panel?.closing && <p><b lang={language(judges[0]!.lang)!.code}>{panel.closing}</b> {panel.closingEn}</p>}</div>}
      </section>

      <section className="sides" aria-label="The panel and the public">
        <div className="side ai">
          <h2>The AI judges</h2>
          {past.length ? <><p className="side-number"><strong>{past.reduce((s, x) => s + x.yes, 0)}</strong> of {past.length * SEATS} said yes</p>
            <dl>{past.map((x) => <div key={x.b}><dt>{BENCHES[x.b]!.name}</dt><dd>{x.word}, {x.total} of 100</dd></div>)}</dl></> : <p className="side-none">No verdict yet. Press start and let them argue.</p>}
          <p>All fifteen are Sarvam 105B, and Sarvam&apos;s latest TTS model speaks for them. They read the words, what Saaras transcribed and what we measured. They can&apos;t hear, so their marks never touch the human score.</p>
          {edited && <p>We rewrote the lines of this ready-made show by hand. The marks are the ones 105B gave each answer. Cast your own voice and nothing is edited.</p>}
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

function Seat({ j, on, step, ask, turn, bot, sitting, cue, closing, ref }: { j: Judge; on: boolean; step: Step; ask: Ask | null; turn: Turn | null; bot: string; sitting: "ready" | "reading" | null; cue: Cue; closing: boolean; ref: (n: HTMLLIElement | null) => void }) {
  const marking = on && step === "marking", code = language(j.lang)!.code, speaking = cue.deck.playing && ((on && (step === "asking" || marking)) || closing);
  const face: Bhaav = turn && (marking || step === "done" || !on) ? (approves(turn) ? "happy" : "confused") : "plain";
  // While they talk, the words light up with the voice. A line that belongs to another clip is just shown.
  const line = (text: string, take: Take | null) => (take && cue.take?.key === take.key ? <Said text={text} lang={code} clip={cue.clip} deck={cue.deck} /> : <p className="said" lang={code}>{text}</p>);
  return (
    <li ref={ref} className="seat" data-on={on || undefined} data-done={turn ? true : undefined} data-sitting={sitting ?? undefined} style={{ "--ink": j.ink, "--on": j.on } as React.CSSProperties}>
      <div className="seat-face"><Face look={j.look} portrait={j.portrait} feeling={face} mode={speaking ? "sound" : "still"} label={j.name} rings={false} /></div>
      <div className="seat-body">
        <p className="seat-name"><strong>{j.name}</strong> <span>{j.lens}, from {j.town}</span></p>
        {sitting ? <p className="seat-note">{sitting === "ready" ? "Question ready" : `Reading ${bot}\u2019s file`}</p>
          : on && !marking ? <div className="bubble">{ask ? <>{line(ask.ask, ask.askTake)}<p>{ask.askEn}</p></> : <p className="bubble-wait"><Pen /></p>}</div>
          : turn && marking ? <div className="bubble verdict-bubble">{line(turn.reaction, turn.reactTake)}<p>{turn.reactionEn}</p></div>
          : turn ? <p className="seat-note">{turn.reactionEn}</p> : <p className="seat-note">{j.bio} Speaks {j.speaks}.</p>}
      </div>
      {turn && <dl className="seat-marks" aria-label={`${j.name}'s marks for ${bot}`}><Mark10 name="Feeling" n={turn.feeling} /><Mark10 name="Believed" n={turn.belief} /></dl>}
    </li>
  );
}
/** A row of ten lamps, like the meter on a tape deck. */
const Mark10 = ({ name, n }: { name: string; n: number }) => <div><dt>{name}</dt><dd><strong>{n}</strong><span className="lamps" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} data-lit={i < n || undefined} style={{ "--i": i } as React.CSSProperties} />)}</span></dd></div>;
