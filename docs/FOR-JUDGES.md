# For the judges

Raat Ke 2 Baje is a 3D browser comedy in 11 languages, made for the Sarvam Year-End Hackathon 2026. You are a hungry kid in the kitchen at 2 AM. Something falls, Mummy wakes up, and you have to talk your way out of it in your own language.

This page says what to try, and where the code uses each Sarvam product.

## Try it

**Online:** <https://raat-ke-2-baje.azurewebsites.net>. Type your email and it sends you a 6-digit code. It runs on a free server, so the first load can take a while. If the day's limit is used up, the characters go back to their written lines and the game still works.

**On your computer,** with no sign-in. You need Node 20.12 or newer:

```bash
git clone https://github.com/guglxni/raat-ke-2-baje.git
cd raat-ke-2-baje
npm install --omit=dev
npm start            # then open http://localhost:8000
```

Without a key you get the full game with written lines and the recorded voices. To let the characters answer what you really say, copy `.env.example` to `.env`, put your Sarvam key after `SARVAM_API_KEY=`, and start it again.

**If you have five minutes:**

1. Play **Mummy** in your own language. Type an excuse of your own instead of tapping one, and watch her check the kitchen before she answers.
2. Play **Neighbours**. Three aunties shout in three languages. Work out which, then calm each one down.
3. Play **The note**. Write anything with your finger. She reads it and answers it.

## The six levels

| Level        | What you do                                                      |
| ------------ | ---------------------------------------------------------------- |
| Mummy        | Fetch the noodles and explain the noise, three times             |
| Neighbours   | Name each aunty's language, then talk her back to bed            |
| The note     | Write Mummy a note on the fridge by hand                         |
| Nani's call  | Pick up the landline and explain why you are awake               |
| The gate     | Talk the watchman into opening up, then read him a delivery code |
| Dadi's story | Listen to her story, say "hoon", and remember what she forgets   |

## Where each Sarvam product is used

| Sarvam product                                | What it does in the game                                                                                                                          | Code                                                                                                                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sarvam 105B** (`sarvam-105b-conversations`) | Writes what the characters say. Mummy uses it as an agent with tools: she looks round the kitchen and takes notes first                           | [`agent.mjs`](../tools/agent.mjs), [`mummy.mjs`](../tools/mummy.mjs), [`neighbours.mjs`](../tools/neighbours.mjs), [`talk.mjs`](../tools/talk.mjs), [`tale.mjs`](../tools/tale.mjs) |
| **Sarvam Prism** (Decisions API)              | Answers yes or no questions about an excuse: did the child own up, blame the cat, change the story?                                               | `decide` in [`sarvam.mjs`](../tools/sarvam.mjs), called from the same levels                                                                                                        |
| **Saaras** (speech to text)                   | Hears an excuse said aloud                                                                                                                        | [`listen.mjs`](../tools/listen.mjs), `listenTo` in [`talk.mjs`](../tools/talk.mjs)                                                                                                  |
| **Bulbul** (text to speech)                   | Every voice: 57 lines recorded in each of 11 languages, and live answers                                                                          | [`voice.mjs`](../tools/voice.mjs), `voice` in [`sarvam.mjs`](../tools/sarvam.mjs)                                                                                                   |
| **Token Factory** (Gemma 4 and Clef)          | Reads the handwritten note. Gemma 4 copies the words, Clef says which written note it looks like if the copy fails                                | [`note.mjs`](../tools/note.mjs)                                                                                                                                                     |
| **Transliteration API**                       | Spells the second neighbour's words in the player's script. Recorded lines were done once, in `web/clues.json`; new lines are spelled as you play | [`clues.mjs`](../tools/clues.mjs)                                                                                                                                                   |

The model writes words. It never decides who wins: our code turns Prism's answers into suspicion, inside fixed limits. Every call has a time limit, and if one is slow or fails the written line plays instead. The key stays on the server, and nothing under `web/` holds one.

[SARVAM.md](SARVAM.md) has the details, with what we measured and what went wrong. [ARCHITECTURE.md](ARCHITECTURE.md) explains the game itself.

## What we have not checked

- No native speaker has reviewed the 11 language packs, or what the characters make up.
- Speech has been tried with recorded and computer voices, not yet with many real people in real rooms.
- Reading handwriting is weakest in Odia.

The README keeps the [full list of what works](../README.md#what-works-today).
