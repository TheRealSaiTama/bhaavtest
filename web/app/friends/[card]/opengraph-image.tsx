import { readResult } from "@/lib/friends";
import { preview, resultPreview } from "@/lib/og";

export { contentType, size } from "@/lib/og";
export const alt = "A BhaavTest result: how many feelings they heard, their best and worst, and how the AI judges did";

export default async function Image({ params }: { params: Promise<{ card: string }> }) {
  const r = readResult((await params).card);
  return r ? resultPreview(r) : preview("Did you hear it?", "Twelve voices. Say what each one is feeling.");
}
