"use client";

import { useEffect, useState } from "react";

export interface Cue { id: string; text: string; /** A few small things inside this step, such as five stories. */ parts?: { name: string; ink: string; on?: string; done: boolean }[] }

/** The pen, still writing. It only moves while something is really being made. */
export const Pen = () => <svg className="pen" viewBox="0 0 64 16" aria-hidden="true"><path d="M1 8c3 0 3-5 6-5s3 10 6 10 3-12 6-12 3 14 6 14 3-9 6-9 3 6 6 6 3-11 6-11 3 13 6 13 3-9 6-9 3 4 8 4" pathLength={1} /></svg>;

/** Seconds spent on the step they're looking at. */
function Clock({ slow }: { slow: string }) {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  return n < 3 ? null : <span className="cue-clock">{n} s{n >= 12 ? `, ${slow}` : ""}</span>;
}

/** The running order. Finished steps are inked in, the current one is being written, and the rest wait. `at` is how many are finished. */
export function Cues({ cues, at, title, trouble, again, againText = "Try again", className = "" }: {
  cues: Cue[]; at: number; title?: string;
  /** What went wrong at this step, and how to try it again. */
  trouble?: string | undefined; again?: (() => void) | undefined; againText?: string; className?: string;
}) {
  const now = cues[at];
  return (
    <div className={`cues ${className}`} data-lost={trouble ? true : undefined}>
      <p className="sr" role="status">{trouble ? "" : now?.text}</p>
      {title && <p className="cues-title">{title}</p>}
      <ol aria-hidden={trouble ? undefined : true}>
        {cues.map((c, i) => (
          <li key={c.id} data-state={i < at ? "done" : i > at ? "wait" : trouble ? "lost" : "on"}>
            <i className="cue-box" />
            <span className="cue-text">{c.text}{i === at && !trouble && <><Pen /><Clock key={c.id} slow="slow today, still going" /></>}
              {c.parts && i <= at && <span className="cue-parts">{c.parts.map((p) => <b key={p.name} data-done={p.done || i < at || undefined} style={{ "--ink": p.ink, "--on": p.on ?? "var(--light)" } as React.CSSProperties}>{p.name}</b>)}</span>}</span>
          </li>
        ))}
      </ol>
      {trouble && <div className="cues-lost"><p role="alert">{trouble}</p>{again && <button type="button" className="next" onClick={again}>{againText}</button>}</div>}
    </div>
  );
}
