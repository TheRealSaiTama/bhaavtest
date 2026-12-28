"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { readLook } from "@/lib/look";
import { swing } from "@/lib/form";
import { sharedPitch } from "@/lib/ink";
import { load, unlock } from "@/lib/player";
import { current, KINDS, STORIES, woman, language, LIMITS, movement, MODEL_NAMES, type Bot, type Take } from "@/lib/studio";
import { BHAAV, bhaav, type Bhaav } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { Face } from "./Face";
import { FaceOff, flip, SHORT } from "./FaceOff";
import { AgainIcon, PlayIcon, StopIcon } from "./Icon";
import { Cues, Pen } from "./Cues";
import { Said } from "./Said";
import { Slam } from "./Shutter";
import { Voice3D } from "./Voice3D";

const WASH = "#eef0ed";
const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* not every phone allows it */ } };

/** One character, five stories, one face and one big voice. Press a story and they perform it. */
export function Stage({ bot: given, children, waiting, problems = {}, direct, eager = false, onScene, judges, painting = "" }: {
  bot: Bot;
  /** Where the five judges sit. */
  judges?: string | undefined; /** What the painter is doing right now. */ painting?: string;
  /** Who they are, printed over the stage. */
  children?: React.ReactNode;
  /** Just cast, so the first scene plays by itself. */
  eager?: boolean; onScene?: (scene: number) => void;
  waiting?: ReadonlySet<string>; problems?: Record<string, string>;
  /** Leave this out when the visitor can only listen. */
  direct?: { speak: (slot: string) => void; change: (i: number, line: { text?: string; delivery?: string }) => void; retell: (i: number) => void };
}) {
  // Ready-made voices keep other tellings of each story as files, so a new one needs no server.
  const [telling, setTelling] = useState<Record<number, number>>({});
  const bot = useMemo(() => Object.entries(telling).reduce((b, [at, n]) => {
    const other = given.spare?.[at]?.[n - 1];
    return other ? { ...b, lines: b.lines.map((x, k) => (k === Number(at) ? other.line : x)), takes: { ...b.takes, [`line-${at}`]: other.take } } : b;
  }, given), [given, telling]);
  const look = useMemo(() => given.look ?? readLook(null, given.name, woman(given.voice)), [given.look, given.name, given.voice]);
  const [i, setI] = useState(0), line = bot.lines[i]!, kind = KINDS.find((k) => k.id === line.kind)!, l = language(bot.track)!;
  const slots = [`line-${i}`, `compare-${i}-flash`, `compare-${i}-v3`];
  const takes = useMemo(() => slots.flatMap((s) => current(bot, s) ?? []), [bot, i]); // eslint-disable-line react-hooks/exhaustive-deps
  const deck = useDeck(useMemo(() => takes.map((t) => t.key), [takes])), take: Take | undefined = takes[deck.active] ?? takes[0], clip = deck.clips?.[deck.active];
  const usual = useMemo(() => (deck.clips && deck.clips.length > 1 ? sharedPitch(deck.clips.map((c) => c.trace)) : null), [deck.clips]);
  const seconds = Math.max(1, ...takes.map((t) => t.seconds)), speaking = waiting?.has(slots[0]!), comparing = slots.slice(1).some((s) => waiting?.has(s)), rewriting = waiting?.has(`story-${i}`);
  const feeling = !take || take.model === "latest" ? line.delivery : "plain", how = clip && take && movement(clip.trace.pitch, take.seconds, take.text);

  // A chosen scene plays the moment it can. Until then `asked` shows that the press was heard.
  const [asked, setAsked] = useState(eager), voice = useRef(bot.voice);
  useEffect(() => { if (asked && deck.clips) { setAsked(false); deck.play(0); } }, [asked, deck]);
  useEffect(() => onScene?.(i), [i, onScene]);
  // The parent records the scene again when the voice changes. It should be heard as soon as it's back.
  useEffect(() => { if (voice.current !== bot.voice) { voice.current = bot.voice; setAsked(true); } }, [bot.voice]);
  const trouble = problems[slots[0]!];
  useEffect(() => { if (trouble) setAsked(false); }, [trouble]);
  // Everything that already exists is fetched ahead, the scenes first and the older models after them.
  const ready = bot.lines.flatMap((_, n) => current(bot, `line-${n}`)?.key ?? []).join(), others = bot.lines.flatMap((_, n) => ["flash", "v3"].flatMap((m) => current(bot, `compare-${n}-${m}`)?.key ?? [])).join();
  useEffect(() => { void Promise.allSettled(ready.split(",").filter(Boolean).map(load)).then(() => others.split(",").filter(Boolean).forEach((k) => void load(k).catch(() => {}))); }, [ready, others]);

  function press(n: number) {
    unlock(); buzz(8);
    const slot = `line-${n}`, there = current(bot, slot);
    if (n === i && deck.playing) return deck.stop();
    if (n === i && there && deck.clips) return deck.play(deck.active);
    deck.stop(); setI(n); setAsked(true);
    if (!there && direct) direct.speak(slot);
    else if (n === i && deck.failed) deck.retry();
  }
  function retell(n: number) {
    unlock(); buzz(12); deck.stop(); setI(n);
    const others = given.spare?.[n]?.length ?? 0;
    if (direct) { setAsked(true); direct.retell(n); } else if (others) { setTelling((t) => ({ ...t, [n]: ((t[n] ?? 0) + 1) % (others + 1) })); setAsked(true); }
  }
  const redo = (change: { text?: string; delivery?: string }) => { unlock(); deck.stop(); setAsked(true); direct!.change(i, change); };

  const [text, setText] = useState(line.text);
  useEffect(() => setText(line.text), [line.text]);
  const edited = text.trim() && text.trim() !== line.text, missed = take?.check?.words === "right" ? [] : take?.check?.missed ?? [];

  return (
    <div className="stage" style={{ "--ink": bhaav(line.delivery).ink, "--on": bhaav(line.delivery).text } as React.CSSProperties}>
      <div className="theatre">
      <div className="stage-top"><div>{children}</div>{judges && <Slam href={judges}>Test with the Judge Panel</Slam>}</div>
      <div className="stage-floor">
        <div className="stage-face"><Face look={look} portrait={bot.portrait} feeling={feeling as Bhaav} mode={deck.playing ? "sound" : "still"} label={`${bot.name}'s face`} />{painting && !bot.portrait && <p className="painting" role="status">{painting}<Pen /></p>}</div>
        <Voice3D clip={clip} feeling={feeling} color={take && take.model !== "latest" ? "#858c89" : undefined} ground={WASH} usual={usual} seconds={takes.length > 1 ? seconds : undefined} deck={deck} index={deck.active} />
        {takes.length > 1 && <div className="flip" role="group" aria-label="Which model performs it">{takes.map((t, n) => <button key={t.model} aria-pressed={deck.active === n} aria-label={MODEL_NAMES[t.model]} disabled={!deck.clips} onClick={() => flip(deck, n)}>{SHORT[t.model]}</button>)}</div>}
        <div className="stage-line">
          <Said text={line.text} lang={l.code} clip={clip} deck={deck} missed={missed} />
          {line.en && <p className="subtitle">{line.en}</p>}
        </div>
        {(speaking || rewriting) && <Cues className="on-stage" at={rewriting ? 0 : 1} cues={[{ id: "write", text: rewriting ? "Writing a new story" : "Story written" }, { id: "say", text: `Recording ${bot.name}` }, { id: "play", text: "Plays by itself" }]} />}
        {trouble && !speaking && !rewriting && direct && !take && <Cues className="on-stage" at={1} cues={[{ id: "write", text: "Story written" }, { id: "say", text: "The recording didn\u2019t come through" }]} trouble={trouble} again={() => press(i)} />}
        {deck.failed && <button className="plain-button" onClick={deck.retry}>The audio didn&apos;t load. Try again</button>}
      </div>

      <div className="keys" role="group" aria-label="Stories">
        {bot.lines.map((x, n) => {
          const k = KINDS.find((q) => q.id === x.kind)!, b = bhaav(x.delivery), on = n === i, writing = waiting?.has(`story-${n}`), can = direct ? STORIES.some((q) => q.id === x.delivery) : Boolean(bot.spare?.[n]?.length), busy = writing || waiting?.has(`line-${n}`) || (on && asked && !deck.playing);
          return (
            <div key={n} className="key-cell" data-on={on || undefined} style={{ "--ink": b.ink, "--on": b.text } as React.CSSProperties}>
            <button className="key" aria-pressed={on} aria-busy={busy || undefined} disabled={!current(bot, `line-${n}`) && !direct} onPointerDown={() => buzz(6)} onClick={() => press(n)}>
              <span className="key-icon">{busy ? <Pen /> : on && deck.playing ? <StopIcon /> : <PlayIcon />}</span><strong>{b.en}</strong><span>{busy ? (writing ? "Writing a new one" : on ? "Plays when ready" : "Recording") : k.name}</span>
            </button>
            {can && <button className="again" disabled={Boolean(waiting?.has(`story-${n}`) || waiting?.has(`line-${n}`))} onClick={() => retell(n)}><AgainIcon />New story<span className="sr">, {b.en}</span></button>}
            </div>
          );
        })}
      </div>
      </div>

      <FaceOff takes={takes} deck={deck} usual={usual} seconds={seconds} delivery={line.delivery} waiting={comparing} recording={slots.slice(1).map((s) => Boolean(waiting?.has(s)))} record={direct && take ? () => slots.slice(1).filter((s) => !current(bot, s)).forEach(direct.speak) : undefined} />

      <div className="wings">
        <div className="wing">
          <h3>{kind.name}</h3>
          <p>{kind.why}</p>
          {[...slots, `story-${i}`].flatMap((s) => problems[s] ? [<p key={s} className="notice" role="alert">{problems[s]}</p>] : [])}
        </div>

        {direct && <form className="wing direct" onSubmit={(e) => { e.preventDefault(); if (edited) redo({ text: text.trim() }); else { unlock(); setAsked(true); direct.speak(slots[0]!); } }}>
          <h3><label htmlFor="line">Direct this story</label></h3>
          <textarea id="line" lang={l.code} rows={2} maxLength={LIMITS.story} value={text} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} />
          <div className="row">
            <label className="ink-pick"><span className="sr">Play it</span><select value={line.delivery} disabled={speaking} onChange={(e) => redo({ delivery: e.target.value })}>{BHAAV.map((x) => <option key={x.id} value={x.id}>{x.en}</option>)}</select></label>
            {(edited || !current(bot, slots[0]!)) && !speaking && <button className="play small">{edited ? "Say the new line" : "Say it"}</button>}
          </div>
        </form>}

        {take && <dl className="wing notes">
          <div><dt>Pace</dt><dd>{how ? `${how.pace} words a second` : `${take.seconds.toFixed(1)} s`}</dd></div>
          <div><dt>Pitch</dt><dd>{how ? (how.semitones === null ? "All breath, no note" : `Moves ${how.semitones} semitones`) : "Measuring"}</dd></div>
          <div><dt>Loudness</dt><dd>{clip ? `Swings ${swing(clip.trace)} dB inside the line` : "Measuring"}</dd></div>
          {take.check && <div><dt>Words</dt><dd>{take.check.words === "right" ? "Every word came through" : take.check.words === "wrong" ? "Some words were lost" : "Unclear, so trust your ears"}{take.check.words !== "right" && take.check.heard && <small lang={take.lang}>Saaras heard &ldquo;{take.check.heard}&rdquo;</small>}</dd></div>}
        </dl>}
      </div>
    </div>
  );
}
