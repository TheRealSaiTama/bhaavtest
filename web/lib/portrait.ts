import "server-only";
import type { Look } from "./look";
import type { Bhaav } from "./types";

/** Paints faces, and nothing else. Every word and every voice on the site comes from Sarvam. The key is read here and never leaves the server. */
const key = () => process.env.GEMINI_API_KEY?.trim() ?? "";
const model = () => process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image";
export const canPaint = () => Boolean(key());

export type Frame = "rest" | "talk" | Bhaav;
export const FRAMES: Frame[] = ["rest", "talk", "angry", "happy", "sad", "fear", "whisper", "confused"];

const STYLE = `Draw one invented character as a bold editorial cartoon portrait, somewhere between an old Indian matchbox label and a modern anime character sheet.
Style: thick, even black ink outlines, flat matte colours, one hard-edged shadow tone, no gradients, no texture, no glow. Big expressive eyes and exaggerated features. A face with a strong shape and lots of personality, never generic.
Framing: head and shoulders, facing straight at us, head upright and centred, the whole head, hair and headwear inside the frame with a little space above. Both shoulders end inside the frame, with background showing to the left and right of them. Eyes open and looking at the viewer. Mouth closed. Hands out of frame, and nothing covering the mouth or the eyes.
Background: one flat plain colour, exactly #eef0ed. No text, letters, logos, borders or frames.
This is a made-up person. They must not look like any real or famous person, or any existing cartoon character. Fully dressed and dignified.`;
const same = "Everything else stays exactly the same, line for line: same head position and size, same hair, clothes, colours and background.";
const EDITS: Record<Exclude<Frame, "rest" | "plain">, string> = {
  talk: `Edit this drawing. Change only two things: the mouth is now wide open in the middle of a loud word, showing teeth and tongue, and both eyes are gently closed as in a blink. ${same}`,
  angry: `Edit this drawing. Change only the face: they are furious and shouting. Brows slammed down and together, eyes wide and glaring at us, nostrils flared, mouth wide open mid-shout showing teeth. ${same}`,
  happy: `Edit this drawing. Change only the face: they are overjoyed. Brows high, eyes squeezed into happy curves but still open, cheeks up, mouth wide open in a huge laughing grin mid-word. ${same}`,
  sad: `Edit this drawing. Change only the face: they are heartbroken. Inner ends of the brows pulled up, eyes wet and heavy and looking slightly down, one tear, mouth open mid-word with the corners pulled down. ${same}`,
  fear: `Edit this drawing. Change only the face: they are terrified. Brows shot up, eyes huge and round with tiny pupils, a drop of sweat, mouth open mid-word and trembling. ${same}`,
  whisper: `Edit this drawing. Change only the face: they are whispering a dangerous secret. Eyes narrowed and sliding to one side, one brow up, lips pushed forward into a small round opening mid-word. ${same}`,
  confused: `Edit this drawing. Change only the face: they are completely baffled. One brow up and one down, eyes looking up to one side, mouth open and crooked mid-word. ${same}`,
};

/** The drawn face in words, so the painting looks like the drawing it replaces. */
const describe = (l: Look, woman: boolean) => [
  `A ${l.age} ${woman ? "woman" : "man"} with a ${l.face} face and ${l.skin} skin`,
  l.hair === "bald" ? "bald" : `${l.hairColor} hair, ${{ short: "cut short", curly: "curly", long: "long", bun: "tied in a bun", braid: "in a braid", spiky: "spiky", wavy: "wavy" }[l.hair]}`,
  l.beard === "none" ? (woman ? "" : "clean-shaven") : { stubble: "stubble", moustache: "a thick moustache", handlebar: "a big curled handlebar moustache", goatee: "a goatee", full: "a full beard" }[l.beard],
  l.headwear !== "none" && `wearing a ${l.headwear}`, l.glasses !== "none" && (l.glasses === "shades" ? "dark glasses pushed up onto the forehead" : `${l.glasses} glasses`),
  l.extra !== "none" && (l.extra === "whistle" ? "a whistle on a cord round the neck" : l.extra === "mic" ? "a microphone clipped to the collar" : l.extra === "headphones" ? "big headphones resting round the neck" : l.extra === "garland" ? "a marigold garland" : l.extra),
  `dressed in a ${l.color} ${l.clothes}`,
].filter(Boolean).join(", ");

export class NoPicture extends Error {}
/** One picture. `from` is the resting portrait that every other frame is an edit of. */
export async function paint(frame: Frame, who: { idea: string; air: string; look: Look; woman: boolean }, from: Buffer | null): Promise<{ data: Buffer; type: string }> {
  if (!key()) throw new NoPicture("no key");
  const parts = frame === "rest" ? [{ text: `${STYLE}\n\nThe character: ${who.idea}. A ${who.look.age} ${who.woman ? "woman" : "man"}. ${who.air || describe(who.look, who.woman)}\nAlso: ${describe(who.look, who.woman)}.` }]
    : [{ inline_data: { mime_type: from![0] === 0x89 ? "image/png" : "image/jpeg", data: from!.toString("base64") } }, { text: EDITS[frame as keyof typeof EDITS] }];
  for (let i = 0; ; i++) {
    let status = 0, why = "";
    try {
      const r = await fetch(`${process.env.GEMINI_BASE_URL?.trim() || "https://generativelanguage.googleapis.com"}/v1beta/models/${encodeURIComponent(model())}:generateContent`, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(26_000), headers: { "x-goog-api-key": key(), "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "4:5", imageSize: "512" } } }) });
      status = r.status;
      if (r.ok) {
        const j = await r.json() as { candidates?: { finishReason?: string; content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] } }[] };
        const p = j.candidates?.[0]?.content?.parts?.findLast((x) => x.inlineData)?.inlineData;
        if (p) return { data: Buffer.from(p.data, "base64"), type: p.mimeType };
        throw new NoPicture(j.candidates?.[0]?.finishReason ?? "empty");
      }
      why = ((await r.json().catch(() => null)) as { error?: { status?: string } } | null)?.error?.status ?? "";
    } catch (e) { if (e instanceof NoPicture) throw e; why = e instanceof Error ? e.name : "network"; }
    if (i === 0 && (status === 429 || status >= 500)) { await new Promise((ok) => setTimeout(ok, 1500)); continue; }
    console.error(`Portrait ${frame} ${status} ${why}`); // never the reply itself, which can repeat the request
    throw new NoPicture(why);
  }
}
