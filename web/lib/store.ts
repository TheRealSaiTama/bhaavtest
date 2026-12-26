import "server-only";
import { createClient } from "@supabase/supabase-js";
import { dbFetch } from "./dbFetch";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Row } from "./results";

export interface Vote {
  listener: string;
  question: string;
  kind: "guess" | "who" | "check";
  answer: string;
  correct: boolean;
  source: "arena" | "link" | "bot";
  ms: number | null;
}
interface SavedVote extends Vote { stray?: boolean; dropped?: boolean }

export interface Totals { listeners: number; answers: number; who: number; fooled: number }

interface Store {
  /** The first answer counts. A repeat changes nothing. */
  save(v: Vote): Promise<void>;
  flag(listener: string, question: string, flags: { stray: boolean; dropped: boolean }): Promise<void>;
  /** Attentive listeners per answer for one question. */
  tally(question: string): Promise<Record<string, number>>;
  /** Answers per question, to ask the least-answered ones next. */
  answered(): Promise<Record<string, number>>;
  /** Every answer that counts, grouped by question. */
  rows(): Promise<Row[]>;
  totals(): Promise<Totals>;
  recording(path: string, wav: Buffer): Promise<void>;
}

function supabase(url: string, key: string): Store {
  const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: dbFetch } });
  const ok = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(`Supabase: ${error.message}`);
    return data;
  };
  // Supabase returns at most 1,000 rows at a time.
  const rows = async () => {
    const all: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const page = ok(await db.from("tally").select("question,kind,answer,source,n")
        .order("question").order("kind").order("answer").order("source").range(from, from + 999)) ?? [];
      all.push(...page);
      if (page.length < 1000) return all;
    }
  };
  return {
    rows,
    async save(v) {
      ok(await db.from("votes").upsert(v, { onConflict: "listener,question", ignoreDuplicates: true }));
    },
    async flag(listener, question, flags) {
      ok(await db.from("votes").update(flags).match({ listener, question }));
    },
    async tally(question) {
      return add(ok(await db.from("tally").select("answer,n").eq("question", question)) ?? [], (r) => r.answer, (r) => r.n);
    },
    async answered() {
      return add(await rows(), (r) => r.question, (r) => r.n);
    },
    async totals() {
      return ok(await db.from("totals").select("*").single()) as Totals;
    },
    async recording(path, wav) {
      ok(await db.storage.from("recordings").upload(path, wav, { contentType: "audio/wav", upsert: true }));
    },
  };
}

/** For your own computer: votes go to web/.data/votes.json, which git ignores. */
function localFile(): Store {
  const path = join(process.cwd(), ".data", "votes.json");
  const read = async (): Promise<SavedVote[]> => {
    try { return JSON.parse(await readFile(path, "utf8")); } catch { return []; }
  };
  const write = async (votes: SavedVote[]) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(votes, null, 1));
  };
  const attentive = async () => {
    const votes = await read();
    const missed = new Set(votes.filter((v) => v.kind === "check" && !v.correct).map((v) => v.listener));
    return votes.filter((v) => v.kind !== "check" && !missed.has(v.listener));
  };
  return {
    async save(v) {
      const votes = await read();
      if (!votes.some((x) => x.listener === v.listener && x.question === v.question)) await write([...votes, v]);
    },
    async flag(listener, question, flags) {
      await write((await read()).map((v) => (v.listener === listener && v.question === question ? { ...v, ...flags } : v)));
    },
    async tally(question) {
      return add((await attentive()).filter((v) => v.question === question), (v) => v.answer, () => 1);
    },
    async answered() {
      return add(await attentive(), (v) => v.question, () => 1);
    },
    async rows() {
      const rows = new Map<string, Row>();
      for (const { question, kind, answer, source } of await attentive()) {
        const id = [question, answer, source].join();
        rows.set(id, { question, kind, answer, source, n: (rows.get(id)?.n ?? 0) + 1 });
      }
      return [...rows.values()];
    },
    async totals() {
      const votes = await attentive();
      const who = votes.filter((v) => v.kind === "who" && v.source === "arena");
      return { listeners: new Set(votes.map((v) => v.listener)).size, answers: votes.length,
               who: who.length, fooled: who.filter((v) => !v.correct).length };
    },
    async recording(file, wav) {
      const to = join(process.cwd(), "..", "human", "raw", file);
      await mkdir(dirname(to), { recursive: true });
      await writeFile(to, wav);
    },
  };
}

function add<T>(rows: T[], key: (r: T) => string, n: (r: T) => number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) out[key(r)] = (out[key(r)] ?? 0) + n(r);
  return out;
}

const url = process.env.SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_KEY?.trim();

/** Null on a deployed site without Supabase. The game still works, but nothing is saved or shown. */
export const store: Store | null = url && key ? supabase(url, key) : process.env.VERCEL ? null : localFile();
