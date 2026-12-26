"""Offline tests. They use a stand-in for Sarvam's API and a temporary folder,
so they need no key, cost nothing and never touch the real clips."""
import base64
import io
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import httpx
import numpy as np
import pytest
import soundfile as sf
from dotenv import dotenv_values

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "bench"))
import export  # noqa: E402
import human  # noqa: E402
import lines  # noqa: E402
import listen  # noqa: E402
import run  # noqa: E402
import sarvam  # noqa: E402
import translate  # noqa: E402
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
    clips = lines.plan(lines.load_suites(), lines.read_yaml(lines.VOICES), list(MODELS))
    assert len({c.id for c in clips}) == len(clips)
    for c in clips:
        assert problems(c.text, c.model, c.undocumented) == [], c.id
        if not MODELS[c.model].tags:
            assert not sarvam._ANY_TAG.search(c.text), c.id
        if c.stress:
            assert c.stress in c.stress_options and all(o in c.text for o in c.stress_options), c.id


def test_ladder_has_three_full_scenes():
    ladder = next(s for s in lines.load_suites() if s["suite"] == "ladder")
    levels = {}
    for ln in ladder["lines"]:
        levels.setdefault(ln["scene"], []).append(ln["level"])
    assert levels == {s: [1, 2, 3, 4, 5] for s in ("cricket", "latenight", "office")}


def test_flash_and_v3_read_neutral_lines_once():
    clips = lines.plan(lines.load_suites(), lines.read_yaml(lines.VOICES), ["flash"], only_suite="neutral")
    assert len(clips) == 6 and {c.delivery for c in clips} == {"plain"}


def test_stress_lines_get_three_takes_and_a_plain_twin(latest):
    clips = lines.plan(lines.load_suites(), lines.read_yaml(lines.VOICES), ["latest"], only_suite="ladder")
    mine = [c for c in clips if c.line == "cricket-5"]
    assert [c.take for c in mine if c.delivery != "plain"] == [1, 2, 3]
    twin = [c for c in mine if c.delivery == "plain"]
    assert len(twin) == 1 and not sarvam._ANY_TAG.search(twin[0].text)


def test_people_record_lines_the_model_also_reads(latest):
    clips = lines.plan(lines.load_suites(), lines.read_yaml(lines.VOICES), ["latest"])
    script = lines.recording_script(lines.load_suites())
    assert len(script) == 12
    for item in script:
        assert any((c.suite, c.line, c.delivery) == (item["suite"], item["line"], item["delivery"]) for c in clips)


def test_a_set_shares_the_loudest_level_everyone_can_reach():
    assert export.shared_level([(-14, -1), (-20, -8)]) == export.TARGET_LUFS
    assert export.shared_level([(-14, -1), (-20, -3)]) == -18
    assert export.shared_level([(float("-inf"), float("-inf"))]) == export.TARGET_LUFS


def test_trim_cuts_dead_air_only():
    rate = 24000
    sound = 0.3 * np.sin(np.arange(rate) / 10)
    out = export.trim(np.concatenate([np.zeros(rate), sound, np.zeros(rate)]), rate)
    assert rate <= len(out) <= rate * 1.25


NEUTRAL_HI = ["--suite", "neutral", "--track", "hi"]


def manifest(root):
    return json.loads((root / "web/data/manifest.json").read_text(encoding="utf-8"))["clips"]


def test_a_whole_run(tmp_path, capsys):
    fake = FakeSarvam()
    assert run.main(NEUTRAL_HI, root=tmp_path) == 0
    assert "Nothing was called" in capsys.readouterr().out and not list(tmp_path.iterdir())

    assert run.main([*NEUTRAL_HI, "--go"], api=fake.api(), root=tmp_path) == 0
    clips = manifest(tmp_path)
    assert len(clips) == len(fake.sent) == 4
    meter = export.pyloudnorm.Meter(sarvam.SAMPLE_RATE)
    for c in clips:
        audio, rate = sf.read(tmp_path / "web/public" / c["audio"])
        assert c["request_id"] == "r1" and c["lufs"] == export.TARGET_LUFS
        assert meter.integrated_loudness(audio) == pytest.approx(export.TARGET_LUFS, abs=0.4)
        assert not any(word in c["audio"] for word in ("plain", "flash", "neutral", "hi-"))

    assert run.main([*NEUTRAL_HI, "--go"], api=fake.api(), root=tmp_path) == 0
    assert len(fake.sent) == 4, "a second run should reuse the saved responses"


