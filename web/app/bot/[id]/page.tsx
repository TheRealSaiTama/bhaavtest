import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Board3D } from "@/components/Board3D";
import { Clash } from "@/components/Clash";
import { Face } from "@/components/Face";
import { Kinetic } from "@/components/Kinetic";
import { Mark } from "@/components/Mark";
import { PlayOne } from "@/components/PlayOne";
import { PosterMaker } from "@/components/PosterMaker";
import { ShareRow } from "@/components/Share";
import { Slam } from "@/components/Shutter";
import { Stage } from "@/components/Stage";
import { Verdict } from "@/components/Verdict";
import { BENCHES, SEATS } from "@/lib/bench";
import { clash, tallyLine } from "@/lib/clash";
import { finished, ruling } from "@/lib/judges";
import { posterFacts } from "@/lib/posterFacts";
import { VERIFIED } from "@/lib/results";
import { appraise, ballots, type Tally } from "@/lib/score";
import { borrowed, current, language, TEN } from "@/lib/studio";
import { find } from "@/lib/studioServer";
import { store } from "@/lib/store";
import { BHAAV, bhaav, bhaavName } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
const load = async (props: Props) => { const f = await find((await props.params).id); return f?.bot.published ? f : null; };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const bot = (await load(props))?.bot;
  return bot ? { title: bot.name, description: `${bot.idea}. Hear five stories, then say if you believed it.`, robots: { index: false } } : {};
}

export default async function Page(props: Props) {
  const f = await load(props);
  if (!f) notFound();
  const { bot, panels } = f, faced = panels.flatMap((p, b) => (finished(p) ? [{ b, p, ...ruling(p.turns) }] : [])), yes = faced.reduce((s, x) => s + x.yes, 0), of = faced.length * SEATS, best = faced.toSorted((x, y) => y.total - x.total)[0];
  const l = language(bot.track)!;
  const votes: Record<string, Tally> = Object.fromEntries(await Promise.all(ballots(bot).map(async (key) => [key, await store?.tally(key).catch(() => null) ?? {}] as const)));
  const a = appraise(bot, votes), judge = `/bot/${bot.id}/test`;
  const poster = posterFacts(bot, panels, a);
  const sides = clash(bot, panels, votes);
  const hellos = [l, ...TEN.filter((x) => x.id !== bot.track)].flatMap((x) => { const take = current(bot, `greet-${x.id}`); return take ? [{ x, take }] : []; });
  const rows = a.feelings.map((f) => ({ told: f.take.delivery, of: f.of, heard: BHAAV.map((b) => f.tally[b.id] ?? 0) }));

  return (
    <article className="page studio bot">
      <Stage bot={bot} judges={`/judges/${bot.id}`}>
        <Kinetic as="h1">{bot.name}</Kinetic>
        <p className="lead">{bot.scene ?? bot.idea}</p>
        <div className="row"><Link className="next" href={judge}>Judge it blind</Link>
          <p className={`badge${a.verified ? " verified" : ""}`}><Mark size={30} />{a.verified ? `Human-verified, ${a.listeners} listeners` : `Machine-checked, ${Math.min(a.listeners, VERIFIED)} of ${VERIFIED} listeners`}</p></div>
      </Stage>

      <Verdict name={bot.name} a={a} />

      {best && <section className="panel-note">
        <div className="bench-faces">{faced.flatMap((x) => BENCHES[x.b]!.judges).map((j) => <Face key={j.id} look={j.look} portrait={j.portrait} label={j.name} rings={false} feeling="plain" />)}</div>
        <div><Kinetic>{`${yes} of ${of} AI judges said yes`}</Kinetic>
          <p>They come from across India and each one asks in their own language. {BENCHES[best.b]!.judges[0]!.name} from {BENCHES[best.b]!.judges[0]!.town} said: &ldquo;{best.p.closingEn}&rdquo;</p>
          <p className="note">The judges are Sarvam 105B. They read words and measurements and can&apos;t hear, so this stays out of the human score above.</p>
          <div className="row"><Slam href={`/judges/${bot.id}`}>Watch them get questioned</Slam>{poster && <PosterMaker facts={poster} />}</div></div>
      </section>}

      {sides.some((r) => r.state !== "unjudged") && <section>
        <Kinetic>AI judges against human ears</Kinetic>
        <p className="lead">Both were asked how far they believed {bot.name}. {tallyLine(sides.filter((r) => r.state !== "unjudged"))}</p>
        <Clash cast={[{ id: bot.id, name: bot.name, rows: sides }]} />
        <div className="row"><Link className="next" href={judge}>Be the ears</Link></div>
      </section>}

      {rows.length > 0 && <section>
        <Kinetic>What people heard</Kinetic>
        <p className="lead">{bot.name} said one neutral sentence {rows.length} ways. Listeners named the feeling without knowing which was which.</p>
        <Board3D rows={rows} table={<table className="langs"><thead><tr><th scope="col">Told to act</th><th scope="col">Heard right</th><th scope="col">Also heard</th></tr></thead><tbody>
          {a.feelings.map((f) => <tr key={f.take.key}><th scope="row">{bhaavName(f.take.delivery)}</th><td>{f.of ? `${f.right} of ${f.of}` : "Nobody yet"}</td><td>{Object.entries(f.tally).filter(([k]) => k !== f.take.delivery).map(([k, n]) => `${bhaavName(k)} ${n}`).join(", ") || "Nothing else"}</td></tr>)}</tbody></table>} />
        <div className="row"><Link className="next" href={judge}>Add your ears</Link></div>
      </section>}

      {hellos.length > 0 && <section><Kinetic>One hello, many tongues</Kinetic>{bot.greetingEn && <p className="lead">&ldquo;{bot.greetingEn}&rdquo;</p>}<ul className="finds hellos">{hellos.map(({ x, take }) => <li key={x.id}><div><p>{x.name}{borrowed(x, take.voice) ? ", read by a Hindi voice" : ""}</p><p className="said" lang={x.code}>{take.text}</p></div><PlayOne clip={take.key} label={`the greeting in ${x.name}`} /></li>)}</ul></section>}

      <section className="setup"><div><h2>Who they are</h2><p className="prompt">{bot.prompt}</p></div>
        <dl><div><dt>Language</dt><dd>{l.name}</dd></div><div><dt>Voice</dt><dd>{l.voices.find((v) => v.id === bot.voice)?.name}</dd></div><div><dt>Usual feeling</dt><dd>{bhaav(bot.style).en}</dd></div><div><dt>Performed by</dt><dd>Sarvam&apos;s latest TTS model</dd></div></dl></section>

      <div className="row"><ShareRow path={judge} text={`${bot.name} is auditioning. Do you believe the voice?`} /><Link className="plain-button" href="/studio">Cast your own</Link></div>
    </article>
  );
}
