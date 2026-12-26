"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { bhaav } from "@/lib/types";
import { LIMITS } from "@/lib/studio";
import { HANDOFF } from "./Studio";

/** The studio's half of the first screen. Pressing Build carries the idea over and starts straight away. */
export function StudioDoor({ presets, open }: { presets: { id: string; name: string; style: string; tag: string; speaks: string }[]; open: boolean }) {
  const [idea, setIdea] = useState(""), router = useRouter();
  return (
    <div className="door">
      <h2>Crash-test a voice bot</h2>
      <p>{open ? "Describe one. Sarvam writes five lines to break it, acts them out and checks every word." : "Sarvam wrote these four, five lines to break each one, and checked every word. Pick one to hear."}</p>
      {open && <form onSubmit={(e) => {
        e.preventDefault();
        if (idea.trim()) try { sessionStorage.setItem(HANDOFF, idea.trim()); } catch { /* the studio page still opens */ }
        router.push("/studio");
      }}>
        <input aria-label="Describe the voice" maxLength={LIMITS.idea} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="A strict gym trainer in Hinglish" />
        <button className="next">Build it</button>
      </form>}
      <ul>{presets.map((p) => <li key={p.id}><Link href={`/studio?voice=${p.id}`} style={{ "--ink": bhaav(p.style).ink, "--on": bhaav(p.style).text } as React.CSSProperties}><strong>{p.tag}</strong><span>{p.name}, {p.speaks}</span></Link></li>)}</ul>
    </div>
  );
}
