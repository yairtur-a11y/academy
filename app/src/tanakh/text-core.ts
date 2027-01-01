// The biblical text, as words. Shared by the screen and by the build (scripts/tanakh.mjs), so both count the same words.
// One text is kept, with the cantillation marks, and they are hidden unless the reader asks for them.

/** The same text with vowels only. */
export const withoutTaamim = (s: string) => s.replace(/ ?׀/g, '').replace(/[\u0591-\u05af\u05bd\u200d]/g, '')

/** Letters only, to compare and to look for words: no marks, and a maqaf counts as a space. */
export const bare = (s: string) =>
  s
    .replace(/[־׀]/g, ' ')
    .replace(/[^א-ת ]/g, '')
    .replace(/ +/g, ' ')
    .trim()

/** `written`: the word as it is written in the scroll (ketiv), when it is read in another way. It comes before the word that is read. */
export type Word = { text: string; written?: string }

/** The words of a verse. A word ends at a space or after a maqaf, which stays with it. In the source "ketiv [qere]" is one word. */
export function wordsOf(verse: string): Word[] {
  const out: Word[] = []
  let written = ''
  for (const [, read, plain] of verse.matchAll(/\[([^\]]+)\]|([^ ־[]+־?)/g)) {
    if (read !== undefined) {
      // Several words can be read in place of one that is written. The written one is shown once, before the first.
      for (const w of read.match(/[^ ־]+־?/g) ?? []) {
        out.push(written ? { text: w, written } : { text: w })
        written = ''
      }
    } else if (!/[א-ת]/.test(plain)) {
      if (out.length) out[out.length - 1].text += (plain === '׀' ? ' ' : '') + plain
    } else if (!/[\u05b0-\u05bc\u05c7]/.test(plain)) {
      if (written) out.push({ text: '', written })
      written = plain
    } else {
      if (written) out.push({ text: '', written })
      written = ''
      out.push({ text: plain })
    }
  }
  if (written) out.push({ text: '', written })
  return out
}
