"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CLOTH, faceUrl, HAIR, SKIN, type Look, type Portrait } from "@/lib/look";
import { Mask } from "@/lib/mask";
import { brow, mouth, perform, wake, type Frame, type Puppet } from "@/lib/rig";
import { bhaav, type Bhaav } from "@/lib/types";

const INK = "#16181a", PAPER = "#fbfcfa";
const SHAPE = { round: [97, 80, 338], long: [87, 62, 356], square: [96, 88, 342] } as const;

function skull(face: Look["face"], jaw: number) {
  const [w, j, chin] = SHAPE[face], c = chin + jaw, L = 200 - w, R = 200 + w;
  return `M${L} 212C${L} 140 ${200 - w * 0.62} 104 200 104C${200 + w * 0.62} 104 ${R} 140 ${R} 212C${R} 252 ${200 + j + 9} 288 ${200 + j} ${306 + jaw * 0.55}C${200 + j - 16} ${c - 12} 232 ${c} 200 ${c}C168 ${c} ${200 - j + 16} ${c - 12} ${200 - j} ${306 + jaw * 0.55}C${200 - j - 9} 288 ${L} 252 ${L} 212Z`;
}
function whiskers(look: Look, jaw: number) {
  const [w, j, chin] = SHAPE[look.face], c = chin + jaw, L = 200 - w + 1, R = 200 + w - 1;
  if (look.beard === "full") return `M${L} 226C${L + 14} 262 ${200 - j + 18} 274 158 272Q200 262 242 272C${200 + j - 18} 274 ${R - 14} 262 ${R} 226C${R + 4} 290 ${200 + j + 4} ${c - 4} 240 ${c + 26}Q200 ${c + 44} 160 ${c + 26}C${200 - j - 4} ${c - 4} ${L - 4} 290 ${L} 226ZM158 ${288}Q152 ${312 + jaw} 176 ${318 + jaw}Q200 ${324 + jaw} 224 ${318 + jaw}Q248 ${312 + jaw} 242 288Q200 276 158 288Z`;
  if (look.beard === "goatee") return `M172 ${316 + jaw}Q200 ${308 + jaw} 228 ${316 + jaw}Q232 ${c + 6} 200 ${c + 24}Q168 ${c + 6} 172 ${316 + jaw}Z`;
  if (look.beard === "stubble") return `M${L + 3} 250C${L + 20} 284 ${200 - j + 26} 280 160 274Q200 264 240 274C${200 + j - 26} 280 ${R - 20} 284 ${R - 3} 250C${R} 290 ${200 + j} ${c - 14} 232 ${c - 3}Q200 ${c + 3} 168 ${c - 3}C${200 - j} ${c - 14} ${L} 290 ${L + 3} 250ZM160 290Q156 ${312 + jaw} 178 ${316 + jaw}Q200 ${320 + jaw} 222 ${316 + jaw}Q244 ${312 + jaw} 240 290Q200 280 160 290Z`;
  return "";
}
const LIP = { moustache: "M200 270C186 264 160 266 146 284C164 290 186 288 200 281C214 288 236 290 254 284C240 266 214 264 200 270Z", handlebar: "M200 268C184 260 156 264 140 284C130 294 116 288 116 272C108 296 126 312 146 302C164 292 186 290 200 281C214 290 236 292 254 302C274 312 292 296 284 272C284 288 270 294 260 284C244 264 216 260 200 268Z" } as const;

