# How Sarvam fits

**Status, 25 December 2026: Mummy speaks all 11 languages.** `npm run voice` recorded all 286 scripted lines, hers and the neighbours', and the game plays them. Sarvam speech to text heard the right words in every recording. No native speaker has judged how she sounds yet. Players can say the excuses aloud, see [Your voice](#your-voice), and the game [judges how they said it](#judging-how-you-said-it). Everything else on this page is the plan, and it will be corrected as each part lands. `hello_sarvam.py` is one chat call for checking a key.

## The idea

The scripted game already works, so each Sarvam product replaces one scripted part and falls back to it.

| Part of the game                   | Sarvam product              | If it fails or is slow          |
| ---------------------------------- | --------------------------- | ------------------------------- |
| You say your excuse out loud       | Saaras (speech to text)     | Tap one of the three excuses    |
| How believable was that?           | Prism (typed decisions)     | The scores in the language pack |
| Mummy answers what you really said | `sarvam-105b-conversations` | The scripted reply              |
| Mummy's voice                      | Bulbul (text to speech)     | The speech bubble alone         |

```mermaid
sequenceDiagram
  participant P as Player
  participant G as Game
  participant S as Our server
  participant V as Sarvam
  P->>G: holds to talk
  G->>S: short audio clip, language
  S->>V: speech to text
  V-->>S: what you said
  par
    S->>V: score the excuse
  and
    S->>V: write Mummy's reply
  end
  S->>V: speak the reply
  S-->>G: words, score, audio
  Note over G: four footsteps play while this happens
  G-->>P: Mummy speaks
```

## Mummy's voice

Her scripted lines never change during a game, so they are recorded once and shipped as files. That means no waiting, no cost per player and no key on a server. Live replies will need the server in the diagram above.

