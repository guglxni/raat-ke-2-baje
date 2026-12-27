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
| `talk.js`     | Nani, the watchman and Dadi: a conversation, live or scripted  | What `main.js` hands it            |
| `rooms.js`    | The hall, the gate and Dadi's bedroom                          | `people`, textures                 |
| `people.js`   | The grown-ups who sit in them, and the aunties at the window   | `util`                             |
| `answer.js`   | Asks our server for Mummy's own words                          | `voice`                            |
| `score.js`    | The score, its picture, and links that dare a friend           | What `main.js` hands it            |
| `match.js`    | Which excuse those words are, and which words were said        | Nothing else                       |
| `util.js`     | Materials, mesh helpers, a damped spring                       | three.js                           |

`main.js` never touches three.js objects directly. It calls the object that `createScene()` returns: `moveTo`, `mark`, `dropDabba`, `dropGlass`, `cook`, `serve`, `lightsOn`, `focus`, `aunty`, `shake`, `screen` and `reset`. A different renderer could replace `kitchen.js` by offering the same calls.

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

`levels.js` holds the neighbours and the note. `main.js` gives it the shared tools: bubbles, the match, the meter, walking to a ring and the endings. A new level is one more function there, a name in `levels.names` and a line in `LEVELS` in `main.js`. `note()` keeps what the last card shows: one line with its answer, or a scene with a title, who said what, and how it ended.

| Level      | Event                                          | Change           |
| ---------- | ---------------------------------------------- | ---------------- |
| Neighbours | Right language                                 | 4 less           |
| Neighbours | Wrong language, or no answer                   | 32               |
| Neighbours | With a key: what she loves                     | 10 less          |
| Neighbours | With a key: any friendly excuse                | 4 less           |
| Neighbours | With a key: no real answer                     | 12               |
| Neighbours | With a key: another story than the group knows | 12 more          |
| The note   | What it says                                   | Its `shak` value |
| The note   | Not telling Mummy what it says                 | 70               |

## The conversations

`talk.js` runs the last three levels, each in a room of its own. `kitchen.js` keeps the floor, the lights and the wall with Mummy's door, and `world.room()` swaps the rest. A room is built the first time somebody goes there.

There are two ways through a conversation:

- **Live.** The player taps, types or says anything, and `tools/talk.mjs` on our server answers. [SARVAM.md](SARVAM.md#the-conversations) explains how.
- **Script.** Without a server, or when it stops answering in the middle, the lines in the language pack go on from the same topic, and the player taps one of three answers.

| Event                                   | Change                                       |
| --------------------------------------- | -------------------------------------------- |
| An answer that settles the topic        | 4 less                                       |
| Live: no real answer, or the wrong code | 12                                           |
| Live: a whisper to Nani or the watchman | 4 more                                       |
| Live: an illness, an insult, or blood   | 20, 24 or 18                                 |
| Live: shouting                          | 18 more                                      |
| A bad answer, tapped                    | Its `shak` value, or the end when 60 or more |
| Script: the wrong delivery code         | 30                                           |
| Silence                                 | 16                                           |

Nobody asks the same thing for ever. A silly answer raises the suspicion and the talk goes on. In a live talk, somebody who does not answer is asked once more in new words, and then the talk goes on as well. Only silence and a wrong code bring the same question back.

Three topics win. The watchman also wants the delivery code. Offering to fetch Mummy loses at once, and so does a live talk that has not ended after nine answers.

### Dadi's story

Her level turns the talk round: she tells and the player listens. The story has three parts. She tells each one a sentence at a time, so it has to be remembered, and then asks for a detail that she forgot. Once in every part a "hoon" button shows for 2.8 seconds, because she wants to hear that somebody is awake.

| Event                            | Change |
| -------------------------------- | ------ |
| The right answer                 | 4 less |
| A wrong answer, then she goes on | 24     |
| No "hoon"                        | 6      |
| Silence, and she asks again      | 16     |

`tools/tale.mjs` has a new story made for every live game. Without a server she tells the one in the language pack, where each round has a `tale` as well. If the server goes away in the middle, she starts that one from the beginning.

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

## The score and the dare

The score is 100 minus the suspicion at the moment the game ended (`scoreOf` in `score.js`), and 25 at most for a loss. `world.photo()` renders one still of the room in the size of the picture, and `score.js` draws the words over it on a canvas in the browser. Nothing is uploaded.

A dare is a link such as `/?beat=82&level=4&lang=ta`. It holds only two numbers and a language, so it cannot put words into the game. Nothing checks that the score is real: it is a dare between friends, not a ranking. `tools/serve.mjs` also puts the score in the page's `og:title`, because X and WhatsApp do not run scripts when they make a preview. The preview's image is `web/share.jpg`, the same for every link.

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

`share` has the words for the score, its picture and the dares. `{score}` is the friend's score.

The later levels add `langs` (what this language calls the other ten), `levels` (names and the button for the next one), `building` (the neighbours), `chit` (the note), `talk` (labels in a conversation), and `nani`, `bhaiya` and `dadi` (what they say when nobody makes it up).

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
