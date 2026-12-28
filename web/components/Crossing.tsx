"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Pen } from "./Cues";

const GOING = "bhaavtest-going", NAMES: Record<string, string> = { "": "the front page", studio: "the casting room", results: "the results", report: "the field report", lab: "the crash lab", bot: "their page", friends: "the ear test", play: "the ear test", judges: "the judge lab" };
/** For code that changes the page without a link. */
export const going = (href: string) => window.dispatchEvent(new CustomEvent(GOING, { detail: href }));

/** Most pages open at once. If one doesn't, this says so within a second, and offers a way out if it's stuck. */
export function Crossing() {
  const path = usePathname(), [goal, setGoal] = useState(""), [wait, setWait] = useState(0);
  useEffect(() => { setGoal(""); }, [path]);
  useEffect(() => {
    const go = (href: string) => { const u = new URL(href, location.href); if (u.origin === location.origin && u.pathname !== location.pathname) setGoal(u.pathname + u.search); };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download") || a.dataset.slam) return;
      go(a.href);
    };
    const told = (e: Event) => go((e as CustomEvent<string>).detail);
    document.addEventListener("click", click); window.addEventListener(GOING, told);
    return () => { document.removeEventListener("click", click); window.removeEventListener(GOING, told); };
  }, []);
  useEffect(() => { setWait(0); if (!goal) return; const t = setInterval(() => setWait((n) => n + 1), 800); return () => clearInterval(t); }, [goal]);
  if (!goal || !wait) return null;
  return (
    <div className="crossing">
      <p role="status">Opening {NAMES[goal.split(/[/?]/)[1] ?? ""] ?? "the page"}{wait < 11 ? <Pen /> : null}</p>
      {wait >= 11 && <><p>It&apos;s taking too long.</p><button className="play small" onClick={() => location.assign(goal)}>Try again</button><button className="quiet-link" onClick={() => setGoal("")}>Stay here</button></>}
    </div>
  );
}
