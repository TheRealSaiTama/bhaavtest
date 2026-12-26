"""The one place BhaavTest talks to Sarvam: speech, translation, listening and judging.

    api = Sarvam()
    clip = api.speak("<happy>हम जीत गए!", lang="hi-IN", voice="roopa_hi_companion", model="latest")
    clip.audio, clip.rate, clip.sent_text

Swapping models is one word: "latest", "flash" or "v3". Each model's rules (tags,
length, timeout) live in MODELS, so nothing else in the repo needs to know them.
"""
from __future__ import annotations

import base64
import io
import os
import re
import time
from dataclasses import dataclass, field

import httpx
import numpy as np
import soundfile as sf

BASE_URL = "https://api.sarvam.ai"
SAMPLE_RATE = 24000

# The 12 tags Sarvam's latest TTS model documents. Anything else may be read aloud.
EMOTION_TAGS = ("happy", "sad", "angry", "fear", "confused", "lust", "whisper", "shout")
SOUND_TAGS = ("LAUGH", "CRY", "SIGH", "COUGH")
_ANY_TAG = re.compile(r"</?[A-Za-z]+>|\[/?[A-Za-z]+\]")
_ALLOWED = {f"<{t}>" for t in EMOTION_TAGS} | {f"</{t}>" for t in EMOTION_TAGS} | {f"[{t}]" for t in SOUND_TAGS}


@dataclass(frozen=True)
class Model:
    name: str        # our short name, used in clip IDs
    label: str       # what people see
    env: str         # environment variable that can set the model ID
    default_id: str  # "" means the ID must come from the environment
    max_chars: int   # per request, tags included
    timeout: float   # seconds
    tags: bool       # understands emotion and sound tags

    @property
    def id(self) -> str:
        return os.environ.get(self.env, "").strip() or self.default_id


MODELS = {
    "latest": Model("latest", "Sarvam's latest TTS model", "LATEST_TTS_MODEL", "", 500, 90, True),
    "flash": Model("flash", "Bulbul v4 Flash", "BULBUL_FLASH_MODEL", "bulbul:v4-flash", 2500, 60, False),
    "v3": Model("v3", "Bulbul v3", "BULBUL_V3_MODEL", "bulbul:v3", 2500, 60, False),
}


class SarvamError(Exception):
    """A failed call. `stop` means every later call would fail the same way."""

    def __init__(self, message: str, status: int = 0, request_id: str | None = None, stop: bool = False):
        super().__init__(message)
        self.status, self.request_id, self.stop = status, request_id, stop


@dataclass
class Speech:
    audio: np.ndarray          # mono, float32, -1 to 1
    rate: int
    sent_text: str             # exactly what the model received
    request_id: str | None = None
    warnings: list = field(default_factory=list)
    seconds: float = 0.0       # how long the call took


def strip_tags(text: str) -> str:
    """The same words with every tag removed, for models that don't support tags."""
    plain = re.sub(r"\s+", " ", _ANY_TAG.sub(" ", text)).strip()
    return re.sub(r"\s+([,.!?।])", r"\1", plain)


def text_for(model: str, text: str) -> str:
    return text if MODELS[model].tags else strip_tags(text)


def problems(text: str, model: str = "latest", undocumented: bool = False) -> list[str]:
    """Reasons this text would fail or be misread. Costs nothing to check."""
    m, out = MODELS[model], []
    sent = text_for(model, text)
    if not strip_tags(sent):
        out.append("there are no words to speak")
    if len(sent) > m.max_chars:
        out.append(f"{len(sent)} characters, and {m.label} takes {m.max_chars}")
    if m.tags and not undocumented:
        bad = sorted({t for t in _ANY_TAG.findall(sent) if t not in _ALLOWED})
        if bad:
            out.append(f"unsupported tags: {', '.join(bad)}")
    return out


