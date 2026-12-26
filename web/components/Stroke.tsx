"use client";

import { useEffect, useRef } from "react";
import { draw, ink, marks } from "@/lib/ink";
import type { Loaded } from "@/lib/player";
import type { DeckState } from "@/lib/useDeck";

const PAD = 14;

/** One finished stroke. What has played stays inked and the rest waits, so the eye can follow the ear. */
export function Stroke({ clip, color, usual, seconds, deck, index }: {
  clip: Loaded | undefined; color: string; usual: number | null | undefined; seconds: number; deck: DeckState; index: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { playing, active, watch } = deck;

  useEffect(() => {
    const c = canvas.current!, g = c.getContext("2d")!;
    if (!clip) return;
    let art: HTMLCanvasElement | null = null, width = 0, height = 0, now = 0;
    const dpr = Math.min(2, devicePixelRatio || 1), mine = active === index;

    const paint = () => {
      if (!art) return;
      const x = (now / seconds) * (width - PAD * 2) + PAD;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.globalAlpha = playing ? 0.16 : 1;
      g.drawImage(art, 0, 0);
      g.globalAlpha = 1;
      if (!playing) return;
      if (mine && x > 1) g.drawImage(art, 0, 0, x * dpr, c.height, 0, 0, x * dpr, c.height);
      g.fillStyle = "#16181a";
      g.globalAlpha = mine ? 1 : 0.25;
      g.fillRect(x * dpr - dpr, 0, 2 * dpr, c.height);
      g.globalAlpha = 1;
    };
    const build = () => {
      width = c.clientWidth; height = c.clientHeight;
      if (!width || !height) return;
      c.width = Math.round(width * dpr); c.height = Math.round(height * dpr);
      art = Object.assign(document.createElement("canvas"), { width: c.width, height: c.height });
      const a = art.getContext("2d")!;
      a.scale(dpr, dpr);
      const k = ink(clip.trace, usual ?? undefined, Math.round(clip.trace.duration * 1000));
      draw(a, marks(k, { x: PAD, y: PAD, width: (clip.trace.duration / seconds) * (width - PAD * 2), height: height - PAD * 2, brush: Math.min(110, height * 0.46) }), color);
      paint();
    };
    const size = new ResizeObserver(build);
    size.observe(c);
    const off = watch((t) => { now = t; paint(); });
    return () => { size.disconnect(); off(); };
  }, [clip, color, usual, seconds, playing, active, index, watch]);

  return <canvas ref={canvas} className="stroke" aria-hidden="true" />;
}
