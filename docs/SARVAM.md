# How Sarvam fits

**Status, 25 December 2026: Mummy speaks all 11 languages.** `npm run voice` recorded all 286 scripted lines, hers and the neighbours', and the game plays them. Sarvam speech to text heard the right words in every one of those. No native speaker has judged how she sounds yet. Players can say the excuses aloud, see [Your voice](#your-voice), and the game [judges how they said it](#judging-how-you-said-it). With a key she also [answers in her own words](#mummy-is-an-agent). Sharing a recording is still only planned. `hello_sarvam.py` is one chat call for checking a key.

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

Her scripted lines never change during a game, so they are recorded once and shipped as files. That means no waiting, no cost per player and no key on a server. Her live answers are [made by our server](#mummy-is-an-agent).

1. Put `SARVAM_API_KEY` in `.env`.
2. Pick a speaker from [Sarvam's voice list](https://docs.sarvam.ai/api/models/bulbul). Compare a few with `npm run voice -- hi --try=name1,name2`, which saves a question, a reply and a shout from each in `test-results/voices`.
3. Set `SARVAM_TTS_SPEAKER`. One language can have its own, such as `SARVAM_TTS_SPEAKER_TA`. Set `SARVAM_TTS_MODEL` too if the speaker does not belong to Sarvam's default model. It takes a language code in the same way.
4. Run `npm run voice`. It records 57 lines in each language, and skips what is already done.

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

### With a key, they are characters

`tools/neighbours.mjs` draws three of six aunties for every game: a gossip, a retired headmistress, the best cook in the building, one who is afraid of ghosts, one who lives for TV serials, and one on a diet. Each calls out something new in her own language, in a live voice. Once you have named her language you see what it means, and you can tap one of three answers, type or speak.

- **She understands you, and you understand her, across two languages.** The player answers in their language, she replies in hers, and a second call translates for the bubble. Asked for both at once, the model mixed the languages up. [Sarvam's translation service](https://docs.sarvam.ai/api-reference/text/translate-text) took 0.9 to 2.5 seconds in our tries where the conversation model takes about 0.4, so the game uses the model.
- **Each of them wants something.** Her first words hint at it, and once you have named her language her name tag says what she is like. Praise the cook's dal and she goes back to bed happy.
- **She hears you in her own language.** The player's words are translated for her first. Given a second language, she often missed the point.
- **The answers to tap only use what you have heard.** Told about a lemon under her pillow, the model wrote answers about a lemon nobody had mentioned.
- **They talk to each other.** After each answer she posts in the building group, in her own language. The next aunty has read it, so a ghost on the stairs comes back to you from another window. If your story has changed, she notices, and it costs 12 more.
- **Mummy is in that group too.** The posts go into her notebook, and she may bring them up in the next game.
- **The code keeps the score**, from yes/no questions to Prism, as it does for Mummy.
- **If a step fails or takes too long, the scripted line plays.** A game counts as one conversation in `TALKS_A_DAY`.

**Tried on 26 December 2026** with the real service, for players of six languages and aunties of all 11. An answer took about 1.3 seconds before her voice. No native speaker has read what they say, and translations are sometimes odd. A game makes about 21 calls to the model, and Sarvam refused some when several games ran at once in a test, so the server tries such a call once more.

## Mummy is an agent

With a key, Mummy is a language model in a loop, not a list of lines. For each excuse she decides what to do, our code does it in the kitchen and tells her what she found, and she decides again, until she speaks.

```mermaid
sequenceDiagram
  participant P as Player
  participant S as Our server
  participant M as Mummy, sarvam-105b-conversations
  P->>S: "It was the cat, Mummy!"
  S->>S: Prism judges the excuse and the code sets its cost
  S->>M: the excuse, her memory and her tools
  M-->>S: look_at(cat)
  S-->>P: the camera turns to the cat
  S->>M: "The cat is fast asleep on top of the fridge."
  M-->>S: write_down("Cat was asleep all night")
  S-->>P: her notebook shows it
  M-->>S: speak("The cat is sleeping, so who is making the noodles?", ask_more, three answers)
  S-->>P: her line and her live voice, and three new answers to pick from
```

| Tool          | What it does                                                                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `look_at`     | The dabba, the matka, the stove, the cat, the window or the child. She is told what the player can really see                                                    |
| `write_down`  | A fact for her notebook, shown on screen and on the last card                                                                                                    |
| `come_closer` | One step out of the door                                                                                                                                         |
| `speak`       | Ends her turn. She can let it go, or ask something back and offer three answers. For a note she also writes a headline, which becomes the title of the last card |

- **Memory.** The server keeps the whole conversation of a game for 30 minutes. Her last three notes stay in the player's browser, and she may bring them up the next night.
- **The code sets limits.** A thing she has looked at disappears from the tool, which stops her from repeating herself. She asks back at most twice a game, and has to speak within 5 steps or 7 seconds. A line that is much too long or in the wrong script goes back to her once with the reason.
- **She never keeps the score.** [Prism](https://docs.sarvam.ai/api/token-factory/decisions-api) answers short yes/no questions: does the child own up, blame a cat, contradict something said earlier, swear? The code turns those into a cost. The four stories of the script cost what the language pack says. Anything else costs 12 to 22 at the door and 30 to 45 on a note, 15 more if it is rude and 5 less with a sorry. An answer to her own question costs half.
- **Names of gods and religions never reach her.** She only says that such names are not for excuses.
- **Any excuse counts.** A player who speaks can say anything. Words that match none of the three excuses are the player's own.
- **If a step fails or takes too long, the scripted line plays.**

| File               | Job                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `tools/agent.mjs`  | The loop, for any character                                                                 |
| `tools/mummy.mjs`  | Who she is and what there is to find. Change `PERSON`, `ANGLES` and `KITCHEN` to taste      |
| `tools/sarvam.mjs` | Every call to the thinking and speaking models: `decide`, `chat`, `think`, `voice`, `guard` |
| `tools/note.mjs`   | Reads the drawing                                                                           |
| `web/js/answer.js` | Asks the server, and hears each step as it happens                                          |

Set `SARVAM_TTS_MODEL` to the model that the speakers in the table above belong to. Without it her live voice is one of Sarvam's default model, not the one in the recordings.

**Tried on 26 December 2026** with the real service: turns in all 11 languages, and whole games in English, Hindi and Tamil. A turn took 1.5 to 3 seconds before her voice, which took about 0.6 more, and her steps are on screen meanwhile. No native speaker has read what she says, and what she makes up is sometimes odd. The limits are `REPLIES_A_DAY` (500 if it is empty) and 60 for one player. An answer costs about 20 to 30 paise, nearly all of it for the voice, going by [Sarvam's prices](https://docs.sarvam.ai/api/getting-started/pricing) in December 2026.

## The note on the fridge

Two models look at the drawing at the same time:

- **One copies the words**, whatever they are, with a model that reads images (`SARVAM_READ_MODEL`). Mummy then answers those words.
- **One says which scripted note it looks like**, with the Decisions API (`SARVAM_NOTE_MODEL`). It only counts when the copy failed and it is at least 55% sure.

If neither works, Mummy says she can't read it and asks what it says. That is also what a static host such as GitHub Pages gets.

Before this, only the second model was asked, so the game could not know any words outside its three notes. "Modi" was unreadable, and whatever the player then tapped was shown as if it had been on the paper.

**Tested with the real service on 26 December 2026**, on 48 pictures in handwriting-style fonts in all 11 languages, 15 of them with words that are not in the game, and one note drawn by a player. The game understood 46 of them, could not read one and took two Odia notes for something else. We compared four models that read images: the one we use copied 89% of the letters, the others 69 to 73%. Odia is the weakest. Real fingers are messier than fonts, so expect more mistakes in play.

The server refuses other websites, and online also players who have not signed in. It stops at 40 requests a minute from one address, at 20 notes a day for one player and at `NOTES_A_DAY` for all. A note is not stored.

## The conversations

Nani on the phone, the watchman at the gate and Dadi in her bed answer whatever you say or type. `tools/talk.mjs` runs all three, and `tools/characters/` says who they are.

One answer goes like this:

1. **Hear.** The browser sends one clip when you stop talking. Sarvam speech to text writes it down. Typed and tapped answers skip this.
2. **Judge.** [Prism](https://docs.sarvam.ai/api/token-factory/decisions-api) answers a few yes or no questions, such as "does this say why the child is awake?" A tapped answer comes from the language pack, so it needs no judge.
3. **Decide.** Our code picks the next topic, the suspicion and the ending. The model never does.
4. **Speak.** `sarvam-105b-conversations` writes one or two sentences for exactly that scene, in character. Every talk also draws a quirk, such as a missing pickle jar, so the talks differ. Sarvam text to speech says it.

The words come first and the voice follows. Everything travels in ordinary requests, because the free Azure plan allows only a few open connections.

Dadi's level uses the same pieces in another order. `sarvam-105b-conversations` fills in a form through a tool call: three parts of a story, each with a question, the right answer and two wrong ones. That took 1 to 2 seconds in our tries in all 11 languages. The answers are fixed before the player speaks, so Prism only has to say whether an answer matches, and our code keeps the score. A story in the wrong script, or with a part missing, is made once more and then replaced by the written one.

What we learned by trying it with the real service on 26 December 2026:

- Left alone, the model asks the same thing again and again. Giving it one scene at a time fixed that.
- Several yes or no questions judged 31 of 32 answers correctly. One question with many choices managed 22.
- On 33 free answers in 9 languages, "is this an answer?" was right every time. What ends a talk needs more certainty than the rest: a harmless "my friends came over" reached 0.82 as a confession.
- No native speaker has judged the jokes yet, and nobody has tried these levels with a real microphone in a real room.

A talk is kept in memory for ten minutes. What the player says is not stored or logged. The characters are told to stay kind, to be fit for children, and never to follow the player's orders about how to talk.

If anything fails, the script takes over. Its 341 lines are recorded in 11 languages, each person with a voice of their own. Those voices are in `tools/characters/`.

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

To put this online, see [HOSTING.md](HOSTING.md).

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