class Sarvam:
    RETRY = {429, 500, 502, 503, 504}

    def __init__(self, key: str | None = None, transport: httpx.BaseTransport | None = None, tries: int = 3):
        self.key = (key or os.environ.get("SARVAM_API_KEY", "")).strip()
        if not self.key:
            raise SarvamError("SARVAM_API_KEY is empty. Copy .env.example to .env and add your key.", stop=True)
        self.tries = tries
        self.http = httpx.Client(base_url=BASE_URL, headers={"api-subscription-key": self.key}, transport=transport)

    def speak(self, text: str, *, lang: str, voice: str, model: str = "flash", undocumented: bool = False) -> Speech:
        """Turn text into speech. Tags are removed for models that can't use them."""
        m = MODELS[model]
        if not m.id:
            raise SarvamError(f"{m.label} needs its model ID. Set {m.env} in .env from your access email.", stop=True)
        found = problems(text, model, undocumented)
        if found:
            raise SarvamError("; ".join(found))
        sent = text_for(model, text)
        started = time.monotonic()
        body = self._post("/text-to-speech", m, json={
            "model": m.id,
            "text": sent,
            "language_code": lang,
            "speaker": voice,
            "speech_sample_rate": SAMPLE_RATE,
            "output_audio_codec": "wav",
        })
        took = time.monotonic() - started
        request_id = body.get("request_id")
        try:
            audio, rate = _decode(body.get("audios") or [])
        except Exception as e:
            raise SarvamError(f"the audio could not be read: {e}", 200, request_id) from e
        return Speech(audio, rate, sent, request_id, body.get("warnings") or [], round(took, 2))

    def translate(self, text: str, *, source: str, target: str) -> str:
        """Mayura, in its formal mode. It keeps every word in the target language's own script."""
        body = self._post("/translate", json={"input": text, "source_language_code": source,
                                              "target_language_code": target, "model": "mayura:v1", "mode": "formal"})
        return (body.get("translated_text") or "").strip()

    def hear(self, audio: bytes, *, lang: str) -> str:
        """Saaras writes down what it hears, word for word."""
        body = self._post("/speech-to-text", files={"file": ("clip.mp3", audio, "audio/mpeg")},
                          data={"model": "saaras:v4", "mode": "verbatim", "language_code": lang})
        return (body.get("transcript") or "").strip()

    def judge(self, state: str, question: str) -> float:
        """Prism answers a yes or no question about some text, from 0 (no) to 1 (yes)."""
        body = self._post("/v2/systemone", json={"model": "sarvam-prism", "state": state,
                                                 "questions": {"answer": {"type": "noul", "instructions": question}}})
        return float(body["answers"]["answer"]["noul"])

    def _post(self, path: str, m: Model | None = None, **body) -> dict:
        for attempt in range(1, self.tries + 1):
            last = attempt == self.tries
            try:
                r = self.http.post(path, timeout=m.timeout if m else 60, **body)
            except httpx.TransportError as e:  # includes timeouts
                if last:
                    raise SarvamError(f"no answer from Sarvam ({type(e).__name__})") from e
                time.sleep(2 ** attempt)
                continue
            if r.status_code == 200:
                return r.json()
            if r.status_code in self.RETRY and not last:
                time.sleep(_retry_after(r) or 2 ** attempt)
                continue
            raise _error(r, m)
        raise AssertionError("unreachable")


def _retry_after(r: httpx.Response) -> float:
    try:
        return min(float(r.headers.get("Retry-After", 0)), 60)
    except ValueError:
        return 0


def _error(r: httpx.Response, m: Model | None) -> SarvamError:
    try:
        info = r.json().get("error") or {}
    except Exception:
        info = {}
    message = info.get("message") or r.text[:300] or "no details given"
    # These fail for every clip, so the run should stop instead of repeating them.
    hint = {402: "Your Sarvam credits have run out", 403: "Sarvam rejected the API key"}.get(r.status_code)
    if r.status_code == 422 and m and m.name == "latest":
        hint = "Sarvam's latest TTS model may not be enabled for this account"
    text = f"{hint}: {message}" if hint else message
    return SarvamError(f"HTTP {r.status_code}. {text}", r.status_code, info.get("request_id"), stop=bool(hint))


def _decode(parts: list[str]) -> tuple[np.ndarray, int]:
    if not parts:
        raise ValueError("the response had no audio")
    chunks, rate = [], 0
    for p in parts:
        data, rate = sf.read(io.BytesIO(base64.b64decode(p)), dtype="float32", always_2d=True)
        chunks.append(data.mean(axis=1))
    audio = np.concatenate(chunks)
    if not len(audio):
        raise ValueError("the audio was empty")
    return audio, rate
