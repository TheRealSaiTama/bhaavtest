"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Portrait } from "@/lib/look";
import { prime, unlock } from "@/lib/player";
import { borrowed, current, language, LANGUAGES, LIMITS, STORIES, TEN, voiceLike, type Bot, type Take } from "@/lib/studio";
import { staged, Told, type Step } from "@/lib/staged";
import { BHAAV, bhaav, type Track } from "@/lib/types";
import { Cues, Pen, type Cue } from "./Cues";
import { Idea } from "./Idea";
import { Kinetic } from "./Kinetic";
import { PlayOne } from "./PlayOne";
import { ShareRow } from "./Share";
import { Stage } from "./Stage";

/** Asks for one recording. The voice arrives first and can play at once, and the word check follows. */
async function record(bot: string, slot: string, got: (take: Take) => void) {
  const r = await fetch("/api/studio/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bot, slot }), signal: AbortSignal.timeout(45_000) }).catch(() => null);
  if (!r?.ok || !r.body) throw new Error(((await r?.json().catch(() => null)) as { error?: string } | null)?.error ?? "The connection dropped. Press the story to try again.");
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "", heard = false;
  const take = (line: string) => {
    if (!line.trim()) return;
    const m = JSON.parse(line) as { take?: Take; audio?: string };
    if (m.take && m.audio) prime(m.take.key, m.audio);
    if (m.take) { heard = true; got(m.take); }
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      text += value ?? "";
      const lines = text.split("\n");
      text = done ? "" : lines.pop()!;
      lines.forEach(take);
      if (done) break;
    }
  } catch (e) { if (!heard) throw e; } // the voice made it, only its word check didn't
}

const send = <T,>(path: string, body: object, method = "POST", onStep?: (s: Step) => void) => staged<T>(`/api/studio/${path}`, body, onStep, method);
/** Where 105B is with a new character. Every tick here is something the server has really finished. */
interface Writing { at: number; draft: number; told: string[] }
const BEGIN: Writing = { at: 0, draft: 0, told: [] };
const writing = (w: Writing, s: Step): Writing => s.step === "write" ? { at: 1, draft: Number(s.draft), told: [] } : s.step === "story" ? { ...w, told: [...w.told, String(s.id)] } : s.step === "subtitles" ? { ...w, at: 2 } : w;
const cast = (w: Writing): Cue[] => [
  { id: "read", text: w.at ? "The idea is fine" : "Reading your idea" },
  { id: `write-${w.draft}`, text: w.at > 1 ? "Five stories written" : w.draft ? "That draft was flat, so 105B is writing a better one" : "Sarvam 105B is writing their five stories", parts: STORIES.map((k) => ({ name: bhaav(k.id).en, ink: bhaav(k.id).ink, on: bhaav(k.id).text, done: w.told.includes(k.id) })) },
  { id: "subtitles", text: "Picking a face and adding English subtitles" },
];
const said = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
export const HANDOFF = "bhaavtest-idea"; // the homepage leaves an idea here, so only a real press can start a build

