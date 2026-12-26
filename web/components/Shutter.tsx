"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { thud, unlock } from "@/lib/player";
import { MarkShape } from "./Mark";

const SHUT = "bhaavtest-shut", CLOSE = 460, HOLD = 760, OPEN = 640;

/** A link that brings the shutter down first. Without scripts, or in a new tab, it's a plain link. */
export function Slam({ href, children, className = "slam" }: { href: string; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  return <Link href={href} className={className} onPointerEnter={() => router.prefetch(href)} onClick={(e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); unlock(); window.dispatchEvent(new CustomEvent(SHUT, { detail: href }));
  }}>{children}</Link>;
}

/** Two halves of a shop shutter that meet in the middle. The disc is cut across them, so it's only whole when they're closed. */
export function Shutter() {
  const [phase, setPhase] = useState<"" | "closing" | "shut" | "opening">(""), path = usePathname(), router = useRouter();
  const goal = useRef(""), here = useRef(path), ready = useRef<() => void>(() => {});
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
      await Promise.all([wait(HOLD), Promise.race([there, new Promise((ok) => setTimeout(ok, 7000))])]); // it never stays shut on anyone
      setPhase("opening"); goal.current = "";
      await wait(OPEN);
      setPhase(""); busy = false;
    };
    window.addEventListener(SHUT, shut);
    return () => window.removeEventListener(SHUT, shut);
  }, [router]);
  if (!phase) return null;
  const half = (side: "up" | "down") => (
    <div className={`shutter-half ${side}`}>
      <svg viewBox="-12 -12 24 24" aria-hidden="true"><MarkShape r={10} /></svg>
      <strong aria-hidden="true">BhaavTest</strong>
    </div>
  );
  return <div className="shutter" data-phase={phase}><p className="sr" role="status">Opening the judge lab</p>{half("up")}{half("down")}</div>;
}
