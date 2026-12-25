"""Offline tests. They use a stand-in for Sarvam's API and a temporary folder,
so they need no key, cost nothing and never touch the real clips."""
import base64
import io
import json
import sys
from pathlib import Path

import httpx
import numpy as np
import pytest
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "bench"))
import run  # noqa: E402
import sarvam  # noqa: E402
from sarvam import MODELS, Sarvam, SarvamError, problems, strip_tags  # noqa: E402


def tone(seconds=1.0, level=0.05):
    b = io.BytesIO()
    t = np.arange(int(sarvam.SAMPLE_RATE * seconds)) / sarvam.SAMPLE_RATE
    sf.write(b, level * np.sin(2 * np.pi * 220 * t), sarvam.SAMPLE_RATE, format="WAV")
    return base64.b64encode(b.getvalue()).decode()


class FakeSarvam:
    """Answers like the real endpoint and remembers what it was sent."""

    def __init__(self, *replies):
        self.replies, self.sent = list(replies), []

    def __call__(self, request):
        self.sent.append({"headers": request.headers, "path": request.url.path, **json.loads(request.content)})
        if self.replies:
            return self.replies.pop(0)
        return httpx.Response(200, json={"request_id": "r1", "audios": [tone()]})

    def api(self, **kw):
        return Sarvam(key="test-key", transport=httpx.MockTransport(self), **kw)


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for name in ("SARVAM_API_KEY", "LATEST_TTS_MODEL", "LATEST_PRICE_PER_1K"):
        monkeypatch.setenv(name, "")
    monkeypatch.setattr(sarvam.time, "sleep", lambda s: None)


@pytest.fixture
def latest(monkeypatch):
    monkeypatch.setenv("LATEST_TTS_MODEL", "test-latest")


def error(status, message="no", **headers):
    return httpx.Response(status, json={"error": {"message": message, "request_id": "bad1"}}, headers=headers)


def test_strip_tags_keeps_the_words():
    assert strip_tags("<fear>कौन है!</fear> [SIGH] Relax, यार।") == "कौन है! Relax, यार।"
    assert strip_tags("I cannot [emphasis]believe[/emphasis] it!") == "I cannot believe it!"
    assert strip_tags("हम जीत गए [LAUGH]!") == "हम जीत गए!"


def test_problems():
    assert problems("<happy>Hi there! [LAUGH]</happy>") == []
    assert "no words" in problems("<happy>[LAUGH]")[0]
    assert "[YAWN]" in problems("[YAWN] So tired.")[0]
    assert "[/LAUGH]" in problems("[LAUGH]Ha[/LAUGH]")[0]
    assert "501 characters" in problems("a" * 501)[0]
    assert problems("a" * 501, "flash") == []


def test_flash_is_sent_plain_text(latest):
    fake = FakeSarvam()
    out = fake.api().speak("<happy>Hello! [LAUGH]", lang="en-IN", voice="v", model="flash")
    sent = fake.sent[0]
    assert sent["path"] == "/text-to-speech"
    assert sent["headers"]["api-subscription-key"] == "test-key"
    assert (sent["model"], sent["text"], sent["speaker"]) == ("bulbul:v4-flash", "Hello!", "v")
    assert out.sent_text == "Hello!" and out.rate == sarvam.SAMPLE_RATE and len(out.audio) == sarvam.SAMPLE_RATE


def test_latest_keeps_tags_and_needs_its_id(monkeypatch):
    fake = FakeSarvam()
    with pytest.raises(SarvamError, match="LATEST_TTS_MODEL") as e:
        fake.api().speak("<happy>Hi", lang="en-IN", voice="v", model="latest")
    assert e.value.stop and not fake.sent
    monkeypatch.setenv("LATEST_TTS_MODEL", "test-latest")
    fake.api().speak("<happy>Hi", lang="en-IN", voice="v", model="latest")
    assert (fake.sent[0]["model"], fake.sent[0]["text"]) == ("test-latest", "<happy>Hi")


def test_busy_is_retried_but_bad_requests_are_not():
    fake = FakeSarvam(error(429, **{"Retry-After": "1"}), error(503))
    assert fake.api().speak("Hi", lang="en-IN", voice="v").request_id == "r1"
    assert len(fake.sent) == 3
    fake = FakeSarvam(error(400, "bad voice"))
    with pytest.raises(SarvamError, match="bad voice") as e:
        fake.api().speak("Hi", lang="en-IN", voice="v")
    assert len(fake.sent) == 1 and not e.value.stop and e.value.request_id == "bad1"


