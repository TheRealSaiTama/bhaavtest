"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { bhaav } from "@/lib/types";
import { unlock } from "@/lib/player";
import { LIMITS } from "@/lib/studio";
import { HANDOFF } from "./Studio";

/** The studio's half of the first screen. Pressing Build carries the idea over and starts straight away. */
export function StudioDoor({ presets, open }: { presets: { id: string; name: string; style: string; tag: string; speaks: string; still?: string | undefined }[]; open: boolean }) {
  const [idea, setIdea] = useState(""), router = useRouter();
  return (
    <div className="door">
      <h2>Cast a voice</h2>
      <p>{open ? "Say who you want to hear. They walk in talking like themselves, tell you five stories, and face judges from fifteen towns across India." : "Four characters, five stories each. Pick one, then decide if you believe them."}</p>
      {open && <form onSubmit={(e) => {
        e.preventDefault(); unlock();
        if (idea.trim()) try { sessionStorage.setItem(HANDOFF, idea.trim()); } catch { /* the studio page still opens */ }
        router.push("/studio");
      }}>
        <input aria-label="Who's walking in?" maxLength={LIMITS.idea} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="A Haryanvi gym coach" />
        <button className="next">Call them in</button>
      </form>}
      <ul>{presets.map((p) => <li key={p.id}><Link href={`/studio?voice=${p.id}`} style={{ "--ink": bhaav(p.style).ink, "--on": bhaav(p.style).text } as React.CSSProperties}><strong>{p.tag}</strong><span>{p.name}, {p.speaks}</span>{p.still && <img src={p.still} alt="" width={300} height={372} />}</Link></li>)}</ul>
    </div>
  );
}
