"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav() {
  const at = usePathname();
  return (
    <nav aria-label="Main">
      <Link href="/lab" aria-current={at === "/lab" ? "page" : undefined}>Crash lab</Link>
      <a href="https://github.com/TheRealSaiTama/bhaavtest">Code</a>
    </nav>
  );
}
