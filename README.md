# BhaavTest: The Expressive Crash Lab

**An AI voice is told to act an emotion. Did humans hear it?**

Speech tests usually check whether the words came out right. They don't check whether a whisper sounds like a whisper, or whether anger sounds angry. BhaavTest asks human listeners instead, using clips from Sarvam's latest TTS model next to plain readings and real people.

Built by Team SaiTama for the Sarvam Year-End Hackathon 2026, Beta Testers track.

## Status

| Part | State |
| --- | --- |
| Clip runner for Sarvam's latest TTS model, v4 Flash and v3 | Working |
| Levelling to -16 LUFS across every set of compared clips | Working |
| The test: hear a voice, press one of seven inks, see what it was told to feel | Working |
| Vote links, attention checks and a shareable sheet of every voice you heard | Working |
| Human or machine: which voice is the person? | Built, starts when recordings are in |
| Crash lab: plain, directed and human versions in step, drawn as ink strokes | Working |
| Stress ladder with a 1 to 5 lever | Working |
| The same test in 10 Indian languages, translated with Mayura | Next |
| Word checks with Saaras, next to human votes | Next |
| Voice studio with live crash tests | Planned |

The site has 280 clips so far: 196 from the latest model, 45 from v4 Flash and 39 from v3. There are no benchmark results yet. Every number we publish will come from real clips and real listeners, with the number of answers shown next to it.

## How a voice becomes ink

The site draws every voice from its own audio, in the browser. Height is pitch and thickness is loudness. Breath and whisper have no pitch, so they print as dry specks. The same clip always makes the same stroke.

While you are still guessing, the pen only shows loudness, so the drawing can't give the answer away.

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

Each response is saved in `bench/cache`, so running a command again only pays for new clips. When a run ends, the clips are levelled and written to `web/public/a`, with their details in `web/data/manifest.json`. Their file names say nothing about the emotion, so nobody can peek.

Run the tests with `.venv\Scripts\python -m pytest`. They work offline and need no key.

## Run the website

You need Node 22 or newer.

```powershell
cd web
npm install
npm run dev
```

Open http://localhost:3000. On your own computer, votes are saved in `web/.data/votes.json`.

To put it online:

1. Create a [Supabase](https://supabase.com) project, open the SQL Editor, and run `web/supabase.sql` once.
2. Import this repo in [Vercel](https://vercel.com) and set the root directory to `web`.
3. Add the three settings from `web/.env.example` under Environment Variables, then deploy.

Without Supabase the game still works online, but it tells people their answers aren't being saved.

## Add human voices

1. Send people `https://your-site/record?key=YOUR_RECORD_KEY`. They agree to publication, then read 12 short lines on their phone.
2. Copy `web/.env.example` to `web/.env.local` and add the same Supabase settings.
3. Run `.venv\Scripts\python bench\human.py`, then commit the new clips.

People are only stored as a random code. To remove someone, run `bench\human.py --remove CODE` and commit.

## The test lines

| File in `bench/suites` | What it's for |
| --- | --- |
| `neutral.yaml` | The words give nothing away, so the emotion can only come from the voice |
| `fitting.yaml` | The words match the emotion, which shows each model at its best |
| `ladder.yaml` | Three scenes across five levels: one emotion, word stress, Hinglish, Roman-script Hinglish, and a fast switch from whisper to angry to laugh |
| `checks.yaml` | Attention checks, where the clip says which button to press |
| `probes.yaml` | Things the docs don't promise, such as an `[emphasis]` tag |

## Keeping it fair

- **Same words for every model.** Only the latest model supports emotion tags, so they are removed before a line goes to Flash or v3.
- **Same voice where possible.** The latest model and Flash use the same voice. v3 has a separate voice list, so its voice is always different.
- **Same loudness.** Clips that get compared share one level: -16 LUFS, or the loudest that all of them can reach without distorting. Each clip gets one volume change, so quiet and loud moments inside it stay intact.
- **More than one take.** The latest model's delivery varies, so it reads each emotion twice and each stress line three times.
- **Attention checks.** Two clips per round say which button to press. Miss one and your answers are left out of the results.
- **First answers only.** Each person counts once per clip. Votes from shared links are kept apart from random rounds, because the post around a link can sway people.
- **50% is a perfect fool.** If nobody can tell the machine from the human, half the guesses are still right.
- **Roman-script Hindi is a known limit.** Sarvam recommends native script. Level 4 measures the difference and doesn't count it as a bug.

## Sarvam products used

| Product | What it does here |
| --- | --- |
| Sarvam's latest TTS model, v4 Flash and v3 | Speak every test line (`bench/sarvam.py`) |

Every voice is AI-generated unless the site marks it as human.

## Credits

- Type: [Anek](https://github.com/EkType/Anek) by Ek Type (OFL)
- Motion rules: [Emil Kowalski's skills](https://github.com/emilkowalski/skills) (MIT)
- Design guidance: [Hallmark](https://github.com/Nutlope/hallmark) (MIT), [Impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0) and [Unslop](https://github.com/heydamir/unslop) by @heydamir (CC BY 4.0)
