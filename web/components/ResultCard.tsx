"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { bestSays, boast, duel, remark, versus, worstSays, type PerFeeling, type Result } from "@/lib/friends";
import { bhaav } from "@/lib/types";
import { Kinetic } from "./Kinetic";
import { MarkShape } from "./Mark";
import { CopyLink } from "./Share";

/** The end of the ear test: the score, the AI judges on the same twelve voices, and the two feelings worth talking about. */
export function ResultCard({ r, rival, again, waiting, trouble }: { r: Result; /** The friend whose link they opened. */ rival: number | null; again: () => void; waiting: boolean; trouble: boolean }) {
  const path = `/friends/${r.code}`, [state, setState] = useState<"" | "drawing" | "failed" | "copied">(""), [phone, setPhone] = useState(false);
  useEffect(() => { try { setPhone(Boolean(navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] })) && matchMedia("(pointer: coarse)").matches); } catch { /* then it's a download */ } }, []);
  const url = () => new URL(path, location.origin).href, away = (base: string, q: Record<string, string>) => window.open(`${base}?${new URLSearchParams(q)}`, "_blank", "noopener");

  async function challenge() {
    const text = `I heard ${r.right} of 12 in this ear test. Same twelve voices, your turn:`;
    if (phone) return void navigator.share({ text, url: url() }).catch(() => {});
    try { await navigator.clipboard.writeText(`${text} ${url()}`); setState("copied"); setTimeout(() => setState(""), 2600); } catch { away("https://wa.me/", { text: `${text} ${url()}` }); }
  }
  async function picture() {
    setState("drawing");
    try {
      const { resultPicture } = await import("@/lib/resultPicture"), file = new File([await resultPicture(r)], `bhaavtest-${r.right}-of-12.png`, { type: "image/png" });
      if (phone) await navigator.share({ files: [file], text: `${boast(r)} ${url()}` }).catch(() => {});
      else { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
      setState("");
    } catch { setState("failed"); }
  }

  return (
    <section className="result" aria-label="Your result">
      <div className="result-top">
        <div className="result-score">
          <Kinetic as="h1">{`You heard ${r.right} of ${r.of}`}</Kinetic>
          <p>{remark(r)}</p>
          {rival !== null && <p className="result-duel">{duel(r.right, rival)}</p>}
          <ul className="result-marks" aria-label="Feeling by feeling">{r.feelings.map((f) => <li key={f.feeling} style={{ "--ink": bhaav(f.feeling).ink } as React.CSSProperties}><span aria-hidden="true">{f.marks.map((m, i) => <i key={i} data-right={m.right || undefined} style={m.right ? undefined : { "--heard": bhaav(m.answer).ink } as React.CSSProperties} />)}</span><b>{bhaav(f.feeling).en}</b><span className="sr">{f.right} of {f.of}</span></li>)}</ul>
        </div>
        <Ladder r={r} rival={rival} />
      </div>
      <div className="result-two">
        <Slab title="Your best ear" f={r.best} none="Still looking for it" says={r.best ? bestSays(r.best) : "None of the seven landed this time."} />
        <Slab title="Your blind spot" f={r.worst} none="None" says={r.worst ? worstSays(r.worst) : "You got every feeling right."} />
      </div>
      <div className="result-do">
        <div className="row">
          <button className="next swap" onClick={() => void challenge()}><span className={state === "copied" ? "off" : ""}>Challenge a friend</span><span className={state === "copied" ? "" : "off"} aria-live="polite">{state === "copied" ? "Link copied, send it" : ""}</span></button>
          <button className="plain-button" onClick={() => away("https://twitter.com/intent/tweet", { text: boast(r), url: url() })}>Post on X</button>
          <button className="plain-button" onClick={() => away("https://wa.me/", { text: `${boast(r)} ${url()}` })}>WhatsApp</button>
          <button className="plain-button" onClick={() => void picture()} disabled={state === "drawing"}>{state === "drawing" ? "Drawing it" : state === "failed" ? "Try the picture again" : phone ? "Share the picture" : "Save the picture"}</button>
          <CopyLink path={path}>Copy link</CopyLink>
        </div>
        <p>Your friend hears the same twelve voices. The link carries your answers, never your name.</p>
        <div className="row"><button className="quiet-link" onClick={again} disabled={waiting}>{waiting ? "Shuffling new voices" : "Play a round of new voices"}</button><Link className="quiet-link" href="/results">See everyone&apos;s results</Link></div>
        {trouble && <p role="alert">The next round didn&apos;t load. Try again.</p>}
      </div>
    </section>
  );
}

function Slab({ title, f, none, says }: { title: string; f: PerFeeling | null; none: string; says: string }) {
  const b = f && bhaav(f.feeling);
  return <div className="result-slab" style={{ "--ink": b?.ink ?? "var(--wash)", "--on": b?.text ?? "var(--ink-black)" } as React.CSSProperties}><h2>{title}</h2><p className="result-word">{b ? <>{b.en} <span lang="hi">{b.hi}</span></> : none}</p><p>{says}</p></div>;
}

/** Everybody on one scale. A square is a judge who reads. The disc is you, and it rolls to your score. */
function Ladder({ r, rival }: { r: Result; rival: number | null }) {
  return (
    <div className="ladder">
      <Kinetic>{versus(r)}</Kinetic>
      <div className="ladder-field" role="img" aria-label={`The AI judges got ${r.judges.map((j) => j.right).toSorted((a, b) => a - b).join(", ")} of 12. You got ${r.right}.${rival === null ? "" : ` Your friend got ${rival}.`}`}>
        {Array.from({ length: r.of + 1 }, (_, n) => <div key={n} className="ladder-step"><span>{r.judges.filter((j) => j.right === n).map((j, i) => <i key={j.name} title={`${j.name} from ${j.town}, ${j.right} of 12`} style={{ "--i": i } as React.CSSProperties} />)}</span><b data-you={n === r.right || undefined}>{n}</b></div>)}
        {rival !== null && rival !== r.right && <span className="ladder-disc friend" style={{ "--at": rival } as React.CSSProperties}><b>Friend</b></span>}
        <span className="ladder-disc" style={{ "--at": r.right } as React.CSSProperties}><svg viewBox="-11 -11 22 22"><MarkShape r={10} /></svg><b>You</b></span>
      </div>
      <p>Each square is an AI judge. They took the same test from the words and the meter readings, because they can&apos;t hear. They averaged {r.mean}, which is no better than guessing.</p>
    </div>
  );
}
