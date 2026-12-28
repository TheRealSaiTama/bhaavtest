import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Crossing } from "@/components/Crossing";
import { Mark } from "@/components/Mark";
import { Nav } from "@/components/Nav";
import { Shutter } from "@/components/Shutter";
import { BENCHES } from "@/lib/bench";
import "@fontsource-variable/anek-devanagari/standard.css";
import "@fontsource-variable/anek-bangla/standard.css";
import "@fontsource-variable/anek-gujarati/standard.css";
import "@fontsource-variable/anek-gurmukhi/standard.css";
import "@fontsource-variable/anek-kannada/standard.css";
import "@fontsource-variable/anek-malayalam/standard.css";
import "@fontsource-variable/anek-odia/standard.css";
import "@fontsource-variable/anek-tamil/standard.css";
import "@fontsource-variable/anek-telugu/standard.css";
import "./globals.css";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? `https://${site}` : "http://localhost:3000"),
  title: { default: "BhaavTest: did humans hear it?", template: "%s, BhaavTest" },
  description: "An AI voice is told to act a feeling. You say what you heard.",
};

export const viewport: Viewport = { themeColor: "#fbfcfa", colorScheme: "light", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#content">Skip to content</a>
        <header className="top">
          <Link href="/" className="brand"><Mark size={26} /> BhaavTest</Link>
          <Nav />
        </header>
        <main id="content" tabIndex={-1}>{children}</main>
        <Shutter roll={BENCHES.flatMap((b) => b.judges).map(({ name, town, ink }) => ({ name, town, ink }))} />
        <Crossing />
        <footer className="foot">
          <p className="brand"><Mark size={26} /> BhaavTest</p>
          <p>Built by Team SaiTama for the Sarvam Year-End Hackathon 2026. Every voice and portrait is AI-generated unless it&apos;s marked as human. <a href="https://github.com/TheRealSaiTama/bhaavtest">See the code</a></p>
        </footer>
      </body>
    </html>
  );
}
