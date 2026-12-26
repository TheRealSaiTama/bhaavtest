"use client";

import { BANDS, ROWS, type Form } from "./form";
import { BHAAV } from "./types";

/**
 * Every 3D object on the page is drawn by one WebGL context and copied into its own canvas, because phones only
 * allow a few contexts. The loop sleeps unless something is moving and on screen.
 */
const SIDES = 54;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;
const VOICE_VERTEX = `${HEAD}
layout(location=0) in vec3 a; // angle, near or far face, 0 at the middle and 1 at the rim
uniform highp sampler2D uData;
uniform mat4 uView;
uniform int uN, uKind;
uniform float uLong, uTime, uHead, uLive, uOpen, uFeel, uGrow, uTwist, uShadow, uFloor;
out vec3 vAt; out float vPlayed; flat out int vSlice; out vec2 vSkin; out float vCap;
float cell(int row, int i) { return texelFetch(uData, ivec2(i, row), 0).r; }
float dice(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  int i = gl_InstanceID; float f = float(i), s = f / float(uN - 1) * 2.0 - 1.0;
  float size = cell(0, i), high = (cell(1, i) - 0.5) * 2.0, wet = cell(2, i), open = uOpen, feel = uFeel;
  float ang = a.x, side = abs(mod(ang + 3.14159265, 6.2831853) - 3.14159265) / 3.14159265 * float(${BANDS - 1});
  int b = int(floor(side)); float tone = mix(cell(3 + b, i), cell(3 + min(b + 1, ${BANDS - 1}), i), fract(side));
  float r = mix(0.05, 1.0, size) * mix(1.0, 0.5 + 0.62 * tone, open);
  float played = clamp((uHead - f) * 0.7 + 1.0, 0.0, 1.0);
  r = mix(0.05 + (r - 0.05) * mix(0.0, 1.0, played), r, uGrow);
  float near = exp(-pow((f - uHead) / 2.6, 2.0));
  r *= 1.0 + near * uLive * 0.55;
  float thick = uLong / float(uN) * 0.74, x = s * uLong * 0.5, tilt = 0.0, spin = uTwist * f;
  vec2 off = vec2(high * 1.05 * open, 0.0);
  if (uKind == 0) { // happy: bounces along a smile
    float w = f * 0.5 - uTime * 4.0;
    off.y += feel * (s * s * 0.42 - 0.16 + 0.13 * sin(w)); off.x *= 1.0; tilt = feel * 0.32 * cos(w);
  } else if (uKind == 1) { // sad: hangs from the middle and sags
    off.x -= feel * (s * s * 0.72 - 0.2); r *= 1.0 + feel * 0.55 * max(0.0, -cos(ang)); tilt = feel * 0.34 * s + feel * 0.04 * sin(uTime * 0.9 + s);
  } else if (uKind == 2) { // angry: grows teeth
    float t = abs(fract(ang * 9.0 / 6.2831853 + f * 0.045) * 2.0 - 1.0);
    r *= 1.0 + feel * (0.72 * t * t - 0.16) * (0.45 + size); spin += feel * f * 0.03; tilt = feel * 0.09 * (dice(f + floor(uTime * 18.0)) - 0.5) * uLive;
  } else if (uKind == 3) { // scared: pulls in and shakes
    r *= 1.0 - feel * 0.24; thick *= 1.0 - feel * 0.42;
    off += feel * (vec2(dice(f), dice(f + 9.0)) - 0.5) * 0.5 + feel * (0.02 + 0.05 * uLive) * vec2(sin(uTime * 41.0 + f * 7.0), cos(uTime * 37.0 + f * 5.0));
  } else if (uKind == 4) { // confused: loses the line
    float w = s * 6.0 + uTime * 0.7; off += feel * 0.44 * vec2(sin(w), cos(w)); tilt = feel * 0.62 * cos(w);
  } else if (uKind == 5) { // whisper: mostly air
    thick *= 1.0 - feel * 0.55; r *= 1.0 - feel * 0.08;
  }
  if (uKind == 0) { off = vec2(off.x + off.y, 0.0); }
  vec3 p = vec3((a.y - 0.5) * thick, r * a.z * cos(ang + spin), r * a.z * sin(ang + spin));
  p = vec3(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt), p.z);
  p += vec3(x, off.x, off.y);
  if (uShadow > 0.5) { p.xz += (p.y - uFloor) * vec2(0.16, -0.22); p.y = uFloor; }
  vAt = p; vPlayed = max(played, uGrow); vSlice = i; vSkin = vec2(ang, a.z * r); vCap = a.z;
  gl_Position = uView * vec4(p, 1.0);
}`;
const VOICE_FRAGMENT = `${HEAD}
in vec3 vAt; in float vPlayed; flat in int vSlice; in vec2 vSkin; in float vCap;
uniform vec3 uInk, uGround; uniform float uShadow, uFeel; uniform int uKind; uniform vec3 uEye;
out vec4 color;
float dice(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  if (uKind == 5 && dice(vec3(floor(vSkin.x * 7.0), floor(vSkin.y * 9.0), float(vSlice))) < uFeel * 0.52) discard; // breath
  if (uShadow > 0.5) { color = vec4(uGround * 0.925, 1.0); return; }
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
  if (dot(n, uEye - vAt) < 0.0) n = -n;
  float l = dot(n, normalize(vec3(-0.45, 0.8, 0.62)));
  // Three flat tones, the way a poster shades a solid.
  vec3 ink = mix(mix(uGround, vec3(0.55, 0.58, 0.565), 0.55), uInk, vPlayed);
  vec3 tone = l > 0.62 ? mix(ink, vec3(0.984, 0.988, 0.98), 0.2) : l > 0.12 ? ink : ink * 0.7;
  color = vec4(tone, 1.0);
}`;
const PIN_VERTEX = `${HEAD}
layout(location=0) in vec3 a;
layout(location=1) in vec4 at;   // x, z, height, radius
layout(location=2) in vec4 tint; // colour, base height
uniform mat4 uView; uniform float uRise;
out vec3 vAt; flat out vec3 vInk;
void main() {
  float h = at.z * uRise;
  vec3 p = vec3(at.x + cos(a.x) * a.z * at.w, tint.w + a.y * h, at.y + sin(a.x) * a.z * at.w);
  vAt = p; vInk = tint.rgb; gl_Position = uView * vec4(p, 1.0);
}`;
const PIN_FRAGMENT = `${HEAD}
in vec3 vAt; flat in vec3 vInk; uniform vec3 uEye; out vec4 color;
void main() {
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
  if (dot(n, uEye - vAt) < 0.0) n = -n;
  float l = dot(n, normalize(vec3(-0.45, 0.8, 0.62)));
  color = vec4(l > 0.62 ? mix(vInk, vec3(0.984, 0.988, 0.98), 0.14) : l > 0.12 ? vInk : vInk * 0.74, 1.0);
}`;

