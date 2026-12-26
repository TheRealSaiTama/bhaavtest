"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Take } from "./studio";
import { useDeck } from "./useDeck";

/** Plays one clip after another, so a scene can wait for each speaker to finish. */
export function useCue() {
  const [take, setTake] = useState<Take | null>(null), [n, setN] = useState(0);
  const deck = useDeck(useMemo(() => (take ? [take.key] : []), [take])), job = useRef<{ key: string; state: "" | "wait" | "on"; end: () => void }>({ key: "", state: "", end: () => {} });
  const finish = useCallback(() => { const j = job.current; j.state = ""; j.end(); }, []);
  useEffect(() => {
    const j = job.current;
    if (!j.state || take?.key !== j.key) return;
    if (j.state === "wait") { if (deck.clips) { j.state = "on"; deck.play(0); } else if (deck.failed) finish(); } else if (!deck.playing) finish();
  }, [deck, take, n, finish]);
  /** Resolves when the clip is over. No clip, or one that won't load, is over at once. */
  const say = useCallback((t: Take | null | undefined) => new Promise<void>((ok) => {
    if (!t) return ok();
    const slow = setTimeout(() => finish(), (t.seconds + 12) * 1000);
    job.current = { key: t.key, state: "wait", end: () => { clearTimeout(slow); ok(); } };
    setTake(t); setN((x) => x + 1);
  }), [finish]);
  const { stop } = deck;
  const skip = useCallback(() => { if (job.current.state === "wait") finish(); else stop(); }, [finish, stop]);
  const clear = useCallback(() => { job.current = { key: "", state: "", end: () => {} }; stop(); setTake(null); }, [stop]);
  return { take, deck, clip: deck.clips?.[0], say, skip, clear };
}
