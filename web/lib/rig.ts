"use client";

import { sound } from "./player";
import { POSE } from "./look";
import type { Bhaav } from "./types";

/** Moves every face on the page from one clock. Faces are drawn on twos, like animation, so an idle page costs almost nothing. */
export interface Puppet {
  root: SVGSVGElement; seen: boolean; feeling: Bhaav;
  /** "sound" follows what's coming out of the speakers. "talk" mouths along to a speech bubble. */
  mode: "still" | "sound" | "talk";
  jaw?: (jaw: number) => { head: string; beard: string };
  /** A painted face draws itself from the same numbers. */
  draw?: (f: Frame) => void;
}
/** One moment of a performance. `open` and `blink` run 0 to 1, and the rest is in units of a 400-wide picture. */
export interface Frame { open: number; blink: number; dx: number; dy: number; tilt: number; bob: number; breath: number }
interface State { open: number; wide: number; blink: number; next: number; seed: number; pose: { [K in keyof typeof POSE.plain]: number | [number, number] }; bob: number; gaze: [number, number]; gazeAt: number }

const states = new WeakMap<Puppet, State>(), puppets = new Set<Puppet>();
let frame = 0, last = 0, beat = 0;
const ease = (a: number, b: number, k: number) => a + (b - a) * k;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function perform(p: Puppet) {
  puppets.add(p);
  states.set(p, { open: 0, wide: 1, blink: 0, next: 1 + Math.random() * 3, seed: Math.random() * 100, pose: { ...POSE[p.feeling] }, bob: 0, gaze: [0, 0], gazeAt: 0 });
  wake();
  return () => { puppets.delete(p); };
}
export const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

function tick(now: number) {
  frame = 0;
  const busy = [...puppets].some((p) => p.seen && p.mode !== "still"), gap = busy ? 41 : 90;
  if (now - last >= gap - 4) {
    const dt = Math.min(0.2, (now - last) / 1000);
    last = now;
    const heard = busy ? sound() : { level: 0, bright: 0 };
    beat++;
    // Faces that aren't speaking move half as often, so a full bench of judges stays light.
    for (const p of puppets) if (p.seen && (!busy || p.mode !== "still" || beat % 2)) move(p, states.get(p)!, now / 1000, busy && p.mode === "still" ? dt * 2 : dt, heard);
  }
  if ([...puppets].some((p) => p.seen) && !calm()) frame = requestAnimationFrame(tick);
}

/** The mouth: a line when it's shut, a lip shape with teeth and a tongue when it's open. */
export function mouth(open: number, wide: number, corner: number) {
  const w = 34 * wide, h = Math.max(0, open) * 40, c = corner * 0.55;
  const lips = `M${200 - w} ${297 + c}Q200 ${293 - h * 0.28 - c * 0.35} ${200 + w} ${297 + c}Q${200 + w * 0.72} ${299 + h - c * 0.5} 200 ${300 + h - c * 0.75}Q${200 - w * 0.72} ${299 + h - c * 0.5} ${200 - w} ${297 + c}Z`;
  return { lips, teeth: `M${200 - w} ${289 - h * 0.2}H${200 + w}V${298 + Math.min(10, h * 0.24) - c * 0.4}H${200 - w}Z`, tongue: 302 + h - c * 0.7 };
}

