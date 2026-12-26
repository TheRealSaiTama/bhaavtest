import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** The recording page is only for people we invited. */
export function mayRecord(key: unknown): boolean {
  const wanted = process.env.RECORD_KEY?.trim();
  return Boolean(wanted) && typeof key === "string" && timingSafeEqual(hash(key), hash(wanted!));
}
