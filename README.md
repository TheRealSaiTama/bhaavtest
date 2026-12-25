# BhaavTest: The Expressive Crash Lab

**Can people hear the emotion Bulbul is trying to act, and where does it break?**

Speech tests usually check whether the words came out right. They don't check whether a whisper sounds like a whisper, or whether anger sounds angry. BhaavTest asks human listeners instead, using clips from Sarvam's latest TTS model, v4 Flash and v3.

Built by Team SaiTama for the Sarvam Year-End Hackathon 2026, Beta Testers track.

## Status

| Part | State |
| --- | --- |
| One client for Sarvam's latest TTS model, v4 Flash and v3 | Working |
| 40 test lines in Hindi, Hinglish and English | Written |
| Clip runner with saved responses, cost estimate and loudness matching | Working |
| Human vs Bulbul, and the listening game | Next |
| 5-level stress slider with pitch and loudness curves | Planned |
| More Indian languages, and tag-leak checks with Saaras | Planned |
| Prompt Rescue with Sarvam 105B | Planned |

There are no benchmark results yet. Every number we publish will come from real clips and real listeners, with the number of answers shown next to it.

## Set up

You need Python 3.10 or newer and a [Sarvam API key](https://indus.sarvam.ai).

**Windows**

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
```

**macOS or Linux**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
```

Open `.env` and add your key. Sarvam's latest TTS model is limited access, so it also needs the model ID from your access email. Flash and v3 work without it.

## Make the clips

These are the Windows commands. On macOS or Linux, use `.venv/bin/python bench/run.py`.

```powershell
# Show the plan and the cost. Calls nothing.
.venv\Scripts\python bench\run.py

# Try four clips first
.venv\Scripts\python bench\run.py --suite neutral --track hi --go

# Every Flash and v3 clip
.venv\Scripts\python bench\run.py --go

# The latest model, once you have access
.venv\Scripts\python bench\run.py --models latest --go
```

MP3s go to `web/public/clips`, and their details to `web/public/data/manifest.json`. Each response is saved locally, so running a command again only pays for new clips.

Run the tests with `.venv\Scripts\python -m pytest`. They work offline and need no key.

## The test lines

| File in `bench/suites` | What it's for |
| --- | --- |
| `neutral.yaml` | The words give nothing away, so the emotion can only come from the voice |
| `fitting.yaml` | The words match the emotion, which shows each model at its best |
| `ladder.yaml` | Three scenes across five levels: one emotion, word stress, Hinglish, Roman-script Hinglish, and a fast switch from whisper to angry to laugh |
| `probes.yaml` | Things the docs don't promise, such as an `[emphasis]` tag |

## Keeping it fair

- **Same words for every model.** Only the latest model supports emotion tags, so they are removed before a line goes to Flash or v3.
- **Same voice where possible.** The latest model and Flash use the same voice. v3 has a separate voice list, so its voice is always different.
- **Same loudness.** Each clip gets one volume change, so quiet and loud moments inside it stay intact.
- **Two takes from the latest model.** Its delivery varies, and one lucky or unlucky take shouldn't decide a result.
- **Roman-script Hindi is a known limit.** Sarvam recommends native script. Level 4 measures the difference and doesn't count it as a bug.

## Sarvam products used

| Product | What it does here |
| --- | --- |
| Sarvam's latest TTS model, v4 Flash and v3 | Speak every test line (`bench/sarvam.py`) |

All voices in `web/public/clips` are AI-generated.