def test_human_recordings_join_the_same_set(tmp_path, latest):
    run.main([*NEUTRAL_HI, "--models", "latest", "--go"], api=FakeSarvam().api(), root=tmp_path)
    folder = tmp_path / "human/raw/K7QD"
    folder.mkdir(parents=True)
    (folder / "neutral-hi-1-angry.wav").write_bytes(base64.b64decode(tone(1.5, 0.3)))
    export.export(tmp_path)
    person = [c for c in manifest(tmp_path) if c["model"] == "human"]
    assert [(c["voice"], c["delivery"]) for c in person] == [("K7QD", "angry")]
    assert len({c["lufs"] for c in manifest(tmp_path) if c["line"] == "hi-1"}) == 1

    assert human.remove("K7QD", None, tmp_path) == 1
    export.export(tmp_path)
    assert not [c for c in manifest(tmp_path) if c["model"] == "human"]


def test_recordings_are_downloaded_once(tmp_path):
    def storage(request):
        if request.method == "POST":
            who = json.loads(request.content)["prefix"]
            names = ["neutral-hi-1-angry.wav", "../../bad.wav"] if who else ["K7QD", "not a code"]
            return httpx.Response(200, json=[{"name": n} for n in names])
        return httpx.Response(200, content=b"wav")

    s = human.Storage("https://x.test", "k", httpx.MockTransport(storage))
    assert human.sync(s, tmp_path) == 1 and human.sync(s, tmp_path) == 0
    assert [p.name for p in tmp_path.rglob("*.wav")] == ["neutral-hi-1-angry.wav"]


def test_a_bad_key_stops_early_and_keeps_nothing_fake(tmp_path, capsys):
    fake = FakeSarvam(*[error(403, "invalid key")] * 200)
    assert run.main(["--go"], api=fake.api(), root=tmp_path) == 1
    assert "Stopped early" in capsys.readouterr().out
    assert len(fake.sent) < 30 and manifest(tmp_path) == []


def test_changed_lines_leave_the_website(tmp_path):
    run.main(["--suite", "neutral", "--track", "en", "--models", "flash", "--go"], api=FakeSarvam().api(), root=tmp_path)
    assert len(manifest(tmp_path)) == 2
    suites = lines.load_suites()
    next(s for s in suites if s["suite"] == "neutral")["lines"] = []
    export.export(tmp_path, suites)
    assert manifest(tmp_path) == [] and not list((tmp_path / "web/public/a").iterdir())


def test_clips_survive_on_a_computer_without_the_raw_audio(tmp_path):
    run.main([*NEUTRAL_HI, "--go"], api=FakeSarvam().api(), root=tmp_path)
    for f in (tmp_path / "bench/cache").iterdir():
        f.unlink()
    export.export(tmp_path)
    assert len(manifest(tmp_path)) == 4


class Ears:
    """Stands in for Saaras and Prism."""
    def __init__(self, heard, sure=0.0):
        self.heard, self.sure, self.asked = heard, sure, 0

    def hear(self, audio, *, lang):
        return self.heard

    def judge(self, state, question):
        self.asked += 1
        return self.sure


def test_the_word_check_ignores_punctuation_and_asks_prism_about_the_rest():
    clip = {"lang": "hi-IN", "words": "धीरे बोलो, बच्चा अभी-अभी सोया है।"}
    ears = Ears("धीरे बोलो बच्चा अभी अभी सोया है")
    assert listen.check(ears, clip, b"")["same"] and ears.asked == 0
    assert not listen.check(Ears("धीरे बोलो बच्चा अभी माइनस अभी सोया है", 0.14), clip, b"")["same"]
    ok = listen.check(Ears("मैसेज आया है", 0.95), {"lang": "hi-IN", "words": "message आया है"}, b"")
    assert ok["same"] and ok["by"] == "Prism"
    silent = Ears("", 1.0)
    assert not listen.check(silent, clip, b"")["same"] and silent.asked == 0  # hearing nothing is never a pass


