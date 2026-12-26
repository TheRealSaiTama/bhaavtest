"use client";

import { useMemo } from "react";
import { sharedPitch } from "@/lib/ink";
import { movement, MODEL_NAMES, type Take } from "@/lib/studio";
import { bhaav } from "@/lib/types";
import { useDeck } from "@/lib/useDeck";
import { PlayIcon, StopIcon } from "./Icon";
import { Mark } from "./Mark";
import { Stroke } from "./Stroke";

const OLDER = "var(--softer)";

/** One line, said by one or more models. They play in step, so switching between them mid-word works. */
export function Lanes({ takes, waiting }: { takes: Take[]; waiting?: string | undefined }) {
  const keys = useMemo(() => takes.map((t) => t.key), [takes]);
  const deck = useDeck(keys), seconds = Math.max(1, ...takes.map((t) => t.seconds));
  const usual = useMemo(() => (deck.clips?.length === 1 ? null : deck.clips ? sharedPitch(deck.clips.map((c) => c.trace)) : null), [deck.clips]);
  return (
    <ul className="lanes slim">
      {takes.map((t, i) => {
        const on = deck.playing && deck.active === i, clip = deck.clips?.[i], how = clip && movement(clip.trace.pitch, t.seconds, t.text);
        return (
          <li key={`${t.key}-${t.model}`}>
            <button disabled={!deck.clips} aria-pressed={on} onClick={() => (on ? deck.stop() : deck.playing ? deck.select(i) : deck.play(i))}>
              <span className="lane-name">{on ? <StopIcon /> : <PlayIcon />}{t.model === "latest" ? bhaav(t.delivery).en : MODEL_NAMES[t.model]}</span>
              <span className="lane-note">{t.seconds.toFixed(1)} s, made in {(t.ms / 1000).toFixed(1)} s{how && <><br />{how.semitones === null ? "No clear pitch" : `Pitch moves ${how.semitones} semitones`}<br />{how.pace} words a second</>}</span>
              <Stroke clip={clip} color={t.model === "latest" ? bhaav(t.delivery).ink : "#858c89"} usual={usual} seconds={seconds} deck={deck} index={i} />
            </button>
            {t.check && <WordCheck take={t} />}
          </li>
        );
      })}
      {deck.failed && <li><button className="plain-button" onClick={deck.retry}>The audio didn&apos;t load. Try again</button></li>}
      {waiting && <li><Rolling>{waiting}</Rolling></li>}
    </ul>
  );
}

export function WordCheck({ take }: { take: Take }) {
  const { words, heard } = take.check!;
  return (
    <p className={`words-${words}`}>
      <strong>{words === "right" ? "Words passed" : words === "wrong" ? "Words failed" : "Words unclear"}</strong>{" "}
      {words === "right" ? "Saaras heard every one." : !heard ? "Saaras heard nothing." : <>{words === "wrong" ? "Saaras heard" : "Listen for yourself. Saaras heard"} <span lang={take.lang}>&ldquo;{heard}&rdquo;</span></>}
    </p>
  );
}

/** The crash-test disc rolls while Sarvam works. */
export const Rolling = ({ children }: { children: React.ReactNode }) => <p className="rolling" role="status"><Mark size={30} />{children}</p>;
