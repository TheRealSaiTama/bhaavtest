"use client";

import { useEffect, useMemo, useRef } from "react";
import { cues } from "@/lib/form";
import type { Loaded } from "@/lib/player";
import type { DeckState } from "@/lib/useDeck";

/** A line that lights up as it's spoken. Each word jumps when its turn comes. */
export function Said({ text, lang, clip, deck, missed = [] }: { text: string; lang: string; clip: Loaded | undefined; deck: DeckState; missed?: number[] }) {
  const box = useRef<HTMLParagraphElement>(null), { playing, watch } = deck;
  const words = useMemo(() => text.split(" ").filter(Boolean), [text]), at = useMemo(() => (clip ? cues(clip.trace, text) : []), [clip, text]);
  useEffect(() => {
    const all = [...(box.current?.children ?? [])] as HTMLElement[];
    if (!playing) { all.forEach((w) => w.removeAttribute("data-to")); return; }
    all.forEach((w) => { w.dataset.to = "wait"; });
    let done = 0;
    return watch((t) => { while (done < at.length && t + 0.05 >= at[done]!) all[done++]?.setAttribute("data-to", "now"); });
  }, [playing, watch, at]);
  return <p ref={box} className="said" lang={lang}>{words.map((w, i) => <span key={i}>{missed.includes(i) ? <mark>{w}</mark> : w}</span>)}</p>;
}
