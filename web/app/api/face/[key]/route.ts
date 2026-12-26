import { studioStore } from "@/lib/studioStore";

export const maxDuration = 15;

/** A painted face. Its name comes from what's in it, so it can be kept forever. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const data = /^[0-9a-f]{24}$/.test(key) ? await studioStore?.picture(key).catch(() => null) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": data[0] === 0x89 ? "image/png" : data[0] === 0x52 ? "image/webp" : "image/jpeg", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
