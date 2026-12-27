# Rules for AI coding agents

Raat Ke 2 Baje is a static 3D browser game with one job: make a 2 AM kitchen raid funny in 11 Indian languages. Read `docs/ARCHITECTURE.md` before you change code, and `docs/SARVAM.md` before you touch voice or chat.

## Commands

| Command                   | Use                                                    |
| ------------------------- | ------------------------------------------------------ |
| `npm start`               | Play at http://localhost:8000                          |
| `npm run check`           | Language packs, files, syntax, leaked keys, formatting |
| `npm test`                | Voices, tone, later levels, then a game per ending     |
| `npm test -- --all`       | Every language at 360 px                               |
| `npm run test:speak`      | Only the speaking tests                                |
| `npm run test:players`    | Only signing in and speaking turns (Node 22.13+)       |
| `npm run test:score`      | Only the score, its picture and the dare links         |
| `npm run voice -- --list` | Which of Mummy's lines have no recording               |
| `npm run clues`           | Neighbours' words in every script                      |
| `npm run format`          | Format our code                                        |
| `npm run models -- dabba` | Export one prop from `models/`                         |

Run `check` and `test` before you say that something works. Set `CHROME_PATH` to use an installed Chrome.

## Hard rules

1. **No keys.** Not in code, logs, tests, screenshots or anything under `web/`. Read them from the environment. Do not invent dummy keys.
2. **No build step.** The game must run from a plain static server.
3. **Every player-facing word lives in `web/lang`,** in all 11 packs, with the same keys and scores.
4. **Do not set `"reviewed": true`.** Only a native speaker's review does that.
5. **The scripted game always works.** Physics, network and voice are extras with a fallback.
6. **Say what is true.** The README lists what works and what is planned. Move a line only when you have run it.
7. **Do not edit `web/vendor`.** Replace a file with a new release, and update `THIRD_PARTY_NOTICES.md`.
8. **Voice model names are settings.** Read them from the environment. Never write one into code, docs, logs or screenshots.

## Style

- Plain words. No em dashes anywhere: use commas, colons, brackets or full stops.
- Smallest change that works. Comments explain why, not what.
- Colours and spacing come from the variables at the top of `web/style.css`.
- Commit messages say what changed for the player.

## Traps

- Do not send the three excuses to speech to text as hints. With hints it hears an excuse in plain silence. `match.js` does the forgiving instead.
- Clamp the input of `pow()` in shaders. One invalid pixel turns the whole screen black through bloom.
- `postprocessing` needs three.js below 0.188.
- Headless browsers here have no GPU. Test with `?q=0`, and look at `?q=2` in a still before you change light or materials.
- The kid's blanket reacts to speed. Placing him somewhere is fine; the code treats a jump of more than 0.4 units as placed, not walked.
