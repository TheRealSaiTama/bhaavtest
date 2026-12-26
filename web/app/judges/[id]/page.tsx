import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { JudgeLab } from "@/components/JudgeLab";
import { appraise, ballots, type Tally } from "@/lib/score";
import { store } from "@/lib/store";
import { open, presets, visible } from "@/lib/studioServer";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await visible((await params).id);
  return f ? { title: `${f.bot.name} meets the judges`, description: "Five AI judges, five situations, one voice that has to stay in character.", robots: { index: false } } : {};
}

export default async function Page({ params }: Props) {
  await connection();
  const { id } = await params, f = await visible(id);
  if (!f) notFound();
  const votes: Record<string, Tally> = f.bot.published ? Object.fromEntries(await Promise.all(ballots(f.bot).map(async (key) => [key, await store?.tally(key).catch(() => null) ?? {}] as const))) : {};
  const a = appraise(f.bot, votes);
  return <JudgeLab key={id} bot={f.bot} panel={f.panel} live={f.own && open()} back={f.own || presets.some((p) => p.id === id) ? { href: f.bot.published ? `/bot/${id}` : "/studio", name: f.bot.published ? "Their page" : "Cast another" } : { href: `/bot/${id}`, name: "Their page" }}
    people={{ published: f.bot.published, listeners: a.listeners, feeling: a.feeling, belief: { of: a.belief.of, mean: a.belief.mean } }} />;
}
