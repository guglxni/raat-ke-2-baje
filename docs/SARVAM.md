# How Sarvam fits

**Status, 25 December 2026: Mummy speaks all 11 languages.** `npm run voice` recorded her 165 scripted lines and the game plays them. Sarvam speech to text heard the right words in every recording. No native speaker has judged how she sounds yet. Players can say the excuses aloud, see [Your voice](#your-voice). Everything else on this page is the plan, and it will be corrected as each part lands. `hello_sarvam.py` is one chat call for checking a key.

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
4. Run `npm run voice`. It records 15 lines in each language, about 6,100 characters in all, and skips what is already done.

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

## Your voice

The player says one of the three excuses. Its words light up as they are heard, and the excuse becomes the answer.

1. `mic.js` opens the microphone, and `listen.js` sends 16 kHz sound to `/listen` on our own server once Mummy has stopped talking.
2. `tools/listen.mjs` adds the key and passes the sound to Sarvam. It turns away other websites, and accepts only the game's 11 languages, at most 25 seconds an answer, and 150 requests a minute from one address. It stores and logs nothing.
3. `match.js` compares the words with the three excuses. It forgives spelling and half-finished words, and ignores words that all three share, such as "Mummy". If it is not sure, the player is asked to say it again.

There are two ways to Sarvam, and the game picks by itself:

| Way          | Sarvam service                    | How the words arrive                                 | Tried with the real service                   |
| ------------ | --------------------------------- | ---------------------------------------------------- | --------------------------------------------- |
| Live         | Realtime speech to text, a socket | While the player talks                               | Not yet, only with a stand-in for the service |
| Clip by clip | Speech to text, one request each  | The sound so far, sent again about every half second | Yes, whole games                              |

Clip by clip takes over when the live connection does not start within 2.5 seconds, or breaks.

We measured it with a computer voice saying all 99 excuses: 98 were matched to the right one and none to a wrong one. The miss is the Tamil cat, "பூனை", heard as "புனே". Real people, accents and noisy rooms are not measured yet.

Sarvam also accepts a list of expected words. We do not use it: given the excuses as hints, it heard one of them in two seconds of silence.

To put this online, run `npm start` on a host with `https`, set `HOST=0.0.0.0` and give it `SARVAM_API_KEY` as a secret. Behind a proxy that hides player addresses, the limit of 150 a minute is shared by everyone.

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
