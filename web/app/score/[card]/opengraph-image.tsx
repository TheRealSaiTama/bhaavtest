import { readCard } from "@/lib/card";
import { preview } from "@/lib/og";

export { contentType, size } from "@/lib/og";
export const alt = "A BhaavTest score";

export default async function Image({ params }: { params: Promise<{ card: string }> }) {
  const s = readCard((await params).card);
  return preview(s ? `I heard ${s.right} of ${s.of}` : "Did humans hear it?", "Can you beat me?");
}
