import "server-only";
import { cookies } from "next/headers";

const NAME = "listener";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** A random ID, so one person's second try doesn't count twice. */
export async function listener(): Promise<string> {
  const jar = await cookies();
  const known = jar.get(NAME)?.value;
  if (known && UUID.test(known)) return known;
  const id = crypto.randomUUID();
  jar.set(NAME, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365, path: "/" });
  return id;
}
/** The same ID, for pages, which may read a cookie but can't set one. */
export async function seen(): Promise<string | null> { const v = (await cookies()).get(NAME)?.value; return v && UUID.test(v) ? v : null; }