export function Studio({ presets, open, start, recent }: { presets: Bot[]; open: boolean; start: string | null; recent: { id: string; name: string; idea: string; track: string; style: string }[] }) {
  const [bot, setBot] = useState<Bot | null>(() => presets.find((p) => p.id === start) ?? null);
  const [idea, setIdea] = useState(""), [track, setTrack] = useState<Track>("hinglish");
  const [busy, setBusy] = useState<"" | "write" | "rewrite" | "save" | "publish">("");
  const [waiting, setWaiting] = useState<ReadonlySet<string>>(new Set());
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [hello, setHello] = useState<"" | "now">("");
  const [draft, setDraft] = useState(BEGIN), [doors, setDoors] = useState({ safe: false, takes: 0 }), [lost, setLost] = useState<{ idea: string; track: Track; retry: boolean } | null>(null);
  const [took, setTook] = useState<number | null>(null), [fresh, setFresh] = useState("");
  const result = useRef<HTMLElement>(null), form = useRef<HTMLFormElement>(null), live = useRef(bot), scene = useRef(0);
  live.current = bot;
  const ready = Boolean(bot && presets.some((p) => p.id === bot.id));
  const problem = (where: string, text: string) => setProblems((p) => ({ ...p, [where]: text }));

  /** Changes the bot on screen, unless the visitor has moved on to another one. */
  const change = useCallback((id: string, fn: (b: Bot) => Bot) => setBot((b) => (b?.id === id ? fn(b) : b)), []);

  // One recording per scene at a time, and never before a change to the voice or the line has been saved.
  // The drawn face performs straight away. Paintings replace it one frame at a time: the resting face, the talking one, then a feeling when its story comes up.
  const [painting, setPainting] = useState(""), faces = useRef<{ id: string; keys: Record<string, string>; asked: Set<string>; off: boolean }>({ id: "", keys: {}, asked: new Set(), off: false });
  const paint = useCallback(async (id: string, frame: string) => {
    const f = faces.current;
    if (f.id !== id || f.off || f.asked.has(frame) || (frame !== "rest" && !f.keys.rest)) return;
    f.asked.add(frame);
    const got = await send<{ key: string | null }>("portrait", { bot: id, frame }).catch(() => null);
    if (faces.current !== f) return;
    if (!got?.key) { if (frame === "rest" || frame === "talk") f.off = true; return; }
    f.keys = { ...f.keys, [frame]: got.key };
    if (f.keys.rest && f.keys.talk) { const portrait = f.keys as unknown as Portrait; change(id, (b) => ({ ...b, portrait })); }
  }, [change]);
  const sit = useCallback(async (b: Bot, first: string) => {
    faces.current = { id: b.id, keys: {}, asked: new Set(), off: false };
    setPainting("Painting their portrait");
    await paint(b.id, "rest");
    if (faces.current.id === b.id && faces.current.keys.rest) setPainting("Teaching it to talk");
    await Promise.all([paint(b.id, "talk"), paint(b.id, first)]);
    setPainting("");
    const now = live.current; // a story they moved on to while the first pictures were being painted
    if (now?.id === b.id && now.lines[scene.current]) await paint(b.id, now.lines[scene.current]!.delivery);
  }, [paint]);

  const inFlight = useRef(new Map<string, Promise<void>>()), saving = useRef<Promise<unknown>>(Promise.resolve());
  const speak = useCallback((id: string, slot: string): Promise<void> => {
    // The same scene with new words, a new voice or a new feeling is a different recording.
    const b = live.current, line = b?.lines[Number(slot.split("-")[1])], same = [id, slot, b?.voice, b?.style, line?.text, line?.delivery].join("|"), now = inFlight.current.get(same);
    if (now) return now;
    const job = (async () => {
      setWaiting((w) => new Set(w).add(slot)); problem(slot, "");
      const quiet = () => setWaiting((w) => { const n = new Set(w); n.delete(slot); return n; });
      try {
        await saving.current;
        await record(id, slot, (take) => {
          // A recording that comes back after the scene has changed again is dropped.
          change(id, (b) => { const next = { ...b, takes: { ...b.takes, [slot]: take } }; return current(next, slot) ? next : b; });
          quiet();
        });
      } catch (e) { problem(slot, said(e)); }
      quiet(); inFlight.current.delete(same);
    })();
    inFlight.current.set(same, job);
    return job;
  }, [change]);

  const sayAll = useCallback(async (b: Bot, first?: () => void) => {
    const todo = b.lines.map((_, i) => `line-${i}`).filter((s) => !current(b, s));
    // The first scene goes alone at the front. Then three at a time, which keeps us under Sarvam's limit when a few people are casting at once.
    const lead = todo.length ? speak(b.id, todo.shift()!) : null;
    void lead?.then(first);
    await Promise.all([lead, ...[0, 1].map(async () => { for (let s = todo.shift(); s; s = todo.shift()) await speak(b.id, s); })]);
  }, [speak]);

  /** Each hello shows up as Mayura finishes it. */
  const greet = useCallback(async (id: string) => {
    problem("greetings", ""); setHello("now");
    try {
    const { greetings } = await send<{ greetings: Bot["greetings"] }>("greetings", { bot: id }, "POST", (s) => { if (s.step === "hello") change(id, (b) => ({ ...b, greetings: { ...b.greetings, [String(s.lang)]: String(s.text) } })); });
    change(id, (b) => ({ ...b, greetings }));
    } finally { setHello(""); }
  }, [change]);

  const build = useCallback(async (what: string, where: Track) => {
    const began = performance.now();
    setBusy("write"); setProblems({}); setBot(null); setTook(null); setDraft(BEGIN); setLost(null);
    live.current = null;
    try {
      const { bot: made } = await send<{ bot: Bot }>("build", { idea: what, track: where }, "POST", (s) => setDraft((w) => writing(w, s)));
      setIdea((now) => (now.trim() === what ? "" : now)); // the box is ready for the next idea
      setBot(made); setBusy("");
      setFresh(made.id);
      scene.current = 0;
      void sit(made, made.lines[0]!.delivery);
      await sayAll(made, () => setTook((t) => t ?? performance.now() - began));
      await greet(made.id);
    } catch (e) { if (live.current) problem("greetings", said(e)); else { problem("build", said(e)); setLost({ idea: what, track: where, retry: !(e instanceof Told) || e.retry }); } }
    setBusy("");
  }, [sayAll, sit, greet]);

  useEffect(() => {
    let left = "";
    try { left = sessionStorage.getItem(HANDOFF) ?? ""; sessionStorage.removeItem(HANDOFF); } catch { /* storage can be off */ }
    if (!left) return;
    let what = left, where: Track = "hinglish";
    try { const h = JSON.parse(left) as { idea: string; track: Track }; what = h.idea; where = h.track; } catch { /* an older tab left plain text */ }
    setIdea(what); setTrack(where);
    if (open) void build(what, where);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (busy === "write" || (bot && start === bot.id)) (result.current?.querySelector(".stage") ?? result.current)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [busy === "write", start]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once somebody walks in, the stage fills the screen.
  useEffect(() => { if (fresh) result.current?.querySelector(".stage")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [fresh]);

  async function save(patch: Partial<Pick<Bot, "name" | "voice" | "style" | "lines">>, then?: string) {
    if (!bot) return;
    const before = bot, where = then ?? "setup";
    setBot({ ...bot, ...patch }); setBusy("save"); problem(where, "");
    const work = send<{ bot: Bot }>("bot", { bot: bot.id, ...patch }, "PATCH");
    saving.current = work.catch(() => {});
    // A new voice or feeling is only worth something once you've heard it, so the scene on stage is done again straight away.
    const again = then ?? (patch.voice ? `line-${scene.current}` : "");
    try {
      const { bot: saved } = await work;
      change(bot.id, (b) => ({ ...b, ...saved, takes: b.takes }));
      setBusy("");
      if (again) await speak(bot.id, again);
    } catch (e) { setBot(before); problem(where, said(e)); }
    setBusy("");
  }

  async function retell(i: number) {
    if (!bot) return;
    const id = bot.id, slot = `story-${i}`, off = () => setWaiting((w) => { const n = new Set(w); n.delete(slot); return n; });
    setWaiting((w) => new Set(w).add(slot)); problem(slot, "");
    try {
      await saving.current;
      const { line } = await send<{ line: Bot["lines"][number] }>("retell", { bot: id, scene: i });
      change(id, (b) => ({ ...b, lines: b.lines.map((x, n) => (n === i ? line : x)) }));
      live.current = live.current && live.current.id === id ? { ...live.current, lines: live.current.lines.map((x, n) => (n === i ? line : x)) } : live.current;
      off();
      await speak(id, `line-${i}`);
    } catch (e) { problem(slot, said(e)); }
    off();
  }

  async function rewrite(prompt: string, to: Track) {
    if (!bot) return;
    const id = bot.id;
    setBusy("rewrite"); setProblems({}); setDraft(BEGIN);
    try {
      const { bot: next } = await send<{ bot: Bot }>("rewrite", { bot: id, prompt, track: to }, "POST", (s) => setDraft((w) => writing(w, s)));
      setBot(next); setBusy("");
      await sayAll(next);
      await greet(id).catch((e) => problem("greetings", said(e)));
    } catch (e) { problem("setup", said(e)); }
    setBusy("");
  }

  async function publish() {
    if (!bot) return;
    setBusy("publish"); problem("publish", ""); setDoors({ safe: false, takes: 0 });
    try { const { bot: out } = await send<{ bot: Bot }>("publish", { bot: bot.id }, "POST", (s) => setDoors((d) => (s.step === "safe" ? { ...d, safe: true } : { ...d, takes: d.takes + 1 }))); change(bot.id, (b) => ({ ...b, published: true, takes: { ...b.takes, ...out.takes } })); }
    catch (e) { problem("publish", said(e)); }
    setBusy("");
  }

  const pick = (p: Bot) => {
    setBot(p); setProblems({}); setTook(null); setLost(null);
    requestAnimationFrame(() => (result.current?.querySelector(".stage") ?? result.current)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  const locked = ready || !open;

  return (
    <article className="page studio">
      <Kinetic as="h1">Cast a voice</Kinetic>
      <p className="lead">{open ? "Describe anyone. They walk in, talk like it and tell you five stories. Then strangers decide if they believed it." : "These four are ready to perform. Play their stories, then decide if you believe them. New casting is closed right now."}</p>

      {open && <form ref={form} className="idea" onSubmit={(e) => { e.preventDefault(); unlock(); if (busy === "write") return; if (idea.trim()) void build(idea.trim(), track); else document.getElementById("idea")?.focus(); }}>
        <Idea wide id="idea" label="Who do you want to hear?" value={idea} onChange={setIdea} onPick={(i, t) => { setIdea(i); setTrack(t); }} onEnter={() => form.current?.requestSubmit()} />
        <div className="row">
          <label className="pick">Speaks
            <select value={track} onChange={(e) => setTrack(e.target.value as Track)}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}{l.guest ? ", Hindi voice" : ""}</option>)}</select>
          </label>
          <button className="next" disabled={busy === "write"}>{busy === "write" ? "They\u2019re on their way" : "Call them in"}</button>
        </div>
        <p className="hint">Name a place and they&apos;ll talk like it: Rohtak, Dadar, Madurai, Old Hyderabad, Thrissur.</p>
      </form>}

      {presets.length > 0 && <div className="shelf" role="group" aria-label="Already cast">
        {presets.map((p) => { const b = bhaav(p.style); return (
          <button key={p.id} aria-pressed={bot?.id === p.id} style={{ "--ink": b.ink, "--on": b.text } as React.CSSProperties} onClick={() => pick(p)}>
            {p.still && <img src={p.still} alt="" width={300} height={372} />}<strong>{p.name}</strong><span>{p.idea}</span></button>); })}
      </div>}

      <section ref={result} className="made" aria-live="off">
        {(busy === "write" || lost) && !bot && <div className="green-room"><Cues title={lost ? "They didn\u2019t make it to the stage" : "Backstage"} cues={cast(draft)} at={draft.at} trouble={lost ? problems.build : undefined} {...(lost?.retry === false ? { againText: "Change the idea", again: () => { setIdea(lost.idea); setLost(null); document.getElementById("idea")?.focus(); } } : { again: () => { unlock(); void build(lost!.idea, lost!.track); } })} /></div>}
        {bot && <>
          <Stage key={`${bot.id}/${bot.track}`} bot={bot} eager={fresh === bot.id} judges={`/judges/${bot.id}`} painting={painting} onScene={(n) => { scene.current = n; if (!locked && bot.lines[n]) void paint(bot.id, bot.lines[n]!.delivery); }} waiting={waiting} problems={problems} {...(locked ? {} : { direct: {
            speak: (slot: string) => void speak(bot.id, slot),
            retell: (i: number) => void retell(i),
            change: (i: number, line: { text?: string; delivery?: string }) => void save({ lines: bot.lines.map((y, j) => (j === i ? { ...y, ...line } : y)) }, `line-${i}`) } })}>
            <Kinetic as="h2">{bot.name}</Kinetic>
            <p className="lead">{bot.scene ?? bot.idea}</p>
            {took !== null && <p className="took">On stage in {Math.max(2, Math.round(took / 1000))} seconds</p>}
          </Stage>

          <Settings key={`${bot.id}/${bot.track}/${bot.prompt}`} bot={bot} locked={locked} busy={busy} draft={draft} onSave={save} onRewrite={rewrite} problem={problems.setup} />
          <Greetings bot={bot} locked={locked} waiting={waiting} problems={problems} translating={hello === "now"} onSpeak={(slot) => speak(bot.id, slot)} onAgain={() => void greet(bot.id).catch((e) => problem("greetings", said(e)))} />

          <section className="judge">
            <Kinetic as="h3">{`Would strangers believe ${bot.name}?`}</Kinetic>
            {bot.published ? <>
              <p>{bot.name} has a page of their own. Send the audition to a few people. After ten, you&apos;ll know if the voice sold the character.</p>
              <div className="row"><Link className="next" href={`/bot/${bot.id}/test`}>Judge it blind</Link><Link className="plain-button" href={`/bot/${bot.id}`}>Open their page</Link></div>
              <div className="row"><ShareRow path={`/bot/${bot.id}/test`} text={`${bot.name} is auditioning. Do you believe the voice?`} /></div>
            </> : <>
              <p>Their stories give the feeling away, so listeners first hear them say one neutral sentence three ways. Then they get a story, and one question: did you believe it?</p>
              <div className="row"><button className="next" disabled={!open || Boolean(busy)} onClick={publish}>{busy === "publish" ? "Opening the doors" : problems.publish ? "Try again" : "Let strangers judge"}</button></div>
              {busy === "publish" && <Cues at={doors.safe ? doors.takes >= 3 ? 2 : 1 : 0} cues={[{ id: "safe", text: "Checking it\u2019s fit for a public page" }, { id: "takes", text: "Recording three blind takes", parts: [1, 2, 3].map((n) => ({ name: `Take ${n}`, ink: "var(--ink-black)", done: doors.takes >= n })) }, { id: "open", text: "Opening their page" }]} />}
            </>}
            {problems.publish && <p role="alert">{problems.publish}</p>}
          </section>
          {ready && open && <p className="lead">This one was cast earlier. <button className="quiet-link" onClick={() => { unlock(); setIdea(bot.idea); setTrack(bot.track); void build(bot.idea, bot.track); }}>Audition someone new for the same part</button></p>}
        </>}
      </section>

      {recent.length > 0 && <section className="made"><h3>Cast by other people</h3><ul className="finds">{recent.map((r) => <li key={r.id}><div><p className="said">{r.name}</p><p>{r.idea}</p></div><Link className="plain-button" href={`/bot/${r.id}`}>Hear them</Link></li>)}</ul></section>}
    </article>
  );
}

function Settings({ bot, locked, busy, draft, problem, onSave, onRewrite }: {
  bot: Bot; locked: boolean; busy: string; draft: Writing; problem: string | undefined;
  onSave: (p: Partial<Pick<Bot, "voice" | "style">>) => void; onRewrite: (prompt: string, track: Track) => void;
}) {
  const [prompt, setPrompt] = useState(bot.prompt), [track, setTrack] = useState(bot.track), l = language(bot.track)!;
  const changed = prompt.trim() !== bot.prompt || track !== bot.track;
  if (locked) return <div className="setup"><div><h3>Who they are</h3><p className="prompt">{bot.prompt}</p></div><dl><div><dt>Language</dt><dd>{l.name}</dd></div><div><dt>Voice</dt><dd>{l.voices.find((v) => v.id === bot.voice)?.name}</dd></div><div><dt>Usual feeling</dt><dd>{bhaav(bot.style).en}</dd></div></dl></div>;
  return (
    <div className="setup">
      <div>
        <h3><label htmlFor="prompt">Who they are</label></h3>
        <textarea id="prompt" className="prompt" rows={7} maxLength={LIMITS.prompt} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </div>
      <div className="knobs">
        <label className="pick">Language<select value={track} onChange={(e) => setTrack(e.target.value as Track)}>{LANGUAGES.map((x) => <option key={x.id} value={x.id}>{x.name}{x.guest ? ", Hindi voice" : ""}</option>)}</select></label>
        <label className="pick">Voice<select value={bot.voice} disabled={Boolean(busy) || track !== bot.track} onChange={(e) => onSave({ voice: e.target.value })}>{l.voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <label className="pick">Usual feeling<select value={bot.style} disabled={Boolean(busy)} onChange={(e) => onSave({ style: e.target.value })}>{BHAAV.map((b) => <option key={b.id} value={b.id}>{b.en}</option>)}</select></label>
        {changed && <button className="next" disabled={Boolean(busy)} onClick={() => onRewrite(prompt.trim(), track)}>{busy === "rewrite" ? "Rewriting" : problem ? "Try again" : "Write new stories"}</button>}
        {busy === "rewrite" && <Cues cues={cast(draft)} at={draft.at} />}
        {problem && <p className="notice" role="alert">{problem}</p>}
      </div>
    </div>
  );
}

export function Greetings({ bot, locked, waiting, problems, translating, onSpeak, onAgain }: { bot: Bot; locked: boolean; waiting: ReadonlySet<string>; problems: Record<string, string>; translating: boolean; onSpeak: (slot: string) => void; onAgain?: () => void }) {
  const rows = [language(bot.track)!, ...TEN.filter((l) => l.id !== bot.track)];
  const next = rows.find((l) => l.id !== bot.track && !bot.greetings[l.id]);
  return (
    <section aria-label="Their hello in other languages">
      <h3>The same hello in {TEN.length} languages</h3>
      <p>&ldquo;{bot.greetingEn}&rdquo; They wrote their own. Mayura carried it into the others.</p>
      <ul className="finds hellos">
        {rows.map((l) => {
          const slot = `greet-${l.id}`, text = l.id === bot.track ? bot.greeting : bot.greetings[l.id], take = current(bot, slot);
          return (
            <li key={l.id}>
              <div><p>{l.name}{borrowed(l, l.id === bot.track ? bot.voice : voiceLike(l, bot.voice).id) ? ", read by a Hindi voice" : ""}</p>{text ? <p className="said" lang={l.code}>{text}</p> : <p className="said faint">{translating ? (l.id === next?.id ? <>Mayura is on this one<Pen /></> : "Next in line") : locked || problems.greetings || Object.keys(bot.greetings).length ? "Not translated" : "After the stories"}</p>}{problems[slot] && <p role="alert">{problems[slot]}</p>}</div>
              {take ? <PlayOne key={take.key} clip={take.key} label={`the greeting in ${l.name}`} /> : !locked && text && <button className="play small" disabled={waiting.has(slot)} onClick={() => onSpeak(slot)}>{waiting.has(slot) ? "Speaking" : "Say it"}</button>}
            </li>
          );
        })}
      </ul>
      {problems.greetings && <div className="notice" role="alert"><p>{problems.greetings}</p>{onAgain && <button className="plain-button" onClick={onAgain}>Translate the rest</button>}</div>}
    </section>
  );
}
