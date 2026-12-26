import "server-only";

/**
 * Vercel pauses a server between visits, and its open connections can die while it sleeps. The next request then waits
 * on a dead line for minutes. So every try gets a short limit and a fresh start, and the whole reply has to arrive within it.
 * Everything we send is safe to repeat: saves replace themselves, and a spend that's booked twice only costs allowance.
 */
export const dbFetch: typeof fetch = async (input, init) => {
  const sending = (init?.body as { size?: number; byteLength?: number } | null | undefined), big = (sending?.size ?? sending?.byteLength ?? 0) > 50_000 || init?.body instanceof FormData;
  const limits = big ? [5000, 7000] : [1500, 2500, 5000];
  for (let i = 0; ; i++) {
    try {
      const signal = AbortSignal.timeout(limits[i]!), r = await fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, signal]) : signal, cache: "no-store" });
      const body = [204, 205, 304].includes(r.status) ? null : await r.arrayBuffer();
      return new Response(body, { status: r.status, statusText: r.statusText, headers: r.headers });
    } catch (e) {
      if (i === limits.length - 1 || init?.signal?.aborted) throw e;
      console.warn(`Database try ${i + 1} failed: ${e instanceof Error ? e.name : "network"}`);
    }
  }
};
