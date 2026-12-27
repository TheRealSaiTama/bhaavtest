"use client";

import { useEffect, useRef, useState } from "react";
import { verdictPoster, type PosterFacts } from "@/lib/verdictPoster";
import { ShareRow } from "./Share";

/** Draws the poster in the browser, shows it, and hands it over. Nothing is uploaded. */
export function PosterMaker({ facts, className = "plain-button" }: { facts: PosterFacts; className?: string }) {
  const [made, setMade] = useState<{ url: string; file: File } | null>(null), [state, setState] = useState<"" | "busy" | "failed">(""), dialog = useRef<HTMLDialogElement>(null);
  const link = made?.url;
  useEffect(() => () => { if (link) URL.revokeObjectURL(link); }, [link]);
  const text = `${facts.roast.judge} on ${facts.name}: \u201c${facts.roast.en}\u201d Do you believe the voice?`;
  async function make() {
    setState("busy");
    try {
      const blob = await verdictPoster(facts, document.querySelector<SVGSVGElement>(".stage-face svg, .lab-face svg"));
      setMade({ url: URL.createObjectURL(blob), file: new File([blob], `bhaavtest-${facts.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`, { type: "image/png" }) });
      setState(""); dialog.current?.showModal();
    } catch { setState("failed"); }
  }
  const [can, setCan] = useState(false);
  useEffect(() => { try { setCan(Boolean(made && navigator.canShare?.({ files: [made.file] }))); } catch { setCan(false); } }, [made]);
  const share = () => navigator.share({ files: [made!.file], text: `${text} ${new URL(facts.path, location.origin).href}` }).catch(() => {});
  return (
    <>
      <button className={className} onClick={make} disabled={state === "busy"}>{state === "busy" ? "Drawing the poster" : state === "failed" ? "Try the poster again" : "Make the poster"}</button>
      <dialog ref={dialog} className="poster" aria-label={`${facts.name}'s verdict poster`} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        {made && <div className="poster-in">
          <img src={made.url} width={1080} height={1350} alt={`${facts.name}. ${facts.roast.judge} said: ${facts.roast.en}. AI judges gave ${facts.ai.total} of 100.`} />
          <div className="poster-do">
            <h2>Send it to someone with ears</h2>
            <p>{facts.path === "/" ? "Publish this voice first if you want strangers to judge it. Until then the link opens the homepage." : facts.ears.sold === null ? `The human side opens at ${facts.ears.needed} listeners. It has ${facts.ears.listeners}.` : "The human score is in. More ears make it better."}</p>
            <div className="row">{can && <button className="next" onClick={() => void share()}>Share the picture</button>}<a className={can ? "plain-button" : "next"} href={made.url} download={made.file.name}>Download</a></div>
            <p className="note">X and WhatsApp buttons send the words and the link. Attach the picture yourself.</p>
            <div className="row"><ShareRow path={facts.path} text={text} /></div>
            <button className="quiet-link" onClick={() => dialog.current?.close()}>Close</button>
          </div>
        </div>}
      </dialog>
    </>
  );
}