function move(p: Puppet, s: State, t: number, dt: number, heard: { level: number; bright: number }) {
  const $ = (part: string) => p.root.querySelector<SVGGraphicsElement>(`[data-p="${part}"]`), set = (part: string, k: string, v: string) => $(part)?.setAttribute(k, v);
  const goal = POSE[p.feeling], q = s.pose as unknown as Record<string, number>;
  for (const k of ["inner", "outer", "lid", "pupil", "corner", "wide", "tilt", "drop"] as const) q[k] = ease(q[k]!, goal[k], Math.min(1, dt * 9));
  const babble = p.mode === "talk" ? Math.max(0, Math.sin(t * 17 + s.seed) * 0.5 + Math.sin(t * 9.3 + s.seed * 2) * 0.45 + 0.12) : 0;
  const loud = p.mode === "sound" ? Math.min(1, Math.max(0, heard.level - 0.012) * 7.5) : babble * 0.8, quiet = p.feeling === "whisper" ? 0.6 : 1;
  s.open = ease(s.open, loud * quiet, Math.min(1, dt * (loud > s.open ? 26 : 17)));
  s.wide = ease(s.wide, 0.82 + (p.mode === "sound" ? heard.bright : 0.5 + 0.5 * Math.sin(t * 5 + s.seed)) * 0.42, Math.min(1, dt * 12));
  s.bob = ease(s.bob, s.open, Math.min(1, dt * 7));

  // Blinks come at random, and faster when scared.
  s.next -= dt;
  if (s.next < 0) { s.blink = 1; s.next = (p.feeling === "fear" ? 0.9 : 2.2) + Math.random() * 3; }
  s.blink = Math.max(0, s.blink - dt * 7);
  s.gazeAt -= dt;
  if (s.gazeAt < 0) { s.gazeAt = 0.7 + Math.random() * 2.4; const far = p.feeling === "fear" ? 9 : 4; s.gaze = Math.random() < 0.5 ? [0, 0] : [(Math.random() - 0.5) * 2 * far, (Math.random() - 0.5) * far]; }

  const shake = p.feeling === "fear" ? Math.sin(t * 47) * (1.2 + s.open * 2.4) : p.feeling === "angry" ? Math.sin(t * 39) * s.open * 3 : 0;
  const sway = p.mode === "still" ? Math.sin(t * 1.1 + s.seed) * 1.2 : Math.sin(t * 2.7 + s.seed) * 2.4, thrust = s.bob * (p.feeling === "angry" ? 9 : p.feeling === "happy" ? -8 : 5);
  const breath = Math.sin(t * 1.6 + s.seed), rock = sway + s.bob * 2.5 * Math.sin(t * 6 + s.seed);
  p.root.style.setProperty("--loud", s.bob.toFixed(3));
  aura(p, s, t);
  if (p.draw) return p.draw({ open: Math.min(1, s.open * 1.15), blink: Math.sin(Math.min(1, s.blink) * Math.PI), dx: shake + sway * 0.7, dy: q.drop! * 0.5 + thrust, tilt: q.tilt! * 0.6 + rock, bob: s.bob, breath });
  if (!p.jaw) return;
  set("head", "transform", `translate(${(shake + sway * 0.7).toFixed(1)} ${(q.drop! + thrust).toFixed(1)}) rotate(${(q.tilt! + rock).toFixed(2)} 200 340)`);
  set("body", "transform", `translate(${(sway * 0.3).toFixed(1)} ${(breath * 1.6 + s.bob * 3).toFixed(1)})`);
  const jaw = p.jaw(s.open * 20);
  for (const n of p.root.querySelectorAll(`[data-p="skull"]`)) n.setAttribute("d", jaw.head);
  set("beard", "d", jaw.beard);

  const m = mouth(s.open * 1.05, q.wide! * s.wide, q.corner!);
  for (const n of p.root.querySelectorAll(`[data-p="lips"]`)) n.setAttribute("d", m.lips);
  set("teeth", "d", m.teeth); set("tongue", "cy", String(m.tongue)); set("stash", "transform", `translate(0 ${(-s.open * 4 + q.corner! * 0.12).toFixed(1)}) scale(1 1)`);

  const lift = -s.bob * 5, inner = q.inner! + lift, outer = q.outer! + lift;
  set("brow-l", "d", brow(-1, inner, p.feeling === "confused" ? outer + 20 : outer)); set("brow-r", "d", brow(1, inner, outer));
  const lid = Math.max(0.04, q.lid! * (1 - Math.sin(Math.min(1, s.blink) * Math.PI)) * (p.feeling === "happy" ? 1 - s.bob * 0.55 : 1 + s.bob * 0.12));
  for (const side of ["l", "r"]) { set(`lid-${side}`, "transform", `translate(0 ${(-(lid) * 27).toFixed(1)})`); set(`low-${side}`, "transform", `translate(0 ${(p.feeling === "happy" ? -6 - s.bob * 6 : p.feeling === "angry" ? -4 : 0).toFixed(1)})`);
    set(`eye-${side}`, "transform", `translate(${(goal.look[0] + s.gaze[0]).toFixed(1)} ${(goal.look[1] + s.gaze[1]).toFixed(1)}) scale(${q.pupil!.toFixed(2)})`); }
}
export function brow(side: -1 | 1, inner: number, outer: number) {
  const a = 200 + side * 20, b = 200 + side * 72, mid = 200 + side * 48, top = 190;
  return `M${a} ${top + inner + 5}Q${mid} ${top - 11 + (inner + outer) / 2} ${b} ${top + outer + 6}Q${mid} ${top + 1 + (inner + outer) / 2} ${a} ${top + inner + 15}Z`;
}

/** Rings of sound around the head. Their shape is the feeling, and their size is the voice. */
function aura(p: Puppet, s: State, t: number) {
  const rings = p.root.querySelectorAll<SVGPathElement>(`[data-p="ring"]`), kind = p.feeling, loud = s.bob;
  rings.forEach((ring, k) => {
    const n = kind === "angry" ? 44 : 60, base = 150 + k * 21 + loud * (16 + k * 13), pts: string[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, wave = Math.sin(a * 5 + t * 3 + k) + Math.sin(a * 9 - t * 4.1);
      let r = base + wave * loud * 7;
      if (kind === "angry") r += (i % 2 ? 1 : -1) * (4 + loud * 17);
      if (kind === "fear") r += Math.sin(i * 12.9 + Math.floor(t * 14)) * (3 + loud * 8);
      if (kind === "sad") r += Math.max(0, Math.sin(a)) * (14 + loud * 22);
      if (kind === "confused") r += Math.sin(a * 2 + t * 1.6 + k * 2) * 15;
      if (kind === "happy") r += Math.abs(Math.sin(a * 6 + t * 2)) * (5 + loud * 12);
      pts.push(`${(200 + Math.cos(a) * r).toFixed(1)} ${(238 + Math.sin(a) * r).toFixed(1)}`);
    }
    ring.setAttribute("d", `M${pts.join("L")}Z`);
  });
}
