// Proofreading checks for right-to-left text that mixes Hebrew and English.
//
// Two English words with only punctuation between them (". ", ": ", "; ", "? ", "! ")
// are shown by the browser as one left-to-right run. Inside a Hebrew sentence the
// punctuation then lands in the middle of the English, and the reader can't see where
// one sentence or clause ends and the next begins ("will rain. will" on the screen).
// Commas are left out on purpose: "want, need, decide" is one English list and reads
// correctly as one run.

const HEBREW = /[א-ת]/
// Abbreviations whose period is part of the word, not the end of a sentence.
const ABBR = /\b(?:Mr|Mrs|Ms|Dr|Inc|Ltd|Co|Corp|No|vs|v|Ch|Del|etc|e\.g|i\.e|U\.S|a\.m|p\.m)\.$/i
const JOIN = /([A-Za-z0-9'’"”)\]]+)([.:;?!]+)(\s+)(?=[A-Za-z“"']|\([A-Za-z])/g

/** Returns the problem spots in one string, as short excerpts. */
export function englishCollisions(text) {
  if (typeof text !== 'string' || !HEBREW.test(text)) return []
  const plain = text.replace(/\*\*|==/g, '')
  const out = []
  for (const m of plain.matchAll(JOIN)) {
    const before = plain.slice(0, m.index + m[1].length + m[2].length)
    if (m[2] === '.' && ABBR.test(before)) continue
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
