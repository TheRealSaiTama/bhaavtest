import "server-only";
import { privateName, SAFETY } from "./guard";
import { compare, strays, tagged, verdict, woman, type Language, type StudioModel, type Verdict } from "./studio";

/** The one place the website talks to Sarvam. The key and the latest model's ID are read here and never leave the server. */
const env = (name: string) => process.env[name]?.trim() ?? "";
const BASE = env("SARVAM_BASE_URL") || "https://api.sarvam.ai";
const modelId = (m: StudioModel) => (m === "latest" ? env("LATEST_TTS_MODEL") : m === "flash" ? "bulbul:v4-flash" : "bulbul:v3");

export const connected = () => Boolean(env("SARVAM_API_KEY") && env("LATEST_TTS_MODEL"));

/** `kind` is all a visitor ever learns. Sarvam's own message can name the model, so it stays in the log, with the name taken out. */
export class SarvamFailed extends Error {
  kind: "busy" | "closed" | "refused";
  constructor(kind: "busy" | "closed" | "refused", detail: string) { super(detail); this.kind = kind; }
}
const hide = (s: string) => { const name = privateName(); return (name ? s.replace(new RegExp(name.source, "gi"), "[latest]") : s).slice(0, 300); };

const whole = async (r: Response) => await r.json() as Record<string, unknown>;
async function call<T = Record<string, unknown>>(path: string, body: object | FormData, seconds: number, read: (r: Response) => Promise<T> = whole as (r: Response) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    let status = 0, detail = "";
    try {
      const form = body instanceof FormData;
      const r = await fetch(BASE + path, { method: "POST", signal: AbortSignal.timeout(seconds * 1000), cache: "no-store",
        headers: { "api-subscription-key": env("SARVAM_API_KEY"), ...(form ? {} : { "Content-Type": "application/json" }) }, body: form ? body : JSON.stringify(body) });
      if (r.ok) return await read(r);
      status = r.status; detail = await r.text().catch(() => "");
    } catch (e) { detail = e instanceof Error ? e.name : "network"; }
    const again = status === 0 || status === 429 || status >= 500;
    if (again && attempt < (status === 0 ? 3 : 4)) { await new Promise((ok) => setTimeout(ok, 700 * attempt ** 2)); continue; }
    const kind = again ? "busy" : [401, 402, 403, 404, 422].includes(status) ? "closed" : "refused";
    console.error(`Sarvam ${path} ${status} ${hide(detail)}`);
    throw new SarvamFailed(kind, `${path} ${status}`);
  }
}

type Choices = { choices?: { message?: { content?: string }; delta?: { content?: string } }[] };
/** Follows an answer while 105B is still writing it, and says which fields are finished. */
const follow = (fields: string[], finished: (field: string) => void) => async (r: Response): Promise<string> => {
  if (!r.headers.get("content-type")?.includes("event-stream") || !r.body) return ((await r.json()) as Choices).choices?.[0]?.message?.content ?? "";
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "", rest = "", at = -1;
  for (;;) {
    const { value, done } = await reader.read(), lines = (rest + (value ?? "")).split("\n");
    rest = done ? "" : lines.pop()!;
    for (const l of lines) if (l.startsWith("data:") && !l.includes("[DONE]")) try { text += (JSON.parse(l.slice(5)) as Choices).choices?.[0]?.delta?.content ?? ""; } catch { /* half a line, and the answer is checked as a whole anyway */ }
    while (at + 1 < fields.length && text.includes(`"${fields[at + 1]}":`)) { if (at >= 0) finished(fields[at]!); at++; }
    if (done) { if (at >= 0) finished(fields[at]!); return text; }
  }
};

/** Pass `finished` to hear about each field as soon as it has been written. */
export async function chat(system: string, user: string, schema: object, temperature = 0.8, finished?: (field: string) => void): Promise<unknown> {
  const fields = Object.keys((schema as { properties?: object }).properties ?? {});
  const text = await call("/v2/chat/completions", { model: "sarvam-105b-conversations", max_tokens: 1800, temperature, ...(finished && { stream: true }),
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
    response_format: { type: "json_schema", json_schema: { name: "bot", schema, strict: true } } }, 14, follow(fields, finished ?? (() => {})));
  try { return JSON.parse(text); } catch { return null; }
}

export async function speak(text: string, o: { lang: string; voice: string; model: StudioModel; delivery: string }): Promise<Buffer> {
  const r = await call("/text-to-speech", { model: modelId(o.model), text: tagged(text, o.delivery, o.model), language_code: o.lang, speaker: o.voice, speech_sample_rate: 24000, output_audio_codec: "wav" }, 10);
  const audio = (r.audios as string[] | undefined)?.[0];
  if (!audio) throw new SarvamFailed("busy", "no audio");
  return Buffer.from(audio, "base64");
}

/** Everyday speech, because the formal mode sounds like a notice board. */
export async function translate(english: string, l: Language, voice: string): Promise<string> {
  for (const mode of ["modern-colloquial", "formal"]) {
    const r = await call("/translate", { input: english, source_language_code: "en-IN", target_language_code: l.code, model: "mayura:v1", mode, speaker_gender: woman(voice) ? "Female" : "Male" }, 7);
    const said = typeof r.translated_text === "string" ? r.translated_text.trim() : "";
    if (said && !strays(said, l)) return said;
  }
  return "";
}

/** Prism answers any number of questions about one text in a single request, which matters because it limits how often you can ask. */
async function judgeAll(state: string, questions: string[]): Promise<number[]> {
  const r = await call("/v2/systemone", { model: "sarvam-prism", state, questions: Object.fromEntries(questions.map((q, i) => [`q${i}`, { type: "noul", instructions: q }])) }, 5);
  const answers = r.answers as Record<string, { noul?: number }> | undefined;
  return questions.map((_, i) => { const n = answers?.[`q${i}`]?.noul; if (typeof n !== "number") throw new SarvamFailed("busy", "no answer"); return n; });
}
export const judge = async (state: string, question: string) => (await judgeAll(state, [question]))[0]!;

const SAME = "Text A is what a speaker was asked to say. Text B is what a listener wrote down. Ignoring spelling, punctuation, spacing, script (English words may be written in an Indian script) and numbers written as digits or words, does text B contain exactly the same spoken words as text A, with none missing, added, changed or spelled out letter by letter?";

/** Saaras writes down the clip. If its spelling differs, Prism decides whether the words do. */
export async function checkWords(wav: Buffer, asked: string, l: Language): Promise<Verdict> {
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "clip.wav");
  form.set("model", "saaras:v4"); form.set("mode", "verbatim"); form.set("language_code", l.code);
  const r = await call("/speech-to-text", form, 9), heard = typeof r.transcript === "string" ? r.transcript.trim() : "";
  const c = compare(asked, heard);
  const sure = c.same || !heard || (!c.loose && !c.missed.length) ? null : await judge(`Text A: ${asked}\nText B: ${heard}`, SAME).catch(() => null);
  return { heard, missed: c.missed, ...verdict(c, heard, sure, /\d/.test(asked)) };
}

/** True if we shouldn't build or say this. If Prism can't answer, we don't take the risk. */
export async function unsafe(text: string): Promise<boolean> {
  const groups = SAFETY.map((q) => [q].flat()), all = await judgeAll(text, groups.flat());
  let at = 0;
  return groups.some((g) => Math.min(...all.slice(at, at += g.length)) >= 0.5);
}
