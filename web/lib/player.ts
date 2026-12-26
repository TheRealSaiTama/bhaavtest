"use client";

import { clipUrl } from "./studio";
import { form, type Form } from "./form";
import { trace, type Trace } from "./trace";

let shared: AudioContext | null = null;

function context(): AudioContext {
  if (!shared) {
    shared = new AudioContext();
    // Without this an iPhone on silent plays nothing at all.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
  }
  return shared;
}

let ear: { node: AnalyserNode; wave: Float32Array<ArrayBuffer> } | null = null;
/** Everything plays through here, so the 3D voice can move with what's really coming out. */
function out(): AudioNode {
  if (!ear) {
    const node = context().createAnalyser();
    node.fftSize = 1024;
    node.connect(context().destination);
    ear = { node, wave: new Float32Array(node.fftSize) };
  }
  return ear.node;
}
/** Loudness right now, 0 to about 0.4. */
export function level(): number {
  if (!ear) return 0;
  ear.node.getFloatTimeDomainData(ear.wave);
  let sum = 0;
  for (const v of ear.wave) sum += v * v;
  return Math.sqrt(sum / ear.wave.length);
}

const forms = new WeakMap<Loaded, Form>();
/** The clip as a solid. Worked out once, and only when something wants to draw it. */
export function formOf(clip: Loaded, usual?: number | null): Form {
  let made = usual ? undefined : forms.get(clip);
  if (!made) { made = form(clip.buffer.getChannelData(0), clip.buffer.sampleRate, clip.trace, usual); if (!usual) forms.set(clip, made); }
  return made;
}

/** Call this inside a tap. Phones only let sound start from one, and a clip may still be loading. */
export const unlock = () => void context().resume();

/** `trace` is worked out the first time something asks for it, so clips can be fetched ahead without slowing the page. */
export interface Loaded { buffer: AudioBuffer; readonly trace: Trace }

const loading = new Map<string, Promise<Loaded>>();
function loaded(buffer: AudioBuffer): Loaded {
  let made: Trace | undefined;
  return { buffer, get trace() { return (made ??= trace(buffer.getChannelData(0), buffer.sampleRate)); } };
}
/** A download that stalls is dropped and asked for again. */
async function bytes(url: string): Promise<ArrayBuffer> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(i ? 12_000 : 5000) });
      if (!r.ok) throw new Error(`${url} didn't load (${r.status})`);
      return await r.arrayBuffer();
    } catch (e) { if (i === 2) throw e; }
  }
}
/** A voice that came straight from the server, so it never has to be downloaded. */
export function prime(key: string, base64: string) {
  const raw = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const job = context().decodeAudioData(raw.buffer).then(loaded);
  job.catch(() => loading.delete(key));
  loading.set(key, job);
}

export function load(key: string): Promise<Loaded> {
  let job = loading.get(key);
  if (!job) {
    job = (async () => {
      return loaded(await context().decodeAudioData(await bytes(clipUrl(key))));
    })();
    job.catch(() => loading.delete(key)); // so a retry can try again
    loading.set(key, job);
  }
  return job;
}

let current: Deck | null = null;

/** Plays clips in step and lets one through, so switching between them is instant. */
export class Deck {
  private nodes: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  private began = 0;
  private frame = 0;
  playing = false;
  time = 0;
  active = 0;
  private buffers: AudioBuffer[];
  private onTime: (seconds: number) => void;
  private onStop: (finished: boolean) => void;

  constructor(buffers: AudioBuffer[], onTime: (seconds: number) => void, onStop: (finished: boolean) => void) {
    this.buffers = buffers;
    this.onTime = onTime;
    this.onStop = onStop;
  }

  async play(active = this.active) {
    current?.stop();
    current = this;
    const ctx = context();
    await ctx.resume();
    if (current !== this) return;
    this.active = active;
    this.began = ctx.currentTime + 0.06;
    this.nodes = this.buffers.map((buffer, i) => {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = i === active ? 1 : 0;
      source.connect(gain).connect(out());
      source.start(this.began);
      return { source, gain };
    });
    this.playing = true;
    const tick = () => {
      this.time = Math.max(0, ctx.currentTime - this.began);
      const end = this.buffers[this.active]!.duration;
      this.onTime(Math.min(this.time, end));
      if (this.time >= end) this.finish(true);
      else this.frame = requestAnimationFrame(tick);
    };
    tick();
  }

  /** Let a different clip through without losing the place. */
  select(active: number) {
    this.active = active;
    const now = context().currentTime;
    this.nodes.forEach(({ gain }, i) => gain.gain.setTargetAtTime(i === active ? 1 : 0, now, 0.012));
  }

  stop() {
    if (this.playing) this.finish(false);
  }

  private finish(finished: boolean) {
    cancelAnimationFrame(this.frame);
    this.nodes.forEach(({ source }) => { try { source.stop(); } catch { /* it had already ended */ } });
    this.nodes = [];
    this.playing = false;
    if (current === this) current = null;
    this.onStop(finished);
  }
}
