"use client";

import type { Frame } from "./rig";

/** Paintings of one face, turned into something that can speak. The frames line up almost exactly, so what differs between them is the mouth, the jaw and the eyes. */
interface Piece { eyes: HTMLCanvasElement; mouth: HTMLCanvasElement; lip: number; shut: number; chin: number; under: number; end: number }

const board = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
async function pixels(url: string, w?: number, h?: number): Promise<ImageData> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const scale = Math.min(1, 760 / img.naturalWidth), c = board(w ?? Math.round(img.naturalWidth * scale), h ?? Math.round(img.naturalHeight * scale)), x = c.getContext("2d", { willReadFrequently: true })!;
  x.imageSmoothingQuality = "high";
  x.drawImage(img, 0, 0, c.width, c.height);
  return x.getImageData(0, 0, c.width, c.height);
}
/** The background is one flat colour. It's poured out from the edges, and stops at the ink. */
function cut(d: ImageData): void {
  const { width: w, height: h, data: p } = d, bg = [0, 1, 2].map((k) => (p[(w * 6 + 6) * 4 + k]! + p[(w * 6 + w - 7) * 4 + k]!) / 2), out = new Uint8Array(w * h), todo: number[] = [];
  const far = (i: number) => Math.max(Math.abs(p[i * 4]! - bg[0]!), Math.abs(p[i * 4 + 1]! - bg[1]!), Math.abs(p[i * 4 + 2]! - bg[2]!));
  const pour = (i: number) => { if (!out[i] && far(i) < 24) { out[i] = 1; todo.push(i); } };
  for (let x = 0; x < w; x++) pour(x);
  for (let y = 0; y < h * 0.6; y++) { pour(y * w); pour(y * w + w - 1); }
  while (todo.length) { const i = todo.pop()!, x = i % w; if (x) pour(i - 1); if (x < w - 1) pour(i + 1); if (i >= w) pour(i - w); if (i < w * (h - 1)) pour(i + w); }
  const light = (bg[0]! + bg[1]! + bg[2]!) / 3;
  for (let i = 0; i < w * h; i++) {
    if (out[i]) { p[i * 4 + 3] = 0; continue; }
    const x = i % w;
    // The first pixels of the ink are mixed with the background, so they become see-through ink instead.
    if ((x > 1 && (out[i - 1] || out[i - 2])) || (x < w - 2 && (out[i + 1] || out[i + 2])) || out[i - w] || out[i + w] || out[i - 2 * w] || out[i + 2 * w]) {
      const a = Math.min(1, Math.max(0, 1 - (p[i * 4]! + p[i * 4 + 1]! + p[i * 4 + 2]!) / 3 / light) * 1.15);
      for (let k = 0; k < 3; k++) p[i * 4 + k] = a > 0.05 ? Math.max(0, (p[i * 4 + k]! - (1 - a) * bg[k]!) / a) : 22;
      p[i * 4 + 3] = a * 255;
    }
  }
}
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const put = (d: ImageData) => { const c = board(d.width, d.height); c.getContext("2d")!.putImageData(d, 0, 0); return c; };
const later = () => new Promise<void>((ok) => { if ("requestIdleCallback" in window) requestIdleCallback(() => ok(), { timeout: 600 }); else setTimeout(ok, 30); });

export class Mask {
  readonly w: number; readonly h: number;
  private rest: ImageData; private base: HTMLCanvasElement; private split = 0; private box = { x0: 0, x1: 0 };
  private blink!: Piece; private pieces = new Map<string, Promise<Piece>>();
  private face: Piece | null = null; private before: Piece | null = null; private since = 0;
  private buffer: HTMLCanvasElement;