type M4 = Float32Array;
type V3 = [number, number, number];
export const rgb = (hex: string): V3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V3;

function look(eye: V3, to: V3, fov: number, aspect: number): M4 {
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = unit(sub(eye, to)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(fov / 2), near = 0.1, far = 120;
  const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  const p = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r]! += p[k * 4 + r]! * v[c * 4 + k]!;
  return out;
}

class Spring {
  at: number; to: number; private speed = 0; private stiff: number; private damp: number;
  /** `bounce` 0 settles dead, 1 rings for a while. */
  constructor(at: number, response: number, bounce = 0) { this.at = this.to = at; this.stiff = (2 * Math.PI / response) ** 2; this.damp = (4 * Math.PI * (1 - bounce)) / response; }
  kick(v: number) { this.speed += v; }
  snap(v = this.to) { this.at = this.to = v; this.speed = 0; }
  step(dt: number): boolean {
    for (let i = 0; i < 4; i++) { this.speed += ((this.to - this.at) * this.stiff - this.speed * this.damp) * (dt / 4); this.at += this.speed * (dt / 4); }
    if (Math.abs(this.to - this.at) < 0.001 && Math.abs(this.speed) < 0.004) { this.snap(); return false; }
    return true;
  }
}

interface Program { program: WebGLProgram; at: Map<string, WebGLUniformLocation | null> }

class Renderer {
  canvas = document.createElement("canvas");
  gl: WebGL2RenderingContext;
  voice: Program; pins: Program;
  solid: WebGLVertexArrayObject; private corners = 0;
  pinShape: WebGLVertexArrayObject; private pinData: WebGLBuffer;
  views = new Set<View>();
  private frame = 0; private last = 0;
  lost = false;

