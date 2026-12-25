# Security

## Report a problem

Please use [private vulnerability reporting](https://github.com/guglxni/raat-ke-2-baje/security/advisories/new) instead of a public issue. If that page is not available, open an issue that only says you have a security report, with no details.

## Keys

- `SARVAM_API_KEY` is read from the environment or from `.env`, which git ignores.
- Never put a key under `web/`. Everything there is sent to every visitor.
- `npm run check` fails if a tracked file looks like it holds a key.
- If a key leaks, revoke it in the Sarvam dashboard first and clean up afterwards. Deleting it from git does not make it safe.

## What the game collects

Nothing today. It sets no cookies, has no analytics, and loads every file from its own address. If voice features arrive, this section will say what is sent and how long it is kept.
