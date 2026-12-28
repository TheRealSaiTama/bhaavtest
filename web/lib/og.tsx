import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { PerFeeling, Result } from "./friends";
import { BHAAV, bhaav } from "./types";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const faces = async () => { const [medium, bold] = await Promise.all(["500", "700"].map((w) => readFile(join(process.cwd(), `assets/anek-latin-latin-${w}-normal.woff`)))); return [{ name: "Anek", data: medium!, weight: 500 as const }, { name: "Anek", data: bold!, weight: 700 as const }]; };

/** The link preview: one big line on paper, over the seven inks. */
export async function preview(title: string, line: string) {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#fbfcfa", fontFamily: "Anek", color: "#16181a" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 64px" }}>
        <div style={{ fontSize: title.length > 22 ? 118 : 148, fontWeight: 700, lineHeight: 0.92, letterSpacing: -5, maxWidth: 900 }}>{title}</div>
        <div style={{ marginTop: 34, fontSize: 42, fontWeight: 500 }}>{line}</div>
      </div>
      <div style={{ display: "flex", height: 118 }}>
        {BHAAV.map((b) => <div key={b.id} style={{ flex: 1, display: "flex", alignItems: "flex-end", padding: "0 0 12px 16px", background: b.ink, color: b.text, fontSize: 28, fontWeight: 700 }}>{b.en}</div>)}
      </div>
    </div>,
    { ...size, fonts: await faces() },
  );
}

/** The preview of a finished ear test. It's read at thumbnail size, so there's one number and two feelings. */
export async function resultPreview(r: Result) {
  const slab = (title: string, f: PerFeeling | null, none: string) => { const b = f && bhaav(f.feeling); return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "10px 0 0 60px", background: b?.ink ?? "#eef0ed", color: b?.text ?? "#16181a" }}>
      <div style={{ fontSize: 30, fontWeight: 500 }}>{title}</div>
      <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -2, lineHeight: 0.95 }}>{b?.en ?? none}</div>
    </div>); };
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffd23a", fontFamily: "Anek", color: "#16181a" }}>
      <div style={{ flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 60px 0" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 46, fontWeight: 700 }}>I heard</div>
          <div style={{ fontSize: 210, fontWeight: 700, letterSpacing: -9, lineHeight: 0.86 }}>{`${r.right} of 12`}</div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {r.feelings.map((f) => <div key={f.feeling} style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 8, height: 128 }}>
            {f.marks.map((m, i) => <div key={i} style={{ width: 50, height: 58, background: m.right ? bhaav(f.feeling).ink : "#fbfcfa", border: `5px solid ${bhaav(f.feeling).ink}` }} />)}
          </div>)}
        </div>
      </div>
      <div style={{ display: "flex", height: 176 }}>{slab("Best ear", r.best, "None yet")}{slab("Blind spot", r.worst, "None")}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 100, padding: "8px 60px 0", background: "#16181a", color: "#fbfcfa" }}>
        <div style={{ fontSize: 40, fontWeight: 700 }}>{`15 AI judges averaged ${r.mean}. Can you beat me?`}</div>
        <div style={{ fontSize: 32, fontWeight: 500, color: "#ffd23a" }}>BhaavTest</div>
      </div>
    </div>,
    { ...size, fonts: await faces() },
  );
}
