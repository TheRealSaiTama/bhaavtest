"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { unlock } from "@/lib/player";
import { useDeck } from "@/lib/useDeck";
import { PlayIcon, StopIcon } from "./Icon";

/** A play button for one clip. The audio only loads when someone wants it. */
export function PlayOne({ clip, label }: { clip: string; label: string }) {
  const [wanted, setWanted] = useState(false), begun = useRef(false);
  const deck = useDeck(useMemo(() => (wanted ? [clip] : []), [wanted, clip]));
  useEffect(() => {
    if (wanted && deck.clips && !begun.current) { begun.current = true; deck.play(0); }
  }, [wanted, deck]);
  function press() {
    if (!wanted) { unlock(); setWanted(true); } else if (deck.failed) deck.retry(); else if (deck.playing) deck.stop(); else deck.play(0);
  }
  return <button className="play small" aria-label={`${deck.playing ? "Stop" : "Play"} ${label}`} aria-pressed={deck.playing} onClick={press}>{deck.playing ? <StopIcon /> : <PlayIcon />}{deck.failed ? "Try again" : deck.playing ? "Stop" : "Play"}</button>;
}
