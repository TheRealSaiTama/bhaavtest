"""Bring in the human recordings made on the website's recording page.

    python bench/human.py                 download new recordings and update the website
    python bench/human.py --remove K7QD   delete one person's recordings everywhere here

People are only ever a random code. The original files stay in human/raw, which
git ignores. Only levelled clips are published.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

from export import export, report
from lines import ROOT

BUCKET = "recordings"
CODE = re.compile(r"[A-Z0-9]{4}")


class Storage:
    """The small part of Supabase Storage this needs."""

    def __init__(self, url: str, key: str, transport: httpx.BaseTransport | None = None):
        self.http = httpx.Client(base_url=f"{url.rstrip('/')}/storage/v1/", timeout=60, transport=transport,
                                 headers={"apikey": key, "Authorization": f"Bearer {key}"})

    def _list(self, prefix: str) -> list[str]:
        r = self.http.post(f"object/list/{BUCKET}", json={"prefix": prefix, "limit": 1000})
        r.raise_for_status()
        return [f["name"] for f in r.json()]

    def files(self) -> list[str]:
        return [f"{who}/{name}" for who in self._list("") if CODE.fullmatch(who)
                for name in self._list(who) if re.fullmatch(r"[a-z0-9-]+\.wav", name)]

    def get(self, path: str) -> bytes:
        r = self.http.get(f"object/{BUCKET}/{path}")
        r.raise_for_status()
        return r.content

    def remove(self, paths: list[str]) -> None:
        self.http.request("DELETE", f"object/{BUCKET}", json={"prefixes": paths}).raise_for_status()


def sync(storage: Storage, raw: Path) -> int:
    new = 0
    for path in storage.files():
        file = raw / path
        if not file.exists():
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(storage.get(path))
            new += 1
    return new


def remove(code: str, storage: Storage | None, root: Path) -> int:
    """Delete one person's originals and their published clips."""
    raw, web = root / "human" / "raw", root / "web"
    if (web / "data" / "manifest.json").exists():
        for c in json.loads((web / "data" / "manifest.json").read_text(encoding="utf-8"))["clips"]:
            if c["model"] == "human" and c["voice"] == code:
                (web / "public" / c["audio"]).unlink(missing_ok=True)
    paths = [p for p in storage.files() if p.startswith(f"{code}/")] if storage else []
    if paths:
        storage.remove(paths)
    local = list((raw / code).glob("*.wav"))
    for f in local:
        f.unlink()
    return max(len(paths), len(local))


def main() -> int:
    p = argparse.ArgumentParser(description="Bring in human recordings.")
    p.add_argument("--remove", metavar="CODE", help="delete the recordings of the person with this 4-character code")
    a = p.parse_args()
    load_dotenv(ROOT / ".env")
    load_dotenv(ROOT / "web" / ".env.local")
    url, key = os.environ.get("SUPABASE_URL", "").strip(), os.environ.get("SUPABASE_SERVICE_KEY", "").strip()
    storage = Storage(url, key) if url and key else None
    if a.remove:
        code = a.remove.strip().upper()
        if not CODE.fullmatch(code):
            p.error("a code is 4 letters or digits")
        print(f"Removed {remove(code, storage, ROOT)} recordings from {code}.")
    elif storage:
        new = sync(storage, ROOT / "human" / "raw")
        print(f"{new} new recordings.")
    else:
        print("Supabase isn't set in web/.env.local, so only recordings already in human/raw are used.")
    report(export())
    return 0


if __name__ == "__main__":
    sys.exit(main())
