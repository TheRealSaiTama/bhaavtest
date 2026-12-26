"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { swing } from "@/lib/form";
import { sharedPitch } from "@/lib/ink";
import { unlock } from "@/lib/player";
import { current, KINDS, language, LIMITS, movement, MODEL_NAMES, type Bot, type Take } from "@/lib/studio";
import { BHAAV, bhaav } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { PlayIcon, StopIcon } from "./Icon";
import { Mark } from "./Mark";
import { Said } from "./Said";
import { Voice3D } from "./Voice3D";

const WASH = "#eef0ed";
const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* not every phone allows it */ } };

/** The disc rolls while Sarvam works. */
export const Rolling = ({ children }: { children: React.ReactNode }) => <p className="rolling" role="status"><Mark size={30} />{children}</p>;

/** One character, five scenes, one big voice. Press a scene and they perform it. */
export function Stage({ bot, children, waiting, problems = {}, direct }: {
  bot: Bot;
  /** Who they are, printed over the stage. */
  children?: React.ReactNode;
  waiting?: ReadonlySet<string>; problems?: Record<string, string>;
  /** Leave this out when the visitor can only listen. */
  direct?: { speak: (slot: string) => void; change: (i: number, line: { text?: string; delivery?: string }) => void };
}) {
  const [i, setI] = useState(0), line = bot.lines[i]!, kind = KINDS.find((k) => k.id === line.kind)!, l = language(bot.track)!;
  const slots = [`line-${i}`, `compare-${i}-flash`, `compare-${i}-v3`];
  const takes = useMemo(() => slots.flatMap((s) => current(bot, s) ?? []), [bot, i]); // eslint-disable-line react-hooks/exhaustive-deps
  const deck = useDeck(useMemo(() => takes.map((t) => t.key), [takes])), take: Take | undefined = takes[deck.active] ?? takes[0], clip = deck.clips?.[deck.active];
  const usual = useMemo(() => (deck.clips && deck.clips.length > 1 ? sharedPitch(deck.clips.map((c) => c.trace)) : null), [deck.clips]);
  const seconds = Math.max(1, ...takes.map((t) => t.seconds)), speaking = waiting?.has(slots[0]!), comparing = slots.slice(1).some((s) => waiting?.has(s));
  const feeling = !take || take.model === "latest" ? line.delivery : "plain", how = clip && take && movement(clip.trace.pitch, take.seconds, take.text);

  // A scene plays as soon as it's chosen, but never by itself when the page opens.
  const wanted = useRef(false);
  useEffect(() => { if (wanted.current && deck.clips) { wanted.current = false; deck.play(0); } }, [deck]);
  function press(n: number) {
    unlock(); buzz(8);
    if (n === i) { if (deck.playing) deck.stop(); else deck.play(deck.active); return; }
    deck.stop(); wanted.current = true; setI(n);
  }

  const [text, setText] = useState(line.text);
  useEffect(() => setText(line.text), [line.text]);
  const edited = text.trim() && text.trim() !== line.text, missed = take?.check?.words === "right" ? [] : take?.check?.missed ?? [];

  return (
    <div className="stage" style={{ "--ink": bhaav(line.delivery).ink, "--on": bhaav(line.delivery).text } as React.CSSProperties}>
      <div className="theatre">
      <div className="stage-top">{children}</div>
      <div className="stage-floor">
        <Voice3D clip={clip} feeling={feeling} color={take && take.model !== "latest" ? "#858c89" : undefined} ground={WASH} usual={usual} seconds={takes.length > 1 ? seconds : undefined} deck={deck} index={deck.active} />
        <div className="stage-line">
          <Said text={line.text} lang={l.code} clip={clip} deck={deck} missed={missed} />
          {line.en && <p className="subtitle">{line.en}</p>}
        </div>
        {(speaking || comparing) && <Rolling>{speaking ? "In the booth" : "Calling the older models"}</Rolling>}
        {deck.failed && <button className="plain-button" onClick={deck.retry}>The audio didn&apos;t load. Try again</button>}
      </div>

      <div className="keys" role="group" aria-label="Scenes">
        {bot.lines.map((x, n) => {
          const k = KINDS.find((q) => q.id === x.kind)!, b = bhaav(x.delivery), on = n === i, busy = waiting?.has(`line-${n}`);
          return (
            <button key={k.id} className="key" aria-pressed={on} disabled={!current(bot, `line-${n}`) && !direct} style={{ "--ink": b.ink, "--on": b.text } as React.CSSProperties} onPointerDown={() => buzz(6)} onClick={() => press(n)}>
              <span className="key-icon">{on && deck.playing ? <StopIcon /> : <PlayIcon />}</span><strong>{k.name}</strong><span>{busy ? "In the booth" : b.en}</span>
            </button>
          );
        })}
      </div>
      </div>

      <div className="wings">
        <div className="wing">
          <h3>{kind.name}</h3>
          <p>{kind.why}</p>
          {takes.length > 1 && <div className="tabs" role="group" aria-label="Who performs it">{takes.map((t, n) => (
            <button key={t.model} aria-pressed={deck.active === n} onClick={() => { unlock(); if (deck.playing) deck.select(n); else deck.play(n); }}>{t.model === "latest" ? "Latest model" : MODEL_NAMES[t.model]}</button>))}</div>}
          {direct && takes.length === 1 && !comparing && <div className="row"><button className="plain-button" onClick={() => slots.slice(1).filter((s) => !current(bot, s)).forEach(direct.speak)}>Hear older models try it</button></div>}
          {[...slots].flatMap((s) => problems[s] ? [<p key={s} className="notice" role="alert">{problems[s]}</p>] : [])}
        </div>

        {direct && <form className="wing direct" onSubmit={(e) => { e.preventDefault(); if (edited) direct.change(i, { text: text.trim() }); else direct.speak(slots[0]!); }}>
          <h3><label htmlFor="line">Direct this scene</label></h3>
          <textarea id="line" lang={l.code} rows={2} maxLength={LIMITS.line} value={text} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} />
          <div className="row">
            <label className="ink-pick"><span className="sr">Play it</span><select value={line.delivery} disabled={speaking} onChange={(e) => direct.change(i, { delivery: e.target.value })}>{BHAAV.map((x) => <option key={x.id} value={x.id}>{x.en}</option>)}</select></label>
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
