# BhaavTest: The Expressive Crash Lab

**An AI voice is told to act an emotion. Did humans hear it?**

Speech tests usually check whether the words came out right. They don't check whether a whisper sounds like a whisper, or whether anger sounds angry. BhaavTest asks human listeners instead, using clips from Sarvam's latest TTS model next to plain readings and real people.

You can also bring your own bot. Say who you want to hear, and Sarvam casts them. They get a face that speaks, five stories in their own dialect, and an interrogation by AI judges from fifteen towns across India. Then real people decide if they believed it.

Built by Team SaiTama for the Sarvam Year-End Hackathon 2026, Beta Testers track.

## Status

| Part | State |
| --- | --- |
| Clip runner for Sarvam's latest TTS model, v4 Flash and v3 | Working |
| Levelling to -16 LUFS across every set of compared clips | Working |
| The test: hear a voice, press one of seven inks, see what it was told to feel | Working |
| Vote links, attention checks and a shareable sheet of every voice you heard | Working |
| Human or machine: which voice is the person? | Built, starts when recordings are in |
| The same sentence in 10 Indian languages, translated with Mayura | Working |
| Every word checked with Saaras and Prism, next to what people heard | Working |
| Results: a confusion matrix, each language, and clips with right words but the wrong feeling | Working, fills up as people answer |
| Crash lab: plain, directed and human versions in step, drawn as solids you can turn | Working |
| Stress ladder with a 1 to 5 lever | Working |
| Live auditions: cast a character, hear five stories, ask for a new one, compare models, publish it for blind judging | Working |
| Portraits that lip-sync, blink and change expression with the voice | Working |
| AI judges against human ears: both sides on one scale, feeling by feeling, on `/results` and every published voice | Working, fills up as people answer |
| Model face-off: one line from the latest model, v4 Flash and v3, with their shapes side by side | Working |
| [Field report](https://bhaavtest.vercel.app/report): what broke on Sarvam's stack, with a clip for each finding | Working |
| Ear test result card on [`/friends`](https://bhaavtest.vercel.app/friends): your score, fifteen AI judges on the same voices, and a link to challenge a friend | Working |
| Live progress: every long wait shows what's done and what's being made, as the server finishes it | Working |
| Verdict poster: a picture of the judges' toughest line and both scores | Working |
| Judge lab: 15 AI judges in three benches, each asking and answering back out loud in their own language | Working |
| 3D voices that move with the sound, and a 3D board of what people heard | Working |
| Four ready-made voices that need no key and no database | Working |

The site has 343 clips so far: 259 from the latest model, 45 from v4 Flash and 39 from v3. Saaras found the right words in 340 of them. There are no listening results yet. Every listening number we publish will come from real clips and real listeners, with the number of answers shown next to it.

## A voice you can turn

Every clip is drawn as a solid, like something turned on a lathe. Each slice is a moment of the audio: its size is loudness, its outline is the spectrum of that moment, and its height is pitch. The same clip always makes the same shape (`web/lib/form.ts`). While it plays, it grows with the real sound coming out of your speakers, and the feeling changes how it's built: anger grows teeth, sadness sags, fear shakes, a whisper is mostly air.

While you are still guessing, only loudness shows, in black, so the shape can't give the answer away.

It's plain WebGL2 with no 3D library (`web/lib/scene.ts`). One context draws every object on the page, nothing is drawn off screen, and the loop stops when nothing moves. Without WebGL2 the site draws flat ink strokes instead, and with reduced motion switched on it keeps still.

The results use the same engine as a pegboard: rows are what the voice was told, columns are what people heard, and pegs are people. Every board can also be read as a table.

## Live auditions

`/studio` turns one line, such as "a Haryanvi gym coach roasting your squat", into a character with a face who performs in a few seconds.

1. **Sarvam 105B writes the character in their own tongue.** It decides who they are, how they talk and what's going wrong in front of them, and only then what they say. Naming a place brings in a dialect guide (`web/lib/dialects.ts`), so a coach from Rohtak says सै and कोन्या, and an auto driver from Dadar says अपुन and इधरिच. English subtitles are written last, in a separate step, so they can't shape the line.
2. **They tell five tiny stories:** angry, happy, sad, scared and whispered. Each starts in the middle and ends on a sting, because 105B has to decide the twist before it writes the story. **New story** on any of them writes and records a fresh one, and it's told what it has already used. Any story can be switched to v4 Flash or v3 while it plays.
3. **Saaras writes down what it heard**, and Prism settles spelling differences. A line is "unclear" unless Prism is at least 90% sure and no word is missing. On its own, Prism once passed a price that was read out letter by letter.
4. **Mayura carries their hello into ten Indian languages.**
5. **Strangers judge it blind.** They hear one neutral sentence three ways and name the feeling, then hear one story and say how far they believed it.

### A face that speaks

105B picks what the character looks like along with who they are. The site draws that face at once and moves it from the sound itself: loudness opens the jaw, brightness widens the lips, and the feeling sets the brows, the eyes and the shape of the rings around the head (`web/lib/rig.ts`).

If there's a Gemini key, an image model then paints the same character: one resting frame, one mid-word with the eyes shut, and one for each feeling. The frames line up, so the browser finds the mouth, jaw and eyes by comparing them, cuts them out, and moves them with the voice (`web/lib/mask.ts`). Without a key, or when Gemini says no, the drawn face stays. Gemini only paints. Every word and every voice comes from Sarvam.

### The judge lab

`/judges/[voice]` puts the character in front of a bench of five judges. Every judge is a person with a town, a temper, a face, a voice and a language of their own. They ask out loud, the character answers out loud in their dialect, and the judge reacts out loud and gives two marks. English subtitles run under all of it.

| Looks at | Ballia to Rajkot | Madurai to Guntur | Jaisalmer to Mysuru |
| --- | --- | --- | --- |
| Dialect | Masterni Kusum, Ballia (Bhojpuri) | Vathiyar Sollmani, Madurai (Tamil) | Kaki Kesar, Jaisalmer (Marwari) |
| Emotional punch | Ustad Dard, Hyderabad (Dakhni) | Jatra Nibaran, Kolkata (Bengali) | Lavani Surekha, Kolhapur (Marathi) |
| Realism | Havaldar Shinde, Pune (Marathi) | Tai Bimla, Rohtak (Haryanvi) | Lallan Bhaiya, Patna (Bhojpuri) |
| Delivery, from the measurements | DJ Taar, Bengaluru (Kannada) | Dholi Balkar, Amritsar (Punjabi) | Cinema Srinu, Warangal (Telugu) |
| Staying in character when it makes no sense | Nani Googly, Rajkot (Gujarati) | Ammamma Mirchi, Guntur (Telugu) | Ajji Bombat, Mysuru (Kannada) |

**Nobody gets the same questions.** Sarvam 105B invents five situations out of the character's own life for each bench, and it's told which ones the other benches have used. Each judge then breaks the news in their own way.

**A judge thinks in English and speaks at home.** 105B works out the line first, and a second call puts it into the judge's own tongue. Asked for both at once, the voice and the subtitle drifted apart. A line that leaves the situation it was given, or quotes a number nobody measured, is thrown away.

The judges are a text model. They read the words, what Saaras wrote down and what we measured, and they can't hear. So their marks sit next to the human votes and never go into the score. What was measured also puts a ceiling on what they can give: lost words cap "believed" at 5, and a flat shout caps "feeling" at 6. The rules are in `web/lib/judges.ts` and the cast is in `web/lib/bench.ts`.

The four ready-made voices have already faced all three benches. Those twelve shows are saved files, so they play with no calls to anyone. We rewrote their lines by hand, and the page says so. The marks are the ones 105B gave each answer. A voice you cast yourself gets a live run that nobody edits.

### You against fifteen AI judges

`/friends` plays everyone the same twelve voices, plus two attention checks. We gave the fifteen AI judges that test too, blind, one voice at a time, with the words, what Saaras wrote down and the meter readings. They averaged 1.7 of 12, which is what guessing gets. That run is `bench/judge_ears.ts`, and every answer is in `web/data/ears.json`.

A result is twelve digits in the address (`/friends/012335623033`): one answer for each voice, and no name. The page, the picture and the preview on X are all worked out from those digits, so nothing about a visitor is stored for it (`web/lib/friends.ts`).

### Nobody waits in silence

Casting, judging, translating and publishing send a line to the browser each time a step is really finished, and 105B's answers are read while they're being written. So a tick next to a story or a judge means that part exists. If the server says nothing for 25 seconds, the page stops waiting and offers another try (`web/lib/staged.ts`, `web/components/Cues.tsx`).

### AI judges against human ears

Both sides were asked how far they believed the character, so that's what we compare. Judges marked 1 to 10 and people mark 1 to 5, and both are stretched to 0 to 100. We only say "clash" when they're 20 points or more apart and at least five people have heard that story. Before that the page says it's warming up. The two sides hear different recordings of the same character with the same feeling, and each has its own play button (`web/lib/clash.ts`).

On `/results`, every square of the told-against-heard table plays a voice: the clip most people put there, or a take from the crash lab if nobody has. Clips from the blind test are never used for an empty square, so the page can't give away an answer.

### The model face-off

Every story can be flipped between Sarvam's latest TTS model, Bulbul v4 Flash and Bulbul v3 while it plays, from the same place in the line. The three shapes share one scale. Only the latest model takes feeling tags, so the other two read the line as written, and the page says so. The ready-made voices have all 40 of those extra takes on file.

### Did the voice sell the character?

| Part | Who decides | Share of the score |
| --- | --- | --- |
| Feeling: did people name the feeling the voice was given? | Listeners | 40% |
| Character: did they believe it, from "not for a second" to "completely"? | Listeners | 40% |
| Words: did every word come through? | Saaras and Prism | 20% |

There's no score until ten people have judged both the feeling and the character. Until then the page says how many have. Pace and loudness are measured and shown, but not scored, because there's no right speed for a person. The sums are in `web/lib/score.ts`.

### Limits

Every visitor's build costs real credits, so the server books the cost in the database before it calls Sarvam, and gives it back if the call fails.

| Limit | Amount |
| --- | --- |
| New voices for one visitor | 3 a day |
| New voices from one internet address | 12 a day |
| New voices for everyone | 40 a day (`STUDIO_DAILY_BUILDS`), 100 in total |
| Characters spoken for one voice | 1,600 |
| Characters spoken for everyone | 20,000 a day, 50,000 in total |
| Characters the judges and the character speak in the lab, for one voice | 3,600, about three benches |
| Flash and v3 reading a live voice's stories | 600 for one voice, 4,000 a day for everyone |
| Kept each day for new voices, so judge runs can't use them | 5,000 characters |
| Portrait frames painted | 11 for one voice, 150 a day for everyone (`PORTRAIT_DAILY`) |

New stories count towards the 1,600 characters. The last 170 are kept back for the blind test, so a voice can always be published.

The same words in the same voice are only ever paid for once. Ideas, edited lines and published bots are checked for sexual content, hate, scams and real people before anything is spoken or shown.

Set `STUDIO_DAILY_BUILDS=0` to switch off live building. The four ready-made voices are ordinary files in this repo, so they keep working without Sarvam, and so do the blind test, the crash lab and the results.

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

Three more steps use other Sarvam products. All of them show what they would do until you add `--go`.

```powershell
# the fifteen AI judges take the /friends test (needs Node 22 and ffmpeg)
node --experimental-strip-types bench/judge_ears.ts --go

# Mayura puts the neutral line into nine more languages (bench/suites/india.yaml)
.venv\Scripts\python bench\translate.py --go

# Saaras writes down every clip, and Prism settles spelling differences (web/data/heard.json)
.venv\Scripts\python bench\listen.py --go
```

Run the word check after every new batch of clips. A test fails if you forget.

Run the tests with `.venv\Scripts\python -m pytest`. They work offline and need no key.

## Run the website

You need Node 22 or newer.

```powershell
cd web
npm install
npm run dev
```

Open http://localhost:3000. On your own computer, votes and studio voices are saved in `web/.data`.

To put it online:

1. Create a [Supabase](https://supabase.com) project, open the SQL Editor, and run `web/supabase.sql` and then `web/supabase-studio.sql`.
2. Import this repo in [Vercel](https://vercel.com) and set the root directory to `web`.
3. Add the settings from `web/.env.example` under Environment Variables, then deploy. The studio settings are optional: without them, only the ready-made voices perform, and without the Gemini key every face is drawn.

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
| `india.yaml` | The same neutral sentence in nine more languages. A native speaker can fix a line here and it stays fixed |
| `ladder.yaml` | Three scenes across five levels: one emotion, word stress, Hinglish, Roman-script Hinglish, and a fast switch from whisper to angry to laugh |
| `checks.yaml` | Attention checks, where the clip says which button to press |
| `probes.yaml` | Things the docs don't promise, such as an `[emphasis]` tag |

## Keeping it fair

- **Same words for every model.** Only the latest model supports emotion tags, so they are removed before a line goes to Flash or v3.
- **Same voice where possible.** The latest model and Flash use the same voice. v3 has a separate voice list, so its voice is always different.
- **Same loudness.** Clips that get compared share one level: -16 LUFS, or the loudest that all of them can reach without distorting. Each clip gets one volume change, so quiet and loud moments inside it stay intact.
- **More than one take.** The latest model's delivery varies, so it reads each emotion twice and each stress line three times.
- **Attention checks.** Two clips per round say which button to press. Miss one and your answers are left out of the results.
- **Words are checked apart from feeling.** Saaras only tells us whether the words are right. The results page never scores a feeling by machine, and shows no percentage before 20 answers.
- **Translations start from English.** From Hindi, Mayura repeated itself in several languages, so we translate the English line and read the result back.
- **Some languages use a guest voice.** The latest model has no Malayalam or Odia voice yet, and no woman's voice in Punjabi or Tamil. A Hindi voice reads those, and the site says so.
- **Same clips for friends.** `/friends` plays everyone the same 14 voices in a different order, so a few people are enough to compare.
- **First answers only.** Each person counts once per clip. Votes from shared links are kept apart from random rounds, because the post around a link can sway people.
- **50% is a perfect fool.** If nobody can tell the machine from the human, half the guesses are still right.
- **Roman-script Hindi is a known limit.** Sarvam recommends native script. Level 4 measures the difference and doesn't count it as a bug.

## Sarvam products used

| Product | What it does here |
| --- | --- |
| Sarvam's latest TTS model, v4 Flash and v3 | Speak every test line (`bench/run.py`) every studio voice and all fifteen judges (`web/lib/sarvam.ts`) |
| Sarvam 105B | Writes each character: who they are, their dialect, voice, hello, look, five stories and subtitles (`web/lib/studio.ts`). Plays all fifteen judges and answers them in character (`web/lib/judges.ts`) |
| Mayura | Translates the neutral line (`bench/translate.py`) and each bot's hello |
| Saaras | Writes down every clip, so lost or changed words are caught (`bench/listen.py`, `web/lib/sarvam.ts`) |
| Prism | Decides whether a different spelling is still the same word, and turns away unsafe ideas |

Portraits are painted by Gemini 3.1 Flash Image and animated in the browser. Nothing else on the site uses it.

Every voice and portrait is AI-generated unless the site marks it as human.

## Credits

- Type: [Anek](https://github.com/EkType/Anek) by Ek Type (OFL)
- Motion rules: [Emil Kowalski's skills](https://github.com/emilkowalski/skills) (MIT)
- Design guidance: [Hallmark](https://github.com/Nutlope/hallmark) (MIT), [Impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0) and [Unslop](https://github.com/heydamir/unslop) by @heydamir (CC BY 4.0)
