"""Level the saved audio and write what the website plays. This never calls Sarvam.

    python bench/export.py

Clips that get compared share one loudness: -16 LUFS, or the loudest level every
clip in that set can reach without distorting. Each clip gets a single volume
change, so quiet and loud moments inside it stay as they were.
"""
from __future__ import annotations

import hashlib
import json
import sys
import warnings
from collections import defaultdict
from dataclasses import asdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from dotenv import load_dotenv

from lines import ROOT, VOICES, Clip, load_suites, plan, read_yaml, recording_script
from sarvam import MODELS, strip_tags

TARGET_LUFS = -16.0
PEAK_DB = -1.0
MOST_TAKES = 9
HUMAN = "A human voice"


def measure(audio: np.ndarray, rate: int) -> tuple[float, float]:
    """Loudness in LUFS and the highest peak in dB. Silence measures as -inf."""
    peak = float(np.abs(audio).max()) if len(audio) else 0.0
    if peak < 1e-4:
        return float("-inf"), float("-inf")
    # The meter needs 0.4 seconds, so very short clips are padded with silence.
    padded = np.pad(audio, (0, max(0, int(0.5 * rate) - len(audio)))).astype(np.float64)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return float(pyloudnorm.Meter(rate).integrated_loudness(padded)), 20 * float(np.log10(peak))


def shared_level(measured: list[tuple[float, float]]) -> float:
    """The level a set of clips can all play at without going over the peak limit."""
    return min([TARGET_LUFS] + [lufs + PEAK_DB - peak for lufs, peak in measured if np.isfinite(lufs)])


def audio_name(clip_id: str) -> str:
    """The website's file name. It gives nothing away to someone who is still guessing."""
    return "a/" + hashlib.sha256(clip_id.encode()).hexdigest()[:12] + ".mp3"


def trim(audio: np.ndarray, rate: int) -> np.ndarray:
    """Cut the dead air around a recording, keeping a tenth of a second each side."""
    step = max(1, rate // 100)
    frames = np.array([np.sqrt(np.mean(audio[i:i + step] ** 2)) for i in range(0, len(audio), step)])
    if not len(frames) or frames.max() < 1e-4:
        return audio
    loud = np.flatnonzero(frames > frames.max() * 0.03)
    pad = rate // 10
    return audio[max(0, loud[0] * step - pad):(loud[-1] + 1) * step + pad]


def saved_clips(suites: list[dict], voices: dict, root: Path):
    """Every clip we already have audio for: (clip, audio, rate, details)."""
    cache = root / "bench" / "cache"
    for c in plan(suites, voices, list(MODELS), takes=MOST_TAKES):
        wav, meta = cache / f"{c.key}.wav", cache / f"{c.key}.json"
        if MODELS[c.model].id and wav.exists() and meta.exists():
            audio, rate = sf.read(wav, dtype="float32")
            yield c, audio, rate, json.loads(meta.read_text(encoding="utf-8"))

    for item in recording_script(suites):
        found = sorted((root / "human" / "raw").glob(f"*/{item['id']}.wav"))
        for take, wav in enumerate(found, 1):
            audio, rate = sf.read(wav, dtype="float32", always_2d=True)
            source = next(ln["text"] for s in suites if s["suite"] == item["suite"]
                          for ln in s["lines"] if ln["id"] == item["line"])
            yield (Clip(id=f"{item['id']}-human-{wav.parent.name}", suite=item["suite"], line=item["line"],
                        track=item["track"], lang=voices[item["track"]]["language"], model="human",
                        voice=wav.parent.name, take=take, delivery=item["delivery"], expect=(item["delivery"],),
                        source=source, text=source),
                   trim(audio.mean(axis=1), rate), rate, {})


def export(root: Path = ROOT, suites: list[dict] | None = None, voices: dict | None = None) -> dict:
    """Write web/public/a/*.mp3, web/data/manifest.json and web/data/script.json."""
    suites, voices = suites or load_suites(), voices or read_yaml(VOICES)
    data, public = root / "web" / "data", root / "web" / "public"
    data.mkdir(parents=True, exist_ok=True)
    (public / "a").mkdir(parents=True, exist_ok=True)
    path = data / "manifest.json"
    old = {c["id"]: c for c in json.loads(path.read_text(encoding="utf-8"))["clips"]} if path.exists() else {}

    saved = list(saved_clips(suites, voices, root))
    levels = [measure(audio, rate) for _, audio, rate, _ in saved]
    sets = defaultdict(list)
    for (c, *_), m in zip(saved, levels):
        if c.model != "v3":  # v3 is much quieter and would drag every other clip down
            sets[c.suite, c.line].append(m)

    # Keep earlier clips whose audio isn't on this computer, unless their line has changed.
    current = {(s["suite"], ln["id"]): ln["text"] for s in suites for ln in s["lines"]}
    clips = {i: c for i, c in old.items()
             if current.get((c["suite"], c["line"])) == c["source"] and (public / c.get("audio", "?")).exists()}

    for (c, audio, rate, info), (lufs, peak) in zip(saved, levels):
        level = shared_level(sets[c.suite, c.line])
        silent = not np.isfinite(lufs)
        gain = 0.0 if silent else round(min(level - lufs, PEAK_DB - peak), 2)
        file = public / audio_name(c.id)
        was = old.get(c.id)
        if not (was and was.get("gain_db") == gain and was.get("source_lufs") == _r(lufs) and file.exists()):
            sf.write(file, audio * 10 ** (gain / 20), rate, format="MP3")
        clips[c.id] = {**asdict(c), "words": strip_tags(c.text), "audio": audio_name(c.id),
                       "model_label": HUMAN if c.model == "human" else MODELS[c.model].label,
                       "duration": round(len(audio) / rate, 2), "source_lufs": _r(lufs), "gain_db": gain,
                       "lufs": None if silent else _r(lufs + gain), "silent": silent, **info}

    wanted = {c["audio"] for c in clips.values()}
    for f in (public / "a").glob("*.mp3"):
        if f"a/{f.name}" not in wanted:
            f.unlink()
    out = {"note": "Every clip is a real Sarvam API response or a real recording.",
           "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "clips": [clips[k] for k in sorted(clips)]}
    _write(path, out)
    _write(data / "script.json", recording_script(suites))
    return out


def _r(x: float) -> float | None:
    return round(x, 1) if np.isfinite(x) else None


def _write(path: Path, value) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


def report(out: dict) -> None:
    count = defaultdict(int)
    for c in out["clips"]:
        count[c["model_label"]] += 1
    print(f"\nThe website now has {len(out['clips'])} clips: " + ", ".join(f"{n} from {m}" for m, n in count.items()))
    quiet = sum(1 for c in out["clips"] if c["model"] != "v3" and c["lufs"] is not None and c["lufs"] < TARGET_LUFS - 0.2)
    if quiet:
        print(f"{quiet} of them play below {TARGET_LUFS:g} LUFS, because a clip they're compared with can't go louder.")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    load_dotenv(ROOT / ".env")
    report(export())
