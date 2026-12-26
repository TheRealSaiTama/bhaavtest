"use client";

import { useEffect, useRef, useState } from "react";
import { formOf, level, type Loaded } from "@/lib/player";
import { renderer, VoiceView } from "@/lib/scene";
import { bhaav } from "@/lib/types";
import type { DeckState } from "@/lib/useDeck";
import { Stroke } from "./Stroke";

/** A clip as a solid you can turn. It grows as the voice speaks, and its shape changes with the feeling. */
export function Voice3D({ clip, feeling, color, ground, usual, seconds, deck, index = 0, waits = false, className = "" }: {
  clip: Loaded | undefined;
  /** Null while someone is still guessing. Then only loudness shows. */
  feeling: string | null;
  color?: string | undefined; ground?: string | undefined; usual?: number | null | undefined;
  /** The longest clip in the group, so lengths compare. Leave it out to fill the space. */
  seconds?: number | undefined;
  deck: DeckState; index?: number;
  /** Stays a bare rod until it has been played once. */
  waits?: boolean; className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<VoiceView | null>(null), [flat, setFlat] = useState(false);
  const { playing, active, watch, heard } = deck, on = playing && active === index, silent = waits && !heard.has(index);

  useEffect(() => {
    if (!renderer()) { setFlat(true); return; }
    const v = new VoiceView(canvas.current!);
    view.current = v;
    return () => { v.destroy(); view.current = null; };
  }, []);
  useEffect(() => { if (clip) view.current?.show(formOf(clip, usual), seconds ? Math.min(1, clip.trace.duration / seconds) : 1); }, [clip, usual, seconds]);
  useEffect(() => { view.current?.act(feeling, color, ground); }, [feeling, color, ground]);
  useEffect(() => { if (silent) view.current?.hush(); else view.current?.end(); }, [silent, clip]);
  useEffect(() => {
    const v = view.current;
    if (!v || !on) return;
    v.begin();
    const off = watch((t) => v.time(t, level()));
    return () => { off(); v.end(); };
  }, [on, watch, clip]);

  if (flat) return <Stroke clip={clip} color={color ?? (feeling ? bhaav(feeling).ink : "#16181a")} usual={usual} seconds={seconds ?? clip?.trace.duration ?? 1} deck={deck} index={index} />;
  return <canvas ref={canvas} className={`form ${className}`} aria-hidden="true" />;
}