/** Hair is two pieces, one behind the head and one in front of it. */
function hair(look: Look): { back: string; front: string } {
  const w = SHAPE[look.face][0], L = 200 - w, R = 200 + w, cap = `M${L - 6} 216C${L - 14} 128 ${200 - w * 0.6} 82 200 82C${200 + w * 0.6} 82 ${R + 14} 128 ${R + 6} 216`;
  switch (look.hair) {
    case "bald": return { back: "", front: look.age === "old" ? `M${L - 5} 232C${L - 14} 204 ${L - 10} 186 ${L + 2} 176L${L + 9} 226ZM${R + 5} 232C${R + 14} 204 ${R + 10} 186 ${R - 2} 176L${R - 9} 226Z` : "" };
    case "short": return { back: "", front: `${cap}L${R - 8} 196C${R - 12} 168 ${R - 26} 152 246 146C206 142 160 152 ${L + 24} 158C${L + 12} 170 ${L + 10} 184 ${L + 8} 200Z` };
    case "spiky": return { back: "", front: `${cap}L${R - 8} 190L${R - 14} 150L232 162L222 140L198 160L184 136L164 160L148 144L${L + 16} 168L${L + 8} 198ZM${L + 6} 128L${L - 6} 90L${L + 34} 98L156 62L178 88L200 54L218 88L246 62L250 98L${R + 4} 90L${R - 6} 130Z` };
    case "curly": return { back: `M${L - 16} 210a30 30 0 0 1 2-56a34 34 0 0 1 32-52a40 40 0 0 1 58-26a42 42 0 0 1 60 6a36 36 0 0 1 48 34a32 32 0 0 1 18 50a28 28 0 0 1-4 46Z`, front: `M${L - 2} 204a18 18 0 0 1 4-34a20 20 0 0 1 24-26a22 22 0 0 1 36-14a24 24 0 0 1 40-2a22 22 0 0 1 36 10a20 20 0 0 1 26 26a18 18 0 0 1 8 38C${R - 10} 170 250 158 200 160C150 158 ${L + 12} 172 ${L - 2} 204Z` };
    case "wavy": return { back: `M${L - 16} 262C${L - 32} 150 ${200 - w * 0.7} 74 200 74C${200 + w * 0.7} 74 ${R + 32} 150 ${R + 16} 262C${R + 4} 274 ${R - 8} 262 ${R - 4} 240L${L + 4} 240C${L + 8} 262 ${L - 4} 274 ${L - 16} 262Z`, front: `${cap}L${R - 6} 204C${R - 10} 172 256 160 236 132C214 156 160 160 ${L + 20} 152C${L + 14} 176 ${L + 6} 184 ${L + 6} 206Z` };
    case "long": return { back: `M${L - 18} 400C${L - 40} 260 ${L - 30} 78 200 76C${R + 30} 78 ${R + 40} 260 ${R + 18} 400Z`, front: `${cap}L${R - 4} 226C${R - 8} 170 246 156 204 124C172 158 ${L + 14} 162 ${L + 4} 226Z` };
    case "bun": return { back: `M152 92a48 44 0 1 1 96 0a48 44 0 1 1-96 0Z`, front: `${cap}L${R - 6} 218C${R - 8} 168 244 146 200 122C156 146 ${L + 8} 168 ${L + 6} 218Z` };
    case "braid": return { back: `M${R - 14} 210C${R + 34} 240 ${R + 6} 268 ${R + 26} 296C${R + 44} 324 ${R + 8} 340 ${R + 22} 372L${R + 4} 402L${R - 18} 374C${R - 32} 344 ${R - 4} 326 ${R - 16} 300C${R - 28} 270 ${R - 6} 250 ${R - 30} 226Z`, front: `${cap}L${R - 6} 220C${R - 8} 166 240 148 200 120C160 148 ${L + 8} 166 ${L + 6} 220Z` };
  }
}

/** One face, however it was made. The drawing performs from the first second, and a painting takes its place when it's ready. */
export function Face({ portrait, ...rest }: { look: Look; portrait?: Portrait | undefined; feeling?: Bhaav; mode?: Puppet["mode"]; label: string; rings?: boolean; ground?: string }) {
  const [ready, setReady] = useState<string | null>(null), key = portrait?.rest;
  return (
    <div className="face" data-painted={Boolean(key && ready === key) || undefined}>
      {!(key && ready === key) && <Drawn {...rest} />}
      {portrait && <Painted key={key} portrait={portrait} {...rest} onReady={() => setReady(key!)} />}
    </div>
  );
}

const Rings = ({ ground }: { ground: string }) => <g className="rings" fill="none" style={{ stroke: ground }}>{[0, 1, 2].map((k) => <path key={k} data-p="ring" d="" strokeWidth={9 - k * 2.6} strokeLinejoin="round" />)}</g>;

