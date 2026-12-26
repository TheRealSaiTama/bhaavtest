"use client";

import { useEffect, useRef, useState } from "react";
import { usualPitch } from "@/lib/ink";
import { BHAAV } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { PlayIcon, StopIcon } from "./Icon";
import { Voice3D } from "./Voice3D";

/** One voice, one sentence, every feeling. The clips run in step, so moving between them never loses the place. */
export function Feelings({ clips }: { clips: { delivery: string; key: string }[] }) {
  const box = useRef<HTMLUListElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { setNear(true); see.disconnect(); } }, { rootMargin: "600px" });
    see.observe(box.current!);
    return () => see.disconnect();
  }, []);

  const rows = BHAAV.flatMap((b) => { const c = clips.find((x) => x.delivery === b.id); return c ? [{ ...b, key: c.key }] : []; });
  const deck = useDeck(near ? rows.map((r) => r.key) : []);
  const plain = deck.clips?.[rows.findIndex((r) => r.id === "plain")];
  const usual = plain ? usualPitch(plain.trace) : null;
  const seconds = Math.max(2, ...(deck.clips ?? []).map((c) => c.trace.duration));

  return (
    <>
      <ul className="feelings" ref={box}>
        {rows.map((r, i) => {
          const on = deck.playing && deck.active === i;
          return (
            <li key={r.id}>
              <button disabled={!deck.clips} aria-pressed={on} onClick={() => (on ? deck.stop() : deck.playing ? deck.select(i) : deck.play(i))} style={{ "--ink": r.ink } as React.CSSProperties}>
                <span className="feeling">{r.en}<span lang="hi">{r.hi}</span></span>
                <Voice3D clip={deck.clips?.[i]} feeling={r.id} usual={usual} seconds={seconds} deck={deck} index={i} />
                <span className="cue">{on ? <StopIcon /> : <PlayIcon />}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {deck.failed && <p role="alert">The voices didn&apos;t load. <button className="plain-button" onClick={deck.retry}>Try again</button></p>}
    </>
  );
}
