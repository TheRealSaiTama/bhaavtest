import type { Trace } from "./trace.ts";

/**
 * A voice drawn as one brush stroke. Height is pitch and thickness is loudness, so the
 * shape is the performance. Breath and whisper have no pitch, so they print as dry specks.
 */
export interface Ink {
  duration: number;
  /** One point per step. `y` is 0.5 at the speaker's usual pitch, `w` runs from 0 (silent) to 1 (loudest). */
  points: Point[];
  specks: { t: number; y: number; r: number }[];
  bristles: Bristle[];
}
interface Point { t: number; y: number; w: number; wet: number }
interface Bristle { at: number; width: number; dry: number[] }

/** Where on the paper a stroke goes. `height` is 18 semitones tall, `brush` is the thickest it gets. */
export interface Frame { x: number; y: number; width: number; height: number; brush: number }

const SEMITONES = 18;
const BRISTLES = 34;

/** The speaker's usual pitch. Pass one voice's value to several strokes to compare them on the same scale. */
export function usualPitch(trace: Trace): number | null {
  const notes = trace.pitch.filter((p): p is number => p !== null).sort((a, b) => a - b);
  return notes.length ? notes[Math.floor(notes.length / 2)]! : null;
}

/** Halfway between the lowest and highest of several voices, so a big jump in pitch still fits on the paper. */
export function sharedPitch(traces: Trace[]): number | null {
  // A whisper's few notes are guesses, so it has no say.
  const usual = traces.filter((t) => t.pitch.filter(Boolean).length >= t.pitch.length * 0.3).flatMap((t) => usualPitch(t) ?? []);
  return usual.length ? Math.sqrt(Math.min(...usual) * Math.max(...usual)) : null;
}

export function ink(trace: Trace, usual = usualPitch(trace), seed = 1): Ink {
  const { loud, pitch, step, duration } = trace;
  const top = Math.max(...loud), floor = top - 32;
  const semitones = (hz: number) => 12 * Math.log2(hz / (usual ?? hz));

  // In a whisper the few "notes" found are guesses, so they shouldn't be allowed to steer the stroke.
  const voiced = loud.filter((db, i) => db > floor && pitch[i] !== null).length / Math.max(1, loud.filter((db) => db > floor).length);
  const trust = Math.min(1, voiced / 0.45);
  // Bridge the gaps between notes, so the hand keeps moving while the ink runs dry.
  const known = pitch.flatMap((hz, i) => (hz === null || Math.abs(semitones(hz)) > 11 ? [] : [{ i, y: 0.5 + (semitones(hz) / SEMITONES) * trust }]));
  const at = (i: number) => {
    const after = known.findIndex((k) => k.i >= i);
    if (!known.length) return 0.5;
    if (after === 0) return known[0]!.y;
    if (after === -1) return known.at(-1)!.y;
    const a = known[after - 1]!, b = known[after]!, k = (i - a.i) / (b.i - a.i);
    return a.y + (b.y - a.y) * k * k * (3 - 2 * k);
  };
  const y = blur(loud.map((_, i) => at(i)), 2);
  const w = blur(loud.map((db) => Math.max(0, (db - floor) / (top - floor)) ** 2.1), 1);
  const wet = blur(pitch.map((hz) => (hz === null || trust < 0.35 ? 0 : 1)), 1);

  const random = dice(seed);
  const specks: Ink["specks"] = [];
  loud.forEach((_, i) => {
    const dry = (1 - wet[i]!) * Math.sqrt(w[i]!);
    for (let n = 0; n < Math.round(dry * 40); n++) {
      const spread = (random() + random() + random()) / 1.5 - 1;
      specks.push({ t: (i + random()) * step, y: y[i]! + spread * 0.27 * (0.3 + w[i]!), r: 0.45 + random() ** 3 * 1.35 });
    }
  });

  const bristles = Array.from({ length: BRISTLES }, (_, n): Bristle => {
    let grain = random();
    return {
      at: (n + 0.5) / BRISTLES - 0.5 + (random() - 0.5) * 0.03,
      width: 0.6 + random() * 0.9,
      dry: loud.map(() => (grain = Math.min(1, Math.max(0, grain + (random() - 0.5) * 0.34)))),
    };
  });
  return { duration, points: loud.map((_, i) => ({ t: i * step, y: y[i]!, w: w[i]!, wet: wet[i]! })), specks, bristles };
}

