"use client";

import { useState } from "react";
import { HEARD, type ClashRow } from "@/lib/clash";
import { bhaav } from "@/lib/types";
import { PlayOne } from "./PlayOne";

export interface Side { id: string; name: string; rows: ClashRow[] }
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** What to say about one feeling. Nothing is called a clash until enough people have listened. */
function says(r: ClashRow): string {
  if (r.state === "unjudged") return "The judges haven't marked this one.";
  if (r.state === "waiting") return "No ears yet";
  if (r.state === "warming") return `Warming up, ${r.people} of ${HEARD} people`;
  if (r.state === "agree") return `They agree, ${r.judges} and ${r.ears}`;
  return r.state === "judges" ? `Clash. The judges believed it more, by ${r.judges! - r.ears!}` : `Clash. People believed it more, by ${r.ears! - r.judges!}`;
}

/** The AI judges and real people on one scale, feeling by feeling. */
export function Clash({ cast }: { cast: Side[] }) {
  const [at, setAt] = useState(0), side = cast[at]!;
  return (
    <div className="clash">
      {cast.length > 1 && <div className="tabs" role="group" aria-label="Character">{cast.map((c, i) => <button key={c.id} aria-pressed={i === at} onClick={() => setAt(i)}>{c.name}</button>)}</div>}
      <p className="clash-key"><span><i className="pin judges" />AI judges, who read the words and the meters</span><span><i className="pin ears" />Human ears, who heard the voice</span></p>
      <ul key={side.id}>
        {side.rows.map((r) => {
          const b = bhaav(r.feeling), both = r.judges !== null && r.ears !== null, clashed = r.state === "judges" || r.state === "ears";
          return (
            <li key={r.feeling} style={{ "--ink": b.ink, "--on": b.text, "--judges": r.judges ?? 0, "--ears": r.ears ?? 0, "--from": both ? Math.min(r.judges!, r.ears!) : 0, "--to": both ? Math.max(r.judges!, r.ears!) : 0 } as React.CSSProperties} data-state={r.state} data-close={(both && Math.abs(r.judges! - r.ears!) < 7) || undefined}>
              <h3>{b.en}</h3>
              <div className="scale" role="img" aria-label={`${b.en}: judges ${r.judges ?? "none"}, people ${r.ears === null ? "none yet" : `${r.ears} from ${people(r.people)}`}, out of 100`}>
                <span className="track" />
                {both && <span className="apart" data-clash={clashed || undefined} />}
                {r.judges !== null && <span className="pin judges"><b>{r.judges}</b></span>}
                {r.ears !== null && <span className="pin ears" data-early={r.state === "warming" || undefined}><b>{r.ears}</b></span>}
              </div>
              <p className="clash-say"><strong>{says(r)}</strong>{r.judges !== null && <span>{r.marks} {r.marks === 1 ? "judge has" : "judges have"} marked it{r.people ? `, ${people(r.people)} heard it` : ""}</span>}</p>
              <div className="clash-hear">
                {r.story && <span><PlayOne clip={r.story} label={`the ${b.en.toLowerCase()} story people judge`} />What people hear</span>}
                {r.answer && <span><PlayOne clip={r.answer} label={`an answer ${r.judge} marked`} />What {r.judge} marked</span>}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="clash-ends" aria-hidden="true"><span>Not for a second</span><span>Completely</span></div>
    </div>
  );
}
