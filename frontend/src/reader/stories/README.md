# Stories

Written for Soltura. Each folder is one story, named after its level, with the same paragraphs in every language. The
first line is the title.

`meanings-<language>.txt` has the meaning of every word: in Spanish for the English stories, in English for the others.

- `[names]`: words that can't be tapped.
- `[all]`: used in every story.
- `[a1]` to `[c]`: used first in the story of that level, for words that mean something else there.

An entry can be several words, such as `got on=subió`. The longest one that fits is used, and the reader saves it whole.
A word without an entry can't be tapped.

## Colors

`colors-en-es.txt` and `colors-fr-en.txt` say which words of a story and its translation mean the same. They get the
same color while the translation is open. Each line is one sentence: `The=El / blue=azul / bus=autobús`.

- The pairs go in the order of the first language. The second one can have another order.
- Words that only make sense together stay together: `Every=Todas las`.
- `does + go=se va / not=no`: words that belong together but are apart in the text.
- `for=` or `=los`: a word with nothing to match. It gets no color, but has to be listed.
- `bring=tráe~ / me=~me`: two parts of one word.

After changing a story, change these too and check them from the frontend folder:

    node --experimental-strip-types scripts/check-colors.ts

## Phrases and audio

` | ` in a story marks where one phrase ends and the next begins. The reader doesn't see it. While a paragraph plays, its
phrases light up one at a time. Keep a mark out of the middle of an entry, or that entry can't be tapped as a whole.

`<language>.mp3` is the whole story, and `<language>.json` has the times of the phrases in each sentence. After changing a
story or its marks, make them again from the frontend folder:

    node --experimental-strip-types scripts/record-stories.ts

It needs `lame`, and `SPEECHIFY_API_KEY` in `backend/.env`. A sentence that was changed but not recorded has no button, and isn't highlighted.
