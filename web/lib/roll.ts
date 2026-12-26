"use client";

import { draw, ink, marks } from "./ink";
import type { Trace } from "./trace";

/** One voice on the roll. The pen writes `needle` while it plays, and `sprite` is its finished stroke. */
interface Voice {
  x: number;
  lane: number;
  lanes: number;
  trace: Trace;
  written: number;
  color: string;
  bloom: number;     // 0 is only the pen line, 1 is the full stroke
  bloomFrom: number;
  sprite?: HTMLCanvasElement;
  cell?: { x: number; y: number; scale: number };
  settle: number;    // 0 on the roll, 1 in its place on the final sheet
  decor?: boolean;   // the sample stroke, which isn't part of the round
}

interface Spring { at: number; to: number; speed: number }

const INK = "#16181a", RULE = "#e4e7e2", TICK = "#cfd4ce", LAMP = "#ffd23a";
const HOLE = 26;

/**
 * The paper. It runs edge to edge under a pen that stays put, the way a level recorder does.
 * Everything is drawn on one canvas, and the loop sleeps when nothing moves.
 */
export class Roll {
  private g: CanvasRenderingContext2D;
  private voices: Voice[] = [];
  private camera: Spring = { at: 0, to: 0, speed: 0 };
  private floor: Spring = { at: 0, to: 0, speed: 0 };
  private ceiling: Spring = { at: 0, to: 0, speed: 0 };
  private pen: { x: number; y: number; on: number; to: number };
  private feeding = false;
  private playing: Voice | null = null;
  private strings: { phase: number; pull: number; x: number }[] = [];
  private pointer: { x: number; y: number } | null = null;
  private frame = 0;
  private last = 0;
  private sheetAt = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private still = matchMedia("(prefers-reduced-motion: reduce)");
  private canvas: HTMLCanvasElement;
  private onMove: (x: number, lanes: number[]) => void;

  constructor(canvas: HTMLCanvasElement, onMove: (cameraX: number, laneTops: number[]) => void) {
    this.canvas = canvas;
    this.onMove = onMove;
    this.g = canvas.getContext("2d")!;
    this.pen = { x: 0, y: 0, on: 0, to: 0 };
  }

  /** Pixels per second of voice. */
  private get speed() { return Math.min(430, Math.max(96, this.width * 0.235)); }
  private get rest() { return this.width * (this.width < 700 ? 0.86 : 0.9); }
  private get top() { return this.width < 700 ? 56 : 64; }
  private get middle() { return (this.ceiling.at + this.floor.at) / 2; }
  private get tall() { return Math.min(this.floor.to - this.top - 40, this.width * 0.42, 420); }

  resize(width: number, height: number, ceiling: number, floor: number) {
    const fresh = this.width === 0, k = fresh ? 1 : width / this.width;
    this.width = width; this.height = height;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.camera.at *= k; this.camera.to *= k; this.pen.x *= k;
    this.voices.forEach((v) => { v.x *= k; v.sprite = undefined; });
    if (fresh) { this.floor.at = floor; this.pen.x = this.rest; this.pen.on = this.pen.to = 1; }
    this.setRoom(ceiling, floor);
  }

  /** Keeps strokes centred between whatever is above and below the paper right now. */
  setRoom(ceiling: number, floor: number) {
    this.ceiling.to = Math.max(this.top, ceiling); this.floor.to = floor;
    if (this.still.matches || !this.ceiling.at) { this.ceiling.at = this.ceiling.to; this.floor.at = floor; }
    this.wake();
  }

  /** The stroke people see before they play anything. It ends at the resting pen, as if just written. */
  sample(trace: Trace, color: string) {
    const v = this.make(trace, 0, 1);
    v.x = this.rest - trace.duration * this.speed;
    v.written = trace.duration; v.color = color; v.decor = true;
    this.startBloom(v, 1100);
  }

  /** Blank paper for the next question. Returns a handle for each lane. */
  feed(traces: Trace[]): Voice[] {
    const round = this.voices.filter((v) => !v.decor);
    const x = round.length ? Math.max(...round.map((v) => v.x + v.trace.duration * this.speed)) + this.width * 0.42 : this.camera.to + this.rest;
    this.camera.to = x - this.rest;
    if (this.still.matches) this.camera.at = this.camera.to;
    this.pen.to = 1;
    this.wake();
    return traces.map((t, i) => { const v = this.make(t, i, traces.length); v.x = x; return v; });
  }