@pytest.mark.parametrize("status,model,stops", [(402, "flash", True), (403, "flash", True), (422, "latest", True), (422, "flash", False)])
def test_account_problems_stop_the_run(latest, status, model, stops):
    with pytest.raises(SarvamError) as e:
        FakeSarvam(error(status)).api().speak("Hi", lang="en-IN", voice="v", model=model)
    assert e.value.stop is stops


def test_several_audio_parts_are_joined():
    fake = FakeSarvam(httpx.Response(200, json={"audios": [tone(1), tone(0.5)]}))
    assert len(fake.api().speak("Hi", lang="en-IN", voice="v").audio) == int(1.5 * sarvam.SAMPLE_RATE)


def test_every_line_is_valid_and_unique(latest):
    clips = run.plan(run.load_suites(), run.read_yaml(run.VOICES), list(MODELS))
    assert len({c.id for c in clips}) == len(clips)
    for c in clips:
        assert problems(c.text, c.model, c.undocumented) == [], c.id
        if not MODELS[c.model].tags:
            assert not sarvam._ANY_TAG.search(c.text), c.id
        if c.stress:
            assert c.stress in c.stress_options and all(o in c.text for o in c.stress_options), c.id


def test_ladder_has_three_full_scenes():
    ladder = next(s for s in run.load_suites() if s["suite"] == "ladder")
    levels = {}
    for ln in ladder["lines"]:
        levels.setdefault(ln["scene"], []).append(ln["level"])
    assert levels == {s: [1, 2, 3, 4, 5] for s in ("cricket", "latenight", "office")}


def test_flash_and_v3_read_neutral_lines_once():
    clips = run.plan(run.load_suites(), run.read_yaml(run.VOICES), ["flash"], only_suite="neutral")
    assert len(clips) == 6 and {c.delivery for c in clips} == {"plain"}


def test_loudness_is_matched_and_never_clips():
    rate = sarvam.SAMPLE_RATE
    wave = np.sin(2 * np.pi * 220 * np.arange(rate * 2) / rate).astype(np.float32)
    meter = run.pyloudnorm.Meter(rate)
    for level in (0.01, 0.9):
        out, _ = run.match_loudness(level * wave, rate)
        assert meter.integrated_loudness(out.astype(np.float64)) == pytest.approx(run.TARGET_LUFS, abs=0.2)
    spiky = 0.001 * wave
    spiky[100] = 0.9
    assert np.abs(run.match_loudness(spiky, rate)[0]).max() <= run.PEAK + 1e-6
    assert run.match_loudness(np.zeros(rate, np.float32), rate)[1] == 0.0


def test_a_whole_run(tmp_path, capsys):
    fake, args = FakeSarvam(), ["--suite", "neutral", "--track", "hi"]
    assert run.main(args, root=tmp_path) == 0
    assert "Nothing was called" in capsys.readouterr().out and not list(tmp_path.iterdir())

    assert run.main([*args, "--go"], api=fake.api(), root=tmp_path) == 0
    manifest = json.loads((tmp_path / "web/public/data/manifest.json").read_text(encoding="utf-8"))
    assert len(manifest["clips"]) == len(fake.sent) == 4
    for c in manifest["clips"]:
        audio, _ = sf.read(tmp_path / "web/public" / c["file"])
        assert len(audio) > 0 and c["request_id"] == "r1"

    assert run.main([*args, "--go"], api=fake.api(), root=tmp_path) == 0
    assert len(fake.sent) == 4, "a second run should reuse the saved responses"


def test_a_bad_key_stops_early_and_keeps_nothing_fake(tmp_path, capsys):
    fake = FakeSarvam(*[error(403, "invalid key")] * 200)
    assert run.main(["--go"], api=fake.api(), root=tmp_path) == 1
    assert "Stopped early" in capsys.readouterr().out
    assert len(fake.sent) < 30
    assert json.loads((tmp_path / "web/public/data/manifest.json").read_text(encoding="utf-8"))["clips"] == []


def test_changed_lines_leave_the_manifest(tmp_path):
    fake = FakeSarvam()
    run.main(["--suite", "neutral", "--track", "en", "--models", "flash", "--go"], api=fake.api(), root=tmp_path)
    suites = run.load_suites()
    next(s for s in suites if s["suite"] == "neutral")["lines"] = []
    assert run.save_manifest([], suites, tmp_path) == 0
    assert not list((tmp_path / "web/public/clips").iterdir())


def test_missing_key_is_explained(tmp_path, capsys):
    assert run.main(["--suite", "neutral", "--go"], root=tmp_path) == 1
    assert "SARVAM_API_KEY is empty" in capsys.readouterr().out
