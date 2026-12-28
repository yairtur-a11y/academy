// Proofreading checks for right-to-left text that mixes Hebrew and English.
//
// Two English words with only punctuation between them (". ", ": ", "; ", "? ", "! ")
// are shown by the browser as one left-to-right run. Inside a Hebrew sentence the
// punctuation then lands in the middle of the English, and the reader can't see where
// one sentence or clause ends and the next begins ("will rain. will" on the screen).
// Commas are left out on purpose: "want, need, decide" is one English list and reads
// correctly as one run.

import { paragraphs as split } from '../src/ui/paragraphs.ts'

const HEBREW = /[א-ת]/
// Abbreviations whose period is part of the word, not the end of a sentence.
const ABBR = /\b(?:Mr|Mrs|Ms|Dr|Inc|Ltd|Co|Corp|No|vs|v|Ch|Del|etc|e\.g|i\.e|U\.S|a\.m|p\.m)\.$/i
// The word before the punctuation must end in a Latin letter (a closing bracket may follow).
// A number before it ("2025. PCT", "ל-6. B") does not join: the bidi rules read it as Hebrew.
const JOIN = /([A-Za-z][)\]]*)([.:;?!]+)(\s+)(?=[A-Za-z“"']|\([A-Za-z])/g
// An English quotation in Hebrew quote marks (״…״) is one English run on purpose.
// A ״ between two Hebrew letters is an abbreviation mark (סמנכ״ל), not a quote.
const inEnglishQuote = (s, i) => {
  const quotes = [...s.matchAll(/״/g)].map((m) => m.index).filter((q) => !(HEBREW.test(s[q - 1] ?? '') && HEBREW.test(s[q + 1] ?? '')))
  for (let k = 0; k + 1 < quotes.length; k += 2) {
    if (quotes[k] < i && i < quotes[k + 1]) return !HEBREW.test(s.slice(quotes[k] + 1, quotes[k + 1]))
  }
  return false
}

/** Returns the problem spots in one string, as short excerpts. A string of several paragraphs (an empty
 * line between them, as in a Socratic card or an interlude) is checked paragraph by paragraph: each paragraph
 * is shown on its own, so an all-English paragraph is one left-to-right run and reads correctly. */
export function englishCollisions(text) {
  if (typeof text !== 'string' || !HEBREW.test(text)) return []
  // Split by the same rule as the screen (src/ui/paragraphs.ts).
  const paragraphs = split(text)
  if (paragraphs.length > 1) return paragraphs.flatMap((p) => englishCollisions(p))
  const plain = text.replace(/\*\*|==/g, '')
  const out = []
  for (const m of plain.matchAll(JOIN)) {
    const before = plain.slice(0, m.index + m[1].length + m[2].length)
    if (m[2] === '.' && ABBR.test(before)) continue
    if (inEnglishQuote(plain, m.index)) continue
    const start = Math.max(0, m.index - 25)
    out.push(plain.slice(start, m.index + m[0].length + 20).replace(/\s+/g, ' '))
  }
  return out
}

/** Walks any JSON-like value and reports every string with a collision, with its path. */
export function proofValue(value, path, report) {
  if (typeof value === 'string') {
    for (const ex of englishCollisions(value)) report(path, ex)
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => proofValue(v, `${path}[${i}]`, report))
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) proofValue(v, path ? `${path}.${k}` : k, report)
  }
}
