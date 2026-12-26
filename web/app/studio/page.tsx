import type { Metadata } from "next";
import { connection } from "next/server";
import { Studio } from "@/components/Studio";
import { open, presets } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const metadata: Metadata = { title: "Voice studio", description: "Describe a voice bot. Sarvam writes five lines to break it, speaks them and checks every word. Then real people judge the feeling." };

export default async function Page({ searchParams }: { searchParams: Promise<{ voice?: string }> }) {
  await connection();
  const { voice } = await searchParams;
  const recent = await studioStore?.recent(6).catch((e) => (console.error(e), [])) ?? [];
  return <Studio key={voice} presets={presets} open={open()} start={presets.some((p) => p.id === voice) ? voice! : null} recent={recent} />;
}
