"""Put the neutral test line into nine more Indian languages with Mayura.

    python bench/translate.py            show what is there and what is missing, call nothing
    python bench/translate.py --go       translate the missing ones
    python bench/translate.py --again    translate all of them again

The result is bench/suites/india.yaml. A fix from a native speaker goes straight into that
file, and running this again keeps it. Each line is also translated back into English, so
a bad translation is easy to spot before any speech is paid for.
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import yaml
from dotenv import load_dotenv

from lines import ROOT, SUITES, VOICES, read_yaml
from sarvam import Sarvam, SarvamError

SOURCE = "en-1"                   # the line in neutral.yaml that every language says
TRACKS = ("bn", "gu", "kn", "ml", "mr", "od", "pa", "ta", "te")
PAUSE = 1.1                       # seconds between calls. Mayura limits how fast you can ask
HEAD = """# One sentence in nine more languages, translated from neutral.yaml by Mayura (bench/translate.py).
# `back` is Mayura's own translation back into English, kept as a quick check on the meaning.
# If a native speaker fixes a line, change the text here and set `by` to their name or "native speaker".
"""


def translate(api: Sarvam, file: Path, voices: dict, again: bool = False, pause: float = PAUSE) -> list[dict]:
    source = next(ln["text"] for ln in read_yaml(SUITES / "neutral.yaml")["lines"] if ln["id"] == SOURCE)
    have = {ln["track"]: ln for ln in read_yaml(file)["lines"]} if file.exists() else {}
    lines = []
    for t in TRACKS:
        old = have.get(t)
        if old and not (again and old.get("by") == "Mayura"):
            lines.append(old)
            continue
        lang = voices[t]["language"]
        text = api.translate(source, source="en-IN", target=lang)
        time.sleep(pause)
        back = api.translate(text, source=lang, target="en-IN")
        time.sleep(pause)
        lines.append({"id": f"{t}-1", "track": t, "text": text, "back": back, "by": "Mayura"})
    suite = {"suite": "india", "models": ["latest"], "takes": 1,
             "deliveries": ["plain", "happy", "sad", "angry", "fear", "confused", "whisper"], "lines": lines}
    file.write_text(HEAD + yaml.safe_dump(suite, allow_unicode=True, sort_keys=False, width=200), encoding="utf-8", newline="\n")
    return lines


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    load_dotenv(ROOT / ".env")
    p = argparse.ArgumentParser(description="Translate the neutral line with Mayura.")
    p.add_argument("--go", action="store_true")
    p.add_argument("--again", action="store_true")
    a = p.parse_args(argv)
    file = SUITES / "india.yaml"
    if a.go or a.again:
        try:
            translate(Sarvam(), file, read_yaml(VOICES), a.again)
        except SarvamError as e:
            print(e)
            return 1
    have = {ln["track"]: ln for ln in read_yaml(file)["lines"]} if file.exists() else {}
    for t in TRACKS:
        ln = have.get(t)
        print(f"{t}  {ln['text']}\n    back: {ln['back']}  ({ln['by']})" if ln else f"{t}  missing")
    return 0


if __name__ == "__main__":
    sys.exit(main())