  private make(trace: Trace, lane: number, lanes: number): Voice {
    const v: Voice = { x: 0, lane, lanes, trace, written: 0, color: INK, bloom: 0, bloomFrom: 0, settle: 0 };
    this.voices.push(v);
    return v;
  }

  /** The first voice on blank paper pulls the paper along. After that the pen travels instead. */
  start(v: Voice, first: boolean) {
    this.playing = v;
    this.feeding = first && !this.still.matches;
    if (!this.feeding) this.centre(v);
    this.pen.to = 1;
    this.wake();
  }

  time(v: Voice, t: number) {
    v.written = Math.max(v.written, t);
    this.pen.x = v.x + t * this.speed;
    if (this.feeding) { this.camera.at = this.camera.to = this.pen.x - this.rest; this.camera.speed = 0; }
    this.wake();
  }

  stop() { this.playing = null; this.feeding = false; this.wake(); }

  private centre(v: Voice) {
    this.camera.to = v.x + (v.trace.duration * this.speed) / 2 - this.width / 2;
    if (this.still.matches) this.camera.at = this.camera.to;
  }

  /** The thin line becomes the full stroke. */
  reveal(voices: Voice[], color: string) {
    voices.forEach((v) => { v.color = color; v.written = v.trace.duration; this.startBloom(v, 900); });
    this.centre(voices.reduce((a, b) => (a.trace.duration > b.trace.duration ? a : b)));
    this.pen.to = 0;
    this.wake();
  }

  private blooming = new Map<Voice, number>();
  private startBloom(v: Voice, ms: number) {
    if (this.still.matches) { v.bloom = 1; return this.wake(); }
    v.bloomFrom = performance.now();
    this.blooming.set(v, ms);
    this.wake();
  }

  /** Every stroke of the round leaves the roll and takes its place in a grid. */
  sheet(cells: { voice: Voice; x: number; y: number; width: number; height: number }[]) {
    for (const c of cells) {
      const w = c.voice.trace.duration * this.speed, h = this.tall / c.voice.lanes;
      const scale = Math.min(c.width / w, c.height / h);
      c.voice.cell = { x: c.x + (c.width - w * scale) / 2, y: c.y + (c.height - h * scale) / 2, scale };
      c.voice.bloom = 1;
    }
    this.voices.forEach((v) => { if (!v.cell) v.settle = 0; });
    if (!this.sheetAt) this.sheetAt = this.still.matches ? -1 : performance.now();
    this.pen.to = 0;
    this.wake();
  }

  /** Start again on a clean roll. */
  clear() {
    this.voices = []; this.blooming.clear(); this.sheetAt = 0;
    this.camera = { at: 0, to: 0, speed: 0 };
    this.onMove(this.camera.at, []);
    this.pen.x = this.camera.at + this.rest;
    this.wake();
  }

  /** The ruled lines are strings. Crossing one plucks it, but only while nobody is listening. */
  point(x: number, y: number) {
    const was = this.pointer;
    this.pointer = { x, y };
    if (!was || this.playing || this.still.matches) return;
    this.rules().forEach((ry, i) => {
      if ((was.y - ry) * (y - ry) < 0) this.strings[i] = { phase: 0, pull: Math.max(-26, Math.min(26, (y - was.y) * 1.6)), x };
    });
    this.wake();
  }

  /** The finished strokes as pictures, for the share image. */
  picture(v: Voice) { return { image: this.spriteOf(v), dpr: this.dpr, pad: PAD }; }

  destroy() { cancelAnimationFrame(this.frame); this.frame = 0; this.gone = true; }
  private gone = false;
  /** The 3D voice is on show instead, so the paper only carries rules until the final sheet. */
  quiet = false;

