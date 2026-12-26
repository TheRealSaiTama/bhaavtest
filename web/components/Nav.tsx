"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav() {
  const at = usePathname();
  return (
    <nav aria-label="Main">
      <Link href="/studio" aria-current={at === "/studio" ? "page" : undefined}>Studio</Link>
      <Link href="/results" aria-current={at === "/results" ? "page" : undefined}>Results</Link>
      <Link href="/lab" aria-current={at === "/lab" ? "page" : undefined}>Crash lab</Link>
      <a className="code" href="https://github.com/TheRealSaiTama/bhaavtest">Code</a>
    </nav>
  );
}
