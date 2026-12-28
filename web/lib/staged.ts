"use client";

export type Step = { step: string; [more: string]: unknown };
/** A reason fit to show. `retry` is false when trying the same thing again would only fail again. */
export class Told extends Error { retry: boolean; constructor(text: string, retry = true) { super(text); this.retry = retry; } }
/** Twenty-five seconds without a word from the server means something broke. Each step starts the count again. */
const QUIET = 25_000;

/** Sends work to the server and passes on every step as it's finished. It never waits in silence: it ends with an answer or with a reason. */
export async function staged<T>(path: string, body: object, onStep?: (s: Step) => void, method = "POST"): Promise<T> {
  const stop = new AbortController();
  let bell = setTimeout(() => stop.abort(), QUIET);
  const news = () => { clearTimeout(bell); bell = setTimeout(() => stop.abort(), QUIET); };
  try {
    const r = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal });
    if (!r.headers.get("content-type")?.includes("ndjson") || !r.body) {
      const data = await r.json().catch(() => null) as (T & { error?: string }) | null;
      if (!r.ok || !data) throw new Told(data?.error ?? "The connection dropped. Try again.", r.status >= 500 || !data?.error);
      return data;
    }
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let rest = ""; ;) {
      const { value, done } = await reader.read(), lines = (rest + (value ?? "")).split("\n");
      rest = done ? "" : lines.pop()!;
      news();
      for (const l of lines) if (l.trim()) {
        const row = JSON.parse(l) as { step?: string; done?: T; error?: string; retry?: boolean };
        if (row.error) throw new Told(row.error, row.retry);
        if (row.done) return row.done;
        if (row.step) onStep?.(row as Step);
      }
      if (done) throw new Told("The connection dropped. Try again.");
    }
  } catch (e) {
    throw e instanceof Told ? e : new Told(stop.signal.aborted ? "Sarvam has gone quiet. Try again." : "The connection dropped. Try again.");
  } finally { clearTimeout(bell); }
}
