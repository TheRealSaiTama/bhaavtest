"use client";

import { useEffect, useRef, useState } from "react";
import { bhaavName } from "@/lib/types";

interface Line { id: string; text: string; delivery: string }

const HOW: Record<string, string> = {
  plain: "Say it normally, with no feeling",
  happy: "Say it like you just got great news",
  sad: "Say it like you've lost something",
  angry: "Say it like you've had enough",
  fear: "Say it like something is wrong",
  confused: "Say it like it makes no sense",
  whisper: "Whisper it, so the next room can't hear",
};

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function Recorder({ lines, accessKey }: { lines: Line[]; accessKey: string }) {
  const [agreed, setAgreed] = useState(false);
  const [code, setCode] = useState("");
  const [at, setAt] = useState(0);
  const [state, setState] = useState<"ready" | "recording" | "review" | "sending">("ready");
  const [problem, setProblem] = useState("");
  const [url, setUrl] = useState("");
  const wav = useRef<Blob | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const tape = useRef<MediaRecorder | null>(null);

  useEffect(() => () => mic.current?.getTracks().forEach((t) => t.stop()), []);

  async function begin() {
    try {
      // The phone's clean-up would flatten exactly the loudness changes we want to measure.
      mic.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      setCode(Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join(""));
      setProblem("");
    } catch {
      setProblem("The microphone is blocked. Allow it for this site in your browser settings, then press the button again.");
    }
  }

  function record() {
    const parts: Blob[] = [];
    const r = new MediaRecorder(mic.current!);
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = async () => {
      try {
        const ctx = new AudioContext();
        const audio = await ctx.decodeAudioData(await new Blob(parts, { type: r.mimeType }).arrayBuffer());
        void ctx.close();
        wav.current = toWav(audio);
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(wav.current!); });
        setState("review");
      } catch {
        setProblem("That recording came out empty. Try again.");
        setState("ready");
      }
    };
    tape.current = r;
    r.start();
    setProblem("");
    setState("recording");
    setTimeout(() => { if (r.state === "recording") r.stop(); }, 12_000);
  }

  async function send() {
    setState("sending");
    try {
      const r = await fetch(`/api/record?speaker=${code}&line=${lines[at]!.id}`, { method: "POST", headers: { "x-record-key": accessKey }, body: wav.current });
      if (!r.ok) throw new Error(((await r.json()) as { error?: string }).error);
      setAt(at + 1);
      setState("ready");
      setProblem("");
    } catch (e) {
      setProblem((e instanceof Error && e.message) || "The recording didn't upload. Try again.");
      setState("review");
    }
  }

  if (!code) {
    return (
      <section className="page">
        <h1>Lend us your voice</h1>
        <p className="lead">You&apos;ll read {lines.length} short lines, each with a feeling. Find a quiet room and hold the phone a hand&apos;s width away.</p>
        <label className="agree">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>I&apos;m 18 or older. I agree that my recordings can be published on the BhaavTest website and in its public code, labelled only as &ldquo;a human voice&rdquo;, and compared with AI voices. I can ask Team SaiTama to remove them later.</span>
        </label>
        <button className="next" disabled={!agreed} onClick={begin}>Turn on the microphone</button>
        {problem && <p role="alert">{problem}</p>}
      </section>
    );
  }

  const line = lines[at];
  if (!line) {
    return (
      <section className="page">
        <h1>All {lines.length} lines are in</h1>
        <p className="lead">Thank you. Your code is <strong>{code}</strong>. Keep it, because it&apos;s how we find your recordings if you ever want them removed.</p>
      </section>
    );
  }
  return (
    <section className="page">
      <div className="turn-head">
        <h1>{bhaavName(line.delivery)}</h1>
        <p className="count">{at + 1} of {lines.length}</p>
      </div>
      <p className="lead">{HOW[line.delivery]}</p>
      <p className="line" lang="hi">{line.text}</p>
      {state === "review" || state === "sending" ? (
        <>
          <audio controls src={url} />
          <div className="row">
            <button className="next" disabled={state === "sending"} onClick={send}>{state === "sending" ? "Saving" : "Keep it"}</button>
            <button className="plain-button" disabled={state === "sending"} onClick={() => setState("ready")}>Record it again</button>
          </div>
        </>
      ) : state === "recording" ? (
        <button className="next live" onClick={() => tape.current?.stop()}>Stop recording</button>
      ) : (
        <button className="next" onClick={record}>Record</button>
      )}
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}

/** 16-bit mono WAV, which the levelling script can read on any computer. */
function toWav(audio: AudioBuffer): Blob {
  const data = audio.getChannelData(0), view = new DataView(new ArrayBuffer(44 + data.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + data.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, audio.sampleRate, true); view.setUint32(28, audio.sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, data.length * 2, true);
  data.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));
  return new Blob([view], { type: "audio/wav" });
}
