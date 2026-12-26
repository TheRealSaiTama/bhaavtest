"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { load } from "@/lib/player";
import { poster } from "@/lib/poster";
import { leaving, Roll, type RollVoice } from "@/lib/roll";
import { BHAAV, bhaav, bhaavName, toDo, TRACKS, USUAL, type Question, type Reveal, type Track } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { PlayIcon, StopIcon } from "./Icon";

import { CopyLink, ShareRow } from "./Share";

interface Answered { question: Question; answer: string; reveal: Reveal }

const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const PEEK = 24; // --peek in globals.css
const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* not every phone allows it */ } };

async function fetchRound(tracks: Track[]): Promise<Question[]> {
  const r = await fetch(`/api/round?tracks=${tracks.join(",")}`);
  const { questions } = (await r.json()) as { questions: Question[] };
  if (!r.ok || !questions.length) throw new Error("no round");
  return questions;
}

/** The whole test: paper, pen, seven inks, and the truth. */
export function Machine({ questions, available, speaks, source, sample, title, back, aside }: {
  /** `available` is what the picker offers. Leave it empty when everyone should hear the same round. */
  questions: Question[]; available: Track[]; speaks: Track[]; source: "arena" | "link" | "bot"; sample?: { key: string; delivery: string };
  title?: string;
  /** Where a studio voice's results live. */
  back?: string;
  /** Shares the first screen, then slides away once a voice plays. */
  aside?: React.ReactNode;
}) {
  const [round, setRound] = useState(questions);
  const [from, setFrom] = useState(source);
  const [at, setAt] = useState(0);
  const [tracks, setTracks] = useState(speaks);
  const [more, setMore] = useState(speaks.some((t) => !USUAL.includes(t)));
  const [answers, setAnswers] = useState<Answered[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [problem, setProblem] = useState<"" | "vote" | "round">("");
  const [waiting, setWaiting] = useState(false);
  const [opened, setOpened] = useState(true); // false once the printed headline has served its purpose

  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), printed = useRef<HTMLDivElement>(null), names = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), sheet = useRef<HTMLOListElement>(null);
  const roll = useRef<Roll | null>(null);
  const voices = useRef(new Map<Question, RollVoice[]>());
  const began = useRef(0);

  const question = round[at];
  const deck = useDeck(question?.clips ?? []);
  const who = question?.kind === "who";
  const heard = deck.heard.size;
  const ready = Boolean(question) && heard === question!.clips.length;
  const idle = opened && at === 0 && heard === 0 && answers.length === 0;
  const done = !question && answers.length > 0;

  // Where the paper meets whatever is below it: the waiting strip, the seven inks, the truth or the score.
  const room = useRef<() => [number, number]>(() => [0, 0]);
  room.current = () => {
    const b = box.current!, low = panel.current ?? band.current;
    const below = low === band.current && !heard ? PEEK : low?.offsetHeight ?? 0;
    b.style.setProperty("--low", `${below}px`);
    // On a phone, or beside the studio, the first stroke sits under the button instead of behind it.
    const above = idle && (b.clientWidth <= 820 || aside) ? printed.current!.lastElementChild!.getBoundingClientRect().bottom - b.getBoundingClientRect().top : 0;
    return [above, b.clientHeight - below];
  };

  // One canvas for the life of the page.
  useBrowserLayout(() => {
    const r = new Roll(canvas.current!, (x, lanes) => {
      names.current?.querySelectorAll<HTMLElement>("span").forEach((n, i) => { n.style.transform = `translateY(${lanes[i] ?? 0}px)`; });
      const el = printed.current;
      if (el) { el.style.transform = `translate3d(${-x}px,0,0)`; el.style.opacity = String(leaving(x, innerWidth)); }
    });
    roll.current = r;
    const fit = () => {
      const b = box.current!;
      r.resize(b.clientWidth, b.clientHeight, ...room.current());
    };
    const watch = new ResizeObserver(fit);
    watch.observe(box.current!);
    fit();
    if (sample) load(sample.key).then((c) => r.sample(c.trace, bhaav(sample.delivery).ink), () => {});
    return () => { watch.disconnect(); r.destroy(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Blank paper as soon as the next voice is ready.
  useEffect(() => {
    if (question && deck.clips && !voices.current.has(question)) voices.current.set(question, roll.current!.feed(deck.clips.map((c) => c.trace)));
  }, [question, deck.clips]);
  useEffect(() => deck.watch((t) => {
    const v = question && voices.current.get(question)?.[deck.activeNow()];
    if (v) roll.current?.time(v, t);
  }), [deck, question]);
  useEffect(() => { if (!deck.playing) roll.current?.stop(); }, [deck.playing]);
  useEffect(() => { round[at + 1]?.clips.forEach((c) => void load(c).catch(() => {})); }, [round, at]);

  // The paper ends where the panel begins, so the stroke stays centred in what's left.
  useBrowserLayout(() => {
    roll.current?.setRoom(...room.current());
  }, [reveal, done, question, heard, more]);

  const play = useCallback((i = 0) => {
    const v = question && voices.current.get(question);
    if (!v) return;
    if (deck.playing && deck.active === i) return deck.stop();
    if (!began.current) began.current = performance.now();
    roll.current?.start(v[i]!, deck.heard.size === 0);
    deck.play(i);
  }, [deck, question]);

  async function choose(choice: string) {
    if (!question || !ready || (answer && problem !== "vote")) return;
    setAnswer(choice); setProblem("");
    buzz(12);
    try {
      const r = await fetch("/api/vote", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: question.q, answer: choice, source: from, ms: performance.now() - began.current }) });
      if (!r.ok) throw new Error(String(r.status));
      const seen = (await r.json()) as Reveal;
      roll.current?.reveal(voices.current.get(question) ?? [], seen.check ? "#858c89" : bhaav(seen.delivery).ink);
      setReveal(seen);
      setAnswers((all) => [...all, { question, answer: choice, reveal: seen }]);
    } catch {
      setProblem("vote");
    }
  }

  // The truth floods the band from the key that was right.
  useBrowserLayout(() => {
    const p = panel.current, b = band.current;
    if (!reveal || !p) return;
    p.focus({ preventScroll: true });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const key = b?.querySelector<HTMLElement>(`[data-key="${reveal.truth}"]`)?.getBoundingClientRect(), area = p.getBoundingClientRect();
    if (key) p.animate([
      { clipPath: `inset(${key.top - area.top}px ${area.right - key.right}px ${area.bottom - key.bottom}px ${key.left - area.left}px)` },
      { clipPath: "inset(0 0 0 0)" },
    ], { duration: 460, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, [reveal]);

  function clearQuestion() { setAnswer(null); setReveal(null); setProblem(""); began.current = 0; }

  async function another() {
    setWaiting(true); setProblem("");
    try {
      const next = await fetchRound(tracks);
      if (done) { roll.current?.clear(); voices.current.clear(); }
      setOpened(false);
      clearQuestion();
      setAnswers([]); setRound(next); setAt(0); setFrom("arena");
    } catch {
      setProblem("round");
    }
    setWaiting(false);
  }
  const lastOfLink = from === "link" && at === round.length - 1;
  const next = () => { if (lastOfLink) void another(); else { clearQuestion(); setAt(at + 1); } };

  async function speak(track: Track) {
    const now = tracks.includes(track) ? tracks.filter((t) => t !== track) : [...tracks, track];
    if (!now.length) return;
    setTracks(now);
    try { setRound(await fetchRound(now)); } catch { setProblem("round"); }
  }

  // Keep keyboard and screen reader users in place when the question changes.
  useEffect(() => {
    if (at === 0 && opened) return;
    box.current?.querySelector<HTMLElement>(".bar .play")?.focus({ preventScroll: true });
    if (at === 0) box.current?.scrollIntoView({ block: "start" });
  }, [at, opened, round]);

  const live = useRef({ choose, play, next, reveal, who, question });
  live.current = { choose, play, next, reveal, who, question };
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const on = e.target as HTMLElement, now = live.current;
      if (e.metaKey || e.ctrlKey || e.altKey || on.closest("input, select, textarea") || !now.question) return;
      if (e.key === " " && !on.closest("button, a")) { e.preventDefault(); now.play(0); }
      if (e.key === "Enter" && now.reveal && !on.closest("button, a")) now.next();
      const n = Number(e.key), choice = now.who ? now.question.clips[n - 1] : BHAAV[n - 1]?.id;
      if (choice) void now.choose(choice);
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);

  const scored = useMemo(() => answers.filter((a) => !a.reveal.check), [answers]);
  const right = scored.filter((a) => a.reveal.correct).length;

  // Everyone else on the same voices, leaving out the answers just given.
  const others = useMemo(() => scored.reduce((sum, a) => {
    const t = a.reveal.tally ?? {}, all = Object.values(t).reduce((x, y) => x + y, 0), mine = t[a.answer] ? 1 : 0;
    return { right: sum.right + (t[a.reveal.truth] ?? 0) - (a.reveal.correct ? mine : 0), of: sum.of + all - mine };
  }, { right: 0, of: 0 }), [scored]);

  // At the end every stroke leaves the roll and lines up on one sheet.
  useBrowserLayout(() => {
    if (!done || !sheet.current || !roll.current) return;
    box.current!.scrollIntoView({ block: "start" });
    const place = () => {
      const area = box.current!.getBoundingClientRect();
      const cells = [...sheet.current!.querySelectorAll<HTMLElement>(".cell")];
      roll.current!.sheet(scored.flatMap((a, i) => {
        const all = voices.current.get(a.question), r = cells[i]?.getBoundingClientRect();
        const voice = all?.[a.question.kind === "who" ? a.question.clips.indexOf(a.reveal.truth) : 0];
        return voice && r ? [{ voice, x: r.left - area.left, y: r.top - area.top, width: r.width, height: r.height }] : [];
      }));
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [done, scored]);

  const text = `I heard ${right} of ${scored.length} feelings right in these voices. Can you beat me?`;
  async function share() {
    const blob = await poster(roll.current!, { right, of: scored.length, strokes: scored.flatMap((a) => {
      const all = voices.current.get(a.question), voice = all?.[a.question.kind === "who" ? a.question.clips.indexOf(a.reveal.truth) : 0];
      return voice ? [{ voice, delivery: a.reveal.delivery, correct: a.reveal.correct, label: a.question.kind === "who" ? "fooled me" : `I heard ${bhaavName(a.answer).toLowerCase()}` }] : [];
    }) });
    const file = new File([blob], "bhaavtest.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `${text} ${location.origin}/score/${right}-${scored.length}` }).catch(() => {});
    } else {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "bhaavtest.png" });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  }

  const ask = who ? "Which one is the human?" : "What do you hear?";
  return (
    <section ref={box} className={`machine${done ? " done" : ""}${aside ? " split" : ""}${title ? " titled" : ""}`}
      onPointerMove={(e) => { if (e.pointerType === "mouse") { const b = box.current!.getBoundingClientRect(); roll.current?.point(e.clientX - b.left, e.clientY - b.top); } }}>
      <canvas ref={canvas} className="roll" role="img" aria-label="A roll of paper. A pen draws each voice as it plays." />

      {opened && <div className="printed" ref={printed} inert={!idle}>
        <h1>{title ? title : source === "link" ? (questions[0]?.kind === "who" ? "Which one is the human?" : "What is this voice feeling?") : "Did humans hear it?"}</h1>
        <p>{who ? "One of these voices is a person. The other is an AI." : "An AI was told to act one feeling. Play it and say what you hear."}</p>
        <div className="row">
          {(question?.clips ?? [""]).map((c, i, all) => (
            <button key={c || i} className="play" disabled={!deck.clips} onClick={() => play(i)}><PlayIcon />{all.length > 1 ? `Play voice ${i + 1}` : "Play the voice"}</button>
          ))}
          {deck.failed && <button className="plain-button" onClick={deck.retry}>It didn&apos;t load. Try again</button>}
        </div>
        {available.length > 1 && source === "arena" && (
          <fieldset className="speak"><legend>I understand</legend>
            {TRACKS.filter((t) => available.includes(t.id) && (more || USUAL.includes(t.id))).map((t) => <label key={t.id}><input type="checkbox" checked={tracks.includes(t.id)} onChange={() => speak(t.id)} /> {t.name}</label>)}
            {!more && available.length > USUAL.length && <button type="button" className="quiet-link" onClick={() => setMore(true)}>{available.length - USUAL.length} more languages</button>}
          </fieldset>
        )}
      </div>}

      {aside && <aside className="aside" inert={!idle}>{aside}</aside>}

      {who && !idle && question && (
        <div className="lane-names" ref={names} aria-hidden="true">{question.clips.map((c, i) => <span key={c}>Voice {i + 1}{reveal && (c === reveal.truth ? ", the person" : ", the machine")}</span>)}</div>
      )}

      {!idle && question && (
        <div className="bar">
          <h2>{reveal ? "" : ask}</h2>
          <div className="row">
            {question.clips.map((c, i, all) => {
              const on = deck.playing && deck.active === i;
              return <button key={c} className="play small" aria-pressed={on} disabled={!deck.clips} onClick={() => play(i)}>{on ? <StopIcon /> : <PlayIcon />}{on ? "Stop" : all.length > 1 ? `Voice ${i + 1}` : heard ? "Again" : "Play"}</button>;
            })}
          </div>
          {deck.failed && <button className="plain-button" onClick={deck.retry}>It didn&apos;t load. Try again</button>}
          {round.length > 1 && !reveal && <p className="count">{at + 1} of {round.length}</p>}
        </div>
      )}

      {question && (
        <div ref={band} className={`band${heard ? " up" : ""}${who ? " two" : ""}`} role="group" aria-label={ask}>
          {who ? question.clips.map((c, i) => (
            <button key={c} data-key={c} className="slab" disabled={!ready || Boolean(answer && problem !== "vote")} aria-pressed={answer === c} style={{ "--ink": i ? "var(--rule)" : "var(--ink-black)", "--on": i ? "var(--ink-black)" : "var(--light)" } as React.CSSProperties}
              onPointerDown={() => buzz(6)} onClick={() => choose(c)}><span>Voice {i + 1} is human</span></button>
          )) : BHAAV.map((b) => (
            <button key={b.id} data-key={b.id} className="slab" disabled={!ready || Boolean(answer && problem !== "vote")} aria-pressed={answer === b.id} style={{ "--ink": b.ink, "--on": b.text } as React.CSSProperties}
              onPointerDown={() => buzz(6)} onClick={() => choose(b.id)}><span>{b.en}</span><span lang="hi">{b.hi}</span></button>
          ))}
          {problem === "vote" && <p className="alert" role="alert">Your answer didn&apos;t go through. Check your connection, then press it again.</p>}
        </div>
      )}

      {reveal && question && (
        <div ref={panel} className="truth" tabIndex={-1} aria-live="polite"
          style={{ "--ink": reveal.check ? "var(--rule)" : bhaav(reveal.delivery).ink, "--on": reveal.check ? "var(--ink-black)" : bhaav(reveal.delivery).text } as React.CSSProperties}>
          <Truth reveal={reveal} answer={answer!} question={question} />
          {!reveal.check && <Flags key={question.q} q={question.q} words={reveal.words} />}
          <div className="go">
            <button className="next" onClick={next} disabled={waiting}>{lastOfLink ? "Play a full round" : at + 1 < round.length ? "Next voice" : "See your sheet"}</button>
            {problem === "round" && <p role="alert">The next round didn&apos;t load. Try again.</p>}
          </div>
        </div>
      )}

      {done && (
        <>
          <ol className="sheet" ref={sheet}>
            {scored.map((a) => (
              <li key={a.question.q}>
                <div className="cell" />
                <p><strong>{bhaavName(a.reveal.delivery)}</strong> {a.reveal.correct ? (a.question.kind === "who" ? "you found the human" : "you heard it") : a.question.kind === "who" ? "fooled you" : `you heard ${bhaavName(a.answer).toLowerCase()}`}</p>
                {from !== "bot" && <CopyLink path={`/v/${a.question.q}`} className="quiet-link">Copy vote link</CopyLink>}
              </li>
            ))}
          </ol>
          <div className="score" ref={panel}>
            <h2>You heard {right} of {scored.length}</h2>
            <div className="row">
              {from === "bot" && back ? <Link className="next" href={back}>See what others heard</Link> : <button className="next" onClick={share}>Share your sheet</button>}
              <ShareRow path={from === "bot" && back ? `${back}/test` : `/score/${right}-${scored.length}`} text={text} />
            </div>
            <div className="row">
              <button className="plain-button" onClick={another} disabled={waiting}>{from === "bot" ? "Play the full test" : "Play another round"}</button>
              <Link className="plain-button" href="/results">See the results</Link>
            </div>
            {others.of >= 5 && <p>Other listeners were right {others.right} of {others.of} times on these voices.</p>}
            {!scored.some((a) => a.reveal.saved) && <p>These answers weren&apos;t saved, because this site isn&apos;t collecting results yet.</p>}
            {problem === "round" && <p role="alert">The next round didn&apos;t load. Try again.</p>}
          </div>
        </>
      )}
      <noscript><p className="alert">BhaavTest plays and draws voices in your browser, so it needs JavaScript.</p></noscript>
    </section>
  );
}

function Truth({ reveal, answer, question }: { reveal: Reveal; answer: string; question: Question }) {
  const who = question.kind === "who", told = bhaav(reveal.delivery);
  if (reveal.check) return (
    <div className="verdict"><h2>{reveal.correct ? "You were listening" : "That was a check"}</h2>
      <p>{reveal.correct ? "That one was an attention check. It doesn't affect your score." : `The clip asked for ${bhaavName(reveal.truth)}. Your answers won't count towards the results.`}</p></div>
  );
  const total = Object.values(reveal.tally ?? {}).reduce((a, b) => a + b, 0), agreed = reveal.tally?.[reveal.truth] ?? 0;
  return (
    <div className={who ? "verdict long" : "verdict"}>
      <h2>{who ? (reveal.correct ? "You found the human" : "The machine fooled you") : <>{told.en} <span lang="hi">{told.hi}</span></>}</h2>
      <p>
        {who ? `Both were asked ${toDo(reveal.delivery)}.` : reveal.correct ? "You heard it." : `You heard ${bhaavName(answer).toLowerCase()}.`}{" "}
        {!who && (reveal.model.includes("human") ? "This was a person." : `This was ${reveal.model}.`)}
        {total >= 5 ? ` ${agreed} of ${total} listeners got it right.` : total === 1 ? " You're the first to answer it." : total > 1 ? ` ${total} people have answered it so far.` : ""}
      </p>
      <p className="spoken" lang={reveal.lang}>{reveal.words}</p>
      {reveal.wordsRight !== null && <p>{reveal.wordsRight ? "Saaras, the speech checker, got every word." : "Saaras, the speech checker, heard different words."}</p>}
    </div>
  );
}

/** Faults only an ear catches. The words are on screen by now, so people can compare. */
function Flags({ q, words }: { q: string; words: string }) {
  const [on, setOn] = useState({ stray: false, dropped: false });
  const [failed, setFailed] = useState(false);
  function toggle(name: "stray" | "dropped") {
    const was = on, now = { ...on, [name]: !on[name] };
    setOn(now); setFailed(false);
    fetch("/api/vote", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q, ...now }) })
      .then((r) => { if (!r.ok) throw new Error(); }).catch(() => { setOn(was); setFailed(true); });
  }
  return (
    <fieldset className="flags" aria-label={`Anything wrong with "${words}"?`}>
      <label><input type="checkbox" checked={on.stray} onChange={() => toggle("stray")} /> I heard a stray sound</label>
      <label><input type="checkbox" checked={on.dropped} onChange={() => toggle("dropped")} /> A word was missing or garbled</label>
      {failed && <p role="alert">That didn&apos;t save. Try again.</p>}
    </fieldset>
  );
}

