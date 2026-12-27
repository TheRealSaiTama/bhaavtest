import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PlayOne } from "@/components/PlayOne";
import { clips, heard } from "@/lib/bank";
import { Board3D } from "@/components/Board3D";
import { Clash } from "@/components/Clash";
import { Confusion } from "@/components/Confusion";
import { Kinetic } from "@/components/Kinetic";
import { appraise, BELIEF, type Tally } from "@/lib/score";
import { clash, tallyLine } from "@/lib/clash";
import { find, presets } from "@/lib/studioServer";
import { ENOUGH, results, VERIFIED, type Row, type Score } from "@/lib/results";
import { store } from "@/lib/store";
import { BHAAV, bhaav, bhaavName, toDo } from "@/lib/types";

export const metadata: Metadata = { title: "Results", description: "Software heard the words. Did people hear the feeling?" };

/** Rounds down, so 99.7% never shows as a perfect score. */
const percent = ({ right, of }: Score) => Math.floor((right / of) * 100);
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

export default async function Results() {
  await connection(); // always the latest answers
  let rows: Row[] | null = null;
  try { rows = (await store?.rows()) ?? null; } catch (e) { console.error(e); }
  const r = results(clips, heard, rows ?? []);
  const known = r.feeling.of >= ENOUGH;
  // The characters' votes come out of the same answers, so this page asks the database only once.
  const votes: Record<string, Tally> = {};
  for (const v of rows ?? []) if (v.source === "bot") (votes[v.question] ??= {})[v.answer] = (votes[v.question]![v.answer] ?? 0) + v.n;
  const cast = await Promise.all(presets.map(async (bot) => ({ bot, a: appraise(bot, votes), rows: clash(bot, (await find(bot.id))!.panels, votes) })));
  // Blind clips stay out of the squares nobody has voted for, so playing with the board can't give away an answer.
  const spare = Object.fromEntries(BHAAV.flatMap((b) => { const c = clips.find((x) => x.suite === "fitting" && x.model === "latest" && x.track === "hi" && x.delivery === b.id); return c ? [[b.id, c.audio.replace(/^a\/|\.mp3$/g, "")]] : []; }));

  return (
    <article className="page results">
      <Kinetic as="h1">The words passed. Did the feeling?</Kinetic>

      <section aria-label="Words and feeling">
        <div className="gap">
          <div className="meter words" style={{ "--share": `${percent(r.words)}%` } as React.CSSProperties}>
            <strong>{percent(r.words)}%</strong>
            <p>Words. Saaras got every word in {r.words.right} of {r.words.of} clips from Sarvam&apos;s latest TTS model.</p>
          </div>
          <div className="meter felt" style={{ "--share": known ? `${percent(r.feeling)}%` : "0%" } as React.CSSProperties}>
            {known ? <strong>{percent(r.feeling)}%</strong> : <strong className="wait">{r.feeling.of ? `${r.feeling.of} of ${ENOUGH} answers in` : "Waiting for ears"}</strong>}
            <p>{known ? `Feeling. People named the right one in ${r.feeling.right} of ${count(r.feeling.of, "answer")}.` : `Feeling. No software scores this, so it stays blank until people have given ${ENOUGH} answers.`}</p>
          </div>
        </div>
        <div className="row"><Link className="next" href="/">Lend your ears</Link></div>
        {!rows && <p role="alert">The answers didn&apos;t load, so only the word check is shown. Refresh to try again.</p>}
      </section>

      <section>
        <Kinetic>What it was told, what people heard</Kinetic>
        <p>Each row is a feeling the voice was told to act, and each peg is made of people. If every feeling lands, all the pegs stand in the coloured holes.</p>
        <Board3D rows={r.matrix} />
        <Confusion rows={r.matrix} samples={r.samples} spare={spare} />
      </section>

      <section>
        <Kinetic>AI judges against human ears</Kinetic>
        <p>Both were asked the same thing: did you believe them? The judges are Sarvam 105B. They read the words and the measurements of what a character said to them, and they can&apos;t hear. People only have their ears. {rows ? tallyLine(cast.flatMap((c) => c.rows)) : "The human votes didn't load."}</p>
        <Clash cast={cast.map(({ bot, rows }) => ({ id: bot.id, name: bot.name, rows }))} />
        <div className="row"><Link className="next" href={`/bot/${cast[0]!.bot.id}/test`}>Be the ears</Link></div>
      </section>

      {cast.length > 0 && <section>
        <Kinetic>Who sold the character?</Kinetic>
        <p>A feeling is one thing. After their blind takes, each character plays a scene, and people say how far they believed it. A score out of 100 opens at {VERIFIED} listeners.</p>
        <ul className="cast">{cast.map(({ bot, a }) => (
          <li key={bot.id} style={{ "--ink": bhaav(bot.style).ink, "--on": bhaav(bot.style).text, "--share": `${a.sold ?? 0}%` } as React.CSSProperties}>
            <Link href={`/bot/${bot.id}`}><strong>{bot.name}</strong><span>{bot.idea}</span>
              <b>{a.sold !== null ? a.sold : a.listeners ? `${a.listeners} of ${VERIFIED}` : "Waiting"}</b>
              <small>{a.sold !== null ? "out of 100" : a.listeners ? "listeners so far" : "for a first listener"}{a.belief.of ? `. Believed: ${BELIEF[Math.round(a.belief.mean) - 1]!.toLowerCase()}` : ""}</small></Link>
          </li>))}</ul>
      </section>}

      <section>
        <h2>One sentence, {r.languages.filter((l) => l.id !== "hinglish" && l.id !== "en").length} Indian languages</h2>
        <p>Mayura put &ldquo;They&apos;re here, standing outside&rdquo; into nine more languages, and the voice acted it seven ways in each. Hindi, Hinglish and English have two sentences each and two takes of every feeling.</p>
        <table className="langs">
          <thead><tr><th scope="col">Language</th><th scope="col">Words right</th><th scope="col">Feeling heard</th><td /></tr></thead>
          <tbody>
            {r.languages.map((l) => (
              <tr key={l.id}>
                <th scope="row">{l.name}{l.guest && <small>Read by the Hindi voice</small>}</th>
                <td>{l.words.right} of {l.words.of}</td>
                <td>{l.feeling.of ? `${l.feeling.right} of ${l.feeling.of}` : "None yet"}</td>
                <td><Link href={`/?lang=${l.id}`} aria-label={`Listen in ${l.name}`}>Listen</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <Kinetic>Right words, wrong feeling</Kinetic>
        {r.missed.length ? (
          <ul className="finds">
            {r.missed.slice(0, 12).map((m) => (
              <li key={m.key}>
                <div><p className="said" lang={m.lang}>{m.words}</p><p>Told {toDo(m.delivery)}. {m.right} of {m.of} people heard it, and most others heard {bhaavName(m.mostly).toLowerCase()}.</p></div>
                <PlayOne clip={m.key} label={`${m.words}, ${bhaav(m.delivery).en}`} />
              </li>
            ))}
          </ul>
        ) : <p>None yet. A clip lands here when Saaras gets every word but most of its listeners, three or more, miss the feeling.</p>}
        <p className="note">{r.verified} of {r.clips} clips are human-verified, which takes {VERIFIED} listeners. The rest are only machine-checked.</p>
      </section>

      {r.faults.length > 0 && (
        <section>
          <Kinetic>What Saaras caught</Kinetic>
          <p>Saaras checked all {r.everyClip.of} clips on this site, including the ones from older models. {r.faults.length === 1 ? "One" : r.faults.length} came back with different words.</p>
          <ul className="finds">
            {r.faults.map((f) => (
              <li key={f.key}>
                <div><p className="said" lang={f.lang}>{f.heard}</p><p>{f.model} was asked to say: <span lang={f.lang}>{f.asked}</span></p></div>
                <PlayOne clip={f.key} label={f.asked} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <Kinetic>How we count</Kinetic>
        <p>Only blind rounds count, not votes from shared links. Your first answer on each clip counts once. Anyone who misses an attention check is left out. When Saaras spells a word differently, like &ldquo;मैसेज&rdquo; for &ldquo;message&rdquo;, Prism decides whether it&apos;s the same word.</p>
      </section>
    </article>
  );
}