  private wake() {
    if (!this.frame && !this.gone) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); }
  }

  private tick = (now: number) => {
    const dt = Math.min(0.04, (now - this.last) / 1000);
    this.last = now;
    let busy = Boolean(this.playing);
    if (!this.feeding) busy = spring(this.camera, dt, 0.42) || busy;
    busy = spring(this.floor, dt, 0.36) || busy;
    busy = spring(this.ceiling, dt, 0.36) || busy;
    const penStep = (this.pen.to - this.pen.on) * Math.min(1, dt * 14);
    this.pen.on = Math.abs(penStep) < 0.002 ? this.pen.to : this.pen.on + penStep;
    busy ||= this.pen.on !== this.pen.to;
    if (!this.playing && this.pen.to && !this.voices.some((v) => v.written > 0 && v.bloom === 0)) {
      this.pen.x = this.camera.at + this.rest; // between voices the pen waits in its usual place
    }
    for (const [v, ms] of this.blooming) {
      v.bloom = Math.min(1, (now - v.bloomFrom) / ms);
      if (v.bloom === 1) this.blooming.delete(v); else busy = true;
    }
    this.strings.forEach((s, i) => {
      s.phase += dt;
      if (Math.abs(s.pull) * Math.exp(-s.phase * 3.4) < 0.15) delete this.strings[i]; else busy = true;
    });
    if (this.sheetAt) {
      let n = 0;
      for (const v of this.voices) if (v.cell) {
        v.settle = this.sheetAt < 0 ? 1 : Math.min(1, Math.max(0, (now - this.sheetAt - 60 * Math.sqrt(n++) * 1.6) / 820));
        if (v.settle < 1) busy = true;
      }
    }
    const latest = this.voices.at(-1);
    this.onMove(this.camera.at, latest && latest.lanes > 1 ? this.voices.slice(-latest.lanes).map((v) => this.laneY(v) - this.gap(v) / 2) : []);
    this.paint();
    this.frame = busy ? requestAnimationFrame(this.tick) : 0;
  };

  private rules() {
    const n = 7, gap = (this.floor.at - HOLE - 14 - this.top) / n;
    return Array.from({ length: n }, (_, i) => this.top + gap * (i + 0.5));
  }

  private paint() {
    const { g, width: W } = this, floor = this.floor.at, C = this.camera.at;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, this.height);
    const plain = this.sheetAt ? Math.min(1, (performance.now() - Math.abs(this.sheetAt)) / 400) : 0;

    // Printed rules, half-second ticks and feed holes. The ticks and holes travel with the paper.
    g.globalAlpha = 1 - plain * 0.75;
    g.lineWidth = 1;
    const half = this.speed / 2, from = Math.floor(C / half) * half;
    g.strokeStyle = RULE;
    g.beginPath();
    for (let x = from; x < C + W + half; x += half) { const at = Math.round(x - C) + 0.5; g.moveTo(at, this.top); g.lineTo(at, floor - HOLE); }
    g.stroke();
    g.strokeStyle = TICK;
    this.rules().forEach((y, i) => {
      const s = this.strings[i];
      g.beginPath();
      g.moveTo(0, y);
      if (s) {
        const swing = s.pull * Math.exp(-s.phase * 3.4) * Math.cos(s.phase * 38);
        for (let x = 0; x <= W; x += 14) {
          const near = Math.exp(-(((x - s.x) / (120 + s.phase * 420)) ** 2));
          g.lineTo(x, y + swing * near * Math.cos((x - s.x) / 46));
        }
      } else g.lineTo(W, y);
      g.stroke();
    });
    g.fillStyle = TICK;
    const step = half / 4;
    for (let x = Math.floor(C / step) * step; x < C + W + step; x += step) { g.beginPath(); g.arc(x - C, floor - HOLE / 2, 3.5, 0, 7); g.fill(); }
    g.globalAlpha = 1;

    for (const v of this.voices) if (!this.quiet || this.sheetAt) this.paintVoice(v, plain);
    // The rail the pen hangs from.
    g.fillStyle = INK; g.fillRect(0, this.top - 1, W, 2);
    if (this.pen.on > 0.01 && !this.quiet) this.paintPen();
  }

  private gap(v: Voice) { return Math.min((this.floor.at - this.ceiling.at - 120) / v.lanes, this.tall * 0.8); }
  private laneY(v: Voice) { return this.middle - HOLE / 2 + (v.lane - (v.lanes - 1) / 2) * this.gap(v); }

  private paintVoice(v: Voice, plain: number) {
    const { g } = this, w = v.trace.duration * this.speed, x = v.x - this.camera.at, y = this.laneY(v);
    const h = this.tall / v.lanes;
    if (v.bloom < 1 && v.written > 0) {
      g.globalAlpha = 1 - Math.min(1, v.bloom * 2.5);
      g.strokeStyle = INK;
      g.lineWidth = this.width < 700 ? 1.75 : 2.5;
      g.lineJoin = g.lineCap = "round";
      g.beginPath();
      for (let t = 0; t <= v.written; t += 0.004) { const p = x + t * this.speed; if (t) g.lineTo(p, y + this.swing(v, t)); else g.moveTo(p, y); }
      g.stroke();
      g.globalAlpha = 1;
    }
    if (v.bloom <= 0) return;
    const sprite = this.spriteOf(v), show = ease(v.bloom), to = v.cell, k = to ? ease(v.settle) : 0;
    const scale = to ? 1 + (to.scale - 1) * k : 1;
    const dx = to ? x + (to.x - x) * k : x, dy = to ? y - h / 2 + (to.y - (y - h / 2)) * k : y - h / 2;
    if (dx > this.width + PAD || dx + w * scale < -PAD) return;
    if (plain && !to) g.globalAlpha = 1 - plain;
    if (v.decor) g.globalAlpha *= leaving(this.camera.at, this.width);
    const cut = Math.max(1, (w + PAD * 2) * show);
    g.drawImage(sprite, 0, 0, cut * this.dpr, sprite.height, dx - PAD * scale, dy - PAD * scale, cut * scale, (h + PAD * 2) * scale);
    g.globalAlpha = 1;
  }

  /** The pen swings with loudness alone. Pitch stays hidden, so the paper can't give the answer away. */
  private swing(v: Voice, t: number) {
    const i = Math.min(v.trace.loud.length - 1, t / v.trace.step), a = Math.floor(i), db = v.trace.loud[a]! + ((v.trace.loud[a + 1] ?? v.trace.loud[a]!) - v.trace.loud[a]!) * (i - a);
    const size = Math.max(0, (db + 46) / 36) ** 1.5 * Math.min(120, (this.tall / v.lanes) * 0.36);
    return size * Math.sin(t * 2 * Math.PI * 15);
  }

  private paintPen() {
    const { g } = this, v = this.playing, x = this.pen.x - this.camera.at;
    const y = v ? this.laneY(v) + this.swing(v, Math.max(0, (this.pen.x - v.x) / this.speed)) : this.middle - HOLE / 2;
    this.pen.y = y;
    const r = this.width < 700 ? 10 : 14;
    g.save();
    g.globalAlpha = this.pen.on;
    g.strokeStyle = INK; g.lineWidth = 2;
    g.fillStyle = INK; g.fillRect(x - r, this.top - 5, r * 2, 10);
    g.beginPath(); g.moveTo(x, this.top); g.lineTo(x, y); g.stroke();
    g.translate(x, y);
    g.fillStyle = LAMP; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.fillStyle = INK;
    for (const a of [-Math.PI / 2, Math.PI / 2]) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a, a + Math.PI / 2); g.fill(); }
    g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    g.restore();
  }

  private spriteOf(v: Voice): HTMLCanvasElement {
    if (v.sprite) return v.sprite;
    const w = v.trace.duration * this.speed, h = this.tall / v.lanes;
    const c = document.createElement("canvas");
    c.width = Math.ceil((w + PAD * 2) * this.dpr); c.height = Math.ceil((h + PAD * 2) * this.dpr);
    const g = c.getContext("2d")!;
    g.scale(this.dpr, this.dpr);
    const k = ink(v.trace, undefined, Math.round(v.trace.duration * 1000));
    draw(g, marks(k, { x: PAD, y: PAD, width: w, height: h, brush: Math.min(150, h * 0.42) }), v.color);
    return (v.sprite = c);
  }
}

export type RollVoice = Voice;
const PAD = 40;

/** Critically damped, so it settles without bouncing. `response` is roughly how long it takes. */
function spring(s: Spring, dt: number, response: number): boolean {
  const k = (2 * Math.PI) / response / 1.35;
  const gap = s.at - s.to, rate = (s.speed + k * gap) * dt, decay = Math.exp(-k * dt);
  s.at = s.to + (gap + rate) * decay;
  s.speed = (s.speed - k * rate) * decay;
  if (Math.abs(s.at - s.to) < 0.2 && Math.abs(s.speed) < 4) { s.at = s.to; s.speed = 0; return false; }
  return true;
}

/** What was printed before the test fades as the paper carries it off, so it never sits under a result. */
export const leaving = (camera: number, width: number) => Math.max(0, Math.min(1, 1 - (camera / width - 0.32) / 0.22));

const ease = (k: number) => (k >= 1 ? 1 : 1 - 2 ** (-9 * k) * (1 - k));
