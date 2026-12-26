"use client";

import { useMemo, useState } from "react";
import { sharedPitch } from "@/lib/ink";
import { BHAAV, bhaav, bhaavName, toDo, TRACKS, type LabLine, type Track } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { PlayIcon, StopIcon } from "./Icon";
import { CopyLink } from "./Share";
import { Voice3D } from "./Voice3D";

const LEVELS = ["One emotion", "One stressed word", "Hinglish", "Roman script", "Fast switch"];
const SCENES: Record<string, string> = { cricket: "Last over", latenight: "2 am doorbell", office: "Friday deadline" };
const order = (l: LabLine) => BHAAV.findIndex((b) => b.id === l.delivery);

/** The same words plain, directed and human, in step on one sheet. */
export function Bench({ lines }: { lines: LabLine[] }) {
  const ladder = lines.filter((l) => l.suite === "ladder"), others = lines.filter((l) => l.suite !== "ladder");
  const [mode, setMode] = useState<"lines" | "ladder">(others.length ? "lines" : "ladder");
  const [id, setId] = useState((others.find((l) => l.delivery === "angry") ?? others[0])?.id);
  const [scene, setScene] = useState(ladder[0]?.scene ?? "");
  const [level, setLevel] = useState(1);
  const [take, setTake] = useState(0);
  const [track, setTrack] = useState<Track>("hi");

  const line = mode === "ladder" ? ladder.find((l) => l.scene === scene && l.level === level) ?? ladder[0] : others.find((l) => l.id === id && l.track === track) ?? others.find((l) => l.track === track && l.delivery === "angry") ?? others.find((l) => l.track === track) ?? others[0];
  if (!line) return <p>No clips from the latest model yet. Run <code>bench/run.py --models latest --go</code> to make them.</p>;

  const sentence = (l: LabLine) => `${l.suite}/${l.words}`;
  const sentences = [...new Map(others.filter((l) => l.track === line.track).map((l) => [sentence(l), l])).values()];
  const siblings = others.filter((l) => sentence(l) === sentence(line)).sort((a, b) => order(a) - order(b));

  return (
    <div className="bench">
      {ladder.length > 0 && others.length > 0 && (
        <div className="tabs" role="group" aria-label="What to test">
          <button aria-pressed={mode === "lines"} onClick={() => setMode("lines")}>Line by line</button>
          <button aria-pressed={mode === "ladder"} onClick={() => setMode("ladder")}>Stress ladder</button>
        </div>
      )}

      {mode === "ladder" ? (
        <>
          <div className="tabs" role="group" aria-label="Scene">
            {[...new Set(ladder.map((l) => l.scene!))].map((s) => <button key={s} aria-pressed={s === line.scene} onClick={() => setScene(s)}>{SCENES[s] ?? s}</button>)}
          </div>
          <div className="lever" style={{ "--at": level } as React.CSSProperties}>
            <input type="range" min={1} max={5} step={1} value={level} aria-label="Stress level" aria-valuetext={`${level}, ${LEVELS[level - 1]}`} onChange={(e) => setLevel(Number(e.target.value))} />
            <ol aria-hidden="true">{LEVELS.map((name, i) => <li key={name} className={level === i + 1 ? "on" : ""} onClick={() => setLevel(i + 1)}><strong>{i + 1}</strong>{name}</li>)}</ol>
          </div>
          <p className="line" lang="hi">{line.words}</p>
        </>
      ) : (
        <>
          <label className="pick">Language
            <select value={line.track} onChange={(e) => setTrack(e.target.value as Track)}>
              {TRACKS.filter((t) => others.some((l) => l.track === t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}{t.guest ? ", read by the Hindi voice" : ""}</option>)}
            </select>
          </label>
          <ul className="lines">
            {sentences.map((l) => {
              const on = sentence(l) === sentence(line);
              return <li key={sentence(l)}><button lang={l.lang} className="line" aria-pressed={on} onClick={() => setId((others.find((o) => sentence(o) === sentence(l) && o.delivery === line.delivery) ?? l).id)}>{l.words}</button></li>;
            })}
          </ul>
          {siblings.length > 1 && (
            <div className="inks" role="group" aria-label="Told to sound">
              {siblings.map((l) => { const b = bhaav(l.delivery); return <button key={l.id} aria-pressed={l.id === line.id} onClick={() => setId(l.id)} style={{ "--ink": b.ink, "--on": b.text } as React.CSSProperties}>{b.en}</button>; })}
            </div>
          )}
        </>
      )}
      <Lanes key={`${line.id}/${Math.min(take, line.directed.length - 1)}`} line={line} take={Math.min(take, line.directed.length - 1)} setTake={setTake} />
    </div>
  );
}

function Lanes({ line, take, setTake }: { line: LabLine; take: number; setTake: (n: number) => void }) {
  const lanes = [
    { name: "Plain", note: "No direction", clip: line.plain[0], ink: bhaav("plain").ink },
    { name: "Directed", note: line.expect.length === 1 ? `Told ${toDo(line.delivery)}` : `Told: ${line.expect.map((e) => bhaavName(e).toLowerCase()).join(", then ")}`, clip: line.directed[take], ink: bhaav(line.delivery).ink },
    { name: "Human", note: line.human[0] ? "A person, same words" : "No recording yet", clip: line.human[0], ink: bhaav(line.delivery).ink },
  ];
  const live = lanes.filter((l) => l.clip);
  const deck = useDeck(live.map((l) => l.clip!.key));
  const seconds = Math.max(2, ...live.map((l) => l.clip!.duration + 0.1));
  // Both machine readings share one scale. A person has their own voice, and so their own middle.
  const usual = useMemo(() => (deck.clips ? sharedPitch(deck.clips.slice(0, 2).map((c) => c.trace)) : null), [deck.clips]);
  const human = line.human[0], directed = line.directed[take]!;

  return (
    <>
      <ul className="lanes">
        {lanes.map((l) => {
          const i = live.indexOf(l), on = deck.playing && deck.active === i;
          return (
            <li key={l.name}>
              <button disabled={i < 0 || !deck.clips} aria-pressed={on} onClick={() => (on ? deck.stop() : deck.playing ? deck.select(i) : deck.play(i))}>
                <span className="lane-name">{i >= 0 && (on ? <StopIcon /> : <PlayIcon />)}{l.name}</span>
                <span className="lane-note">{l.note}{l.clip && <><br />{l.clip.lufs?.toFixed(1).replace("-", "\u2212")} LUFS, {l.clip.duration.toFixed(1)} s</>}</span>
                {i >= 0 && <Voice3D clip={deck.clips?.[i]} feeling={l.name === "Plain" ? "plain" : line.delivery} usual={l.name === "Human" ? null : usual} seconds={seconds} deck={deck} index={i} />}
              </button>
            </li>
          );
        })}
      </ul>
      {deck.failed && <p role="alert">The clips didn&apos;t load. <button className="plain-button" onClick={deck.retry}>Try again</button></p>}
      <div className="row under">
        {line.directed.length > 1 && <div className="tabs" role="group" aria-label="Directed take">{line.directed.map((d, i) => <button key={d.key} aria-pressed={i === take} onClick={() => setTake(i)}>Take {d.take}</button>)}</div>}
        {(line.suite === "neutral" || line.suite === "india") && <CopyLink path={`/v/${human ? [directed.key, human.key].sort().join(".") : directed.key}`}>Copy vote link</CopyLink>}
        <p>Sent as <code lang={line.lang}>{line.sent}</code></p>
      </div>
    </>
  );
}
