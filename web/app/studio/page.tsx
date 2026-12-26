import type { Metadata } from "next";
import { connection } from "next/server";
import { Studio } from "@/components/Studio";
import { open, presets } from "@/lib/studioServer";
import { studioStore } from "@/lib/studioStore";

export const metadata: Metadata = { title: "Live auditions", description: "Say who you want to hear. They play five scenes in their own tongue, and strangers decide if they believed it." };

export default async function Page({ searchParams }: { searchParams: Promise<{ voice?: string }> }) {
  await connection();
  const { voice } = await searchParams;
  const recent = await studioStore?.recent(6).catch((e) => (console.error(e), [])) ?? [];
  return <Studio key={voice} presets={presets} open={open()} start={presets.some((p) => p.id === voice) ? voice! : null} recent={recent} />;
}
