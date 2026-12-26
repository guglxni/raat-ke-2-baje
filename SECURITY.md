# Security

## Report a problem

Please use [private vulnerability reporting](https://github.com/guglxni/raat-ke-2-baje/security/advisories/new) instead of a public issue. If that page is not available, open an issue that only says you have a security report, with no details.

## Keys

- `SARVAM_API_KEY` is read from the environment or from `.env`, which git ignores.
- Never put a key under `web/`. Everything there is sent to every visitor.
- `npm run check` fails if a tracked file looks like it holds a key.
- If a key leaks, revoke it in the Sarvam dashboard first and clean up afterwards. Deleting it from git does not make it safe.

## What the game collects

It has no analytics, and loads every file from its own address. Played from a plain static host, it collects nothing and sets no cookies. A server set up as in `docs/HOSTING.md` does this:

- **Voice:** what a player says goes through our server to Sarvam to be turned into words. We do not write it to disk or log it.
- **Email:** players sign in with a code sent to their email, through the mailbox set up for the game. We keep the email, when it was registered and when it signed in, in a file on the server that is not public. An encrypted connection carries it, and a signed cookie keeps the player signed in for up to 30 days. To have your email removed, contact the owner of the game.
- **Turns:** the day's count is kept under a hash of the email. The key for the hashes changes every day.
