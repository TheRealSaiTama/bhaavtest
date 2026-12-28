"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { bhaav } from "@/lib/types";
import { unlock } from "@/lib/player";
import type { Track } from "@/lib/types";
import { going } from "./Crossing";
import { Idea } from "./Idea";
import { HANDOFF } from "./Studio";

/** The studio's half of the first screen. Pressing Build carries the idea over and starts straight away. */
export function StudioDoor({ presets, open }: { presets: { id: string; name: string; style: string; tag: string; speaks: string; still?: string | undefined }[]; open: boolean }) {
  const [idea, setIdea] = useState(""), [track, setTrack] = useState<Track>("hinglish"), router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  return (
    <div className="door">
      <h2>Cast a voice</h2>
      <p>{open ? "Describe anyone. They walk in, talk like it and tell you five stories." : "Four characters, five stories each. Pick one, then decide if you believe them."}</p>
      {open && <form ref={form} onSubmit={(e) => {
        e.preventDefault(); unlock();
        if (!idea.trim()) return document.getElementById("door-idea")?.focus();
        try { sessionStorage.setItem(HANDOFF, JSON.stringify({ idea: idea.trim(), track })); } catch { /* the studio page still opens */ }
        going("/studio"); router.push("/studio");
      }}>
        <Idea id="door-idea" label="Who do you want to hear?" value={idea} onChange={setIdea} onPick={(i, t) => { setIdea(i); setTrack(t); }} onEnter={() => form.current?.requestSubmit()}><button className="next">Call them in</button></Idea>
      </form>}
      <ul>{presets.map((p) => <li key={p.id}><Link href={`/studio?voice=${p.id}`} style={{ "--ink": bhaav(p.style).ink, "--on": bhaav(p.style).text } as React.CSSProperties}><strong>{p.tag}</strong><span>{p.name}, {p.speaks}</span>{p.still && <img src={p.still} alt="" width={300} height={372} />}</Link></li>)}</ul>
    </div>
  );
}
