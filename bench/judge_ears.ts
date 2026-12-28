/**
 * Give the fifteen AI judges the same blind test that people take on /friends.
 *
 *     node --experimental-strip-types bench/judge_ears.ts         show what they'd be given, call nothing
 *     node --experimental-strip-types bench/judge_ears.ts --go    ask all fifteen about all twelve voices
 *
 * They get what they get in the judge lab: the words, what Saaras wrote down, and the meter readings. They can't hear.
 * Each voice is a question of its own, so nobody can work it out by elimination. The first valid answer counts, right or wrong.
 * Results go to web/data/ears.json. Needs ffmpeg.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BENCHES } from "../web/lib/bench.ts";
import { swing } from "../web/lib/form.ts";
import { readWav } from "../web/lib/loudness.ts";
import { Bank, keyOf } from "../web/lib/questions.ts";
import { movement } from "../web/lib/studio.ts";
import { trace } from "../web/lib/trace.ts";
import { BHAAV, type Clip } from "../web/lib/types.ts";

const ROOT = join(import.meta.dirname, ".."), json = (p: string) => JSON.parse(readFileSync(join(ROOT, "web/data", p), "utf8"));
const clips = json("manifest.json").clips as Clip[], heard = json("heard.json") as Record<string, { heard: string }>;
const byKey = new Map(clips.map((c) => [keyOf(c), c])), voices = new Bank(clips).friends().map((k) => byKey.get(k)!);

const files = voices.map((c) => {
  const wav = execFileSync("ffmpeg", ["-v", "error", "-i", join(ROOT, "web/public", c.audio), "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", "-f", "wav", "-"], { maxBuffer: 1 << 26 });
  const { audio, rate } = readWav(wav), t = trace(audio, rate), m = movement(t.pitch, t.duration, c.words);
  return `The words: ${c.words}\nWhat the speech checker wrote down: ${heard[keyOf(c)]?.heard ?? ""}\nMeter: ${m.pace} words a second, ${m.semitones === null ? "no steady note, all breath" : `pitch moves ${m.semitones} semitones`}, loudness swings ${swing(t)} dB, ${t.duration.toFixed(1)} seconds long`;
});
if (!process.argv.includes("--go")) { files.forEach((f, i) => console.log(`\n${i + 1}. ${voices[i]!.delivery}\n${f}`)); process.exit(); }

const key = /^SARVAM_API_KEY=\s*"?([^"\s]+)/m.exec(readFileSync(join(ROOT, ".env"), "utf8"))![1]!, names = BHAAV.map((b) => b.id as string);
const schema = { type: "object", additionalProperties: false, required: ["feeling"], properties: { feeling: { type: "string", enum: names } } };
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function ask(who: string, file: string): Promise<string> {
  for (let n = 1; n < 9; n++) {
    const r = await fetch("https://api.sarvam.ai/v2/chat/completions", { method: "POST", signal: AbortSignal.timeout(30_000), headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "sarvam-105b-conversations", max_tokens: 400, temperature: 0.8, response_format: { type: "json_schema", json_schema: { name: "guess", schema, strict: true } },
        messages: [{ role: "system", content: `${who} A speaker was told to say an everyday sentence with one of these feelings: happy, sad, angry, fear, confused, whisper, or plain, which means no feeling at all. The sentence was chosen to give nothing away. You can't hear the recording. You only have the written words and the meter readings.\nfeeling: the one you think the speaker was told to act.` }, { role: "user", content: file }] }) }).catch(() => null);
    if (r?.ok) {
      const text = (await r.json()).choices?.[0]?.message?.content ?? "";
      try { const f = JSON.parse(text).feeling; if (names.includes(f)) return f; } catch { /* asked again below */ }
    }
    await wait(r?.status === 429 ? 5000 * n : 1000);
  }
  throw new Error("Sarvam didn't answer. Run it again and it carries on from here.");
}

// One at a time, because the live site shares this key. Every answer is kept at once, so a second run never asks twice.
const part = join(ROOT, "bench/cache/ears.json"), guesses: Record<string, string[]> = existsSync(part) ? JSON.parse(readFileSync(part, "utf8")) : {};
const judges = BENCHES.flatMap((b) => b.judges);
for (const j of judges) for (const [i, f] of files.entries()) {
  if ((guesses[j.id] ??= [])[i]) continue;
  guesses[j.id]![i] = await ask(`You are ${j.name}, from ${j.town} in ${j.state}: ${j.voice}. You are a judge on an audition show.`, f);
  mkdirSync(join(ROOT, "bench/cache"), { recursive: true }); writeFileSync(part, JSON.stringify(guesses));
  await wait(500);
}
writeFileSync(join(ROOT, "web/data/ears.json"), `${JSON.stringify({ made: new Date().toISOString().slice(0, 10), voices: voices.map((c) => ({ key: keyOf(c), truth: c.delivery })), judges: Object.fromEntries(judges.map((j) => [j.id, guesses[j.id]!.join(" ")])) }, null, 1)}\n`);
judges.forEach((j) => console.log(j.name.padEnd(20), guesses[j.id]!.filter((g, i) => g === voices[i]!.delivery).length, "of 12"));
