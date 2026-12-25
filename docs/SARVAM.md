# How Sarvam fits

**Status, 25 December 2026: none of this is connected to the game yet.** Mummy's lines are scripted. The only Sarvam code here is `hello_sarvam.py`, one chat call for checking a key. This page is the plan, and it will be corrected as each part lands.

## The idea

The scripted game already works, so each Sarvam product replaces one scripted part and falls back to it.

| Part of the game                   | Sarvam product              | If it fails or is slow          |
| ---------------------------------- | --------------------------- | ------------------------------- |
| You say your excuse out loud       | Saaras (speech to text)     | Tap one of the three excuses    |
| How believable was that?           | Prism (typed decisions)     | The scores in the language pack |
| Mummy answers what you really said | `sarvam-105b-conversations` | The scripted reply              |
| Mummy's voice                      | Bulbul (text to speech)     | The speech bubble alone         |

```mermaid
sequenceDiagram
  participant P as Player
  participant G as Game
  participant S as Our server
  participant V as Sarvam
  P->>G: holds to talk
  G->>S: short audio clip, language
  S->>V: speech to text
  V-->>S: what you said
  par
    S->>V: score the excuse
  and
    S->>V: write Mummy's reply
  end
  S->>V: speak the reply
  S-->>G: words, score, audio
  Note over G: four footsteps play while this happens
  G-->>P: Mummy speaks
```

## Rules

1. **The key stays on a server.** The browser talks to our server, never to Sarvam. Nothing under `web/` may contain a key.
2. **The game keeps the score.** The model may write words. It does not decide who wins: suspicion changes stay inside fixed limits set in code.
3. **Mummy's memory is explicit.** The server receives the list of excuses so far, so a changed story is a fact, not a guess.
4. **Everything has a time limit.** If a reply is not ready when the footsteps end, the scripted line plays.
5. **Voices are kept only for the turn.** Recordings are not stored unless the player chooses to share one.
6. **Model names are settings.** The voice model is read from the environment, so changing it needs no code change.

## Tools for building it

```bash
npm install -g @sarvam/cli && sarvam login   # official CLI, signs in with a one-time code
uvx sarvam-mcp                               # official MCP server, also set up in .mcp.json
```

The MCP server reads `SARVAM_API_KEY` from the environment, or `api_key = ...` in `~/.sarvam/credentials`. Packages with similar names on npm are not from Sarvam.

- [API documentation](https://docs.sarvam.ai/api/getting-started/welcome)
- [MCP server](https://docs.sarvam.ai/api/developer-tools/mcp)
