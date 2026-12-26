/** ITU-R BS.1770 loudness for one channel, so every generated clip can play at the same level. */
export function lufs(x: Float32Array, rate: number): number | null {
  const y = biquad(biquad(x, shelf(rate)), highpass(rate));
  const block = Math.round(rate * 0.4), hop = Math.round(rate * 0.1), powers: number[] = [];
  const padded = y.length >= block ? y : Object.assign(new Float32Array(block), y);
  if (padded !== y) (padded as Float32Array).set(y);
  for (let i = 0; i + block <= padded.length; i += hop) {
    let sum = 0;
    for (let j = i; j < i + block; j++) sum += padded[j]! ** 2;
    powers.push(sum / block);
  }
  const db = (p: number) => -0.691 + 10 * Math.log10(p), mean = (a: number[]) => a.reduce((s, p) => s + p, 0) / a.length;
  const loud = powers.filter((p) => p > 0 && db(p) > -70);
  if (!loud.length) return null;
  const gate = db(mean(loud)) - 10;
  return db(mean(loud.filter((p) => db(p) > gate)));
}

export const LEVEL = -18; // low enough that a shout and a whisper can both reach it

/** Brings a clip to the shared level in one move, without letting any peak clip. */
export function level(x: Float32Array, rate: number): { audio: Float32Array; lufs: number | null } {
  const now = lufs(x, rate);
  if (now === null) return { audio: x, lufs: null };
  let peak = 0;
  for (const s of x) peak = Math.max(peak, Math.abs(s));
  const gain = Math.min(10 ** ((LEVEL - now) / 20), 0.89 / peak);
  return { audio: x.map((s) => s * gain), lufs: Math.round((now + 20 * Math.log10(gain)) * 10) / 10 };
}

type Filter = [number, number, number, number, number];
function shelf(rate: number): Filter {
  const G = 3.999843853973347, Q = 0.7071752369554196, K = Math.tan((Math.PI * 1681.974450955533) / rate);
  const Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416, a = 1 + K / Q + K * K;
  return [(Vh + (Vb * K) / Q + K * K) / a, (2 * (K * K - Vh)) / a, (Vh - (Vb * K) / Q + K * K) / a, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a];
}
function highpass(rate: number): Filter {
  const Q = 0.5003270373238773, K = Math.tan((Math.PI * 38.13547087602444) / rate), a = 1 + K / Q + K * K;
  return [1, -2, 1, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a];
}
function biquad(x: Float32Array, [b0, b1, b2, a1, a2]: Filter): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const s = x[i]!, out = b0 * s + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = s; y2 = y1; y1 = out; y[i] = out;
  }
  return y;
}

/** Reads the 16-bit WAV that Sarvam returns. */
export function readWav(b: Buffer): { audio: Float32Array; rate: number } {
  if (b.toString("latin1", 0, 4) !== "RIFF") throw new Error("not a WAV file");
  let at = 12, rate = 0, channels = 1;
  while (at + 8 <= b.length) {
    const id = b.toString("latin1", at, at + 4), size = b.readUInt32LE(at + 4), body = at + 8;
    if (id === "fmt ") {
      if (b.readUInt16LE(body + 14) !== 16) throw new Error("expected 16-bit audio");
      channels = b.readUInt16LE(body + 2); rate = b.readUInt32LE(body + 4);
    }
    if (id === "data") {
      const n = Math.floor(Math.min(size, b.length - body) / 2 / channels), audio = new Float32Array(n);
      for (let i = 0; i < n; i++) audio[i] = b.readInt16LE(body + i * 2 * channels) / 32768;
      return { audio, rate };
    }
    at = body + size + (size % 2);
  }
  throw new Error("no audio in the WAV file");
}

export function writeWav(x: Float32Array, rate: number): Buffer {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((s, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return b;
}