export const place = (f: Frame, k: Ink, t: number, y: number) => ({ x: f.x + (t / k.duration) * f.width, y: f.y + f.height * (1 - y) });

/** Every mark for one stroke, built once. Fill `body` and `specks`, stroke each bristle at its own width. */
export interface Marks { body: Path2D; specks: Path2D; bristles: { path: Path2D; width: number }[] }

export function marks(k: Ink, f: Frame): Marks {
  const body = new Path2D(), specks = new Path2D();
  const bristles = k.bristles.map((b) => ({ path: new Path2D(), width: (f.brush / BRISTLES) * b.width * 1.25 }));

  for (const run of runs(k.points)) {
    // The line across the brush at each point, with a taper where it lands and lifts.
    const across = run.map((p, i) => {
      const a = place(f, k, (run[i - 1] ?? p).t, (run[i - 1] ?? p).y), b = place(f, k, (run[i + 1] ?? p).t, (run[i + 1] ?? p).y);
      const c = place(f, k, p.t, p.y), len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const end = Math.min(1, (i + 0.4) / 3, (run.length - 0.6 - i) / 5);
      // A flat nib held at an angle: strokes that rise or fall come out thinner than level ones.
      return { ...c, nx: 0.42 * ((b.y - a.y) / len) - 0.18, ny: -((b.x - a.x) / len), size: f.brush * p.w * Math.sqrt(p.wet) * Math.max(0.12, end), p };
    });
    const edge = (o: number) => across.map((c) => [c.x + c.nx * c.size * o, c.y + c.ny * c.size * o] as const);
    curve(body, edge(0.34), true);
    curve(body, edge(-0.34).reverse(), false);
    body.closePath();

    k.bristles.forEach((b, n) => {
      const outer = Math.abs(b.at) * 2; // bristles at the edge run dry first
      let down = false, px = 0, py = 0;
      across.forEach((c, i) => {
        const grain = b.dry[Math.round(c.p.t / (k.duration / k.points.length))] ?? 0;
        const tired = i / across.length; // and near the end of a stroke
        if (grain < 0.92 - outer * 0.42 - tired * 0.24 - (1 - c.p.w) * 0.3) {
          const x = c.x + c.nx * c.size * b.at, y = c.y + c.ny * c.size * b.at;
          if (down) bristles[n]!.path.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); else bristles[n]!.path.moveTo(x, y);
          [px, py, down] = [x, y, true];
        } else down = false;
      });
    });
  }
  for (const s of k.specks) {
    const p = place(f, k, s.t, s.y), r = s.r * Math.max(0.55, f.brush / 56);
    specks.moveTo(p.x + r, p.y);
    specks.arc(p.x, p.y, r, 0, Math.PI * 2);
  }
  return { body, specks, bristles };
}

export function draw(g: CanvasRenderingContext2D, m: Marks, color: string) {
  g.fillStyle = g.strokeStyle = color;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.fill(m.body);
  g.fill(m.specks);
  for (const b of m.bristles) { g.lineWidth = b.width; g.stroke(b.path); }
}

function* runs(points: Point[]) {
  let run: Point[] = [];
  for (const p of points) {
    if (p.wet > 0.12 && p.w > 0.03) run.push(p);
    else { if (run.length > 2) yield run; run = []; }
  }
  if (run.length > 2) yield run;
}

function curve(path: Path2D, pts: (readonly [number, number])[], begin: boolean) {
  const [x0, y0] = pts[0]!;
  if (begin) path.moveTo(x0, y0); else path.lineTo(x0, y0);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]!, [nx, ny] = pts[i + 1]!;
    path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  path.lineTo(...(pts.at(-1)! as [number, number]));
}

const blur = (a: number[], n: number) => a.map((_, i) => {
  const near = a.slice(Math.max(0, i - n), i + n + 1);
  return near.reduce((s, v) => s + v, 0) / near.length;
});

/** The same voice always gets the same specks. */
function dice(seed: number) {
  let s = Math.imul(seed + 1, 2654435761);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
