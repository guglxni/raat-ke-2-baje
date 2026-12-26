# Third-party notices

These files are included in `web/vendor`, each with its full licence text beside it.

| Library                                                    | Version | Licence     | Used for                    |
| ---------------------------------------------------------- | ------- | ----------- | --------------------------- |
| [three.js](https://github.com/mrdoob/three.js)             | 0.187   | MIT         | 3D rendering                |
| [postprocessing](https://github.com/pmndrs/postprocessing) | 6.39.6  | Zlib        | Bloom, grain, tone mapping  |
| [n8ao](https://github.com/N8python/n8ao)                   | 2.1.2   | CC0 1.0     | Contact shadows             |
| [Rapier](https://github.com/dimforge/rapier)               | 0.21    | Apache 2.0  | Physics                     |
| [pitchy](https://github.com/ianprime0509/pitchy)           | 4.1.0   | MIT         | Pitch of the player's voice |
| [Baloo 2 family](https://github.com/EkType/Baloo2)         |         | SIL OFL 1.1 | Fonts for every script      |

`postprocessing.js`, `n8ao.js`, `rapier.js` and `pitchy.js` (which includes fft.js, MIT) are packed as single files for the browser. Their code is otherwise unchanged.

The server uses [Better Auth](https://github.com/better-auth/better-auth) (1.7.32, MIT) and [Nodemailer](https://github.com/nodemailer/nodemailer) (11.2.0, MIT-0) when signing in is set up. They are installed from npm and never sent to the browser.

Used while building, and not shipped with the game:

- [Sculta](https://github.com/wrong-nebula/sculta), for modelling the props
- [Playwright](https://playwright.dev) and [Prettier](https://prettier.io), for tests and formatting

The art direction drew on written guides in [Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) and [godogen](https://github.com/htdt/godogen). No code or art was copied from them.
