import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Machine } from "@/components/Machine";
import { bank } from "@/lib/bank";
import { readResult } from "@/lib/friends";
import { USUAL } from "@/lib/types";

type Props = { params: Promise<{ card: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = readResult((await params).card);
  if (!r) return {};
  const title = `I heard ${r.right} of 12. Can you beat me?`, description = `Twelve AI voices, seven feelings, no login. Fifteen AI judges averaged ${r.mean}.`;
  return { title: { absolute: title }, description, robots: { index: false }, openGraph: { title, description, siteName: "BhaavTest", type: "website" }, twitter: { card: "summary_large_image", title, description } };
}

/** A friend's result, and the same twelve voices to beat it with. */
export default async function Challenge({ params }: Props) {
  await connection(); // a different order each visit
  const r = readResult((await params).card);
  if (!r) notFound();
  const round = bank.together();
  return <Machine questions={round} available={[]} speaks={USUAL} source="arena" sample={bank.oneSentence(round[0]?.q)?.sample} friends={{ rival: r.right }}
    title={`Your friend heard ${r.right} of 12`} intro="Can you do better? You get the same AI voices. Play one, say what it’s feeling, and see who has the better ear." />;
}
