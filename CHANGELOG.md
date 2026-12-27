# Changelog

## Unreleased

### Changed

- Dadi tells the story now, and you listen. She makes up a new one for every game, wants to hear a "hoon" now and then, and asks you for the details that she forgot.

### Fixed

- Nani, the watchman and Dadi no longer ask the same question again and again after a silly or whispered answer. They joke about it, grow more suspicious, and go on.
- Play again goes back to the title, where you can pick another language.
- The microphone icon no longer fills the card in Safari.
- The game starts even when the browser never opens the microphone.
- The kid no longer gets stuck behind the stool when he is sent straight past it.

### Added

- Every game ends with a score out of 100, and a picture of it to share: your last excuse, the answer to it and the kitchen as you left it, for a post or a story. The link that goes with it opens the same level in the same language and dares a friend to beat your score.
- Three levels where you talk to somebody in your own words: Nani rings the landline, the watchman guards the gate and your noodles, and Dadi tells a bedtime story. Each has a room and a voice. With a Sarvam key on the server they make up what they say; without one they follow a script.
- Online, players sign in with a code sent by email before they play. It is off until the server is set up for it.
- Online, speaking comes in turns: 15 minutes each, the same number a day for everybody. Tapping is not limited.
- A level where three neighbours wake up. Recognise each one's language to hush her. Her second line is spelled in your own script as a clue.
- A level where you write Mummy a note with your finger. Sarvam can read it when the server has a key, and Mummy asks what it says when it can't.
- A level picker on the title card.
- You can say your excuse aloud. The one you are saying lights up word by word, then becomes your answer. It needs `npm start` with a Sarvam key; without one, the game is tapped as before.
- Mummy hears how you say it. Whispering, stumbling and shouting raise her suspicion, and a steady voice lowers it.
- Mummy can speak. `npm run voice` records her lines with Sarvam text to speech, and the game plays them, muffled until she comes closer. All 286 lines, hers and the neighbours', are recorded in 11 languages.

## 0.2.0, 25 December 2026

### Added

- 16 kitchen props modelled in Sculta: dabba, cooker, kadhai, stove, fridge, gas cylinder, matka and more.
- Moonlight through the window bars, glow, contact shadows and three picture-quality levels.
- Falling things with real physics, and a simple fallback when physics can't load.
- A kid with moods, a cat with opinions, and Mummy's silhouette in the doorway.
- Mummy's face as the suspicion meter, a burning matchstick timer, shouting bubbles, and a recap of your excuses.
- A tiptoe tune that speeds up with suspicion, and a mute button.
- Browser playthrough tests, project checks and documentation.

### Fixed

- The kid no longer flops over when a new game starts.
- The top bar no longer runs off the edge of 360 px phones.

## 0.1.0, 25 December 2026

- First playable version: three questions, suspicion, three endings and 11 languages.
