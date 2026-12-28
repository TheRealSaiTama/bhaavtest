import { listener } from "@/lib/listener";
import { clean, language, LIMITS } from "@/lib/studio";
import { allow, answer, Bad, paid, staged } from "@/lib/studioServer";
import { newId, studioStore, type SavedBot } from "@/lib/studioStore";
import { write } from "@/lib/studioWrite";

export const maxDuration = 60;

export async function POST(request: Request) {
  return answer(async () => {
    const body = await request.json().catch(() => null) as { idea?: unknown; track?: unknown } | null;
    const idea = clean(body?.idea, LIMITS.idea), l = language(body?.track);
    if (idea.length < 8 || !l) throw new Bad("Describe the voice in a few words, like \u201ca strict gym trainer who secretly cares\u201d.");
    const id = newId(), owner = await listener();
    return staged(async (tell) => {
      const bot = await paid(id, "build", 0, async () => {
        await allow(idea);
        const setup = await write(l, idea, "", tell);
        return { id, idea, track: l.id, greetings: {}, published: false, ...setup } satisfies SavedBot;
      });
      await studioStore!.create(owner, bot);
      return { bot: { ...bot, takes: {} } };
    });
  });
}
