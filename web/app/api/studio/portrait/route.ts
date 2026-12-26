import { createHash } from "node:crypto";
import { readLook } from "@/lib/look";
import { canPaint, FRAMES, NoPicture, paint, type Frame } from "@/lib/portrait";
import { woman } from "@/lib/studio";
import { answer, Bad, mineWhole, paid } from "@/lib/studioServer";
import { PICTURE, studioStore } from "@/lib/studioStore";

export const maxDuration = 60;

const daily = () => { const n = Number(process.env.PORTRAIT_DAILY ?? 150); return Number.isFinite(n) ? n : 0; };

/** Paints one frame of a character's face and keeps it. `null` means the drawn face stays, which is never an error. */
export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { bot?: unknown; frame?: unknown } | null;
    const { bot } = await mineWhole(body?.bot), frame = body?.frame as Frame;
    if (!FRAMES.includes(frame)) throw new Bad("There's no such picture.");
    const rows = await studioStore!.faces(bot.id);
    if (rows[frame]) return { frame, key: rows[frame] };
    // Eight frames make a whole face. A few more covers one that failed halfway.
    if (!canPaint() || (frame !== "rest" && !rows.rest) || await studioStore!.pictures(bot.id) >= 11 || await studioStore!.pictures() >= daily()) return { frame, key: null };
    try {
      const key = await paid(bot.id, PICTURE.kind, PICTURE.chars, async () => {
        const from = rows.rest ? await studioStore!.picture(rows.rest) : null;
        if (frame !== "rest" && !from) throw new NoPicture("lost");
        const { data, type } = await paint(frame, { idea: bot.idea, air: bot.air ?? "", look: bot.look ?? readLook(null, bot.name, woman(bot.voice)), woman: woman(bot.voice) }, from);
        const name = createHash("sha256").update(data).digest("hex").slice(0, 24);
        await studioStore!.putPicture(name, data, type);
        await studioStore!.attach(bot.id, `face-${frame}`, { key: name });
        return name;
      }, 0);
      return { frame, key };
    } catch (e) { if (e instanceof NoPicture) return { frame, key: null }; throw e; }
  });
}