def test_the_word_check_is_saved_and_redone_when_a_clip_changes(tmp_path, capsys):
    data, a = tmp_path / "web" / "data", tmp_path / "web" / "public" / "a"
    data.mkdir(parents=True)
    a.mkdir(parents=True)
    (a / "x.mp3").write_bytes(b"one")
    (data / "manifest.json").write_text(json.dumps({"clips": [
        {"id": "c", "audio": "a/x.mp3", "words": "hi", "lang": "en-IN", "silent": False, "duration": 1}]}))
    assert listen.main(["--go"], Ears("Hi."), tmp_path) == 0
    assert json.loads((data / "heard.json").read_text())["x"]["same"]
    listen.main([], root=tmp_path)
    assert "1 checked, 0 to check" in capsys.readouterr().out
    (a / "x.mp3").write_bytes(b"two")
    listen.main([], root=tmp_path)
    assert "0 checked, 1 to check" in capsys.readouterr().out


def test_every_clip_on_the_site_has_a_word_check():
    clips = json.loads((lines.ROOT / "web/data/manifest.json").read_text(encoding="utf-8"))["clips"]
    heard = json.loads((lines.ROOT / "web/data/heard.json").read_text(encoding="utf-8"))
    for c in clips:
        if not c["silent"]:
            audio = (lines.ROOT / "web/public" / c["audio"]).read_bytes()
            assert heard[c["audio"][2:-4]]["of"] == listen.stamp(audio, c["words"]), f"run bench/listen.py --go, {c['id']} changed"


def test_translating_again_keeps_a_native_speakers_fix(tmp_path):
    class Mayura:
        def translate(self, text, *, source, target):
            return f"{target}:{text}"
    voices, file = lines.read_yaml(lines.VOICES), tmp_path / "india.yaml"
    assert len(translate.translate(Mayura(), file, voices, pause=0)) == 9
    fixed = file.read_text(encoding="utf-8").replace("ta-IN:They're here, standing outside.", "mine", 1)
    data = lines.yaml.safe_load(fixed)
    next(ln for ln in data["lines"] if ln["track"] == "ta")["by"] = "native speaker"
    file.write_text(lines.yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    again = {ln["track"]: ln for ln in translate.translate(Mayura(), file, voices, again=True, pause=0)}
    assert again["ta"]["text"] == "mine" and again["bn"]["by"] == "Mayura"


def private_name():
    """Reads the name from your own .env, so the check itself gives nothing away."""
    env = lines.ROOT / ".env"
    secret = dotenv_values(env).get("LATEST_TTS_MODEL", "") if env.exists() else ""
    if not secret:
        pytest.skip("no model ID on this computer")
    return re.compile(r"[\W_]*".join(re.findall(r"[a-z]+|[0-9]+", secret.lower())), re.I)


def test_the_private_model_name_is_not_in_the_git_history():
    try:
        log = subprocess.run(["git", "log", "-p", "HEAD"], cwd=lines.ROOT, capture_output=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError):
        pytest.skip("no git history on this computer")
    assert not private_name().search(log.decode("utf-8", "ignore")), "found in a commit or commit message"


def test_the_private_model_name_is_not_in_the_repo():
    name = private_name()
    skip = {".git", ".venv", "node_modules", ".next", ".vercel", "cache", ".data", ".pytest_cache", "__pycache__", "Claude outputs"}
    for folder, dirs, files in os.walk(lines.ROOT):
        dirs[:] = [d for d in dirs if d not in skip]
        for f in files:
            path = Path(folder) / f
            assert not name.search(f), path
            if not f.startswith(".env") and path.suffix not in {".mp3", ".wav", ".woff", ".woff2", ".png"}:
                assert not name.search(path.read_text(encoding="utf-8", errors="ignore")), path


def test_missing_key_is_explained(tmp_path, capsys):
    assert run.main(["--suite", "neutral", "--go"], root=tmp_path) == 1
    assert "SARVAM_API_KEY is empty" in capsys.readouterr().out
