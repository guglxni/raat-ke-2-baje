# Contributing

Thank you for helping. The most useful thing you can do is [check a language you grew up with](docs/TRANSLATING.md).

## Set up

```bash
npm start                                      # play at http://localhost:8000
npm install && npx playwright install chromium # only needed for the checks below
npm run check
npm test
```

## Changing code

- Keep changes small, and one idea per pull request.
- Run `npm run format` before you commit.
- Put every word a player reads in `web/lang`, in all languages. If you can't write a language, say so in the pull request instead of guessing.
- The game must still play with physics missing, on a 360 px screen, and with reduced motion on.
- Use colours and sizes already defined at the top of `web/style.css`.
- No new runtime library without a reason in the pull request. Vendored files go in `web/vendor` with their licence and a line in `THIRD_PARTY_NOTICES.md`.

## Changing a prop

Edit `models/<name>.sculta`, then run `npm run models -- <name>` and commit both files. Prefer a new shape to more detail: each prop is between about 650 and 5,900 triangles.

## Commit messages

Say what changed for the player or the reader: `Stop the kid flopping over on replay`, not `fix bug`.

## Being decent

Be kind, assume good intent, and argue about lines, not people. Jokes that mock a community, a language or an accent are not welcome in the game or in the issues. Maintainers may remove comments and block people who don't follow this.
