"""Make the clips.

    python bench/run.py                                    show the plan and cost, call nothing
    python bench/run.py --suite neutral --track hi --go    make a few clips
    python bench/run.py --go                               make every Flash and v3 clip
    python bench/run.py --models latest --go               make the latest model's clips

Every response is saved in bench/cache, so running again only pays for what is new.
Clips go to web/public/clips and their details to web/public/data/manifest.json.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
import yaml
from dotenv import load_dotenv

from sarvam import MODELS, SAMPLE_RATE, Sarvam, SarvamError, problems, text_for

ROOT = Path(__file__).resolve().parent.parent
SUITES = ROOT / "bench" / "suites"
VOICES = ROOT / "bench" / "voices.yaml"

WORKERS = 4                               # calls at the same time
TAKES = {"latest": 2, "flash": 1, "v3": 1}   # the latest model varies between takes, so it gets two
PRICE_PER_1K = {"flash": 2.0, "v3": 3.0}  # rupees, Sarvam's pay-as-you-go prices on 25 Dec 2026
TARGET_LUFS = -20.0                       # every clip plays at about the same loudness
PEAK = 10 ** (-1 / 20)                    # and never goes above -1 dB


@dataclass(frozen=True)
class Clip:
    id: str
    suite: str
    line: str
    track: str
    lang: str
    model: str
    voice: str
    take: int
    delivery: str       # what the listener should hear first, or "plain"
    expect: tuple       # everything they should hear, in order
    source: str         # the line as written in the suite
    text: str           # what this model is sent
    level: int | None = None
    scene: str | None = None
    stress: str | None = None
    stress_options: tuple = ()
    undocumented: bool = False

    @property
    def key(self) -> str:
        parts = [MODELS[self.model].id, self.text, self.lang, self.voice, self.take, SAMPLE_RATE]
        return hashlib.sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()[:20]


def read_yaml(path: Path) -> dict:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def load_suites(folder: Path = SUITES) -> list[dict]:
    return [read_yaml(p) for p in sorted(folder.glob("*.yaml"))]


def plan(suites: list[dict], voices: dict, models: list[str], takes: int | None = None,
         only_suite: str | None = None, only_track: str | None = None) -> list[Clip]:
    """Turn the test lines into the exact list of clips to make."""
    clips = []
    for s in suites:
        if only_suite and s["suite"] != only_suite:
            continue
        for line in s["lines"]:
            if only_track and line["track"] != only_track:
                continue
            v = voices[line["track"]]
            for model in models:
                if model not in s.get("models", list(MODELS)):
                    continue
                for delivery, expect, tagged in _versions(s, line, model):
                    for take in range(1, (takes or TAKES[model]) + 1):
                        name = f"{s['suite']}-{line['id']}"
                        if "deliveries" in s:
                            name += f"-{delivery}"
                        clips.append(Clip(
                            id=f"{name}-{model}-t{take}", suite=s["suite"], line=line["id"], track=line["track"],
                            lang=v["language"], model=model, voice=v["v3" if model == "v3" else "v4"], take=take,
                            delivery=delivery, expect=tuple(expect), source=line["text"],
                            text=text_for(model, tagged), level=line.get("level"), scene=line.get("scene"),
                            stress=line.get("stress"), stress_options=tuple(line.get("stress_options", ())),
                            undocumented=line.get("undocumented", False),
                        ))
    return clips


def _versions(suite: dict, line: dict, model: str):
    """(delivery, expected, text) for each way this line gets read."""
    if "deliveries" not in suite:
        yield line["expect"][0], line["expect"], line["text"]
        return
    for d in suite["deliveries"]:
        if d == "plain":
            yield d, [d], line["text"]
        elif MODELS[model].tags:  # without tags every delivery would be the same clip
            yield d, [d], f"<{d}>{line['text']}"


def match_loudness(audio: np.ndarray, rate: int) -> tuple[np.ndarray, float]:
    """Bring a clip to the shared loudness. Returns the audio and the gain in dB.

    One gain for the whole clip, so quiet and loud moments inside it stay as they were.
    """
    peak = float(np.abs(audio).max())
    if peak < 1e-4:
        return audio, 0.0  # silent: leave it for a person to notice
    # The meter needs 0.4 seconds, so very short clips are padded with silence.
    padded = np.pad(audio, (0, max(0, int(0.5 * rate) - len(audio))))
    loudness = pyloudnorm.Meter(rate).integrated_loudness(padded.astype(np.float64))
    gain = 10 ** ((TARGET_LUFS - loudness) / 20) if np.isfinite(loudness) else 1.0
    gain = min(gain, PEAK / peak)
    return audio * gain, round(20 * float(np.log10(gain)), 2)


def make(clip: Clip, api: Sarvam, root: Path) -> dict:
    """Fetch one clip, or reuse the saved response, and export it."""
    cache = root / "bench" / "cache"
    wav, meta = cache / f"{clip.key}.wav", cache / f"{clip.key}.json"
    if wav.exists() and meta.exists():
        audio, rate = sf.read(wav, dtype="float32")
        info = json.loads(meta.read_text(encoding="utf-8"))
    else:
        speech = api.speak(clip.text, lang=clip.lang, voice=clip.voice, model=clip.model, undocumented=clip.undocumented)
        audio, rate = speech.audio, speech.rate
        info = {"request_id": speech.request_id, "warnings": speech.warnings, "api_seconds": speech.seconds,
                "made_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        sf.write(wav, audio, rate, subtype="PCM_16")
        meta.write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")
    levelled, gain = match_loudness(audio, rate)
    file = f"clips/{clip.id}.mp3"
    sf.write(root / "web" / "public" / file, levelled, rate, format="MP3")
    return {**asdict(clip), "model_label": MODELS[clip.model].label, "file": file,
            "duration": round(len(audio) / rate, 2), "gain_db": gain,
            "silent": bool(np.abs(audio).max() < 1e-4), **info}


def save_manifest(new: list[dict], suites: list[dict], root: Path) -> int:
    """Add new clips, keep earlier ones, and drop clips whose line was changed or removed."""
    path = root / "web" / "public" / "data" / "manifest.json"
    old = json.loads(path.read_text(encoding="utf-8"))["clips"] if path.exists() else []
    clips = {c["id"]: c for c in old} | {c["id"]: c for c in new}
    current = {(s["suite"], ln["id"]): ln["text"] for s in suites for ln in s["lines"]}
    for id_, c in list(clips.items()):
        if current.get((c["suite"], c["line"])) != c["source"]:
            del clips[id_]
            (root / "web" / "public" / c["file"]).unlink(missing_ok=True)
    out = {"note": "Every clip here came from a real Sarvam API call.",
           "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "clips": [clips[k] for k in sorted(clips)]}
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return len(clips)


def show_plan(clips: list[Clip], root: Path) -> list[Clip]:
    todo = [c for c in clips if not (root / "bench" / "cache" / f"{c.key}.json").exists()]
    prices = dict(PRICE_PER_1K)
    if os.environ.get("LATEST_PRICE_PER_1K", "").strip():
        prices["latest"] = float(os.environ["LATEST_PRICE_PER_1K"])
    print(f"{'Model':<17}{'Clips':>6}{'Saved':>7}{'To make':>9}{'Characters':>12}{'Cost':>12}")
    for model in dict.fromkeys(c.model for c in clips):
        mine, new = [c for c in clips if c.model == model], [c for c in todo if c.model == model]
        chars = sum(len(c.text) for c in new)
        cost = f"Rs {chars * prices[model] / 1000:.2f}" if model in prices else "unknown"
        print(f"{MODELS[model].label:<17}{len(mine):>6}{len(mine) - len(new):>7}{len(new):>9}{chars:>12,}{cost:>12}")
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
    p.add_argument("--takes", type=int, help="takes per clip (default: 2 for latest, 1 for the others)")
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

    for d in ("bench/cache", "web/public/clips", "web/public/data"):
        (root / d).mkdir(parents=True, exist_ok=True)
    try:
        api = api or Sarvam()
    except SarvamError as e:
        print(f"\n{e}")
        return 1

    print(f"\nMaking {len(todo)} new clips, {len(clips) - len(todo)} already saved.")
    done, failed, stopped = [], [], None
    with ThreadPoolExecutor(WORKERS) as pool:
        jobs = {pool.submit(make, c, api, root): c for c in clips}
        try:
            for job in as_completed(jobs):
                if job.cancelled():
                    continue
                clip = jobs[job]
                try:
                    done.append(job.result())
                    print(f"  ok      {clip.id}  {done[-1]['duration']}s" + ("  SILENT" if done[-1]["silent"] else ""))
                except SarvamError as e:
                    failed.append(clip.id)
                    print(f"  failed  {clip.id}  {e}" + (f"  (request {e.request_id})" if e.request_id else ""))
                    if e.stop and not stopped:
                        stopped = str(e)
                        for other in jobs:
                            other.cancel()
        except KeyboardInterrupt:
            stopped = "stopped by you"
            for other in jobs:
                other.cancel()
    total = save_manifest(done, suites, root)
    if stopped:
        print(f"\nStopped early: {stopped}")
    print(f"\n{len(done)} clips ready, {len(failed)} failed. The manifest now has {total}.")
    print(f"Listen: {root / 'web' / 'public' / 'clips'}")
    return 1 if failed or stopped else 0


if __name__ == "__main__":
    sys.exit(main())