  constructor() {
    const gl = this.canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.voice = this.make(VOICE_VERTEX, VOICE_FRAGMENT);
    this.pins = this.make(PIN_VERTEX, PIN_FRAGMENT);
    const mesh: number[] = [];
    for (let i = 0; i < SIDES; i++) {
      const p = (i / SIDES) * Math.PI * 2, q = ((i + 1) / SIDES) * Math.PI * 2;
      mesh.push(p, 0, 1, q, 0, 1, q, 1, 1, p, 0, 1, q, 1, 1, p, 1, 1, p, 1, 0, p, 1, 1, q, 1, 1, p, 0, 0, q, 0, 1, p, 0, 1);
    }
    this.corners = mesh.length / 3;
    const buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
    this.solid = gl.createVertexArray()!;
    gl.bindVertexArray(this.solid);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.pinShape = gl.createVertexArray()!;
    gl.bindVertexArray(this.pinShape);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.pinData = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pinData);
    for (const n of [1, 2]) { gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, 4, gl.FLOAT, false, 32, (n - 1) * 16); gl.vertexAttribDivisor(n, 1); }
    gl.enable(gl.DEPTH_TEST);
    this.canvas.addEventListener("webglcontextlost", () => { this.lost = true; });
  }
  private make(vertex: string, fragment: string): Program {
    const { gl } = this, program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    return { program, at: new Map() };
  }
  spot(p: Program, name: string) { if (!p.at.has(name)) p.at.set(name, this.gl.getUniformLocation(p.program, name)); return p.at.get(name)!; }
  drawSolid(count: number) { this.gl.bindVertexArray(this.solid); this.gl.drawArraysInstanced(this.gl.TRIANGLES, 0, this.corners, count); }
  drawPins(data: Float32Array) {
    const { gl } = this;
    gl.bindVertexArray(this.pinShape); gl.bindBuffer(gl.ARRAY_BUFFER, this.pinData); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.corners, data.length / 8);
  }
  wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  private tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    let busy = false;
    for (const v of this.views) if (v.seen && !this.lost) busy = v.frame(this, dt) || busy;
    this.frame = busy ? requestAnimationFrame(this.tick) : 0;
  };
}

let shared: Renderer | null | undefined;
/** Null when the browser has no WebGL2. The page then draws ink strokes instead. */
export function renderer(): Renderer | null {
  if (shared === undefined) try { shared = new Renderer(); } catch (e) { console.warn("3D is off:", e); shared = null; }
  return shared;
}
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What the voice and the board share: a canvas you can turn with a finger. */
abstract class View {
  seen = false;
  protected yaw: Spring; protected lean: Spring; protected scroll = 0;
  protected width = 0; protected height = 0; private dpr = 1;
  protected dirty = true;
  private g: CanvasRenderingContext2D; private stop: (() => void)[] = [];
  canvas: HTMLCanvasElement;
  dragged = false;
  protected calm = still();

  constructor(canvas: HTMLCanvasElement, protected home: { yaw: number; lean: number; limit: number }) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d")!;
    this.yaw = new Spring(home.yaw, 0.7, 0.35); this.lean = new Spring(home.lean, 0.7, 0.35);
    const r = renderer()!;
    const size = new ResizeObserver(() => this.fit());
    size.observe(canvas);
    const eye = new IntersectionObserver(([e]) => { this.seen = e!.isIntersecting; if (this.seen) this.wake(); }, { rootMargin: "80px" });
    eye.observe(canvas);
    // Things turn a little as they pass, so scrolling feels like walking around them.
    const pass = () => { if (this.seen && !this.calm) { const b = canvas.getBoundingClientRect(); this.scroll = Math.max(-1, Math.min(1, (b.top + b.height / 2) / innerHeight * 2 - 1)); this.wake(); } };
    addEventListener("scroll", pass, { passive: true });
    let from: { x: number; y: number; yaw: number; lean: number; id: number } | null = null;
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, yaw: this.yaw.to, lean: this.lean.to, id: e.pointerId }; this.dragged = false; };
    const move = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!this.dragged && Math.abs(dx) < 6) return;
      if (!this.dragged) { this.dragged = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ } }
      this.yaw.to = from.yaw + dx * 0.009; this.lean.to = Math.max(-0.1, Math.min(1.25, from.lean + dy * 0.006));
      this.yaw.at += (this.yaw.to - this.yaw.at) * 0.6; this.lean.at += (this.lean.to - this.lean.at) * 0.6;
      this.wake();
    };
    const up = () => {
      if (from && this.dragged) { const turn = Math.PI * 2; this.yaw.to = this.home.yaw + Math.round((this.yaw.to - this.home.yaw) / turn) * turn; this.lean.to = this.home.lean; this.wake(); }
      from = null;
    };
    // A drag inside a play button must not press it.
    const click = (e: MouseEvent) => { if (this.dragged) { e.preventDefault(); e.stopPropagation(); this.dragged = false; } };
    canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("click", click);
    this.stop.push(() => { size.disconnect(); eye.disconnect(); removeEventListener("scroll", pass); canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up); canvas.removeEventListener("click", click); });
    r.views.add(this);
    this.fit();
  }
  destroy() { this.stop.forEach((f) => f()); renderer()?.views.delete(this); }
  protected wake() { this.dirty = true; renderer()?.wake(); }
  private fit() {
    this.width = this.canvas.clientWidth; this.height = this.canvas.clientHeight;
    this.dpr = Math.min(innerWidth < 700 ? 1.75 : 2, devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr); this.canvas.height = Math.round(this.height * this.dpr);
    this.wake();
  }
  frame(r: Renderer, dt: number): boolean {
    if (!this.width || !this.height) return false;
    if (this.calm) { this.yaw.snap(); this.lean.snap(); }
    let busy = this.yaw.step(dt);
    busy = this.lean.step(dt) || busy;
    busy = this.move(dt) || busy;
    if (!busy && !this.dirty) return false;
    this.dirty = false;
    const { gl } = r, w = this.canvas.width, h = this.canvas.height;
    if (r.canvas.width < w || r.canvas.height < h) { r.canvas.width = Math.max(r.canvas.width, w); r.canvas.height = Math.max(r.canvas.height, h); }
    gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.paint(r, w / h);
    this.g.clearRect(0, 0, w, h);
    this.g.drawImage(r.canvas, 0, r.canvas.height - h, w, h, 0, 0, w, h);
    return busy;
  }
  protected abstract move(dt: number): boolean;
  protected abstract paint(r: Renderer, aspect: number): void;
}