  static async open(rest: string, talk: string): Promise<Mask> {
    const a = await pixels(rest), b = await pixels(talk, a.width, a.height);
    return new Mask(a, b);
  }
  private constructor(rest: ImageData, talk: ImageData) {
    this.w = rest.width; this.h = rest.height; this.buffer = board(this.w, this.h);
    this.rest = new ImageData(new Uint8ClampedArray(rest.data), rest.width, rest.height);
    // The quietest row between the eyes and the mouth is where the face is cut in two.
    const rows = this.changed(talk), all = rows.reduce((s, r) => s + r.n, 0), H = this.h, near = (y: number) => { let s = 0; for (let k = -Math.round(H * 0.012); k <= H * 0.012; k++) s += rows[y + k]?.n ?? 0; return s; };
    let best = Infinity, sum = 0;
    rows.forEach((r, y) => { sum += r.n; if (y < H * 0.3 || y > H * 0.66 || sum < all * 0.1 || all - sum < all * 0.25) return; const n = near(y); if (n < best) { best = n; this.split = y; } });
    if (!this.split) this.split = Math.round(H * 0.52);
    const most = Math.max(...rows.map((r) => r.n)), seen = rows.filter((r) => r.n > most * 0.2);
    this.box = { x0: Math.min(...seen.map((r) => r.x0), this.w * 0.35), x1: Math.max(...seen.map((r) => r.x1), this.w * 0.65) };
    this.blink = this.slice(talk); this.face = this.blink;
    cut(rest); this.base = put(rest);
  }
  /** Row by row, where a frame differs from the resting one. */
  private changed(f: ImageData) {
    const a = this.rest.data, b = f.data, w = this.w;
    return Array.from({ length: this.h }, (_, y) => {
      let n = 0, x0 = w, x1 = 0;
      for (let x = Math.round(w * 0.12); x < w * 0.88; x++) { const i = (y * w + x) * 4; if (Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!)) > 60) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
      return { n, x0, x1 };
    });
  }
  private slice(f: ImageData): Piece {
    const { w, h, split } = this, rows = this.changed(f), big = Math.max(...rows.slice(split).map((r) => r.n)) * 0.2, low = rows.map((r, y) => ({ ...r, y })).slice(split).filter((r) => r.n > big && r.y < h * 0.86), high = rows.map((r, y) => ({ ...r, y })).slice(0, split).filter((r) => r.n > 2);
    const lip = low[0]?.y ?? Math.round(h * 0.6), chin = low.at(-1)?.y ?? Math.round(h * 0.74), top = Math.max(0, (high[0]?.y ?? h * 0.35) - h * 0.02);
    // Down the middle of the face: first the open mouth, then the gap between the old chin and the new one.
    const a = this.rest.data, b = f.data, mid = Math.round((this.box.x0 + this.box.x1) / 2), hit = (y: number) => { let n = 0; for (let x = mid - 5; x <= mid + 5; x++) { const i = (y * w + x) * 4; if (Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!)) > 60) n++; } return n > 4; };
    const gap = Math.round(h * 0.018);
    let under = lip, quiet = 0;
    for (let y = lip; y < chin && quiet < gap; y++) { if (hit(y)) { under = y; quiet = 0; } else quiet++; }
    if (under - lip < (chin - lip) * 0.25 || under - lip > (chin - lip) * 0.88) under = Math.round(lip + (chin - lip) * 0.62);
    let shut = 0;
    for (let y = under + gap; y < chin; y++) if (hit(y)) { shut = y; break; }
    if (!shut || chin - shut > h * 0.09) shut = chin - Math.round(h * 0.035);
    const end = Math.min(h, chin + Math.round(h * 0.035)), wide = (this.box.x1 - this.box.x0) * 0.05, soft = w * 0.035;
    const layer = (y0: number, y1: number, fy: number) => {
      const d = new ImageData(new Uint8ClampedArray(f.data), w, h);
      cut(d);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4 + 3; d.data[i] = d.data[i]! * Math.min(smooth(y0, y0 + fy, y), 1 - smooth(y1 - fy, y1, y), smooth(this.box.x0 - wide - soft, this.box.x0 - wide, x), 1 - smooth(this.box.x1 + wide, this.box.x1 + wide + soft, x)); }
      return put(d);
    };
    return { eyes: layer(top, split + h * 0.008, h * 0.016), mouth: layer(split - h * 0.004, end, h * 0.014), lip, under, shut, chin, end };
  }
  /** Gets a feeling's frame ready without showing it. */
  learn(feeling: string, url: string): Promise<Piece> {
    let job = this.pieces.get(feeling);
    if (!job) { job = pixels(url, this.w, this.h).then(async (d) => { await later(); return this.slice(d); }); job.catch(() => this.pieces.delete(feeling)); this.pieces.set(feeling, job); }
    return job;
  }
  private worn = "";
  async wear(feeling: string, url: string | undefined | null) {
    this.worn = feeling;
    const next = url ? await this.learn(feeling, url).catch(() => null) : this.blink;
    if (!next || this.worn !== feeling || next === this.face) return;
    this.before = this.face; this.face = next; this.since = performance.now();
  }

  draw(canvas: HTMLCanvasElement | null, f: Frame) {
    const to = canvas?.getContext("2d"), x = this.buffer.getContext("2d")!, { w, h, face } = this;
    if (!to || !face) return;
    const k = w / 400, turn = Math.min(1, (performance.now() - this.since) / 140);
    x.globalAlpha = 1; x.clearRect(0, 0, w, h); x.drawImage(this.base, 0, 0);
    if (this.before && this.before !== this.blink && turn < 1) x.drawImage(this.before.eyes, 0, 0);
    if (face !== this.blink) { x.globalAlpha = turn; x.drawImage(face.eyes, 0, 0); x.globalAlpha = 1; }
    // The mouth opens as far as the voice does. Its frame is painted wide open, so it's folded up for quieter sounds.
    if (f.open > 0.09) {
      const o = 0.5 + f.open * 0.6, { lip, under, shut, chin, end } = face, top = this.split - h * 0.01, a = lip + (under - lip) * o, b = Math.min(end - 2, shut + (chin - shut) * Math.min(1.1, o));
      for (const [s0, s1, d0, d1] of [[top, lip, top, lip], [lip, under, lip, a], [under, chin, a, b], [chin, end, b, end]] as const) x.drawImage(face.mouth, 0, s0, w, s1 - s0, 0, d0, w, d1 - d0 + 0.6);
    }
    if (f.blink > 0.45) { x.globalAlpha = 1; x.drawImage(this.blink.eyes, 0, 0); }
    x.globalAlpha = 1;

    // The head leans and nods on a still body, so each strip moves a little more than the one below it.
    const neck = Math.min(h * 0.92, face.end + h * 0.05), brow = this.split, step = Math.ceil(h / 64), slope = Math.tan((f.tilt * Math.PI) / 180), grow = 1 + f.bob * 0.018;
    to.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y += step) {
      const up = 1 - smooth(brow, neck, y), dx = f.dx * k * up + slope * Math.max(0, neck - y) * 0.55 * Math.min(1, up * 1.4), dy = f.dy * k * up + f.breath * 1.4 * k * (1 - up * 0.4), high = Math.min(step + 1.5, h - y);
      to.drawImage(this.buffer, 0, y, w, high, dx - (w * (grow - 1) * up) / 2, h - (h - y) * (1 + (grow - 1) * 0.7) + dy + 0, w * (1 + (grow - 1) * up), high + 0.8);
    }
  }
}
