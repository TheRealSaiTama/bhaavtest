"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { borrowed, current, KINDS, language, LANGUAGES, LIMITS, TEN, voiceLike, type Bot, type Take } from "@/lib/studio";
import { BHAAV, bhaav, type Track } from "@/lib/types";
import { PlayOne } from "./PlayOne";
import { ShareRow } from "./Share";
import { Lanes, Rolling } from "./Trial";

async function send<T>(path: string, body: object, method = "POST"): Promise<T> {
  const r = await fetch(`/api/studio/${path}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const data = await r?.json().catch(() => null) as (T & { error?: string }) | null;
  if (!r?.ok || !data) throw new Error(data?.error ?? "The connection dropped. Try again.");
  return data;
}
const said = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
export const HANDOFF = "bhaavtest-idea"; // the homepage leaves an idea here, so only a real press can start a build

export function Studio({ presets, open, start, recent }: { presets: Bot[]; open: boolean; start: string | null; recent: { id: string; name: string; idea: string; track: string; style: string }[] }) {
  const [bot, setBot] = useState<Bot | null>(() => presets.find((p) => p.id === start) ?? null);
  const [idea, setIdea] = useState(""), [track, setTrack] = useState<Track>("hinglish");
  const [busy, setBusy] = useState<"" | "write" | "rewrite" | "save" | "publish">("");
  const [waiting, setWaiting] = useState<ReadonlySet<string>>(new Set());
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [took, setTook] = useState<number | null>(null);
  const result = useRef<HTMLElement>(null), live = useRef(bot);
  live.current = bot;
  const ready = Boolean(bot && presets.some((p) => p.id === bot.id));
  const problem = (where: string, text: string) => setProblems((p) => ({ ...p, [where]: text }));

  /** Changes the bot on screen, unless the visitor has moved on to another one. */
  const change = useCallback((id: string, fn: (b: Bot) => Bot) => setBot((b) => (b?.id === id ? fn(b) : b)), []);

  const speak = useCallback(async (id: string, slot: string) => {
    setWaiting((w) => new Set(w).add(slot)); problem(slot, "");
    try {
      const { take } = await send<{ take: Take }>("speak", { bot: id, slot });
      change(id, (b) => ({ ...b, takes: { ...b.takes, [slot]: take } }));
    } catch (e) { problem(slot, said(e)); }
    setWaiting((w) => { const n = new Set(w); n.delete(slot); return n; });
  }, [change]);

  const sayAll = useCallback(async (b: Bot) => {
    const todo = b.lines.map((_, i) => `line-${i}`).filter((s) => !current(b, s));
    // Three at a time keeps us under Sarvam's limit with a few people building at once.
    await Promise.all([0, 1, 2].map(async () => { for (let s = todo.shift(); s; s = todo.shift()) await speak(b.id, s); }));
  }, [speak]);

  const build = useCallback(async (what: string, where: Track) => {
    const began = performance.now();
    setBusy("write"); setProblems({}); setBot(null); setTook(null);
    try {
      const { bot: made } = await send<{ bot: Bot }>("build", { idea: what, track: where });
      setBot(made); setBusy("");
      await sayAll(made);
      setTook(performance.now() - began);
      const { greetings } = await send<{ greetings: Bot["greetings"] }>("greetings", { bot: made.id });
      change(made.id, (b) => ({ ...b, greetings }));
    } catch (e) { problem(live.current ? "greetings" : "build", said(e)); }
    setBusy("");
  }, [sayAll, change]);

  useEffect(() => {
    let left = "";
    try { left = sessionStorage.getItem(HANDOFF) ?? ""; sessionStorage.removeItem(HANDOFF); } catch { /* storage can be off */ }
    if (!left) return;
    setIdea(left);
    if (open) void build(left, "hinglish");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (busy === "write" || (bot && start === bot.id)) result.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [busy === "write", start]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(patch: Partial<Pick<Bot, "name" | "voice" | "style" | "lines">>, then?: string) {
    if (!bot) return;
    const before = bot, where = then ?? "setup";
    setBot({ ...bot, ...patch }); setBusy("save"); problem(where, "");
    try {
      const { bot: saved } = await send<{ bot: Bot }>("bot", { bot: bot.id, ...patch }, "PATCH");
      change(bot.id, (b) => ({ ...b, ...saved, takes: b.takes }));
      setBusy("");
      if (then) await speak(bot.id, then);
    } catch (e) { setBot(before); problem(where, said(e)); }
    setBusy("");
  }

  async function rewrite(prompt: string, to: Track) {
    if (!bot) return;
    const id = bot.id;
    setBusy("rewrite"); setProblems({});
    try {
      const { bot: next } = await send<{ bot: Bot }>("rewrite", { bot: id, prompt, track: to });
      setBot(next); setBusy("");
      await sayAll(next);
      const { greetings } = await send<{ greetings: Bot["greetings"] }>("greetings", { bot: id });
      change(id, (b) => ({ ...b, greetings }));
    } catch (e) { problem("setup", said(e)); }
    setBusy("");
  }

  async function publish() {
    if (!bot) return;
    setBusy("publish"); problem("publish", "");
    try { const { bot: out } = await send<{ bot: Bot }>("publish", { bot: bot.id }); change(bot.id, (b) => ({ ...b, published: true, takes: { ...b.takes, ...out.takes } })); }
    catch (e) { problem("publish", said(e)); }
    setBusy("");
  }

  return (
    <article className="page studio">
      <h1>Crash-test a voice bot</h1>
      <p className="lead">{open ? "Describe it." : "Pick one of these four."} Sarvam writes five lines to break it, acts them out and checks every word. Then real people say if they felt it.{!open && " Building new voices is switched off right now."}</p>

      {open && <form className="idea" onSubmit={(e) => { e.preventDefault(); if (idea.trim()) void build(idea.trim(), track); }}>
        <label className="sr" htmlFor="idea">Describe the voice</label>
        <textarea id="idea" rows={2} maxLength={LIMITS.idea} value={idea} placeholder="A strict Delhi gym trainer who roasts my form" onChange={(e) => setIdea(e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <div className="row">
          <label className="pick">It speaks
            <select value={track} onChange={(e) => setTrack(e.target.value as Track)}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}{l.guest ? ", Hindi voice" : ""}</option>)}</select>
          </label>
          <button className="next" disabled={!idea.trim() || busy === "write"}>Build it</button>
        </div>
        {problems.build && <p className="notice" role="alert">{problems.build}</p>}
      </form>}

      {presets.length > 0 && <div className="shelf" role="group" aria-label="Ready-made voices">
        {presets.map((p) => { const b = bhaav(p.style); return (
          <button key={p.id} aria-pressed={bot?.id === p.id} style={{ "--ink": b.ink, "--on": b.text } as React.CSSProperties}
            onClick={() => { setBot(p); setProblems({}); setTook(null); requestAnimationFrame(() => result.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); }}>
            <strong>{p.name}</strong><span>{p.idea}</span></button>); })}
      </div>}

      <section ref={result} className="made" aria-live="off">
        {busy === "write" && <Rolling>Sarvam 105B is writing the bot and five lines to break it</Rolling>}
        {bot && <>
          <header className="bot-head">
            <h2>{bot.name}</h2>
            <p>{bot.idea}</p>
            {took !== null && <p><strong>Built, spoken and checked in {Math.max(2, Math.round(took / 1000))} seconds.</strong></p>}
          </header>

          <Settings key={`${bot.id}/${bot.track}/${bot.prompt}`} bot={bot} locked={ready || !open} busy={busy} onSave={save} onRewrite={rewrite} problem={problems.setup} />

          <section aria-label="Five lines to break it">
            <h3>Five lines to break it</h3>
            <ol className="trials">
              {bot.lines.map((x, i) => <TrialRow key={`${bot.id}/${bot.track}/${i}`} bot={bot} i={i} locked={ready || !open} waiting={waiting} problem={problems[`line-${i}`] || problems[`compare-${i}-flash`] || problems[`compare-${i}-v3`]}
                onSpeak={(slot) => speak(bot.id, slot)} onLine={(line) => save({ lines: bot.lines.map((y, j) => (j === i ? { ...y, ...line } : y)) }, `line-${i}`)} />)}
            </ol>
          </section>

          <Greetings bot={bot} locked={ready || !open} waiting={waiting} problems={problems} onSpeak={(slot) => speak(bot.id, slot)} />

          <section className="judge">
            <h3>Did people feel it?</h3>
            {bot.published ? <>
              <p>{bot.name} has its own page. Send the blind test to a few people, and the badge fills up as they answer.</p>
              <div className="row"><Link className="next" href={`/bot/${bot.id}/test`}>Take the blind test</Link><Link className="plain-button" href={`/bot/${bot.id}`}>Open its page</Link></div>
              <div className="row"><ShareRow path={`/bot/${bot.id}/test`} text={`I built a voice bot called ${bot.name}. Can you hear what it's feeling?`} /></div>
            </> : <>
              <p>Its own lines give the feeling away, so listeners hear it say one neutral sentence three ways. It gets a public page and a link to share.</p>
              <div className="row"><button className="next" disabled={!open || Boolean(busy)} onClick={publish}>{busy === "publish" ? "Publishing" : "Test it on real people"}</button></div>
            </>}
            {problems.publish && <p role="alert">{problems.publish}</p>}
          </section>
          {ready && open && <p className="lead">This one was made earlier. <button className="quiet-link" onClick={() => { setIdea(bot.idea); setTrack(bot.track); void build(bot.idea, bot.track); }}>Build a fresh one from the same idea</button></p>}
        </>}
      </section>

      {recent.length > 0 && <section className="made"><h3>Voices people built</h3><ul className="finds">{recent.map((r) => <li key={r.id}><div><p className="said">{r.name}</p><p>{r.idea}</p></div><Link className="plain-button" href={`/bot/${r.id}`}>Hear it</Link></li>)}</ul></section>}
    </article>
  );
}

