<div align="center">

<img src="docs/media/banner.webp" alt="Raat Ke 2 Baje: a kid in a red blanket stands in a moonlit kitchen while light glows under Mummy's door" width="100%">

# Raat Ke 2 Baje

**It is 2 AM and you are hungry. Sneak through the kitchen, make noodles, and talk your way past Mummy.**
<br>
A 3D browser comedy in 11 languages, built for the Sarvam Year-End Hackathon 2026.

[![CI](https://github.com/guglxni/raat-ke-2-baje/actions/workflows/ci.yml/badge.svg)](https://github.com/guglxni/raat-ke-2-baje/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-b8442c.svg)](LICENSE)
[![Languages](https://img.shields.io/badge/languages-11-247b76.svg)](#languages)
[![three.js](https://img.shields.io/badge/three.js-0.187-17606b.svg)](https://threejs.org)
[![No build step](https://img.shields.io/badge/build%20step-none-d99a34.svg)](#run-it)

[**Play it**](https://raat-ke-2-baje.azurewebsites.net) · [Run it](#run-it) · [How to play](#how-to-play) · [Architecture](docs/ARCHITECTURE.md) · [For judges](docs/FOR-JUDGES.md) · [Sarvam plan](docs/SARVAM.md) · [Fix a translation](docs/TRANSLATING.md)

</div>

![A short clip: the kid hops to the shelf, a dabba falls, Mummy asks who is there, and the kid blames the cat](docs/media/gameplay.webp)

## Contents

- [Why this game](#why-this-game)
- [How to play](#how-to-play)
- [Screens](#screens)
- [Languages](#languages)
- [Run it](#run-it)
- [What works today](#what-works-today)
- [How it is built](#how-it-is-built)
- [Tests](#tests)
- [Repository layout](#repository-layout)
- [Contributing](#contributing)
- [Credits and licence](#credits-and-licence)

## Why this game

Almost every Indian house has the same 2 AM story: one steel dabba, one loud clang, and one question from the next room. The funny part is never the noodles. It is the excuse, and how it sounds in your own language.

So the game is about excuses. Mummy remembers what you told her. Change your story and she notices. Tell the truth and she might just ask for two packets.

## How to play

Play at <https://raat-ke-2-baje.azurewebsites.net>. You sign in with a 6-digit code sent to your email. It runs on a small free server, so the first load can be slow. Or [run it yourself](#run-it), without signing in.

1. **Walk.** Tap the floor, or use the arrow keys or WASD. A glowing ring marks the next thing to fetch.
2. **Something falls.** It always does.
3. **Answer Mummy** before the matchstick burns out. Tap an excuse, press 1, 2 or 3, or [say it aloud](#speak-your-excuses).
4. **Watch her face.** Asleep, awake, angry. At 75 suspicion the light comes on.

| What you do                           | What it costs                   |
| ------------------------------------- | ------------------------------- |
| Ask for water                         | A little suspicion              |
| Say you are studying                  | More                            |
| Blame the cat                         | The most, and the cat hears you |
| Change your story between questions   | 12 extra                        |
| Say nothing until the match burns out | 25                              |
| Whisper, stumble or shout your answer | 4, 6 or 12 extra                |
| Say it steadily                       | 4 less                          |
| Tell the truth at the last question   | Suspicion goes down             |

There are three endings: caught, got away with it, and the two-packet win.

### Dare a friend

Your score is 100 minus Mummy's suspicion at the end, and 25 at most when you are caught. **Share score** on the last card makes a picture of it, in your language, for a post or a story. Send it with your phone's share menu, save it, or pass on the link by WhatsApp or X. The link opens the same level in the same language and shows the score to beat. Your friend signs in and plays; you do not play at the same time.

### More levels

Pick a level on the title card. Winning one offers the next.

- **Neighbours.** The cooker whistle woke three aunties, and each shouts in a different Indian language. Work out which one, and the kid hushes her in it. First you see her own script, then her words in your script, then you only hear her. Two mistakes wake Mummy. With a Sarvam key every aunty is somebody new. Get her language right and you see what she means and what she is like, say "Always hungry" or "Afraid of ghosts". Tell her something she will like, and she goes back to bed. She answers in her language, and then gossips about it in the building group, where the next aunty reads it. The last card shows every conversation in order, and how each one ended.
- **The note.** The noodles are gone. Write Mummy a note with your finger and stick it on the fridge. Own up, blame the cat, or write anything you like. If she can't read it, she asks you what it says.

And three where you say or type whatever you like:

- **Nani's call.** The landline rings at 2 AM. Nani wants to know why you are awake, what you ate, and where Mummy is. Don't whisper: that makes her suspicious.
- **The gate.** Your noodles are outside and the watchman won't open. Talk him round, then read him the delivery code.
- **Dadi's story.** She tells you a bedtime story, a new one every time. Say "hoon" while she tells it, and remember the details, because she forgets them and asks you.

With a Sarvam key on the server, they answer what you really said. Without one, you pick from written answers.

## Screens

<table>
<tr>
<td width="50%"><img src="docs/media/question.webp" alt="Mummy asks who dropped the dabba, with three excuses to pick from"><br><sub><b>The question.</b> Three excuses and a burning matchstick.</sub></td>
<td width="50%"><img src="docs/media/shout.webp" alt="Mummy shouts in a jagged yellow bubble while the screen edges turn red"><br><sub><b>One cat too many.</b> Suspicion is past the limit.</sub></td>
</tr>
<tr>
<td><img src="docs/media/caught.webp" alt="The Caught card lists every excuse and Mummy's reply"><br><sub><b>Caught.</b> Your excuses, read back to you.</sub></td>
<td><img src="docs/media/menu.webp" alt="The title card with eleven language buttons"><br><sub><b>The menu.</b> All 11 languages, one tap each.</sub></td>
</tr>
</table>

<p align="center">
<img src="docs/media/phone-tamil.webp" alt="The game on a phone in Tamil" width="31%">
<img src="docs/media/phone-bengali.webp" alt="The game on a phone in Bengali" width="31%">
<img src="docs/media/phone-kannada.webp" alt="The game on a phone in Kannada" width="31%">
</p>

The Neighbours level, with a Sarvam key:

<p align="center">
<img src="docs/media/neighbour-guess.webp" alt="An aunty at the window calls out in Malayalam, with three languages to pick from" width="31%">
<img src="docs/media/neighbour-answer.webp" alt="Her words in English, her name tag says Always hungry, and three answers to pick from or your own to type" width="31%">
<img src="docs/media/neighbour-recap.webp" alt="The last card lists each conversation in order and how it ended" width="31%">
</p>

## Languages

Every label and every scripted line is written in each language, not translated on the fly. What the characters make up with a Sarvam key is new each time, and the neighbours' words are translated as you play.

| Language  | File                          | Checked by a native speaker |
| --------- | ----------------------------- | --------------------------- |
| Hindi     | [`hi.json`](web/lang/hi.json) | Not yet                     |
| English   | [`en.json`](web/lang/en.json) | Not yet                     |
| Kannada   | [`kn.json`](web/lang/kn.json) | Not yet                     |
| Tamil     | [`ta.json`](web/lang/ta.json) | Not yet                     |
| Telugu    | [`te.json`](web/lang/te.json) | Not yet                     |
| Malayalam | [`ml.json`](web/lang/ml.json) | Not yet                     |
| Marathi   | [`mr.json`](web/lang/mr.json) | Not yet                     |
| Gujarati  | [`gu.json`](web/lang/gu.json) | Not yet                     |
| Bengali   | [`bn.json`](web/lang/bn.json) | Not yet                     |
| Punjabi   | [`pa.json`](web/lang/pa.json) | Not yet                     |
| Odia      | [`od.json`](web/lang/od.json) | Not yet                     |

These are drafts. If your mother would never say it that way, [please fix it](docs/TRANSLATING.md).

## Run it

You need Node 20.12 or newer. `npm install` gets the two packages that the server uses for signing in by email. There is nothing to build.

```bash
git clone https://github.com/guglxni/raat-ke-2-baje.git
cd raat-ke-2-baje
npm install --omit=dev
npm start
```

Open <http://localhost:8000>. To try it on your phone, run `HOST=0.0.0.0 npm start` and open your computer's address on the same Wi-Fi. Any static file server pointed at `web/` works too.

### Picture quality

The game picks a level for your device and steps down by itself if frames are slow. You can also force one:

| Address | What you get                                              |
| ------- | --------------------------------------------------------- |
| `/?q=2` | Everything: glow, soft contact shadows, film grain        |
| `/?q=1` | Glow and grain, no contact shadows. The default on phones |
| `/?q=0` | Plain rendering, for old devices                          |

### Speak your excuses

Copy `.env.example` to `.env`, put your Sarvam key in it, and run `npm start`. The menu then has a switch, "Say your excuses aloud". Turn it on, allow the microphone, and when Mummy has finished asking, say one of the three excuses. The one you are saying lights up word by word, then becomes your answer. Tapping still works. With a key you can also type whatever you like to Mummy.

The key stays in the local server, `tools/serve.mjs`. On a plain static host such as GitHub Pages there is no server to hold it, so the switch is hidden and players tap. Browsers allow the microphone only on `localhost` or over `https`, so a phone on your Wi-Fi can play but not speak.

### Check your Sarvam key

The game never needs a key when you tap. Speaking to it, recording Mummy's voice, making the neighbours' clues and reading the note on the fridge do. To confirm that yours works:

```bash
cp .env.example .env          # then paste your key into .env
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python hello_sarvam.py
```

### Record Mummy's voice

Add your key and a speaker name to `.env`, then:

```bash
npm run voice -- --list          # what is missing, without calling Sarvam
npm run voice -- hi --try=a,b,c  # hear three lines from each speaker first
npm run voice -- hi              # record Hindi; with no language, all 11
```

[docs/SARVAM.md](docs/SARVAM.md#mummys-voice) has the settings.

### Neighbours and the note

```bash
npm run clues                    # spell the neighbours' words in every script, once
npm start                        # with a key in .env, Sarvam reads the note on the fridge
```

`.env` is ignored by git. Never put a key in anything under `web/`, because everyone who opens the page can read it.

## What works today

| Part                                                                | State                                                          |
| ------------------------------------------------------------------- | -------------------------------------------------------------- |
| 3D kitchen, characters, falling things, sound                       | Working                                                        |
| Three questions, suspicion, story memory, three endings             | Working                                                        |
| 11 languages                                                        | Working, drafts                                                |
| One Sarvam chat call from Python                                    | Working with a key                                             |
| Mummy's voice (Sarvam text to speech)                               | Working in all 11 languages                                    |
| Neighbours level, with the recorded voices                          | Working in all 11 languages                                    |
| Neighbours' words in your script (transliteration)                  | Working, not checked by readers                                |
| The note on the fridge, with Mummy asking what it says              | Working in all 11 languages                                    |
| Sarvam reading your handwriting, any words                          | Working with a key, Odia is weak                               |
| Neighbours' answers and Mummy's note lines, out loud                | Working in all 11 languages                                    |
| Saying one of the three excuses (Sarvam speech to text)             | Working with `npm start` and a key                             |
| Saying your answer aloud in the two later levels                    | Tested with a stand-in, not with the real service              |
| Judging how you say it (loudness, pauses, pitch)                    | Working on test audio, limits not tuned on real players        |
| Making up your own excuse, typed, written on the note or spoken     | Working with a key, speaking not yet tried by a person         |
| Neighbours who make up their own lines, answer you and gossip       | Working with a key, no native speaker has read them            |
| Mummy as an agent: looks round, takes notes, asks back, speaks live | Working with a key                                             |
| Talking to Nani, the watchman and Dadi, typed or tapped             | Working with a key, scripted without one                       |
| Talking to them out loud                                            | Tested with a stand-in for the microphone, not yet by a person |
| Sharing the recording of your worst excuse                          | Planned                                                        |

Without a key Mummy's lines are scripted, and she speaks the ones that have been recorded. With a key she makes up her answers. [docs/SARVAM.md](docs/SARVAM.md) explains how each Sarvam product fits, and what the game does when one is slow or down.

## How it is built

Plain HTML, CSS and JavaScript modules. No framework, no bundler, no image files, and no sound files except Mummy's recorded lines.

```mermaid
flowchart LR
  P([Player]) -->|tap or key| M[main.js<br/>turns, suspicion, words]
  L[(lang/*.json<br/>11 packs)] --> M
  M -->|move, drop, cook| K[kitchen.js<br/>room, light, camera]
  G[(models/*.glb<br/>16 props)] --> K
  T[textures.js<br/>painted on canvas] --> K
  K --- C[kid.js, mummy.js, cat.js]
  K --- F[fx.js<br/>steam, dust, sparks]
  K -.->|if it loads| R[physics.js<br/>Rapier]
  M --> A[audio.js<br/>synthesised sound]
```

- **Props are code.** Each dabba, cooker and matka is a short [Sculta](https://github.com/wrong-nebula/sculta) script in `models/`, exported to GLB.
- **Surfaces are drawn, not downloaded.** Tiles, curtains, calendar and skyline are painted on a canvas as the game loads.
- **Mummy is recorded once.** `npm run voice` turns her lines into MP3 files with Sarvam text to speech. The game plays those files, so players need no key and wait for nothing.
- **Other sound is synthesised.** Clangs, the cooker whistle, the meow and the tiptoe tune all come from WebAudio. The tune speeds up with suspicion.
- **Physics is optional.** Rapier loads in the background. If it fails, falling things follow a simple arc and the game carries on.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the turn loop, the language pack format and the rendering tiers.

## Tests

```bash
npm install                      # with the test tools this time
npx playwright install chromium
npm run check                    # language packs, files, syntax, leaked keys, formatting
npm test                         # voices, tone and the later levels with stand-ins, then three full games
npm run test:score               # the score, its picture and the links that dare a friend
node tests/levels.mjs --all      # the two later levels in every language
node tests/talk.mjs --all        # the three conversations in every language
npm test -- --all                # plays every language on a 360 px phone screen
```

The playthrough opens a real browser, walks the kid to each spot, answers Mummy, and fails if the ending is wrong, a word is cut off or anything reaches the error console. GitHub Actions can run both too, started by hand from the Actions tab.

Not covered: real people speaking, real phones, frame rate, and how it sounds.

## Repository layout

| Path              | What it holds                                                     |
| ----------------- | ----------------------------------------------------------------- |
| `web/`            | The whole game. Deploy this folder as it is                       |
| `web/js/`         | Our code                                                          |
| `web/lang/`       | One JSON file per language                                        |
| `web/models/`     | Exported props                                                    |
| `web/voice/`      | Mummy's recorded lines, and the index that finds them             |
| `web/vendor/`     | Third-party libraries and fonts, with licences                    |
| `models/`         | Sculta source for every prop. `npm run models` exports them       |
| `tools/`          | Server, speech relay, checks, model export and voice recorder     |
| `tests/`          | Browser playthroughs                                              |
| `docs/`           | Architecture, Sarvam plan and translation guide                   |
| `hello_sarvam.py` | One Sarvam chat call                                              |
| `.mcp.json`       | Adds the official Sarvam MCP server to Claude Code. No key inside |
| `AGENTS.md`       | Rules for AI coding agents working here                           |

## Contributing

Native speakers are the most useful people here. Start with [docs/TRANSLATING.md](docs/TRANSLATING.md); you can fix a line in the browser without installing anything. For code, see [CONTRIBUTING.md](CONTRIBUTING.md). For anything about keys or security, see [SECURITY.md](SECURITY.md).

## Credits and licence

Made by [Aaryan Guglani](https://github.com/guglxni) with help from Claude. Code, props and writing are under the [MIT licence](LICENSE).

The game stands on three.js, postprocessing, n8ao, Rapier, Sculta and Ek Type's Baloo 2 fonts. Versions and licences are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This is an independent hackathon entry. It is not made or endorsed by Sarvam AI.
