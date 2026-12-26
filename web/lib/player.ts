"use client";

import { clipUrl } from "./studio";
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

/** Call this inside a tap. Phones only let sound start from one, and a clip may still be loading. */
export const unlock = () => void context().resume();

export interface Loaded { buffer: AudioBuffer; trace: Trace }

const loading = new Map<string, Promise<Loaded>>();

export function load(key: string): Promise<Loaded> {
  let job = loading.get(key);
  if (!job) {
    job = (async () => {
      const r = await fetch(clipUrl(key));
      if (!r.ok) throw new Error(`Clip ${key} didn't load (${r.status})`);
      const buffer = await context().decodeAudioData(await r.arrayBuffer());
      return { buffer, trace: trace(buffer.getChannelData(0), buffer.sampleRate) };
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
      source.connect(gain).connect(ctx.destination);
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