/** Keeps a puppet on the shared clock while it's on screen. */
function usePuppet(svg: React.RefObject<SVGSVGElement | null>, feeling: Bhaav, mode: Puppet["mode"], how: Pick<Puppet, "jaw" | "draw"> | null) {
  const puppet = useRef<Puppet | null>(null);
  useEffect(() => {
    if (!how) return;
    const p: Puppet = { root: svg.current!, seen: false, feeling, mode, ...how };
    puppet.current = p;
    const eye = new IntersectionObserver(([e]) => { p.seen = e!.isIntersecting; if (p.seen) wake(); }, { rootMargin: "60px" });
    eye.observe(p.root);
    const stop = perform(p);
    return () => { eye.disconnect(); stop(); puppet.current = null; };
  }, [how]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (puppet.current) { puppet.current.feeling = feeling; puppet.current.mode = mode; wake(); } }, [feeling, mode, how]);
}

/** Two or more paintings of the same face, cut into a mouth, a pair of eyes and a head, and moved by the voice. */
function Painted({ portrait, feeling = "plain", mode = "still", label, rings = true, ground = "var(--ink)", onReady }: { portrait: Portrait; feeling?: Bhaav; mode?: Puppet["mode"]; label: string; rings?: boolean; ground?: string; onReady: () => void }) {
  const svg = useRef<SVGSVGElement>(null), canvas = useRef<HTMLCanvasElement>(null), [mask, setMask] = useState<Mask | null>(null);
  useEffect(() => {
    let live = true;
    void Mask.open(faceUrl(portrait.rest), faceUrl(portrait.talk)).then((m) => { if (live) { setMask(m); onReady(); } }).catch(() => {}); // the drawing stays
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const extra = portrait[feeling];
  useEffect(() => { if (mask) void mask.wear(feeling, extra && faceUrl(extra)); }, [mask, feeling, extra]);
  // Every other feeling is fetched while nothing is happening, so a change of scene never waits.
  useEffect(() => { if (mask) for (const [f, k] of Object.entries(portrait)) if (f !== "rest" && f !== "talk" && k) void mask.learn(f, faceUrl(k)); }, [mask, portrait]);
  usePuppet(svg, feeling, mode, useMemo(() => (mask ? { draw: (f: Frame) => mask.draw(canvas.current, f) } : null), [mask]));
  return (
    <div className="painted" hidden={!mask} style={{ "--ink": bhaav(feeling).ink } as React.CSSProperties}>
      <svg ref={svg} viewBox="0 0 400 480" aria-hidden="true">{rings && <Rings ground={ground} />}</svg>
      <canvas ref={canvas} width={mask?.w ?? 1} height={mask?.h ?? 1} role="img" aria-label={label} />
    </div>
  );
}

/** A character who listens to their own voice. The jaw, lips, eyes and brows follow the sound, and the pose follows the feeling. */
function Drawn({ look, feeling = "plain", mode = "still", label, rings = true, ground = "var(--ink)" }: {
  look: Look; feeling?: Bhaav; mode?: Puppet["mode"]; label: string; rings?: boolean; ground?: string;
}) {
  const svg = useRef<SVGSVGElement>(null), id = useId().replace(/[^a-z0-9]/gi, "");
  usePuppet(svg, feeling, mode, useMemo(() => ({ jaw: (jaw: number) => ({ head: skull(look.face, jaw), beard: whiskers(look, jaw) }) }), [look]));

  const [skin, shade] = SKIN[look.skin], [dark, light] = HAIR[look.hairColor], [cloth, fold] = CLOTH[look.color], h = hair(look), [w] = SHAPE[look.face], m = mouth(0, 1, -2), old = look.age === "old";
  const covered = look.headwear === "turban" || look.headwear === "cap" || look.headwear === "topi" || look.headwear === "gamcha";
  const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg ref={svg} className="drawn" viewBox="0 0 400 480" role="img" aria-label={label} data-feeling={feeling} style={{ "--ink": bhaav(feeling).ink } as React.CSSProperties}>
      <defs>
        <clipPath id={`h${id}`}><path data-p="skull" d={skull(look.face, 0)} /></clipPath>
        <clipPath id={`m${id}`}><path data-p="lips" d={m.lips} /></clipPath>
        <clipPath id={`l${id}`}><path d="M126 224Q152 198 182 226Q154 246 126 224Z" /></clipPath>
        <clipPath id={`r${id}`}><path d="M274 224Q248 198 218 226Q246 246 274 224Z" /></clipPath>
      </defs>
      {rings && <Rings ground={ground} />}

      <g data-p="body">
        <path d="M44 490C46 420 92 396 152 386L200 420L248 386C308 396 354 420 356 490Z" fill={cloth} {...line} />
        <path d="M262 392C308 400 350 424 353 487L300 487C300 440 286 412 262 392Z" fill={fold} />
        {look.clothes === "kurta" && <path d="M176 402L200 428L224 402M200 428V490M200 446h.1M200 466h.1" fill="none" {...line} />}
        {look.clothes === "shirt" && <><path d="M150 386L200 430L170 452L134 398ZM250 386L200 430L230 452L266 398Z" fill={cloth} {...line} /><path d="M200 432V490" {...line} /></>}
        {look.clothes === "tracksuit" && <><path d="M150 388Q152 372 168 370L200 410L232 370Q248 372 250 388L200 426Z" fill={fold} {...line} /><path d="M200 424V490" stroke={PAPER} strokeWidth="7" /><path d="M76 430L62 490M94 418L82 490" stroke={PAPER} strokeWidth="8" /></>}
        {look.clothes === "saree" && <><path d="M96 402C160 420 250 430 356 480V490H140C120 456 104 430 96 402Z" fill={fold} {...line} /><path d="M108 402C176 420 262 434 350 474" fill="none" stroke="#ffd23a" strokeWidth="9" /></>}
        {look.clothes === "uniform" && <><path d="M150 386L200 430L172 450L136 398ZM250 386L200 430L228 450L264 398Z" fill={cloth} {...line} /><path d="M74 414L128 402L134 420L78 434ZM326 414L272 402L266 420L322 434Z" fill="#ffd23a" {...line} strokeWidth={5} /><path d="M200 432V490" {...line} /></>}
        {look.clothes === "vest" && <><path d="M44 490C46 432 84 402 140 390L176 490Z" fill={PAPER} {...line} /><path d="M356 490C354 432 316 402 260 390L224 490Z" fill={PAPER} {...line} /></>}
        {look.clothes === "shawl" && <><path d="M40 490C46 416 100 392 150 384C170 420 236 440 262 490Z" fill={fold} {...line} /><path d="M66 436C110 428 180 456 200 490M54 462C96 456 140 474 152 490" fill="none" stroke="#ffd23a" strokeWidth="6" /></>}
        {look.clothes === "jacket" && <path d="M150 388L186 490H214L250 388L276 398L236 490H164L124 398Z" fill={fold} {...line} />}
        <path d="M156 330H244V392Q200 428 156 392Z" fill={shade} {...line} />
        {look.extra === "garland" && <path d="M138 392Q200 500 262 392" fill="none" stroke="#f08c00" strokeWidth="20" strokeDasharray="1 17" strokeLinecap="round" />}
        {look.extra === "whistle" && <><path d="M156 392Q196 470 206 444" fill="none" stroke={INK} strokeWidth="5" /><path d="M196 442h34v18h-14a14 14 0 1 1-20-6Z" fill="#ffd23a" {...line} strokeWidth={5} /></>}
      </g>

      <g data-p="head">
        <path d={h.back} fill={dark} {...line} />
        {look.headwear === "dupatta" && <path d={`M${200 - w - 34} 420C${200 - w - 62} 240 ${200 - w - 34} 60 200 58C${200 + w + 34} 60 ${200 + w + 62} 240 ${200 + w + 34} 420Z`} fill={fold} {...line} />}
        <g fill={skin} {...line}><path d={`M${204 - w} 212C${178 - w} 196 ${174 - w} 256 ${208 - w} 262Z`} /><path d={`M${196 + w} 212C${222 + w} 196 ${226 + w} 256 ${192 + w} 262Z`} fill={shade} /></g>
        {look.extra === "earrings" && <g fill="#ffd23a" {...line} strokeWidth={4}><circle cx={194 - w} cy="276" r="11" /><circle cx={206 + w} cy="276" r="11" /></g>}
        <path data-p="skull" d={skull(look.face, 0)} fill={shade} />
        <g clipPath={`url(#h${id})`}>
          <path d={`M60 80H236C272 130 280 210 258 274C246 312 220 352 196 380H60Z`} fill={skin} />
          <path className="fx-blush" d="M112 262a24 13 0 1 0 48 0a24 13 0 1 0-48 0M240 262a24 13 0 1 0 48 0a24 13 0 1 0-48 0" fill="#d43a08" opacity=".32" />
          {old && <path d="M128 252Q140 262 158 258M272 252Q260 262 242 258M146 290Q138 304 142 320M254 290Q262 304 258 320M168 156Q200 148 232 156" fill="none" stroke={shade} strokeWidth="5" strokeLinecap="round" />}
        </g>
        <path data-p="beard" d={whiskers(look, 0)} fill={dark} fillRule="evenodd" opacity={look.beard === "stubble" ? 0.42 : 1} />
        <path data-p="skull" d={skull(look.face, 0)} fill="none" {...line} strokeWidth={7} />

        <path d="M206 218Q222 256 214 266Q202 276 186 266" fill="none" {...line} />
        {look.extra === "nose ring" && <circle cx="184" cy="272" r="9" fill="none" stroke="#ffd23a" strokeWidth="5" />}
        {(["l", "r"] as const).map((side) => { const cx = side === "l" ? 154 : 246; return (
          <g key={side}>
            <g clipPath={`url(#${side}${id})`}>
              <rect x={cx - 40} y="190" width="80" height="60" fill={PAPER} />
              <g data-p={`eye-${side}`} style={{ transformOrigin: `${cx}px 222px`, transformBox: "view-box" }}><circle cx={cx} cy="222" r="12.5" fill={INK} /><circle cx={cx - 4} cy="217" r="4" fill={PAPER} /></g>
              <g data-p={`low-${side}`}><rect x={cx - 40} y="240" width="80" height="30" fill={skin} /></g>
              <g data-p={`lid-${side}`} transform="translate(0 -25)"><rect x={cx - 40} y="180" width="80" height="58" fill={shade} /><path d={`M${cx - 40} 238H${cx + 40}`} {...line} strokeWidth={8} /></g>
            </g>
            <path d={side === "l" ? "M124 226Q152 194 184 227" : "M276 226Q248 194 216 227"} fill="none" {...line} strokeWidth={8} />
            <path d={side === "l" ? "M136 236Q156 246 176 234" : "M264 236Q244 246 224 234"} fill="none" {...line} strokeWidth={3} />
          </g>); })}
        <path data-p="brow-l" d={brow(-1, 0, 0)} fill={old ? light : dark} {...line} strokeWidth={3} /><path data-p="brow-r" d={brow(1, 0, 0)} fill={old ? light : dark} {...line} strokeWidth={3} />
        {look.extra === "bindi" && <circle cx="200" cy="172" r="8" fill="#c23410" />}

        <path data-p="lips" d={m.lips} fill="#3a0f0a" />
        <g clipPath={`url(#m${id})`}><ellipse data-p="tongue" cx="200" cy="304" rx="24" ry="13" fill="#d43a08" /><path data-p="teeth" d={m.teeth} fill={PAPER} /></g>
        <path data-p="lips" d={m.lips} fill="none" {...line} strokeWidth={6} />
        {(look.beard === "moustache" || look.beard === "handlebar") && <path data-p="stash" d={LIP[look.beard]} fill={dark} {...line} strokeWidth={4} />}

        {!covered && <><path d={h.front} fill={dark} {...line} /><path d="M150 112Q176 96 206 98" fill="none" stroke={light} strokeWidth="9" strokeLinecap="round" opacity={look.hair === "bald" ? 0 : 1} /></>}
        {covered && look.hair !== "bald" && <path d={`M${194 - w} 222L${200 - w} 166L${214 - w} 168L${208 - w} 214ZM${206 + w} 222L${200 + w} 166L${186 + w} 168L${192 + w} 214Z`} fill={dark} />}
        {look.headwear === "turban" && <><path d={`M${188 - w} 178C${166 - w} 92 132 38 206 36C280 34 ${236 + w} 92 ${212 + w} 178Q200 122 ${188 - w} 178Z`} fill={cloth} {...line} /><path d={`M${188 - w} 176C140 158 236 92 262 52M${182 - w} 146C130 134 196 84 212 40M${212 + w} 176C262 160 236 132 200 122`} fill="none" {...line} strokeWidth={5} /><path d="M256 50C290 20 330 36 318 66C300 58 284 62 268 76Z" fill={fold} {...line} /></>}
        {look.headwear === "topi" && <><path d={`M${196 - w} 158L${212 - w} 92Q200 66 ${188 + w} 92L${204 + w} 158Q200 128 ${196 - w} 158Z`} fill={PAPER} {...line} /><path d={`M${212 - w} 96Q200 122 ${188 + w} 96`} fill="none" {...line} strokeWidth={4} /></>}
        {look.headwear === "cap" && <><path d={`M${196 - w} 168C${190 - w} 96 150 70 200 70C250 70 ${210 + w} 96 ${204 + w} 168Q200 138 ${196 - w} 168Z`} fill={cloth} {...line} /><path d={`M${204 - w} 166Q200 130 ${196 + w} 166Q200 194 ${204 - w} 166Z`} fill={fold} {...line} /></>}
        {look.headwear === "gamcha" && <><path d={`M${188 - w} 176C${176 - w} 100 146 66 200 66C254 66 ${224 + w} 100 ${212 + w} 176Q200 128 ${188 - w} 176Z`} fill={cloth} {...line} /><path d={`M${194 - w} 146Q200 96 ${206 + w} 146M${206 - w} 112Q200 78 ${194 + w} 112M160 74L142 140M200 66V130M240 74L258 140`} fill="none" stroke={PAPER} strokeWidth="6" /><path d={`M${206 + w} 160L${244 + w} 186L${226 + w} 206L${200 + w} 184Z`} fill={fold} {...line} /></>}
        {look.headwear === "dupatta" && <path d={`M${184 - w} 250C${166 - w} 120 146 58 200 58C254 58 ${234 + w} 120 ${216 + w} 250C${214 + w} 160 248 104 200 100C152 104 ${186 - w} 160 ${184 - w} 250Z`} fill={cloth} {...line} />}

        {look.glasses === "round" && <g fill="none" {...line}><circle cx="154" cy="224" r="33" /><circle cx="246" cy="224" r="33" /><path d={`M187 220Q200 212 213 220M121 220L${200 - w} 212M279 220L${200 + w} 212`} /></g>}
        {look.glasses === "square" && <g fill="none" {...line} strokeWidth={8}><path d="M118 204H188V244Q152 256 122 244ZM212 204H282L278 244Q248 256 212 244ZM188 214H212" /></g>}
        {look.glasses === "shades" && <g fill={INK} {...line}><path d={`M114 204H190V232Q186 254 154 254Q122 254 118 232ZM210 204H286L282 232Q278 254 246 254Q214 254 210 232ZM190 212H210`} /><path d="M132 214L150 214M228 214L246 214" stroke={PAPER} strokeWidth="6" /></g>}
        {look.extra === "headphones" && <><path d={`M${188 - w} 214C${176 - w} 40 ${224 + w} 40 ${212 + w} 214`} fill="none" stroke={INK} strokeWidth="24" /><path d={`M${188 - w} 206C${180 - w} 50 ${220 + w} 50 ${212 + w} 206`} fill="none" stroke="#ffd23a" strokeWidth="10" /><g fill="#ffd23a" {...line}><rect x={168 - w} y="194" width="38" height="78" rx="17" /><rect x={194 + w} y="194" width="38" height="78" rx="17" /></g></>}

        <path className="fx-vein" d="M254 126q14-3 12-17M286 122q-13-1-10-15M258 152q12 1 10 14M288 146q-12 3-9 16" fill="none" stroke="#d43a08" strokeWidth="8" strokeLinecap="round" />
        <path className="fx-tear" d="M136 246q-13 22 0 27q14-5 0-27Z" fill="#8fb4e6" {...line} strokeWidth={4} />
        <path className="fx-sweat" d={`M${196 + w} 158q-14 24 0 30q15-6 0-30ZM${182 + w} 122q-10 17 0 21q11-4 0-21Z`} fill="#8fb4e6" {...line} strokeWidth={4} />
        <path className="fx-puzzle" d="M286 88q2-26 24-22t10 28q-14 8-14 24M306 136h.1" fill="none" {...line} strokeWidth={9} />
      </g>
      {look.extra === "mic" && <g data-p="mic"><path d="M262 412L286 366" stroke={INK} strokeWidth="22" strokeLinecap="round" /><circle cx="292" cy="352" r="25" fill="#8d9490" {...line} /><path d="M274 344L310 360M282 332L302 372" stroke={INK} strokeWidth="4" /></g>}
    </svg>
  );
}
