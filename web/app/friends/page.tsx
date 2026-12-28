import type { Metadata } from "next";
import { connection } from "next/server";
import { Machine } from "@/components/Machine";
import { bank } from "@/lib/bank";
import { USUAL } from "@/lib/types";

export const metadata: Metadata = { title: { absolute: "Did you hear it?" }, description: "Say what each AI voice is feeling, then see how you did against fifteen AI judges. No login." };

/** Everyone who opens this link hears the same voices, so a few friends are enough to compare. */
export default async function Friends() {
  await connection(); // a different order each visit
  const round = bank.together();
  return <Machine questions={round} available={[]} speaks={USUAL} source="arena" sample={bank.oneSentence(round[0]?.q)?.sample} friends={{ rival: null }} />;
}
