import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Machine } from "@/components/Machine";
import { bank } from "@/lib/bank";
import { USUAL } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const question = bank.question((await params).id);
  return question ? { title: { absolute: question.kind === "who" ? "Which one is the human?" : "What is this voice feeling?" }, description: "Listen and vote. No login." } : {};
}

export default async function VotePage({ params }: Props) {
  const { id } = await params;
  await connection();
  const question = bank.question(id);
  if (!question) notFound();
  return <Machine questions={[question]} available={bank.tracks()} speaks={USUAL} source="link" sample={bank.oneSentence(id.split(".")[0])?.sample} />;
}
