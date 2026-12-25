# Fix or add a language

All 11 languages are drafts. You do not need to code to fix one.

## Fix a line

1. Open your language in [`web/lang`](../web/lang) on GitHub and press the pencil.
2. Change the words between the quotes. Leave the names on the left (`"say"`, `"reply"`) and the numbers alone.
3. Propose the change. In the description, say where you grew up speaking the language, because regions differ.

Prefer to just tell us? [Open a translation issue](https://github.com/guglxni/raat-ke-2-baje/issues/new?template=translation.yml).

If the line is one of Mummy's, her old recording stops playing until a maintainer records it again. You don't need to do anything.

## What a good line sounds like

- **Spoken, not written.** What a mother says through a closed door at 2 AM, not what a textbook says.
- **Funny in your language.** Do not translate the joke. Replace it with the one your house would use.
- **Short.** Excuses must fit two lines on a small phone. Mummy's replies can run to three.
- **Your word for her.** Mummy, Amma, Aai, Maa: use what is natural, and use it everywhere in the file.
- **Kind.** Mummy is sarcastic, never cruel. No jokes about caste, religion, looks or skin colour.

## Mark it as reviewed

When a native speaker has read the whole file and is happy with it, set `"reviewed": true` and update the table in the README in the same change.

## Add a language

1. Copy `web/lang/hi.json` to a new code, such as `as.json`, and translate it.
2. Add the code to `LANGS` in `web/js/main.js`, and the language's name to `langs` in every pack.
3. If the script is new, add a font to `web/vendor/fonts` and an `@font-face` rule with its `unicode-range` to `web/style.css`. Check that the font's licence allows it, and list it in `THIRD_PARTY_NOTICES.md`.
4. Run `npm run check`, then `npm test -- --all`.

Check first that Sarvam's speech models cover the language, because Mummy will get a voice.
