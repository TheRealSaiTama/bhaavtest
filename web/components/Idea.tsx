"use client";

import { useEffect, useRef, useState } from "react";
import { LIMITS } from "@/lib/studio";
import type { Track } from "@/lib/types";

/** One tap fills the box and picks the language. All four pass the same safety check as anything typed. */
export const CHIPS: { name: string; idea: string; track: Track }[] = [
  { name: "Old Delhi chaiwala", idea: "An Old Delhi chaiwala who gives love advice with every cup", track: "hinglish" },
  { name: "Dadar auntie", idea: "A Dadar auntie who runs her building like an army", track: "mr" },
  { name: "Madurai bus conductor", idea: "A Madurai bus conductor who announces every stop like a film trailer", track: "ta" },
  { name: "Kolkata fish seller", idea: "A Kolkata fish seller who misses every fish he sells", track: "bn" },
];
const GHOSTS = ["a Lucknow tailor who insults you politely", "a wrestler who writes love letters", "a landlord who is scared of his tenants", "a wedding DJ who hates dancing", "a night guard who tells ghost jokes"];
const HOLD = 3400, TURNS = GHOSTS.length * 2;

/**
 * The casting box. It starts empty. Examples are spoken into it one word at a time, faint enough that nobody
 * takes them for text they have to delete, and they're gone the moment there's something real in the box.
 */
export function Idea({ id, value, onChange, onPick, onEnter, wide = false, label, children }: {
  id: string; value: string; onChange: (v: string) => void; onPick: (idea: string, track: Track) => void; onEnter: () => void;
  wide?: boolean; label: string; children?: React.ReactNode;
}) {
  const box = useRef<HTMLTextAreaElement>(null), [turn, setTurn] = useState(0), [held, setHeld] = useState(false);
  // It rests while somebody is about to type, in a hidden tab, and after every example has been round twice.
  useEffect(() => {
    if (value || held || turn >= TURNS || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => { if (!document.hidden) setTurn((n) => n + 1); }, HOLD);
    return () => clearTimeout(t);
  }, [value, held, turn]);
  const ghost = GHOSTS[turn % GHOSTS.length]!;
  return (
    <div className={`casting${wide ? " wide" : ""}`}>
      <label className="casting-label" htmlFor={id}>{label}</label>
      <div className="casting-box">
        <div className="casting-in">
          <textarea ref={box} id={id} rows={1} maxLength={LIMITS.idea} value={value} autoComplete="off" onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
            onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter(); } }} />
          {!value && <p className="ghost" aria-hidden="true" key={turn}><span>Try </span>{ghost.split(" ").map((w, i) => <span key={i} style={{ "--i": i + 1 } as React.CSSProperties}>{w} </span>)}</p>}
          {value && <button type="button" className="wipe" aria-label="Clear" onClick={() => { onChange(""); box.current?.focus(); }}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5l11 11m0-11l-11 11" /></svg></button>}
        </div>
        {children}
      </div>
      <div className="chips" role="group" aria-label="Examples">
        {CHIPS.map((c) => <button key={c.name} type="button" aria-pressed={value === c.idea} onClick={() => onPick(c.idea, c.track)}>{c.name}</button>)}
      </div>
    </div>
  );
}
