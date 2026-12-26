import { preview } from "@/lib/og";
import { find } from "@/lib/studioServer";

export { contentType, size } from "@/lib/og";
export const alt = "Hear this voice, then say what it's feeling";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const f = await find((await params).id);
  return preview(f?.bot.published ? `What is ${f.bot.name} feeling?` : "Crash-test a voice bot", "Listen and vote. No login.");
}
