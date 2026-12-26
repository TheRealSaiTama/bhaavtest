import script from "@/data/script.json";
import { mayRecord } from "@/lib/access";
import { store } from "@/lib/store";

const MOST_BYTES = 4_000_000;

export async function POST(request: Request) {
  const { searchParams: ask } = new URL(request.url);
  if (!mayRecord(request.headers.get("x-record-key"))) return Response.json({ error: "This recording link isn't valid." }, { status: 403 });
  const speaker = ask.get("speaker") ?? "", line = ask.get("line") ?? "";
  if (!/^[A-Z0-9]{4}$/.test(speaker) || !script.some((s) => s.id === line))
    return Response.json({ error: "That line isn't in the script." }, { status: 400 });
  const wav = Buffer.from(await request.arrayBuffer());
  if (wav.length > MOST_BYTES || wav.toString("latin1", 0, 4) !== "RIFF")
    return Response.json({ error: "That recording is too long. Keep it to one sentence." }, { status: 400 });
  if (!store) return Response.json({ error: "Recordings can't be saved yet. Supabase isn't set up." }, { status: 503 });
  try {
    await store.recording(`${speaker}/${line}.wav`, wav);
  } catch (e) {
    console.error(e);
    return Response.json({ error: "The recording didn't upload. Try again." }, { status: 502 });
  }
  return Response.json({ saved: true });
}
