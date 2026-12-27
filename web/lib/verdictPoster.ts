"use client";

/** Everything on the poster. The page prepares it, so nothing here is made up while drawing. */
export interface PosterFacts {
  name: string; about: string; ink: string; on: string;
  /** A painted face as a file, or nothing, and then the drawn face on the page is used. */
  face: string | null;
  roast: { say: string; en: string; judge: string; town: string };
  ai: { total: number; yes: number; of: number };
  ears: { sold: number | null; listeners: number; needed: number };
  /** Where strangers can judge this voice. */
  path: string;
}
export const SITE = "bhaavtest.vercel.app";
const INK = "#16181a", PAPER = "#fbfcfa", LAMP = "#ffd23a", W = 1080, H = 1350, M = 60;

const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("no picture")); i.src = src; });
/** The drawn face is an SVG on the page. Its colours come from the page too, so they're copied in before it's turned into a picture. */
async function drawn(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement, from = [svg, ...svg.querySelectorAll<SVGElement>("*")], to = [copy, ...copy.querySelectorAll<SVGElement>("*")];
  from.forEach((el, i) => { const s = getComputedStyle(el), t = to[i]!; for (const k of ["fill", "stroke", "stroke-width", "opacity", "stroke-linejoin", "stroke-linecap"]) t.style.setProperty(k, s.getPropertyValue(k)); });
  copy.querySelectorAll(".rings").forEach((r) => r.remove());
  const box = svg.viewBox.baseVal;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copy.setAttribute("width", String(box.width)); copy.setAttribute("height", String(box.height));
  return picture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`);
}

/** Paintings come on a plain card. This lifts the character off it, working in from the edges and stopping at the ink outline. */
function lift(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas"), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight, g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h), todo: number[] = [], card = [0, 1, 2].map((k) => (p[k]! + p[(w - 1) * 4 + k]!) / 2);
  if (p[3]! < 10) return c; // already cut out
  const near = (i: number) => Math.abs(p[i * 4]! - card[0]!) + Math.abs(p[i * 4 + 1]! - card[1]!) + Math.abs(p[i * 4 + 2]! - card[2]!);
  const add = (i: number) => { if (!seen[i] && near(i) < 60) { seen[i] = 1; todo.push(i); } };
  for (let x = 0; x < w; x++) add(x);
  for (let y = 0; y < h * 0.7; y++) { add(y * w); add(y * w + w - 1); }
  while (todo.length) { const i = todo.pop()!, x = i % w; if (x) add(i - 1); if (x < w - 1) add(i + 1); if (i >= w) add(i - w); if (i < w * (h - 1)) add(i + w); }
  for (let i = 0; i < w * h; i++) {
    if (seen[i]) p[i * 4 + 3] = 0;
    else { // the pale rim where the outline was blended with the card
      const x = i % w, edge = (x && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || seen[i - w] || seen[i + w];
      if (edge) { const k = Math.min(1, near(i) / 420); p[i * 4 + 3] = Math.round(255 * k); for (let q = 0; q < 3; q++) p[i * 4 + q] = Math.max(0, Math.min(255, card[q]! + (p[i * 4 + q]! - card[q]!) / Math.max(k, 0.15))); }
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}

export async function verdictPoster(f: PosterFacts, svg: SVGSVGElement | null): Promise<Blob> {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, face = getComputedStyle(document.body).fontFamily;
  c.width = W; c.height = H;
  const words = `${f.name}${f.about}${f.roast.say}${f.roast.en} 0123456789`;
  await Promise.all([800, 700, 500].map((w) => document.fonts.load(`${w} 40px ${face}`, words).catch(() => [])));
  const type = (w: number, px: number) => { g.font = `${w} ${px}px ${face}`; };
  /** Breaks a line where the words do. */
  const wrap = (t: string, wide: number) => { const out: string[] = []; let line = ""; for (const w of t.split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && g.measureText(next).width > wide) { out.push(line); line = w; } else line = next; } return line ? [...out, line] : out; };
  /** The largest size at which the text still fits its box. */
  const fit = (t: string, w: number, from: number, to: number, wide: number, tall: number, lead: number) => { for (let px = from; ; px -= 2) { type(w, px); const lines = wrap(t, wide); if (px <= to || (lines.length * px * lead <= tall && lines.every((l) => g.measureText(l).width <= wide))) return { px, lines }; } };
  g.textBaseline = "alphabetic";

  // The upper part: the face, on the colour of their usual feeling.
  const top = 742;
  g.fillStyle = f.ink; g.fillRect(0, 0, W, top);
  g.save(); g.beginPath(); g.rect(0, 0, W, top); g.clip();
  g.strokeStyle = f.on; g.globalAlpha = 0.28;
  for (const [r, w] of [[290, 16], [350, 11], [404, 7], [452, 4]] as const) { g.lineWidth = w; g.beginPath(); g.arc(778, 420, r, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = 1;
  const who = f.face ? await picture(f.face).catch(() => null) : null, head = who ? lift(who) : (svg ? await drawn(svg).catch(() => null) : null);
  if (head) { const tall = 790, wide = (head.width / head.height) * tall; g.drawImage(head, 778 - wide / 2, top - tall, wide, tall); }
  g.restore();

  // The name runs down the left, one word to a line, in front of the picture.
  const names = f.name.split(/\s+/).slice(0, 3);
  let px = 150; for (; px > 60; px -= 2) { type(800, px); if (Math.max(...names.map((n) => g.measureText(n).width)) <= 480) break; }
  g.fillStyle = f.on; g.letterSpacing = `${-px * 0.025}px`; type(800, px);
  names.forEach((n, i) => g.fillText(n, M - 4, M + px * 0.8 + i * px * 0.9));
  g.letterSpacing = "0px"; type(600, 34);
  wrap(f.about, 330).slice(0, 4).forEach((l, i) => g.fillText(l, M, M + px * 0.8 + (names.length - 1) * px * 0.9 + 62 + i * 42));

  // The roast.
  g.fillStyle = PAPER; g.fillRect(0, top, W, H - top);
  g.fillStyle = INK; g.fillRect(0, top, W, 8);
  const say = fit(`\u201c${f.roast.en}\u201d`, 760, 62, 34, W - 2 * M, 214, 1.12);
  type(760, say.px); say.lines.forEach((l, i) => g.fillText(l, M, top + 40 + say.px * 0.86 + i * say.px * 1.12));
  let y = top + 40 + say.lines.length * say.px * 1.12;
  const own = fit(f.roast.say, 500, 30, 22, W - 2 * M, 80, 1.4);
  g.fillStyle = "#565c5a"; type(500, own.px); own.lines.slice(0, 2).forEach((l, i) => g.fillText(l, M, y + 36 + i * own.px * 1.4)); y += 36 + Math.min(2, own.lines.length) * own.px * 1.4;
  g.fillStyle = INK; type(700, 30); g.fillText(`${f.roast.judge}, AI judge from ${f.roast.town}`, M, y + 14);

  // Two readings, side by side: what the machines gave, and what people gave.
  const row = 1100, half = W / 2, foot = 96;
  g.fillStyle = INK; g.fillRect(0, row, half, H - row - foot);
  g.fillStyle = LAMP; g.fillRect(half, row, half, H - row - foot);
  const reading = (x: number, ink: string, big: string, name: string) => { g.fillStyle = ink; type(700, 30); g.fillText(name, x, row + 44); const b = fit(big, 800, 80, 40, half - 90, 90, 1); g.letterSpacing = "-2px"; type(800, b.px); g.fillText(big, x - 3, row + 126); g.letterSpacing = "0px"; };
  reading(M, PAPER, `${f.ai.total} of 100`, "AI judges");
  const { sold, listeners, needed } = f.ears;
  reading(half + 36, INK, sold !== null ? `${sold} of 100` : listeners ? `${listeners} of ${needed} in` : "Needs you", "Human ears");

  g.fillStyle = PAPER; g.fillRect(0, H - foot, W, foot);
  // The crash-test disc.
  const cx = M + 24, cy = H - foot / 2;
  g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = LAMP; for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 19, a, a + Math.PI / 2); g.fill(); }
  g.fillStyle = INK; type(780, 40); g.fillText("Did you believe it?", cx + 46, cy + 14);
  type(650, 32); g.textAlign = "right"; g.fillText(SITE, W - M, cy + 12);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
}
