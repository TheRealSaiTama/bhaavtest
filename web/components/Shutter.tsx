"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { thud, unlock } from "@/lib/player";
import { MarkShape } from "./Mark";

const SHUT = "bhaavtest-shut", CLOSE = 460, HOLD = 760, OPEN = 640, SEAT = 380, LATE = 10_000;

/** A link that brings the shutter down first. Without scripts, or in a new tab, it's a plain link. */
export function Slam({ href, children, className = "slam" }: { href: string; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  return <Link href={href} className={className} data-slam="" onPointerEnter={() => router.prefetch(href)} onClick={(e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); unlock(); window.dispatchEvent(new CustomEvent(SHUT, { detail: href }));
  }}>{children}</Link>;
}

/** Two halves of a shop shutter that meet in the middle. The disc is cut across them, so it's only whole when they're closed. */
export function Shutter({ roll }: { roll: { name: string; town: string; ink: string }[] }) {
  const [phase, setPhase] = useState<"" | "closing" | "shut" | "opening">(""), path = usePathname(), router = useRouter();
  const goal = useRef(""), here = useRef(path), ready = useRef<() => void>(() => {});
  // If the lab isn't ready behind it, the judges are called in by name, so nobody stares at a closed shutter.
  const [called, setCalled] = useState(0), [late, setLate] = useState(false), leave = useRef<() => void>(() => {});
  here.current = path;
  useEffect(() => { if (goal.current && path === goal.current) ready.current(); }, [path]);
  useEffect(() => {
    let busy = false;
    const wait = (ms: number) => new Promise((ok) => setTimeout(ok, matchMedia("(prefers-reduced-motion: reduce)").matches ? Math.min(ms, 60) : ms));
    const shut = async (e: Event) => {
      if (busy) return;
      busy = true; goal.current = (e as CustomEvent<string>).detail;
      router.prefetch(goal.current); setPhase("closing");
      await wait(CLOSE);
      thud(); setPhase("shut");
      const there = here.current === goal.current ? Promise.resolve() : new Promise<void>((ok) => { ready.current = ok; });
      router.push(goal.current);
      const out = new Promise<void>((ok) => { leave.current = ok; });
      let calling: ReturnType<typeof setInterval> | undefined;
      const patience = setTimeout(() => { calling = setInterval(() => setCalled((n) => n + 1), SEAT); setCalled(1); }, HOLD + 250), limit = setTimeout(() => setLate(true), LATE);
      await Promise.all([wait(HOLD), Promise.race([there, out])]);
      clearTimeout(patience); clearTimeout(limit); clearInterval(calling);
      setPhase("opening"); goal.current = "";
      await wait(OPEN);
      setPhase(""); setCalled(0); setLate(false); busy = false;
    };
    window.addEventListener(SHUT, shut);
    return () => window.removeEventListener(SHUT, shut);
  }, [router]);
  if (!phase) return null;
  const seat = roll[Math.min(called, roll.length) - 1];
  const half = (side: "up" | "down") => (
    <div className={`shutter-half ${side}`}>
      <svg viewBox="-12 -12 24 24" aria-hidden="true"><MarkShape r={10} /></svg>
      <strong aria-hidden="true">BhaavTest</strong>
    </div>
  );
  return <div className="shutter" data-phase={phase}><p className="sr" role="status">Opening the judge lab</p>{half("up")}{half("down")}
    {phase === "shut" && called > 0 && <div className="roll-call">
      {late ? <><p role="alert">The lab is taking too long to open.</p>
        <div className="row"><button className="next" onClick={() => location.assign(goal.current)}>Try again</button><button className="plain-button" onClick={() => { router.push(here.current); leave.current(); }}>Go back</button></div></>
        : <><p aria-hidden="true" key={called > roll.length ? "all" : called}>{called > roll.length ? "All fifteen are here. Opening the doors." : <><b>{seat!.name}</b> is here from {seat!.town}</>}</p>
          <div className="roll-seats" aria-hidden="true">{roll.map((j, i) => <i key={j.name} data-in={i < called || undefined} style={{ "--ink": j.ink } as React.CSSProperties} />)}</div></>}
    </div>}</div>;
}
