"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav() {
  const at = usePathname();
  return (
    <nav aria-label="Main">
      <Link href="/studio" aria-current={at === "/studio" ? "page" : undefined}>Cast</Link>
      <Link href="/results" aria-current={at === "/results" ? "page" : undefined}>Results</Link>
      <Link href="/report" aria-current={at === "/report" ? "page" : undefined}>Report</Link>
      <Link href="/lab" aria-current={at === "/lab" ? "page" : undefined}><span className="wide">Crash </span>lab</Link>
      <a className="code" href="https://github.com/TheRealSaiTama/bhaavtest">Code</a>
    </nav>
  );
}
