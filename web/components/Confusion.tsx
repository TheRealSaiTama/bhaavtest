"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { unlock } from "@/lib/player";
import { BHAAV, bhaav, bhaavName, toDo } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { PlayIcon, StopIcon } from "./Icon";
import type { BoardRow } from "./Board3D";

/** Told against heard, as buttons. Every square plays a voice: the one most people put there, or a take from the crash lab if nobody has. */
export function Confusion({ rows, samples, spare }: { rows: BoardRow[]; samples: Record<string, Record<string, string>>; spare: Record<string, string> }) {
  const [at, setAt] = useState<{ told: string; heard: string } | null>(null), go = useRef(false);
  const own = at && samples[at.told]?.[at.heard], clip = at ? own ?? spare[at.told] ?? null : null;
  const deck = useDeck(useMemo(() => (clip ? [clip] : []), [clip]));
  useEffect(() => { if (go.current && deck.clips) { go.current = false; deck.play(0); } }, [deck]);
  function press(told: string, heard: string) {
    unlock();
    const same = at?.told === told && at.heard === heard, next = samples[told]?.[heard] ?? spare[told];
    if (same && deck.playing) return deck.stop();
    if (next === clip && deck.clips) { setAt({ told, heard }); return deck.play(0); }
    deck.stop(); go.current = true; setAt({ told, heard });
    if (same && deck.failed) deck.retry();
  }
  const row = at && rows.find((r) => r.told === at.told), n = row ? row.heard[BHAAV.findIndex((b) => b.id === at!.heard)]! : 0;
  return (
    <div className="confusion">
      <div className="scroll"><table className="matrix">
        <colgroup><col />{BHAAV.map((b) => <col key={b.id} />)}</colgroup>
        <thead><tr><th scope="col">Told to act</th>{BHAAV.map((b) => <th key={b.id} scope="col" style={{ "--ink": b.ink } as React.CSSProperties}><b>{b.en}</b><span /></th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.told}><th scope="row">{bhaavName(r.told)}</th>
            {r.heard.map((k, i) => {
              const b = BHAAV[i]!, on = at?.told === r.told && at.heard === b.id, playing = on && deck.playing;
              return <td key={b.id}><button className="hole" data-meant={b.id === r.told || undefined} aria-pressed={on} onClick={() => press(r.told, b.id)} style={{ "--ink": b.ink, "--on": b.text, "--size": Math.sqrt(r.of ? k / r.of : 0) } as React.CSSProperties}
                aria-label={`Told ${bhaavName(r.told)}, heard ${b.en}: ${k} of ${r.of}. ${playing ? "Stop" : "Play"}`}>{k > 0 && <i />}{on && <span className="hole-icon">{playing ? <StopIcon /> : <PlayIcon />}</span>}<b>{k || ""}</b></button></td>;
            })}</tr>))}
        </tbody>
      </table></div>
      <p className="hole-say" aria-live="polite" style={at ? { "--ink": bhaav(at.told).ink } as React.CSSProperties : undefined}>
        {!at ? "Press any square to hear a voice. An outlined square is where people should have landed."
          : deck.failed ? "That clip didn't load. Press the square again."
          : <><strong>{row!.of ? `${n} of ${row!.of}` : "Nobody yet"}</strong> {row!.of ? `heard ${bhaavName(at.heard).toLowerCase()} when the voice was told ${toDo(at.told)}` : `has judged a voice told ${toDo(at.told)}`}. {own ? "This is the clip most of them were listening to." : `This is ${/^[aeiou]/i.test(bhaavName(at.told)) ? "an" : "a"} ${bhaavName(at.told).toLowerCase()} take from the crash lab.`}</>}
      </p>
    </div>
  );
}
