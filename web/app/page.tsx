import type { Metadata } from "next";
import { connection } from "next/server";
import { Feelings } from "@/components/Feelings";
import { Machine } from "@/components/Machine";
import { bank } from "@/lib/bank";
import { store } from "@/lib/store";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const WAYS = ["", "one", "two", "three", "four", "five", "six", "seven"];

export default async function Home() {
  await connection(); // a different round each visit
  const [answered, totals] = await Promise.all([
    store?.answered().catch(() => ({})) ?? {},
    store?.totals().catch((e) => (console.error(e), null)) ?? null,
  ]);
  const round = bank.round(bank.tracks(), answered);
  const one = bank.oneSentence(round[0]?.q);

  return (
    <>
      <Machine questions={round} available={bank.tracks()} source="arena" sample={one?.sample} />

      {one && (
        <section className="seven">
          <h2 lang="hi">{one.words}</h2>
          <p>One AI voice says this sentence {WAYS[one.clips.length] ?? one.clips.length} ways, at one loudness. Press a stroke to hear it, then press another while it plays.</p>
          <Feelings clips={one.clips} />
        </section>
      )}

      <section className="how">
        <p>No software scores the feeling. <b>It landed only if people heard it.</b></p>
        <p>The words are neutral on purpose, so the feeling can only come from the voice.</p>
        <p>Your first answer counts once. It&apos;s saved with a random ID in a cookie, never your name.</p>
        <p>When the machine fools people half the time, they&apos;re guessing. <b>50% is a perfect score for the machine.</b></p>
        <p>Some voices are attention checks. Miss one and your answers are left out.</p>
        {totals && totals.answers > 0 && <p>{totals.answers} {totals.answers === 1 ? "answer" : "answers"} from {totals.listeners} {totals.listeners === 1 ? "listener" : "listeners"} so far.{totals.who >= 20 && ` The machine passed for a person in ${totals.fooled} of ${totals.who} tries.`}</p>}
      </section>
    </>
  );
}
