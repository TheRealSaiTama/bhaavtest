import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Machine } from "@/components/Machine";
import { bank } from "@/lib/bank";
import { SOLD } from "@/lib/score";
import { current, language } from "@/lib/studio";
import { find } from "@/lib/studioServer";
import type { Question } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await find((await params).id);
  return f?.bot.published ? { title: { absolute: `Do you believe ${f.bot.name}?` }, description: "Three short takes and one scene from an AI voice. Say what you hear, then if you believed it. No login.", robots: { index: false } } : {};
}

/** One neutral sentence three ways with an attention check among them, then a scene in their own words. */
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
  // Last, one of their own scenes, and the only question a character has to survive.
  const scenes = f.bot.lines.flatMap((x, i) => { const take = current(f.bot, `line-${i}`); return take ? [{ x, take }] : []; }), scene = scenes[Math.floor(Math.random() * scenes.length)];
  if (scene) round.push({ q: SOLD + scene.take.key, kind: "sold", clips: [scene.take.key], scene: { who: f.bot.name, idea: f.bot.idea, text: scene.x.text, lang: language(f.bot.track)!.code, en: scene.x.en, delivery: scene.x.delivery } });
  return <Machine questions={round} available={[]} speaks={["hi", "hinglish", "en"]} source="bot" title={`Do you believe ${f.bot.name}?`} back={`/bot/${f.bot.id}`} />;
}
