import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BHAAV } from "./types";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The link preview: one big line on paper, over the seven inks. */
export async function preview(title: string, line: string) {
  const [medium, bold] = await Promise.all(["500", "700"].map((w) => readFile(join(process.cwd(), `assets/anek-latin-latin-${w}-normal.woff`))));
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
    { ...size, fonts: [{ name: "Anek", data: medium!, weight: 500 }, { name: "Anek", data: bold!, weight: 700 }] },
  );
}
