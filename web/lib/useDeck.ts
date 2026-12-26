"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Deck, load, type Loaded } from "./player";

interface State { id: string; clips: Loaded[] | null; failed: boolean; playing: boolean; active: number; heard: ReadonlySet<number> }
const fresh = (id: string): State => ({ id, clips: null, failed: false, playing: false, active: 0, heard: new Set() });

/** Loads clips and plays them. The position goes to watchers, so drawing never waits for React. */
export function useDeck(keys: string[]) {
  const id = keys.join(".");
  const [state, setState] = useState<State>(() => fresh(id));
  const [attempt, setAttempt] = useState(0);
  const watchers = useRef(new Set<(t: number) => void>());
  const deck = useRef<Deck | null>(null);
  // State left over from other clips must never be read as if it belonged to these.
  const now = state.id === id ? state : fresh(id);

  useEffect(() => {
    let live = true;
    setState(fresh(id));
    if (!id) return;
    const mine = (change: (s: State) => Partial<State>) => { if (live) setState((s) => (s.id === id ? { ...s, ...change(s) } : s)); };
    Promise.all(id.split(".").map(load)).then((clips) => {
      if (!live) return;
      deck.current = new Deck(clips.map((c) => c.buffer), (t) => watchers.current.forEach((w) => w(t)), () => mine(() => ({ playing: false })));
      mine(() => ({ clips }));
    }, () => mine(() => ({ failed: true })));
    return () => { live = false; deck.current?.stop(); deck.current = null; };
  }, [id, attempt]);

  const play = useCallback((i?: number) => {
    const d = deck.current;
    if (!d) return;
    const active = i ?? d.active;
    setState((s) => ({ ...s, active, playing: true, heard: new Set(s.heard).add(active) }));
    void d.play(active);
  }, []);
  const select = useCallback((i: number) => {
    deck.current?.select(i);
    setState((s) => ({ ...s, active: i, heard: s.playing ? new Set(s.heard).add(i) : s.heard }));
  }, []);
  const stop = useCallback(() => deck.current?.stop(), []);
  const watch = useCallback((fn: (t: number) => void) => {
    watchers.current.add(fn);
    return () => void watchers.current.delete(fn);
  }, []);
  /** The clip coming through this instant, for code that runs between renders. */
  const activeNow = useCallback(() => deck.current?.active ?? 0, []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const { clips, failed, playing, active, heard } = now;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ({ clips, failed, playing, active, heard, play, select, stop, watch, retry, activeNow }), [id, clips, failed, playing, active, heard.size, play, select, stop, watch, retry, activeNow]);
}

export type DeckState = ReturnType<typeof useDeck>;
