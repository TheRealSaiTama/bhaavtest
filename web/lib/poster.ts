"use client";

import type { Roll, RollVoice } from "./roll";
import { bhaav } from "./types";

export interface Sheet { right: number; of: number; strokes: { voice: RollVoice; delivery: string; correct: boolean; label: string }[] }

/** The finished round as a picture for WhatsApp, X or Instagram. */
export async function poster(roll: Roll, sheet: Sheet): Promise<Blob> {
  const W = 1080, H = 1350, M = 64, c = document.createElement("canvas"), g = c.getContext("2d")!;
  const face = getComputedStyle(document.body).fontFamily;
  c.width = W; c.height = H;
  await Promise.all([700, 550].map((w) => document.fonts.load(`${w} 40px ${face}`, "भाव Ab")));
  g.fillStyle = "#fbfcfa"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#16181a"; g.textBaseline = "alphabetic";
  g.font = `750 132px ${face}`; g.letterSpacing = "-3px";
  g.fillText(`I heard ${sheet.right} of ${sheet.of}`, M - 6, 178);
  g.letterSpacing = "0px"; g.font = `500 36px ${face}`;
  g.fillText("Each stroke is a real voice. Height is pitch, thickness is loudness.", M, 242);

  const cols = sheet.strokes.length > 4 ? 2 : 1, rows = Math.ceil(sheet.strokes.length / cols), top = 290, gap = 40;
  const cw = (W - 2 * M - gap * (cols - 1)) / cols, ch = (H - top - 130) / rows;
  sheet.strokes.forEach((s, i) => {
    const x = M + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * ch, { image } = roll.picture(s.voice);
    const k = Math.min(cw / image.width, (ch - 52) / image.height);
    g.drawImage(image, x, y + (ch - 52 - image.height * k) / 2, image.width * k, image.height * k);
    g.fillStyle = "#16181a"; g.font = `650 30px ${face}`;
    const name = bhaav(s.delivery).en;
    g.fillText(name, x, y + ch - 18);
    if (!s.correct) { const at = g.measureText(name).width; g.font = `450 30px ${face}`; g.fillText(s.label, x + at + 12, y + ch - 18); }
  });
  g.fillStyle = "#16181a"; g.fillRect(0, H - 96, W, 96);
  g.fillStyle = "#fff"; g.font = `700 40px ${face}`; g.fillText("BhaavTest", M, H - 34);
  g.font = `450 34px ${face}`; g.textAlign = "right"; g.fillText(/^localhost|^127\./.test(location.host) ? "What can you hear?" : location.host, W - M, H - 34);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
}
