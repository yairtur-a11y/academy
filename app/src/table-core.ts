// How a typed table answer is compared with the right one, with no screen and no storage, so it can be tested alone.

/**
 * Same rule as normalizeCell in the build script: numbers compare by value, text ignores case and spacing,
 * curly apostrophes (as the iPhone keyboard types them) and a full stop or other end mark.
 */
export function normalizeCell(v: string) {
  const s = v
    .trim()
    .replace(/[\s,₪$€£%]/g, '')
    .replace(/[−–]/g, '-')
    .replace(/[’‘`]/g, "'")
    .replace(/[.!?]+$/, '')
  if (/^-?\d+(\.\d+)?$/.test(s)) return String(Number(s))
  return s.toLowerCase()
}

/** A cell may accept several answers, written "who / that" (a slash with a space on each side). */
export const acceptedValues = (v: string) => v.split(' / ')

/** Right when it is one of the accepted answers, or several of them together ("hire / should hire"). */
export function answerOk(right: string, typed: string): boolean {
  const accepted = acceptedValues(right).map(normalizeCell)
  if (accepted.includes(normalizeCell(typed))) return true
  if (accepted.length < 2) return false
  const parts = typed.split(/[/,]/).map(normalizeCell)
  return parts.length > 1 && parts.every((x) => accepted.includes(x))
}

/** What to store for a right answer that wrote several accepted answers together: the first of them. Others stay as typed. */
export const oneAnswer = (right: string, typed: string) =>
  answerOk(right, typed) && !acceptedValues(right).map(normalizeCell).includes(normalizeCell(typed)) ? acceptedValues(right)[0] : typed

// ---------- a spelling slip in an answer whose form is right ----------

/**
 * Real English words that are one letter away from another form or another word. A learner who types one of them
 * chose that word, so it is never a slip. Words under five letters are left out: they are never judged as slips.
 */
const REAL_WORDS = new Set(
  (
    'arise arose awake awoke became become began begin begun bleed breed bring broke build built burnt chose choose ' +
    'cling clung drank drink drunk drive drove dwell dwelt feels fling flung forgave forgive forget forgot found ' +
    'grind ground learn learnt leave overcame overcome shake shook shine shone shoot shrank shrink shrunk slide ' +
    'smell smelt sneak snuck speak speed spell spelt spend spent spill spilt spoke stand stood stick stuck sting stung ' +
    'stink stank stunk strike struck swear swore sweep swept swing swung teach threw throw thrown understand ' +
    'understood undertake undertook withdraw withdrew withdrawn withstand withstood wrote write written writes ' +
    'accept except access excess advice advise affect effect breath breathe costume custom desert dessert device devise ' +
    'later latter loose loosed looses loses loosing losing moral morale personal personnel practice practise prescribe ' +
    'proscribe price prize principal principle quiet quite their there these those thorough though thought through ' +
    'weather whether where which whose would could should ensure insure assure adapt adopt elicit illicit eminent ' +
    'imminent council counsel formally formerly statue statute filing filling planing planning hoping hopping'
  ).split(' '),
)

/** The ending that shows the form: a different ending is a different form, not a slip. */
const ending = (w: string) => w.match(/(ing|ed|en|ly|(?<!s)s)$/)?.[1] ?? ''

/** One letter added, dropped or replaced, or two neighbours swapped. */
function oneLetterApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i)
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1)
  if (a.slice(i + 1) === b.slice(i + 1)) return true
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
}

/** "wrotten" for "written": in an irregular verb a changed vowel can be a wrong form. */
const vowelChanged = (a: string, b: string) => {
  if (a.length !== b.length) return false
  const at = [...a].flatMap((c, i) => (c === b[i] ? [] : [i]))
  return at.length === 1 && /[aeiou]/.test(a[at[0]]) && /[aeiou]/.test(b[at[0]])
}

const words = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .split(/\s+/)

export type Slip = {
  /** The accepted answer the learner meant. */
  answer: string
  /** The misspelled word, as it should be written. */
  word: string
}

/**
 * A wrong answer that is only misspelled: the form is right, and one word of it is one letter off. Whenever the
 * letter could be the mistake in the form itself ("work" for "works", "drove" for "drive"), this is not a slip.
 * `given` is the text of the row, whose words (such as the verb in brackets) are not slips either.
 */
export function spellingSlip(right: string, typed: string, given = ''): Slip | null {
  if (answerOk(right, typed)) return null
  const shown = new Set(given.toLowerCase().match(/[a-z]+/g) ?? [])
  const wrote = words(typed)
  for (const answer of acceptedValues(right)) {
    const want = words(answer)
    if (want.length !== wrote.length) continue
    const off = want.flatMap((w, i) => (w === wrote[i] ? [] : [i]))
    if (off.length !== 1) continue
    const [w, g] = [want[off[0]], wrote[off[0]]]
    if (!/^[a-z]{5,}$/.test(w) || !/^[a-z]{5,}$/.test(g)) continue
    if (!oneLetterApart(w, g) || ending(w) !== ending(g)) continue
    if (REAL_WORDS.has(g) || shown.has(g)) continue
    if (REAL_WORDS.has(w) && vowelChanged(w, g)) continue
    return { answer: answer.trim(), word: w }
  }
  return null
}

// ---------- the explanation of each row ----------

export type RowNotes = {
  /** The paragraphs of each row, in order. */
  rows: string[]
  /** Paragraphs about the whole question. */
  general: string
}

/**
 * Splits an explanation by row, or null when it is not written row by row: every row needs its own paragraph that
 * opens with its number ("משפט 2 …", "בשורה 2 …"), in order. An English line belongs to the row above it.
 */
export function rowNotes(text: string, count: number): RowNotes | null {
  const rows: string[][] = []
  const general: string[] = []
  let open: string[] | null = null
  for (const part of text.split(/\n{2,}/).filter((t) => t.trim())) {
    const m = part.match(/^ב?(?:משפט|שורה)\s+(\d+)(?!\d)/)
    if (m) {
      if (Number(m[1]) !== rows.length + 1) return null
      rows.push((open = [part]))
    } else if (open && !/[א-ת]/.test(part)) open.push(part)
    else {
      general.push(part)
      open = null
    }
  }
  if (rows.length !== count || count < 2) return null
  return { rows: rows.map((r) => r.join('\n\n')), general: general.join('\n\n') }
}
