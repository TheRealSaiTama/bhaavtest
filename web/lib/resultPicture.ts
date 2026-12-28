"use client";

import { bestSays, versus, worstSays, type PerFeeling, type Result } from "./friends";
import { bhaav } from "./types";
import { SITE } from "./verdictPoster";

const INK = "#16181a", PAPER = "#fbfcfa", LAMP = "#ffd23a", W = 1080, H = 1350, M = 64;

/** The result card as a picture for WhatsApp, X or Instagram. Same parts as on the page, in the same order. */
export async function resultPicture(r: Result): Promise<Blob> {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, face = getComputedStyle(document.body).fontFamily;
  c.width = W; c.height = H;
  await Promise.all([800, 700, 500].map((w) => document.fonts.load(`${w} 40px ${face}`, "Ab 0123456789").catch(() => [])));
  const say = (t: string, x: number, y: number, w: number, px: number, color = INK, gap = 0) => { g.font = `${w} ${px}px ${face}`; g.letterSpacing = `${gap}px`; g.fillStyle = color; g.fillText(t, x, y); };
  g.textBaseline = "alphabetic"; g.fillStyle = LAMP; g.fillRect(0, 0, W, H);

  say("I heard", M, 116, 720, 62, INK, -1);
  say(`${r.right} of 12`, M - 12, 350, 800, 290, INK, -12);
  // One square for each voice. Filled means heard.
  const wide = (W - 2 * M) / 7;
  r.feelings.forEach((f, i) => {
    const x = M + i * wide, ink = bhaav(f.feeling).ink, tall = 46, gap = 8;
    f.marks.forEach((m, n) => { const y = 520 - (f.of - n) * tall - (f.of - 1 - n) * gap; g.fillStyle = ink; g.fillRect(x, y, wide - 14, tall); if (!m.right) { g.fillStyle = PAPER; g.fillRect(x + 6, y + 6, wide - 26, tall - 12); } });
    say(bhaav(f.feeling).en, x, 558, 650, 27);
  });

  // The ladder: squares for the judges, the disc for them.
  const top = 604, low = 930, step = (W - 2 * M) / 13, box = 30;
  g.fillStyle = PAPER; g.fillRect(0, top, W, low - top + 60);
  say(versus(r).replace(/^You\u2019re/, "I\u2019m").replace("You beat", "I beat").replace("beat you", "beat me"), M, top + 70, 780, 54, INK, -1);
  const floor = low - 6;
  for (let n = 0; n <= 12; n++) {
    const x = M + n * step, cx = x + step / 2, many = r.judges.filter((j) => j.right === n).length;
    // Two to a row, so nine judges on one score still fit.
    for (let i = 0; i < many; i++) { g.fillStyle = INK; g.fillRect(cx - box - 2 + (i % 2) * (box + 4) + (many === 1 ? box / 2 + 2 : 0), floor - 10 - box - Math.floor(i / 2) * (box + 4), box, box); }
    g.fillStyle = INK; g.fillRect(x + 4, floor, step - 8, 3);
    g.textAlign = "center"; say(String(n), cx, floor + 42, n === r.right ? 800 : 500, 30); g.textAlign = "left";
  }
  const at = r.judges.filter((j) => j.right === r.right).length, x = M + (r.right + 0.5) * step, y = floor - 12 - 34 - Math.ceil(at / 2) * (box + 4);
  g.fillStyle = INK; g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = LAMP; for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, 27, a, a + Math.PI / 2); g.fill(); }

  const two = low + 60, foot = 100, half = W / 2;
  const slab = (left: number, title: string, f: PerFeeling | null, none: string, line: string) => {
    const b = f && bhaav(f.feeling), on = b?.text ?? INK; g.fillStyle = b?.ink ?? "#eef0ed"; g.fillRect(left, two, half, H - two - foot);
    const start = left ? left + 40 : M; say(title, start, two + 56, 600, 32, on);
    let px = 92; for (g.letterSpacing = "-2px"; px > 50; px -= 2) { g.font = `800 ${px}px ${face}`; if (g.measureText(b?.en ?? none).width < half - 100) break; }
    say(b?.en ?? none, start - 3, two + 142, 800, px, on, -2);
    const parts = line.split(/(?<=\.) /); parts.slice(0, 2).forEach((t, i) => say(t, start, two + 188 + i * 34, 500, 27, on));
  };
  slab(0, "Best ear", r.best, "None yet", r.best ? bestSays(r.best) : "None of the seven landed.");
  slab(half, "Blind spot", r.worst, "None", r.worst ? worstSays(r.worst).replace("You heard", "I heard") : "Every feeling came through.");

  g.fillStyle = INK; g.fillRect(0, H - foot, W, foot);
  say("Can you beat me?", M, H - 36, 760, 42, PAPER, -0.5);
  g.textAlign = "right"; say(SITE, W - M, H - 37, 600, 32, LAMP); g.textAlign = "left";
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
}