function Settings({ bot, locked, busy, problem, onSave, onRewrite }: {
  bot: Bot; locked: boolean; busy: string; problem: string | undefined;
  onSave: (p: Partial<Pick<Bot, "voice" | "style">>) => void; onRewrite: (prompt: string, track: Track) => void;
}) {
  const [prompt, setPrompt] = useState(bot.prompt), [track, setTrack] = useState(bot.track), l = language(bot.track)!;
  const changed = prompt.trim() !== bot.prompt || track !== bot.track;
  if (locked) return <div className="setup"><div><h3>System prompt</h3><p className="prompt">{bot.prompt}</p></div><dl><div><dt>Language</dt><dd>{l.name}</dd></div><div><dt>Voice</dt><dd>{l.voices.find((v) => v.id === bot.voice)?.name}</dd></div><div><dt>Usual feeling</dt><dd>{bhaav(bot.style).en}</dd></div></dl></div>;
  return (
    <div className="setup">
      <div>
        <h3><label htmlFor="prompt">System prompt</label></h3>
        <textarea id="prompt" className="prompt" rows={7} maxLength={LIMITS.prompt} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </div>
      <div className="knobs">
        <label className="pick">Language<select value={track} onChange={(e) => setTrack(e.target.value as Track)}>{LANGUAGES.map((x) => <option key={x.id} value={x.id}>{x.name}{x.guest ? ", Hindi voice" : ""}</option>)}</select></label>
        <label className="pick">Voice<select value={bot.voice} disabled={Boolean(busy) || track !== bot.track} onChange={(e) => onSave({ voice: e.target.value })}>{l.voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <label className="pick">Usual feeling<select value={bot.style} disabled={Boolean(busy)} onChange={(e) => onSave({ style: e.target.value })}>{BHAAV.map((b) => <option key={b.id} value={b.id}>{b.en}</option>)}</select></label>
        {changed && <button className="next" disabled={Boolean(busy)} onClick={() => onRewrite(prompt.trim(), track)}>{busy === "rewrite" ? "Writing" : "Write new lines"}</button>}
        {busy === "rewrite" && <Rolling>Sarvam 105B is writing new lines</Rolling>}
        {problem && <p className="notice" role="alert">{problem}</p>}
      </div>
    </div>
  );
}

function TrialRow({ bot, i, locked, waiting, problem, onSpeak, onLine }: {
  bot: Bot; i: number; locked: boolean; waiting: ReadonlySet<string>; problem: string | undefined;
  onSpeak: (slot: string) => void; onLine: (line: { text?: string; delivery?: string }) => void;
}) {
  const line = bot.lines[i]!, kind = KINDS.find((k) => k.id === line.kind)!, l = language(bot.track)!, b = bhaav(line.delivery);
  const [text, setText] = useState(line.text);
  useEffect(() => setText(line.text), [line.text]);
  const main = `line-${i}`, older = [`compare-${i}-flash`, `compare-${i}-v3`], now = current(bot, main);
  const takes = useMemo(() => [main, ...older].flatMap((s) => current(bot, s) ?? []), [bot, i]); // eslint-disable-line react-hooks/exhaustive-deps
  const speaking = waiting.has(main), comparing = older.some((s) => waiting.has(s)), missed = now?.check?.words === "right" ? [] : now?.check?.missed ?? [];
  return (
    <li>
      <div className="trial-head"><h4>{kind.name}</h4><p>{kind.why}</p></div>
      <div className="trial-line">
        {locked ? <p className="said" lang={l.code}>{line.text.split(" ").map((w, n) => <span key={n}>{missed.includes(n) ? <mark>{w}</mark> : w} </span>)}</p>
          : <textarea className="said" lang={l.code} rows={1} maxLength={LIMITS.line} value={text} aria-label={`Line ${i + 1}, ${kind.name}`} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} />}
        {line.en && <p>{line.en}</p>}
        <div className="row">
          {!locked && <label className="ink-pick" style={{ "--ink": b.ink, "--on": b.text } as React.CSSProperties}><span className="sr">Say it</span>
            <select value={line.delivery} disabled={speaking} onChange={(e) => onLine({ delivery: e.target.value })}>{BHAAV.map((x) => <option key={x.id} value={x.id}>{x.en}</option>)}</select></label>}
          {!locked && text.trim() !== line.text && text.trim() && <button className="play small" onClick={() => onLine({ text: text.trim() })}>Say the new line</button>}
          {!locked && !now && !speaking && text.trim() === line.text && <button className="play small" onClick={() => onSpeak(main)}>{bot.takes[main] ? "Say it again" : "Say it"}</button>}
          {!locked && now && takes.length < 3 && !comparing && <button className="plain-button" onClick={() => older.filter((s) => !current(bot, s)).forEach(onSpeak)}>Compare with older models</button>}
        </div>
        {problem && <p className="notice" role="alert">{problem}</p>}
      </div>
      <Lanes takes={takes} waiting={speaking ? "Speaking, then checking the words" : comparing ? "Asking v4 Flash and v3" : undefined} />
    </li>
  );
}

