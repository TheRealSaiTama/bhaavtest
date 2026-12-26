import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotLines } from "@/components/BotLines";
import { Mark } from "@/components/Mark";
import { PlayOne } from "@/components/PlayOne";
import { ShareRow } from "@/components/Share";
import { VERIFIED } from "@/lib/results";
import { borrowed, current, language, TEN } from "@/lib/studio";
import { find } from "@/lib/studioServer";
import { store } from "@/lib/store";
import { bhaav, bhaavName } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
const load = async (props: Props) => { const f = await find((await props.params).id); return f?.bot.published ? f.bot : null; };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const bot = await load(props);
  return bot ? { title: bot.name, description: `${bot.idea}. Hear it, then say what it's feeling.`, robots: { index: false } } : {};
}

export default async function Page(props: Props) {
  const bot = await load(props);
  if (!bot) notFound();
  const l = language(bot.track)!, blind = Object.entries(bot.takes).filter(([slot]) => slot.startsWith("blind-")).map(([, t]) => t);
  const judged = await Promise.all(blind.map(async (take) => {
    const tally = await store?.tally(take.key).catch(() => null) ?? {}, of = Object.values(tally).reduce((a, b) => a + b, 0);
    return { take, tally, of, right: tally[take.delivery] ?? 0 };
  }));
  // A bot is only as verified as its least-heard clip.
  const listeners = judged.length ? Math.min(...judged.map((j) => j.of)) : 0, verified = listeners >= VERIFIED;
  const checked = bot.lines.flatMap((_, i) => current(bot, `line-${i}`)?.check ?? []), passed = checked.filter((c) => c.words === "right").length;
  const hellos = [l, ...TEN.filter((x) => x.id !== bot.track)].flatMap((x) => { const take = current(bot, `greet-${x.id}`); return take ? [{ x, take }] : []; });

  return (
    <article className="page studio bot">
      <header className="bot-head">
        <h1>{bot.name}</h1>
        <p className="lead">{bot.idea}</p>
        <p className={`badge${verified ? " verified" : ""}`}><Mark size={34} />{verified ? `Human-verified, ${listeners} listeners` : `Machine-checked, ${Math.min(listeners, VERIFIED)} of ${VERIFIED} listeners`}</p>
        <div className="row"><Link className="next" href={`/bot/${bot.id}/test`}>Take the blind test</Link></div>
      </header>

      <section className="split-score" aria-label="Words and feeling">
        <div><h2>Words</h2><p><strong>{passed} of {checked.length}</strong> hard lines came back word for word from Saaras.</p></div>
        <div><h2>Feeling</h2>
          {judged.some((j) => j.of) ? <ul>{judged.map((j) => {
            const other = Object.entries(j.tally).filter(([a]) => a !== j.take.delivery).sort((a, b) => b[1] - a[1])[0];
            return <li key={j.take.key} style={{ "--ink": bhaav(j.take.delivery).ink } as React.CSSProperties}><strong>{bhaavName(j.take.delivery)}</strong> {j.of ? `${j.right} of ${j.of} heard it.` : "No answers yet."}{other && j.right * 2 < j.of ? ` Most others heard ${bhaavName(other[0]).toLowerCase()}.` : ""}</li>;
          })}</ul> : <p>No one has judged it yet. Only people can fill this in.</p>}
        </div>
      </section>

      <section><h2>Five lines to break it</h2><BotLines bot={bot} /></section>

      {hellos.length > 0 && <section><h2>Its hello</h2><p>&ldquo;{bot.greetingEn}&rdquo;</p><ul className="finds hellos">{hellos.map(({ x, take }) => <li key={x.id}><div><p>{x.name}{borrowed(x, take.voice) ? ", read by a Hindi voice" : ""}</p><p className="said" lang={x.code}>{take.text}</p></div><PlayOne clip={take.key} label={`the greeting in ${x.name}`} /></li>)}</ul></section>}

      <section className="setup"><div><h2>How it was made</h2><p className="prompt">{bot.prompt}</p></div>
        <dl><div><dt>Language</dt><dd>{l.name}</dd></div><div><dt>Voice</dt><dd>{l.voices.find((v) => v.id === bot.voice)?.name}</dd></div><div><dt>Usual feeling</dt><dd>{bhaav(bot.style).en}</dd></div><div><dt>Speaks with</dt><dd>Sarvam&apos;s latest TTS model</dd></div></dl></section>

      <div className="row"><ShareRow path={`/bot/${bot.id}/test`} text={`Can you hear what ${bot.name} is feeling?`} /><Link className="plain-button" href="/studio">Build your own</Link></div>
    </article>
  );
}
