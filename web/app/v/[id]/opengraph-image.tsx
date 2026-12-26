import { bank } from "@/lib/bank";
import { preview } from "@/lib/og";

export { contentType, size } from "@/lib/og";
export const alt = "Listen and vote";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const who = bank.question((await params).id)?.kind === "who";
  return preview(who ? "Which one is the human?" : "What is this voice feeling?", "Listen and vote. No login.");
}