export function Greetings({ bot, locked, waiting, problems, onSpeak }: { bot: Bot; locked: boolean; waiting: ReadonlySet<string>; problems: Record<string, string>; onSpeak: (slot: string) => void }) {
  const rows = [language(bot.track)!, ...TEN.filter((l) => l.id !== bot.track)];
  const some = Object.keys(bot.greetings).length > 0;
  return (
    <section aria-label="Its greeting in other languages">
      <h3>Its hello, in {TEN.length} Indian languages</h3>
      <p>&ldquo;{bot.greetingEn}&rdquo; Translated by Mayura, from English.</p>
      <ul className="finds hellos">
        {rows.map((l) => {
          const slot = `greet-${l.id}`, text = l.id === bot.track ? bot.greeting : bot.greetings[l.id], take = current(bot, slot);
          return (
            <li key={l.id}>
              <div><p>{l.name}{borrowed(l, l.id === bot.track ? bot.voice : voiceLike(l, bot.voice).id) ? ", read by a Hindi voice" : ""}</p>{text ? <p className="said" lang={l.code}>{text}</p> : <p className="said faint">{some || locked ? "Not translated" : "Translating"}</p>}{problems[slot] && <p role="alert">{problems[slot]}</p>}</div>
              {take ? <PlayOne key={take.key} clip={take.key} label={`the greeting in ${l.name}`} /> : !locked && text && <button className="play small" disabled={waiting.has(slot)} onClick={() => onSpeak(slot)}>{waiting.has(slot) ? "Speaking" : "Say it"}</button>}
            </li>
          );
        })}
      </ul>
      {problems.greetings && <p className="notice" role="alert">{problems.greetings}</p>}
    </section>
  );
}
