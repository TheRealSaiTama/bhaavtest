"""Ask Saaras to write down every clip, and check that no word was lost or changed.

    python bench/listen.py         show how many clips still need checking, call nothing
    python bench/listen.py --go    check them

This only tests the words. Whether the feeling came across is for people to say.
If the two texts differ, Prism decides whether they are the same words spelled differently,
because Saaras may write "message" as "मैसेज". Results go to web/data/heard.json.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from dotenv import load_dotenv

from lines import ROOT
from sarvam import Sarvam, SarvamError

WORKERS = 4
SAME = ("Text A is what a speaker was asked to say. Text B is what a listener wrote down. "
        "Ignoring spelling, punctuation, spacing, script (English words may be written in an Indian script, and Hindi words in "
        "Roman letters) and numbers written as digits or words, does text B contain exactly the same spoken words as text A, "
        "with none missing, added or changed?")


def plain(text: str) -> str:
    """Only the letters, so punctuation and spacing can't fail a clip."""
    text = unicodedata.normalize("NFKD", text).lower().replace("\u093c", "")  # the dot under क़ is often left out
    return "".join(ch for ch in text if unicodedata.category(ch)[0] in "LMN")


def check(api: Sarvam, clip: dict, audio: bytes) -> dict:
    heard = api.hear(audio, lang=clip["lang"])
    out = {"heard": heard, "same": plain(heard) == plain(clip["words"]), "by": "text"}
    if heard and not out["same"]:
        sure = api.judge(f"Text A: {clip['words']}\nText B: {heard}", SAME)
        out.update(same=sure >= 0.5, by="Prism", sure=round(sure, 2))
    return out


def stamp(audio: bytes, words: str) -> str:
    """Changes when the audio or the words do, so old results are never reused by mistake."""
    return hashlib.sha256(audio + words.encode()).hexdigest()[:12]


def main(argv: list[str] | None = None, api: Sarvam | None = None, root: Path = ROOT) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    load_dotenv(root / ".env")
    p = argparse.ArgumentParser(description="Check every clip's words with Saaras.")
    p.add_argument("--go", action="store_true", help="call Sarvam")
    a = p.parse_args(argv)

    data, public = root / "web" / "data", root / "web" / "public"
    clips = [c for c in json.loads((data / "manifest.json").read_text(encoding="utf-8"))["clips"] if not c["silent"]]
    file = data / "heard.json"
    old = json.loads(file.read_text(encoding="utf-8")) if file.exists() else {}
    keys = {c["id"]: c["audio"].split("/")[-1].removesuffix(".mp3") for c in clips}
    audio = {c["id"]: (public / c["audio"]).read_bytes() for c in clips}
    marks = {i: stamp(b, next(c["words"] for c in clips if c["id"] == i)) for i, b in audio.items()}
    done = {keys[i]: old[keys[i]] for i in keys if old.get(keys[i], {}).get("of") == marks[i]}
    todo = [c for c in clips if keys[c["id"]] not in done]
    print(f"{len(clips)} clips, {len(done)} checked, {len(todo)} to check ({sum(c['duration'] for c in todo) / 60:.1f} minutes of audio)")
    if not a.go:
        print("Nothing was called. Add --go to check them.")
        return 0

    failed = 0
    try:
        api = api or Sarvam()
    except SarvamError as e:
        print(e)
        return 1

    def one(c):
        try:
            return c, {**check(api, c, audio[c["id"]]), "of": marks[c["id"]]}
        except SarvamError as e:
            return c, e

    def save():
        file.write_text(json.dumps(dict(sorted(done.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")

    with ThreadPoolExecutor(WORKERS) as pool:
        for n, (c, r) in enumerate(pool.map(one, todo), 1):
            if isinstance(r, SarvamError):
                failed += 1
                print(f"  failed  {c['id']}  {r}")
                continue
            done[keys[c["id"]]] = r
            if n % 20 == 0:
                save()  # stopping early keeps what's already paid for
            if not r["same"]:
                print(f"  words differ  {c['id']}\n      asked: {c['words']}\n      heard: {r['heard']}  (Prism {r.get('sure')})")
    save()
    good = sum(r["same"] for r in done.values())
    print(f"\nWords right in {good} of {len(done)} clips. {sum(r['by'] == 'Prism' for r in done.values())} needed Prism. {failed} failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
