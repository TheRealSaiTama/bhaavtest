import { bank } from "@/lib/bank";
import { store } from "@/lib/store";
import { TRACKS, type Track } from "@/lib/types";

export async function GET(request: Request) {
  const asked = (new URL(request.url).searchParams.get("tracks") ?? "").split(",");
  const tracks = TRACKS.map((t) => t.id).filter((t): t is Track => asked.includes(t));
  let answered: Record<string, number> = {};
  try {
    answered = (await store?.answered()) ?? {};
  } catch (e) {
    console.error(e); // the round still works, just without favouring the least-answered clips
  }
  return Response.json({ questions: bank.round(tracks.length ? tracks : bank.tracks(), answered) },
    { headers: { "Cache-Control": "no-store" } });
}
