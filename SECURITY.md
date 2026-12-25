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
- **Turns:** a cookie with a random number counts a player's speaking turns for the day. The count is kept under a hash of that number, and another of the player's address. The key for the hashes changes every day.
- **Email, only for players who sign in:** used to send the code, through Azure. The server keeps it in memory until it restarts. After that it is only in the player's own encrypted cookie, for up to 30 days or until they sign out.
