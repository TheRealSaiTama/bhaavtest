import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Machine } from "@/components/Machine";
import { bank } from "@/lib/bank";
import { find } from "@/lib/studioServer";
import type { Question } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await find((await params).id);
  return f?.bot.published ? { title: { absolute: `What is ${f.bot.name} feeling?` }, description: "Three short clips of one AI voice. Say what each one is feeling. No login.", robots: { index: false } } : {};
}

/** The bot says one neutral sentence three ways, with an attention check among them. */
export default async function Page({ params }: Props) {
  await connection();
  const f = await find((await params).id);
  if (!f?.bot.published) notFound();
  const ask = (key: string): Question => ({ q: key, kind: "guess", clips: [key] });
  const round = Object.entries(f.bot.takes).filter(([slot]) => slot.startsWith("blind-")).map(([, t]) => ask(t.key));
  if (!round.length) notFound();
  for (let i = round.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [round[i], round[j]] = [round[j]!, round[i]!]; }
  const check = bank.check(f.bot.track === "hi" || f.bot.track === "hinglish" ? f.bot.track : "en");
  if (check) round.splice(2, 0, ask(check));
  return <Machine questions={round} available={[]} speaks={["hi", "hinglish", "en"]} source="bot" title={`What is ${f.bot.name} feeling?`} back={`/bot/${f.bot.id}`} />;
}