const GROUND = rgb("#fbfcfa");

export class VoiceView extends View {
  private made: Form | null = null; private data: WebGLTexture | null = null;
  private ink: V3 = rgb("#16181a"); private from: V3 = this.ink; private mix = new Spring(1, 0.5);
  private kind = 6; private feel = new Spring(0, 0.75, 0.42); private open = new Spring(0, 0.8, 0.2); private grow = new Spring(1, 0.7, 0.25);
  private live = new Spring(0, 0.12); private clock = 0; private head = -9; private playing = false; private span = 1;
  private ground = GROUND;

  constructor(canvas: HTMLCanvasElement) { super(canvas, { yaw: 0.36, lean: 0.24, limit: 1 }); }
  /** `span` is the share of the width this voice may use, so voices of different lengths compare fairly. */
  show(made: Form, span = 1) {
    this.made = made; this.span = span;
    const { gl } = renderer()!;
    this.data ??= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, made.n, ROWS, 0, gl.RED, gl.FLOAT, made.data);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    this.wake();
  }
  /** Null hides the feeling: only loudness shows, in black. */
  act(feeling: string | null, color?: string, ground = "#fbfcfa") {
    const next = rgb(color ?? BHAAV.find((b) => b.id === feeling)?.ink ?? "#16181a"), kind = BHAAV.findIndex((b) => b.id === feeling);
    this.ground = rgb(ground);
    if (next.some((n, i) => n !== this.ink[i])) { this.from = this.colour(); this.ink = next; this.mix.at = 0; this.mix.to = 1; }
    this.open.to = feeling ? 1 : 0;
    if (kind >= 0 && kind !== this.kind) { this.kind = kind; this.feel.at = 0; }
    this.feel.to = feeling && kind >= 0 && kind !== 6 ? 1 : 0;
    if (this.calm) [this.open, this.feel, this.mix].forEach((s) => s.snap());
    this.wake();
  }
  /** Nothing has been heard yet, so it waits as a bare rod. */
  hush() { this.grow.to = 0; this.grow.snap(); this.head = -9; this.wake(); }
  begin() { this.playing = true; this.grow.to = 0; this.head = -1; if (this.calm) this.grow.snap(); this.wake(); }
  time(t: number, level: number) { if (!this.made) return; this.head = (t / this.made.seconds) * this.made.n; this.live.to = this.calm ? 0 : Math.min(1, level * 5); this.wake(); }
  end() { this.playing = false; this.live.to = 0; this.grow.to = 1; if (this.calm) this.grow.snap(); this.wake(); }
  tap() { if (!this.calm) { this.lean.kick(1.6); this.yaw.kick(1.2); this.wake(); } }
  private colour(): V3 { const k = this.mix.at; return this.ink.map((c, i) => this.from[i]! + (c - this.from[i]!) * k) as V3; }

  protected move(dt: number) {
    let busy = false;
    for (const s of [this.mix, this.feel, this.open, this.grow, this.live]) busy = s.step(dt) || busy;
    if (this.playing) { this.clock += dt; busy = true; }
    return busy;
  }
  protected paint(r: Renderer, aspect: number) {
    if (!this.made || !this.data) return;
    const { gl } = r, p = r.voice, fov = 0.3, tall = 2.36 * Math.max(1, Math.min(1.5, 1.4 / aspect)), away = tall / Math.tan(fov / 2);
    // A long thin space gets a long thin voice. A square one gets a voice that recedes into it.
    const square = Math.max(0, Math.min(1, (2.6 - aspect) / 1.6)), yaw = this.yaw.at + square * 0.36 + this.scroll * 0.3, lean = this.lean.at + this.scroll * 0.12;
    let long = tall * aspect * 1.9;
    const eyeAt = (d: number): V3 => [Math.sin(yaw) * Math.cos(lean) * d, Math.sin(lean) * d, Math.cos(yaw) * Math.cos(lean) * d];
    const rest = this.home.yaw + square * 0.36, ends = (view: M4, l: number) => [-1, 1].map((e) => { const x = (e * l) / 2, w = view[3]! * x + view[15]!; return { x: (view[0]! * x + view[12]!) / w, y: (view[1]! * x + view[13]!) / w }; });
    // Its length is set from the resting angle, so turning it never makes it breathe in and out.
    const calmView = look([Math.sin(rest) * Math.cos(0.24) * away, Math.sin(0.24) * away, Math.cos(rest) * Math.cos(0.24) * away], [0, 0, 0], fov, aspect);
    for (let k = 0; k < 4; k++) { const [a, b] = ends(calmView, long), wide = (b!.x - a!.x) / 2; long *= Math.min(1.4, (0.86 - 0.16 * square) / wide); }
    long *= this.span;
    const far = eyeAt(away + Math.abs(Math.sin(yaw)) * long * 0.12), view = look(far, [0, -0.1, 0], fov, aspect), [a, b] = ends(view, long);
    const mx = (a!.x + b!.x) / 2, my = (a!.y + b!.y) / 2;
    for (let c = 0; c < 4; c++) { view[c * 4]! -= mx * view[c * 4 + 3]!; view[c * 4 + 1]! -= (my - 0.05) * view[c * 4 + 3]!; }
    gl.useProgram(p.program);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.data);
    const one = (n: string, v: number) => gl.uniform1f(r.spot(p, n), v), int = (n: string, v: number) => gl.uniform1i(r.spot(p, n), v);
    gl.uniformMatrix4fv(r.spot(p, "uView"), false, view);
    gl.uniform3fv(r.spot(p, "uEye"), far); gl.uniform3fv(r.spot(p, "uInk"), this.colour()); gl.uniform3fv(r.spot(p, "uGround"), this.ground);
    int("uData", 0); int("uN", this.made.n); int("uKind", this.kind);
    one("uLong", long); one("uTime", this.clock); one("uHead", this.head); one("uLive", this.live.at); one("uOpen", this.open.at);
    one("uFeel", this.feel.at); one("uGrow", this.grow.at); one("uTwist", 0); one("uFloor", -1.5);
    one("uShadow", 1); r.drawSolid(this.made.n);
    one("uShadow", 0); r.drawSolid(this.made.n);
  }
  override destroy() { super.destroy(); if (this.data) renderer()?.gl.deleteTexture(this.data); }
}

