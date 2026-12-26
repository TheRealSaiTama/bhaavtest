"use client";

import { useEffect, useRef } from "react";

/** A headline that springs open word by word when it comes into view, like type being let go. */
export function Kinetic({ as: Tag = "h2", children, lang, className }: { as?: "h1" | "h2" | "h3" | "p"; children: string; lang?: string; className?: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const eye = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { el.current?.setAttribute("data-in", ""); eye.disconnect(); } }, { rootMargin: "0px 0px -12% 0px" });
    eye.observe(el.current!);
    return () => eye.disconnect();
  }, []);
  return <Tag ref={el} lang={lang} className={`kinetic ${className ?? ""}`}>{children.split(" ").flatMap((w, i) => [i ? " " : "", <span key={i} style={{ "--i": i } as React.CSSProperties}>{w}</span>])}</Tag>;
}
