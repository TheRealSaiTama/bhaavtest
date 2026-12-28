"use client";

import { swing } from "@/lib/form";
import { unlock } from "@/lib/player";
import { MODEL_NAMES, movement, type StudioModel, type Take } from "@/lib/studio";
import { bhaav } from "@/lib/types";
import type { DeckState } from "@/lib/useDeck";
import { Cues } from "./Cues";
import { PlayIcon, StopIcon } from "./Icon";
import { Voice3D } from "./Voice3D";

export const SHORT: Record<StudioModel, string> = { latest: "Latest", flash: "v4 Flash", v3: "v3" };
/** Starts a model, or changes to it without losing the place in the line. */
export const flip = (deck: DeckState, i: number) => { unlock(); if (deck.playing && deck.active === i) deck.stop(); else if (deck.playing) deck.select(i); else deck.play(i); };

/** Three models read one line. They share a scale, so a longer or taller shape really is longer or higher. */
export function FaceOff({ takes, deck, usual, seconds, delivery, record, waiting, recording }: { takes: Take[]; deck: DeckState; usual: number | null; seconds: number; delivery: string; /** Live characters only. */ record?: (() => void) | undefined; waiting: boolean; /** Flash, then v3. */ recording: boolean[] }) {
  const lanes = takes.map((t, i) => { const c = deck.clips?.[i], m = c && movement(c.trace.pitch, t.seconds, t.text); return { t, i, c, pitch: m?.semitones ?? null, pace: m?.pace ?? null, loud: c ? swing(c.trace) : null }; });
  const widest = Math.max(...lanes.map((l) => l.pitch ?? 0)), loudest = Math.max(...lanes.map((l) => l.loud ?? 0));
  if (takes.length < 2 && !record && !waiting) return null;
  return (
    <section className="faceoff" aria-label="Model face-off">
      <div className="faceoff-top"><h3>One line, three models</h3>
        <p>Only the latest model takes feeling tags, so Flash and v3 read the line as it&apos;s written. All three play equally loud. Switch while one is talking and it carries on from the same place.</p></div>
      {takes.length > 1 ? <ul>
        {lanes.map(({ t, i, pitch, pace, loud }) => {
          const on = deck.playing && deck.active === i, words = t.check?.words;
          return (
            <li key={t.model} data-on={deck.active === i || undefined} style={{ "--ink": t.model === "latest" ? bhaav(delivery).ink : "#858c89" } as React.CSSProperties}>
              <button onClick={() => flip(deck, i)} aria-pressed={on} disabled={!deck.clips}>
                <span className="lane-name">{on ? <StopIcon /> : <PlayIcon />}{MODEL_NAMES[t.model]}</span>
                <Voice3D clip={deck.clips?.[i]} feeling={t.model === "latest" ? delivery : "plain"} color={t.model === "latest" ? undefined : "#858c89"} usual={usual} seconds={seconds} deck={deck} index={i} />
              </button>
              <dl>
                <div data-most={pitch !== null && pitch === widest || undefined}><dt>Pitch moves</dt><dd>{pitch === null ? (deck.clips ? "All breath" : "Measuring") : `${pitch} semitones`}</dd></div>
                <div data-most={loud !== null && loud === loudest || undefined}><dt>Loudness swings</dt><dd>{loud === null ? "Measuring" : `${loud} dB`}</dd></div>
                <div><dt>Pace</dt><dd>{pace === null ? `${t.seconds.toFixed(1)} s` : `${pace} words a second`}</dd></div>
                <div><dt>Words</dt><dd>{words === "right" ? "All there" : words === "wrong" ? "Some lost" : words === "unsure" ? "Unclear" : "Not checked"}{words && words !== "right" && t.check!.heard && <small lang={t.lang}>Saaras heard &ldquo;{t.check!.heard}&rdquo;</small>}</dd></div>
              </dl>
            </li>
          );
        })}
      </ul> : <div className="row">{record && <button className="next" onClick={record} disabled={waiting}>{waiting ? "Recording Flash and v3" : "Bring in Flash and v3"}</button>}<p className="note">It records this one line twice more. A live voice gets about two face-offs.</p></div>}
      {waiting && <div className="row"><Cues at={0} cues={[{ id: "both", text: "Recording the same line twice more", parts: [{ name: "Bulbul v4 Flash", ink: "#858c89", done: !recording[0] }, { name: "Bulbul v3", ink: "#858c89", done: !recording[1] }] }]} /></div>}
      {takes.length > 1 && deck.clips && <p className="note">A lamp marks the widest swing. More movement isn&apos;t always better acting, so trust your ears first.</p>}
    </section>
  );
}
