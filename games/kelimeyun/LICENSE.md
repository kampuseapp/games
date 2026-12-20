# Kelimeyun — Attribution & License

- **Game code** (`rules.ts`, `screen.ts`, `index.html`, `style.css`, `rules.test.ts`, `game.json`, and the non-word-list code in `words.ts`): Created by `@ibidi` for Kampüse, MIT License.
- **Word list** (`RAW_WORDS` in `words.ts`): Derived from **FrequencyWords** (`content/2018/tr/tr_50k.txt`) by Hermit Dave (`github.com/hermitdave/FrequencyWords`), licensed under **CC-BY-SA 4.0** (`creativecommons.org/licenses/by-sa/4.0/`).

## Changes Made to `tr_50k.txt`
1. Stripped frequency counts and converted words to Turkish uppercase (`i -> İ`, `ı -> I`).
2. Filtered to 3–15 letter words using only the 29-letter Turkish alphabet.
3. Removed English and other non-Turkish words/names by cross-checking against `en_50k.txt` (preserving accepted Turkish words and loanwords).
4. Removed Turkish and foreign proper first names and major place names.
5. Removed profanity, insults, sexual words, and slurs.
6. Added a verified list of genuine 2-letter Turkish words.

The filtered word list in `words.ts` remains licensed under **CC-BY-SA 4.0**.
