import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Feelings } from "@/components/Feelings";
import { Kinetic } from "@/components/Kinetic";
import { Machine } from "@/components/Machine";
import { StudioDoor } from "@/components/StudioDoor";
import { bank } from "@/lib/bank";
import { store } from "@/lib/store";
import { language } from "@/lib/studio";
import { open, presets } from "@/lib/studioServer";
import { USUAL } from "@/lib/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const WAYS = ["", "one", "two", "three", "four", "five", "six", "seven"];

export default async function Home({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  await connection(); // a different round each visit
  const [answered, totals] = await Promise.all([
    store?.answered().catch(() => ({})) ?? {},
    store?.totals().catch((e) => (console.error(e), null)) ?? null,
  ]);
  const { lang } = await searchParams;
  const asked = bank.tracks().filter((t) => t === lang), tracks = asked.length ? asked : USUAL;
  const round = bank.round(tracks, answered);
  const one = bank.oneSentence(round[0]?.q);

  return (
    <>
      <Machine key={tracks.join()} questions={round} available={bank.tracks()} speaks={tracks} source="arena" sample={one?.sample} aside={<StudioDoor presets={presets.map(({ id, tag, name, style, track, still }) => ({ id, name, style, still, tag: tag ?? "", speaks: language(track)!.name }))} open={open()} />} />

      {one && (
        <section className="seven">
          <Kinetic lang="hi">{one.words}</Kinetic>
          <p>One AI voice says this sentence {WAYS[one.clips.length] ?? one.clips.length} ways, at one loudness. Press one to hear it, then press another while it plays. Drag to turn them.</p>
          <Feelings clips={one.clips} />
        </section>
      )}

      <section className="how">
        <p>Software can check the words. <b>The feeling landed only if people heard it.</b> <Link href="/results">See both</Link></p>
        <p>The words are neutral on purpose, so the feeling can only come from the voice.</p>
        <p>Your first answer counts once. It&apos;s saved with a random ID in a cookie, never your name.</p>
        <p>When the machine fools people half the time, they&apos;re guessing. <b>50% is a perfect score for the machine.</b></p>
        <p>Some voices are attention checks. Miss one and your answers are left out.</p>
        {totals && totals.answers > 0 && <p>{totals.answers} {totals.answers === 1 ? "answer" : "answers"} from {totals.listeners} {totals.listeners === 1 ? "listener" : "listeners"} so far.{totals.who >= 20 && ` The machine passed for a person in ${totals.fooled} of ${totals.who} tries.`}</p>}
      </section>
    </>
  );
}
