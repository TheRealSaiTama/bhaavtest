import { BELIEF, WEIGHTS, type Appraisal } from "@/lib/score";
import { VERIFIED } from "@/lib/results";
import { Kinetic } from "./Kinetic";

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Did the voice sell the character? The big number waits for ten people, and says so. */
export function Verdict({ name, a }: { name: string; a: Appraisal }) {
  const { belief, feeling, words } = a, most = Math.max(1, ...belief.tally);
  return (
    <section className="verdicts" aria-label="Did the voice sell the character?">
      <div className="sold">
        <Kinetic>{a.sold === null ? `Did the voice sell ${name}?` : a.sold >= 75 ? `They believed ${name}` : a.sold >= 50 ? `They half believed ${name}` : `They didn't buy ${name}`}</Kinetic>
        {a.sold === null ? <p>The score opens at {VERIFIED} listeners. {a.listeners ? `${a.listeners} so far.` : "Nobody has judged yet, so there's no number here."}</p>
          : <p className="sold-number"><strong>{a.sold}</strong> out of 100, from {a.listeners} listeners</p>}
      </div>
      <dl className="marks">
        <div><dt>Feeling</dt><dd><strong>{feeling.of ? pct(feeling.right / feeling.of) : "Not judged"}</strong>{feeling.of ? `${feeling.right} of ${feeling.of} blind guesses named the feeling the voice was given.` : "Can people name the feeling with no help from the words?"}</dd></div>
        <div><dt>Character</dt><dd><strong>{belief.of ? BELIEF[Math.round(belief.mean) - 1] : "Not judged"}</strong>
          {belief.of ? <span className="belief" role="img" aria-label={BELIEF.map((b, i) => `${b}: ${belief.tally[i]}`).join(", ")}>{belief.tally.map((n, i) => <i key={i} style={{ "--tall": n / most } as React.CSSProperties} />)}</span> : null}
          {belief.of ? `${belief.of} ${belief.of === 1 ? "person was" : "people were"} asked if they believed it. The average is ${belief.mean.toFixed(1)} of 5.` : "After one scene, did they believe a real person was talking?"}</dd></div>
        <div><dt>Words</dt><dd><strong>{words.right} of {words.of}</strong>scenes came through word for word, checked by Saaras.</dd></div>
        {a.pace && <div><dt>Pace</dt><dd><strong>{a.pace.slow} to {a.pace.fast}</strong>words a second, slowest scene to fastest.{a.older ? ` Bulbul v3 runs ${a.older.slow} to ${a.older.fast} on the same lines.` : ""}</dd></div>}
        {a.lufs !== null && <div><dt>Loudness</dt><dd><strong>Level</strong>All five scenes play at {String(a.lufs).replace("-", "\u2212")} LUFS, so nobody wins by shouting.</dd></div>}
      </dl>
      <p className="note">Feeling and character count for {pct(WEIGHTS.feeling)} each, and words for {pct(WEIGHTS.words)}. Pace and loudness are measured but not scored, because there&apos;s no right speed for a person.</p>
    </section>
  );
}
