import type { Proof as P } from "@/lib/report";
import { PlayOne } from "./PlayOne";

/** One piece of evidence: what was sent, what came back, and the sound of it. */
export function Proofs({ of, good }: { of: P[]; good?: boolean }) {
  return (
    <ul className="proofs" data-good={good || undefined}>
      {of.map((p) => {
        const [before, after] = p.wrong && p.heard ? p.heard.split(p.wrong) : [p.heard, ""];
        return (
          <li key={p.key}>
            <PlayOne clip={p.key} label={`${p.model}: ${p.sent}`} />
            <div>
              <p className="proof-who"><strong>{p.model}</strong>{p.note && <span>{p.note}</span>}</p>
              <p className="said" lang={p.lang}>{p.sent}</p>
              {p.heard && <p className="proof-heard">Saaras heard <span lang={p.lang}>{before}{p.wrong && <mark>{p.wrong}</mark>}{after}</span></p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
