"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BoardView, renderer, type Pin } from "@/lib/scene";
import { BHAAV, bhaav, bhaavName, toDo } from "@/lib/types";

export interface BoardRow { told: string; heard: number[]; of: number }

/** What the voice was told against what people heard, as a pegboard you can turn. A ringed hole is where every peg should be. */
export function Board3D({ rows, table }: { rows: BoardRow[]; table?: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), labels = useRef<HTMLDivElement>(null), view = useRef<BoardView | null>(null), [flat, setFlat] = useState(false), [picked, setPicked] = useState<number | null>(null);
  const pins = useMemo(() => rows.flatMap((r, row) => BHAAV.map((b, column): Pin => ({ row, column, n: r.heard[column]!, of: r.of, ink: b.ink, meant: b.id === r.told }))), [rows]);
  useEffect(() => {
    if (!renderer()) { setFlat(true); return; }
    const c = canvas.current!, v = new BoardView(c);
    view.current = v;
    v.onPlace = (spots) => spots.forEach((s, i) => { const el = labels.current?.children[i] as HTMLElement | undefined; if (el) el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, 0)`; });
    // The pegs stand up when the board comes into view.
    const eye = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { v.show(pins, rows.length); eye.disconnect(); } }, { threshold: 0.35 });
    eye.observe(c);
    return () => { eye.disconnect(); v.destroy(); view.current = null; };
  }, [pins, rows.length]);
  const pick = (e: React.MouseEvent) => { const b = canvas.current!.getBoundingClientRect(), i = view.current?.at(e.clientX - b.left, e.clientY - b.top) ?? -1; setPicked(i < 0 ? null : i); view.current?.pick(i); };
  const p = picked === null ? null : pins[picked]!, told = p && rows[p.row]!.told;
  return (
    <figure className="board">
      {!flat && <div className="board-space">
        <canvas ref={canvas} onClick={pick} aria-hidden="true" />
        <div ref={labels} className="board-labels" aria-hidden="true">{BHAAV.map((b) => <span key={b.id}>{b.en}</span>)}{rows.map((r, i) => <span key={i} className="told">{bhaavName(r.told)}</span>)}</div>
      </div>}
      <figcaption aria-live="polite">{p ? <><strong style={{ "--ink": bhaav(told!).ink } as React.CSSProperties}>{p.of ? `${p.n} of ${p.of}` : "Nobody yet"}</strong> {p.of ? "heard" : "has judged"} {p.of ? `${BHAAV[p.column]!.en.toLowerCase()} when the voice was told ${toDo(told!)}.` : `the voice told ${toDo(told!)}.`}</> : "Taller pegs mean more people. Every peg belongs in a coloured hole. Drag to turn the board, or tap a hole."}</figcaption>
      {table && <details open={flat || undefined}><summary>Read it as a table</summary>{table}</details>}
    </figure>
  );
}