export interface Pin { row: number; column: number; n: number; of: number; ink: string; meant: boolean }

/** A pegboard. Rows are what the voice was told, columns are what people heard, and pegs are people. */
export class BoardView extends View {
  private pins: Pin[] = []; private rows = 1; private columns = 7; private rise = new Spring(0, 1.1, 0.4); private picked = -1;
  private view: M4 = new Float32Array(16);
  onPlace: (spots: { x: number; y: number }[]) => void = () => {};
  constructor(canvas: HTMLCanvasElement) { super(canvas, { yaw: -0.5, lean: 0.56, limit: 1 }); }
  show(pins: Pin[], rows: number, columns = 7) { this.pins = pins; this.rows = rows; this.columns = columns; this.rise.to = 1; if (this.calm) this.rise.snap(); this.wake(); }
  pick(i: number) { this.picked = i; this.wake(); }
  protected move(dt: number) { return this.rise.step(dt); }
  private place(p: { row: number; column: number }): [number, number] { return [p.column - (this.columns - 1) / 2, p.row - (this.rows - 1) / 2]; }
  private project(x: number, y: number, z: number) {
    const v = this.view, w = v[3]! * x + v[7]! * y + v[11]! * z + v[15]!;
    return { x: ((v[0]! * x + v[4]! * y + v[8]! * z + v[12]!) / w * 0.5 + 0.5) * this.width, y: (0.5 - (v[1]! * x + v[5]! * y + v[9]! * z + v[13]!) / w * 0.5) * this.height };
  }
  private tall(p: Pin) { const most = Math.max(4, ...this.pins.map((q) => q.n)); return p.n ? 0.22 + (p.n / most) * 2.1 : 0; }
  /** The peg nearest a tap, measured halfway up it. */
  at(x: number, y: number): number {
    let best = -1, near = 34;
    this.pins.forEach((p, i) => { const [px, pz] = this.place(p), s = this.project(px, this.tall(p) * 0.5, pz), d = Math.hypot(s.x - x, s.y - y); if (d < near) { near = d; best = i; } });
    return best;
  }
  protected paint(r: Renderer, aspect: number) {
    const { gl } = r, p = r.pins, fov = 0.42, x = this.columns / 2 + 0.75, z = this.rows / 2 + 0.75;
    // A shallow board faces you. A square one shows its corner.
    const yaw = this.yaw.at * Math.min(1, 0.45 + this.rows / 12) + this.scroll * 0.16, lean = this.lean.at;
    const eyeAt = (d: number): V3 => [Math.sin(yaw) * Math.cos(lean) * d, Math.sin(lean) * d, Math.cos(yaw) * Math.cos(lean) * d];
    let away = 16, eye = eyeAt(away), mid = 0;
    const peak = Math.max(0.5, ...this.pins.map((q) => this.tall(q))) * 0.62;
    for (let k = 0; k < 5; k++) { // step back until every corner and the tallest peg fit
      eye = eyeAt(away); this.view = look(eye, [0, 0, 0], fov, aspect);
      const v = this.view, seen = [-x, x].flatMap((cx) => [-z, z].flatMap((cz) => [0, peak].map((cy) => { const w = v[3]! * cx + v[7]! * cy + v[11]! * cz + v[15]!; return [(v[0]! * cx + v[4]! * cy + v[8]! * cz) / w, (v[1]! * cx + v[5]! * cy + v[9]! * cz + v[13]!) / w]; })));
      const top = Math.max(...seen.map((c) => c[1]!)), low = Math.min(...seen.map((c) => c[1]!));
      mid = (top + low) / 2; away *= Math.max(Math.max(...seen.map((c) => Math.abs(c[0]!))) / 0.96, (top - low) / 2 / 0.9);
    }
    eye = eyeAt(away); this.view = look(eye, [0, 0, 0], fov, aspect);
    for (let c = 0; c < 4; c++) this.view[c * 4 + 1]! -= mid * this.view[c * 4 + 3]!;
    const data: number[] = [], add = (x: number, z: number, h: number, radius: number, c: V3, base: number) => data.push(x, z, h, radius, c[0], c[1], c[2], base);
    this.pins.forEach((q, i) => {
      const [x, z] = this.place(q), c = rgb(q.ink), on = i === this.picked;
      add(x, z, 0.06, 0.47, q.meant ? c : rgb("#dfe3df"), 0);
      add(x, z, 0.02, q.meant ? 0.33 : 0.4, rgb(q.meant ? "#fbfcfa" : "#eef0ed"), 0.06);
      if (q.n) add(x, z, this.tall(q) * (on ? 1.06 : 1), on ? 0.4 : 0.3, c, 0.08);
    });
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(r.spot(p, "uView"), false, this.view); gl.uniform3fv(r.spot(p, "uEye"), eye); gl.uniform1f(r.spot(p, "uRise"), Math.max(0.02, this.rise.at));
    r.drawPins(new Float32Array(data));
    const edge = this.rows / 2 + 0.28, right = Math.sin(yaw) < 0 ? -1 : 1;
    this.onPlace([...Array.from({ length: this.columns }, (_, i) => this.project(i - (this.columns - 1) / 2, 0, edge * (Math.cos(yaw) < 0 ? -1 : 1))),
      ...Array.from({ length: this.rows }, (_, i) => this.project((this.columns / 2 + 0.28) * right, 0, i - (this.rows - 1) / 2))]);
  }
}
