"use client";

import { useState } from "react";

export function CopyLink({ path, children, className = "plain-button" }: { path: string; children: string; className?: string }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, location.origin).href);
      setState("done");
      setTimeout(() => setState(""), 2000);
    } catch {
      setState("failed");
    }
  }
  return state === "failed"
    ? <a className={className} href={path}>Open it and copy the address</a>
    : <button className={`${className} swap`} onClick={copy}><span className={state ? "off" : ""}>{children}</span><span className={state ? "" : "off"} aria-live="polite">{state ? "Link copied" : ""}</span></button>;
}

export function ShareRow({ path, text }: { path: string; text: string }) {
  const to = (base: string, params: (url: string) => Record<string, string>) => () =>
    window.open(`${base}?${new URLSearchParams(params(new URL(path, location.origin).href))}`, "_blank", "noopener");
  return (
    <>
      <button className="plain-button" onClick={to("https://wa.me/", (url) => ({ text: `${text} ${url}` }))}>WhatsApp</button>
      <button className="plain-button" onClick={to("https://twitter.com/intent/tweet", (url) => ({ text, url }))}>X</button>
      <CopyLink path={path}>Copy link</CopyLink>
    </>
  );
}