1. Put `SARVAM_API_KEY` in `.env`.
2. Pick a speaker from [Sarvam's voice list](https://docs.sarvam.ai/api/models/bulbul). Compare a few with `npm run voice -- hi --try=name1,name2`, which saves a question, a reply and a shout from each in `test-results/voices`.
3. Set `SARVAM_TTS_SPEAKER`. One language can have its own, such as `SARVAM_TTS_SPEAKER_TA`. Set `SARVAM_TTS_MODEL` too if the speaker does not belong to Sarvam's default model. It takes a language code in the same way.
4. Run `npm run voice`. It records 26 lines in each language, and skips what is already done.

`web/voice/index.json` maps the exact words to a file. If somebody edits a line, the old recording no longer matches, so Mummy shows the bubble without saying the old words. `npm run check` lists those lines, and `npm run voice` records them again. After changing the speaker, add `--force`.

These speakers made the recordings in the repository. Punjabi uses Sarvam's default model, because the newer catalogue had no Punjabi woman.

| Language  | Speaker                      | Language | Speaker                    |
| --------- | ---------------------------- | -------- | -------------------------- |
| Hindi     | `priya_hi_recovery`          | Marathi  | `ishita_mr_conversational` |
| English   | `simran_en_recovery`         | Gujarati | `pooja_gu_conversational`  |
| Kannada   | `chaitra_kn_conversation`    | Bengali  | `roopa_bn_conversational`  |
| Tamil     | `thenmozhi_ta_customer`      | Punjabi  | `priya`                    |
| Telugu    | `harika_te_stories_dramatic` | Odia     | `barsha_or_stories`        |
| Malayalam | `anagha_ml_companion`        |          |                            |

In the game, her voice is muffled while she is behind the door and clears as she gets closer. Answering cuts her question off. The mute button covers her too.

The recorder also made seven newer lines in each language: two that the neighbours answer with, and five about the note on the fridge.

## The neighbours

Three aunties call out in three languages, using the recordings above. For the second one, the bubble shows her words spelled in the player's own script. The words never change, so `npm run clues` makes all 108 once and saves `web/clues.json`.

- **To and from English letters: [Sarvam transliteration](https://docs.sarvam.ai/api-reference/text/transliterate-text).** Bengali, Gujarati, Kannada, Telugu and Malayalam come out better if they are put in Hindi's script first, and Punjabi if it is sent one word at a time.
- **Between two Indian scripts: `tools/script.mjs`.** Sarvam does not do this directly, and going through English letters lost too much: a Punjabi "now" came back in Hindi letters as "I". The script moves each letter to its twin and handles the places where the scripts differ.

No native reader has checked the clues yet.

## The note on the fridge

The browser sends the drawing to `POST /api/note` on our server (`tools/note.mjs`). The server sends it to Sarvam's [Decisions API](https://docs.sarvam.ai/api/token-factory/decisions-api), with a model that reads images, and asks one question with four answers: it owns up, it says water, it blames the cat, or it can't be read. The game gets one of those words and nothing else, and its score comes from the language pack.

With a plain description of each answer, the model took most notes in the southern scripts for a confession. So each answer also carries the player's own lines from the language pack, which shows it what the words look like.

Below 55% certainty, after 6 seconds, or without a server, Mummy says she can't read it and asks what it says. That is also what a static host such as GitHub Pages gets.

**Tested with the real service on 26 December 2026**, on 70 pictures in handwriting-style fonts, in all 11 languages. It read 52 correctly, asked about 17 and got one wrong. Odia is the weakest: it asked about most of those notes. The certainty limit was chosen on the same pictures, and real fingers are messier than fonts, so expect it to ask more often in play. An answer takes about half a second.

The server refuses other websites and stops at 20 notes a minute, so that nobody can spend the key. A note is not stored. `SARVAM_NOTE_MODEL` changes the model.

## Your voice

The player says one of the three excuses. Its words light up as they are heard, and the excuse becomes the answer.

1. `mic.js` opens the microphone, and `listen.js` sends 16 kHz sound to `/listen` on our own server once Mummy has stopped talking.
2. `tools/listen.mjs` adds the key and passes the sound to Sarvam. It turns away other websites, and accepts only the game's 11 languages, at most 25 seconds an answer, and 150 requests a minute from one address. It stores and logs nothing.
3. `match.js` compares the words with the three excuses. It forgives spelling and half-finished words, and ignores words that all three share, such as "Mummy". If it is not sure, the player is asked to say it again.

There are two ways to Sarvam, and the game picks by itself:

| Way          | Sarvam service                    | How the words arrive                                 | Tried with the real service                   |
| ------------ | --------------------------------- | ---------------------------------------------------- | --------------------------------------------- |
| Live         | Realtime speech to text, a socket | While the player talks                               | Not yet, only with a stand-in for the service |
| Clip by clip | Speech to text, one request each  | The sound so far, sent again about every half second | Yes, a whole game in all 11 languages         |

Clip by clip takes over when the live connection does not start within 2.5 seconds, or breaks.

We measured it with a computer voice saying all 99 excuses: 98 were matched to the right one and none to a wrong one. The miss is the Tamil cat, "பூனை", heard as "புனே". Real people, accents and noisy rooms are not measured yet.

Sarvam also accepts a list of expected words. We do not use it: given the excuses as hints, it heard one of them in two seconds of silence.

To put this online, run `npm start` on a host with `https`, set `HOST=0.0.0.0` and give it `SARVAM_API_KEY` as a secret. Behind a proxy that hides player addresses, the limit of 150 a minute is shared by everyone.

## Judging how you said it

Sarvam's speech to text returns words, times and speakers, but nothing about tone (checked 25 December 2026). So the game judges tone by itself, in `web/js/tone.js`, with loudness, pauses and pitch. [pitchy](https://github.com/ianprime0509/pitchy) (MIT, 26 KB packed) finds the pitch. It runs in the browser, sends nothing, keeps no sound, and knows no language, so it works the same in all 11.

| What it hears                                       | Verdict | Suspicion |
| --------------------------------------------------- | ------- | --------- |
| No vocal cords in the voice                         | whisper | +4        |
| Very loud, or 10 dB louder than this player's usual | shout   | +12       |
| More than 38% of the answer is pauses               | shaky   | +6        |
| None of these                                       | steady  | -4        |

Only an answer said aloud is judged. Tapping costs what it always did.

It hears delivery, not feelings: it can't tell a happy voice from a scared one. `npm test` checks it on a recorded line in each language, with the whisper, shout and pauses made by code. The limits still need trying on real players and real phones.

Speech emotion models were the other choice. None fitted:

| Model                                                                                             | Why not                                                                                         |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [wav2vec2 emotion, ONNX](https://huggingface.co/onnx-community/wav2vec2-emotion-recognition-ONNX) | MIT, but trained on about 12,000 clips of acted English                                         |
| [emotion2vec web distill](https://huggingface.co/thomashallock/emotion2vec-web-distill)           | 9.7 MB, but mostly English, unclear commercial terms, and misses most emotion in natural speech |
| [emotion2vec+ base](https://huggingface.co/emotion2vec/emotion2vec_plus_base)                     | About 90 million parameters, too heavy for a phone game, and its own licence                    |
| [audEERING wav2vec2](https://github.com/audeering/w2v2-how-to)                                    | Non-commercial licence                                                                          |

## Rules

1. **The key stays on a server.** The browser talks to our server, never to Sarvam. Nothing under `web/` may contain a key.
2. **The game keeps the score.** The model may write words. It does not decide who wins: suspicion changes stay inside fixed limits set in code.
3. **Mummy's memory is explicit.** The server receives the list of excuses so far, so a changed story is a fact, not a guess.
4. **Everything has a time limit.** If a reply is not ready when the footsteps end, the scripted line plays.
5. **Voices are kept only for the turn.** Recordings are not stored unless the player chooses to share one.
6. **Model names are settings.** The voice model is read from the environment, so changing it needs no code change.

## Tools for building it

```bash
npm install -g @sarvam/cli && sarvam login   # official CLI, signs in with a one-time code
uvx sarvam-mcp                               # official MCP server, also set up in .mcp.json
```

The MCP server reads `SARVAM_API_KEY` from the environment, or `api_key = ...` in `~/.sarvam/credentials`. Packages with similar names on npm are not from Sarvam.

- [API documentation](https://docs.sarvam.ai/api/getting-started/welcome)
- [MCP server](https://docs.sarvam.ai/api/developer-tools/mcp)
