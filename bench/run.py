"""Make the clips.

    python bench/run.py                                    show the plan and cost, call nothing
    python bench/run.py --suite neutral --track hi --go    make a few clips
    python bench/run.py --go                               make every Flash and v3 clip
    python bench/run.py --models latest --go               make the latest model's clips

Every response is saved in bench/cache, so running again only pays for what is new.
When it finishes, export.py levels the clips and hands them to the website.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import soundfile as sf
from dotenv import load_dotenv

from export import export, report
from lines import ROOT, VOICES, Clip, load_suites, plan, read_yaml
from sarvam import MODELS, Sarvam, SarvamError, problems

WORKERS = 4                               # calls at the same time
PRICE_PER_1K = {"flash": 2.0, "v3": 3.0}  # rupees, Sarvam's pay-as-you-go prices on 25 Dec 2026


def is_saved(clip: Clip, root: Path) -> bool:
    return (root / "bench" / "cache" / f"{clip.key}.json").exists()


def fetch(clip: Clip, api: Sarvam, root: Path) -> str:
    """Get one clip from Sarvam and save the untouched response."""
    s = api.speak(clip.text, lang=clip.lang, voice=clip.voice, model=clip.model, undocumented=clip.undocumented)
    cache = root / "bench" / "cache"
    sf.write(cache / f"{clip.key}.wav", s.audio, s.rate, subtype="PCM_16")
    info = {"request_id": s.request_id, "warnings": s.warnings, "api_seconds": s.seconds,
            "made_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    (cache / f"{clip.key}.json").write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")
    return f"{len(s.audio) / s.rate:.2f}s" + ("  SILENT" if np.abs(s.audio).max() < 1e-4 else "")


def show_plan(clips: list[Clip], root: Path) -> list[Clip]:
    todo = [c for c in clips if not is_saved(c, root)]
    prices = dict(PRICE_PER_1K)
    if os.environ.get("LATEST_PRICE_PER_1K", "").strip():
        prices["latest"] = float(os.environ["LATEST_PRICE_PER_1K"])
    print(f"{'Model':<27}{'Clips':>6}{'Saved':>7}{'To make':>9}{'Characters':>12}{'Cost':>12}")
    for model in dict.fromkeys(c.model for c in clips):
        mine, new = [c for c in clips if c.model == model], [c for c in todo if c.model == model]
        chars = sum(len(c.text) for c in new)
        cost = f"Rs {chars * prices[model] / 1000:.2f}" if model in prices else "unknown"
        print(f"{MODELS[model].label:<27}{len(mine):>6}{len(mine) - len(new):>7}{len(new):>9}{chars:>12,}{cost:>12}")
    return todo


def main(argv: list[str] | None = None, api: Sarvam | None = None, root: Path = ROOT) -> int:
    for stream in (sys.stdout, sys.stderr):  # Windows terminals may not default to UTF-8
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    load_dotenv(root / ".env")
    suites, voices = load_suites(), read_yaml(VOICES)

    p = argparse.ArgumentParser(description="Make BhaavTest's clips. Without --go it only shows the plan.")
    p.add_argument("--models", default="flash,v3", help="any of latest,flash,v3 (default: flash,v3)")
    p.add_argument("--suite", choices=[s["suite"] for s in suites])
    p.add_argument("--track", choices=list(voices))
    p.add_argument("--takes", type=int, help="takes per clip (default: 2 or 3 for latest, 1 for the others)")
    p.add_argument("--go", action="store_true", help="call Sarvam and make the clips")
    a = p.parse_args(argv)
    models = [m.strip() for m in a.models.split(",") if m.strip()]
    if not models or set(models) - set(MODELS):
        p.error(f"--models takes any of {', '.join(MODELS)}")
    if a.takes is not None and a.takes < 1:
        p.error("--takes must be 1 or more")

    clips = plan(suites, voices, models, a.takes, a.suite, a.track)
    bad = [(c, q) for c in clips if (q := problems(c.text, c.model, c.undocumented))]
    for c, q in bad:
        print(f"Fix {c.id}: {'; '.join(q)}")
    if bad:
        return 1
    if not clips:
        print("No lines match those options.")
        return 1
    todo = show_plan(clips, root)
    if not a.go:
        print("\nNothing was called. Add --go to make these clips.")
        return 0

    (root / "bench" / "cache").mkdir(parents=True, exist_ok=True)
    made, failed, stopped = 0, 0, None
    if todo:
        try:
            api = api or Sarvam()
        except SarvamError as e:
            print(f"\n{e}")
            return 1
        print(f"\nMaking {len(todo)} clips.")
        with ThreadPoolExecutor(WORKERS) as pool:
            jobs = {pool.submit(fetch, c, api, root): c for c in todo}
            try:
                for job in as_completed(jobs):
                    if job.cancelled():
                        continue
                    try:
                        print(f"  ok      {jobs[job].id}  {job.result()}")
                        made += 1
                    except SarvamError as e:
                        failed += 1
                        print(f"  failed  {jobs[job].id}  {e}" + (f"  (request {e.request_id})" if e.request_id else ""))
                        if e.stop and not stopped:
                            stopped = str(e)
                            for other in jobs:
                                other.cancel()
            except KeyboardInterrupt:
                stopped = "stopped by you"
                for other in jobs:
                    other.cancel()
    if stopped:
        print(f"\nStopped early: {stopped}")
    print(f"\n{made} new clips, {failed} failed.")
    report(export(root, suites, voices))
    return 1 if failed or stopped else 0


if __name__ == "__main__":
    sys.exit(main())
