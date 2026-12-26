import { studioStore } from "@/lib/studioStore";

export const maxDuration = 15;

/** Studio audio. A file's name is made from what's in it, so it can be kept forever. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const wav = /^[0-9a-f]{24}$/.test(key) ? await studioStore?.audio(key).catch(() => null) : null;
  if (!wav) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(wav), { headers: { "Content-Type": "audio/wav", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
