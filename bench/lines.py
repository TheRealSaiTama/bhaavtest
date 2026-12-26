"""The test lines, and the list of clips they turn into."""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

import yaml

from sarvam import MODELS, SAMPLE_RATE, strip_tags, text_for

ROOT = Path(__file__).resolve().parent.parent
SUITES = ROOT / "bench" / "suites"
VOICES = ROOT / "bench" / "voices.yaml"


@dataclass(frozen=True)
class Clip:
    id: str
    suite: str
    line: str
    track: str
    lang: str
    model: str          # latest, flash, v3 or human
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
        """Names the saved response. Changing the text, voice or model makes a new one."""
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
                for suffix, delivery, expect, tagged in _versions(s, line, model):
                    # Two takes show whether a delivery is luck. Stress lines ask for three.
                    usual = s.get("takes", 2) if model == "latest" and tagged != strip_tags(tagged) else 1
                    for take in range(1, (takes or usual) + 1):
                        clips.append(Clip(
                            id=f"{s['suite']}-{line['id']}{suffix}-{model}-t{take}", suite=s["suite"], line=line["id"],
                            track=line["track"], lang=v["language"], model=model,
                            voice=v["v3" if model == "v3" else "v4"], take=take, delivery=delivery,
                            expect=tuple(expect), source=line["text"], text=text_for(model, tagged),
                            level=line.get("level"), scene=line.get("scene"), stress=line.get("stress"),
                            stress_options=tuple(line.get("stress_options", ())),
                            undocumented=line.get("undocumented", False),
                        ))
    return clips


def _versions(suite: dict, line: dict, model: str):
    """(id suffix, delivery, expected, text) for each way this line gets read."""
    text = line["text"]
    if "deliveries" not in suite:
        yield "", line["expect"][0], line["expect"], text
        if suite.get("plain_twin") and model == "latest":  # the same voice and words without tags
            yield "-plain", "plain", ["plain"], strip_tags(text)
        return
    for d in suite["deliveries"]:
        if d == "plain":
            yield "-plain", d, [d], text
        elif MODELS[model].tags:  # without tags every delivery would be the same clip
            yield f"-{d}", d, [d], f"<{d}>{text}"


def recording_script(suites: list[dict]) -> list[dict]:
    """The lines people record, so a human and the model can be compared on the same words."""
    return [{"id": f"{s['suite']}-{line['id']}-{d}", "suite": s["suite"], "line": line["id"], "track": line["track"],
             "delivery": d, "text": line["text"]}
            for s in suites for line in s["lines"] for d in s.get("record", {}).get(line["id"], [])]
