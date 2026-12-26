# Architecture

The game is a static site. `web/index.html` loads `web/js/main.js`, which loads the scene and all 11 language packs, then runs the turns. Nothing is bundled: browsers load the modules directly through an import map.

## Modules

| File          | Job                                                            | Knows about                        |
| ------------- | -------------------------------------------------------------- | ---------------------------------- |
| `main.js`     | Turns, suspicion, input, every word on screen                  | The world API, `audio` and `voice` |
| `levels.js`   | The neighbours and the note on the fridge                      | What `main.js` hands it            |
| `kitchen.js`  | Room, light, camera, picture quality, movement round furniture | Characters, `fx`, textures         |
| `kid.js`      | The kid: hop, moods, eyes, blanket                             | `util`                             |
| `mummy.js`    | Her silhouette in the doorway                                  | `util`                             |
| `cat.js`      | Sleeps on the fridge, stares when blamed                       | `util`                             |
| `fx.js`       | Steam, sparks, confetti, moonbeam and dust                     | `util`                             |
| `physics.js`  | Rapier world for the dabba, lid, packets and glass             | Nothing else                       |
| `textures.js` | Surfaces painted on a canvas                                   | `util`                             |
| `audio.js`    | All sound                                                      | Nothing else                       |
| `voice.js`    | Finds and plays Mummy's recorded lines                         | `audio`                            |
| `mic.js`      | The microphone: raw mono sound for whoever subscribes          | Nothing else                       |
| `listen.js`   | The player's voice into words, through our server              | `mic`                              |
| `answer.js`   | Asks our server for Mummy's own words                          | `voice`                            |
| `match.js`    | Which excuse those words are, and which words were said        | Nothing else                       |
| `util.js`     | Materials, mesh helpers, a damped spring                       | three.js                           |

`main.js` never touches three.js objects directly. It calls the object that `createScene()` returns: `moveTo`, `mark`, `dropDabba`, `dropGlass`, `cook`, `serve`, `lightsOn`, `focus`, `shake`, `screen` and `reset`. A different renderer could replace `kitchen.js` by offering the same calls.

## The turn loop

```mermaid
stateDiagram-v2
  [*] --> menu
  menu --> opening: start
  opening --> walk
  walk --> talk: reaches the ring
  talk --> walk: suspicion below 75 and rounds left
  talk --> end: suspicion reaches 75, or third question answered
  end --> opening: play again
```

One question, in order:

1. The thing falls (or the cooker whistles), and the kid jumps.
2. Mummy asks. Three excuses appear in random order and an 8 second match starts burning.
3. The player picks, or the match burns out. If they chose to speak, the match is lit when Mummy stops talking, and burns for 10 seconds.
4. Four footsteps. This pause is deliberate: it is the joke's timing, and later it hides the network call.
5. Suspicion changes and Mummy replies. With a key she [does this as an agent](SARVAM.md#mummy-is-an-agent): what she looks at is shown first, and she can ask something back. If the line is recorded, the game waits for her to finish it.

Each game has a run number. Every step checks that its run is still the current one, so an old game can never speak into a new one.

## The later levels

`levels.js` holds the neighbours and the note. `main.js` gives it the shared tools: bubbles, the match, the meter, walking to a ring and the endings. A new level is one more function there, a name in `levels.names` and a line in `begin()`.

| Level      | Event                          | Change           |
| ---------- | ------------------------------ | ---------------- |
| Neighbours | Right language                 | 4 less           |
| Neighbours | Wrong language, or no answer   | 32               |
| The note   | What it says                   | Its `shak` value |
| The note   | Not telling Mummy what it says | 70               |

## Suspicion

A game starts at 12. The limit is 75 (`LIMIT` in `main.js`).

| Event                            | Change                            |
| -------------------------------- | --------------------------------- |
| An excuse                        | Its `shak` value                  |
| Your own excuse                  | 12 to 37, judged by Sarvam, or 18 |
| A different story from last time | 12 more, and Mummy says so        |
| Silence                          | 25                                |
| The truth                        | Its `shak` value, below zero      |

"Shak" is Hindi for suspicion. Each excuse has a `story` (`water`, `cat`, `study` or `truth`), which is how Mummy knows you changed it. The truth never counts as changing your story.

## Language packs

`web/lang/<code>.json` holds everything a player reads. `npm run check` compares every pack with `hi.json` and fails if a key is missing, a line is empty or a score differs.

| Key                                | Meaning                                                 |
| ---------------------------------- | ------------------------------------------------------- |
| `reviewed`                         | `true` only after a native speaker has checked the file |
| `code`, `name`                     | BCP-47 code, and the language's own name for itself     |
| `ui`                               | Title, intro, buttons and labels                        |
| `goals`                            | Three tasks, in order                                   |
| `rounds[].ask`                     | Mummy's question                                        |
| `rounds[].excuses[]`               | `story`, `say` (you), `reply` (Mummy), `shak` (score)   |
| `mind`                             | Her notebook, and what she looks at                     |
| `tone`                             | Mummy on how you said it: steady, whisper, shaky, shout |
| `changed`, `silent`, `caught`      | Mummy when you switch story, say nothing, or go too far |
| `end.lose`, `end.win`, `end.truth` | Title and one line for each ending                      |

The later levels add four keys: `langs` (what this language calls the other ten), `levels` (names and the button for the next one), `building` (the neighbours) and `chit` (the note).

Scores sit beside the lines so that a pack is complete by itself, but they must match in every language.

## Rendering

| Tier | Used on                    | Adds                                                              |
| ---- | -------------------------- | ----------------------------------------------------------------- |
| 2    | Mouse and trackpad devices | Contact shadows (n8ao), 4x edge smoothing, up to 2x pixel density |
| 1    | Touch devices              | Bloom, tone mapping, grain, vignette, up to 1.75x pixel density   |
| 0    | When tier 1 is still slow  | Plain rendering, up to 1.25x pixel density                        |

The game watches its own frame time and drops a tier when the average passes 27 ms. Add `?q=0`, `1` or `2` to fix the tier.

The camera has no fixed distance. It backs away until the whole room fits between the interface at the top and bottom, so one scene works from a 360 px phone to a wide monitor.

Visitors who ask their system for reduced motion get no camera shake, no camera push-in and no interface animation.

## Things worth knowing before you change something

- **Shaders and bloom.** One invalid pixel becomes a black screen, because bloom spreads it. Keep the input of `pow()` clamped to zero or more.
- **Sculta axes.** Props are modelled Z-up and exported Y-up. The front of a prop is -Y in Sculta and +Z in the game.
- **Physics is a guest.** Never let game logic wait for `physics.js`. It is about 4 MB and may not load.
- **three.js version.** `postprocessing` 6.39 needs three.js below 0.188.
