import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { currentCourse, fail, warn } from './errors.mjs'

// ---------- The quality ratchet (docs/teaching-standard.md) ----------
// A rule of the standard that older lessons still break lists those lessons in courses/quality-baseline.json.
// A listed lesson gets a warning until it is fixed. Any other lesson, new or rewritten, fails the build.
// Once a listed lesson meets the rule, the build fails until it is taken off the list, so a fixed lesson
// can't slip back by mistake. The list can only shrink: quality only goes up.
const BASELINE_FILE = fileURLToPath(new URL('../../courses/quality-baseline.json', import.meta.url))
const baseline = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : {}
const broken = new Map() // rule -> the "course:lesson" keys that break it in this build
export function ruleBroken(rule, where, msg) {
  const key = `${currentCourse}:${where.split(' › ')[1]}`
  if (!broken.has(rule)) broken.set(rule, new Set())
  broken.get(rule).add(key)
  if (baseline[rule]?.lessons?.includes(key)) warn(where, msg)
  else fail(where, `${msg}. Required in every new or rewritten lesson (docs/teaching-standard.md)`)
}
export function checkBaseline() {
  for (const [rule, { lessons = [] }] of Object.entries(baseline))
    for (const key of lessons)
      if (!broken.get(rule)?.has(key))
        fail('quality-baseline.json', `${key} now meets "${rule}" (or no longer exists): take it off the list`)
}

/** The first match, with up to `before` characters that come before it. (Asking the pattern itself for them is many times slower.) */
const found = (text, pattern, before) => {
  const m = text.match(pattern)
  return m && text.slice(Math.max(0, m.index - before), m.index) + m[0]
}

// Punctuation and layout (docs/teaching-standard.md, סעיפים 4 ו-7). `x` is any built content: a lesson, a glossary.
export function checkWriting(x, where) {
  const text = JSON.stringify(x)
  const inside = found(text, /(?<!\.)\.(\*\*)?״/, 40) ?? found(text, /(?<!\.)\.\)(?!\s?[,.;:?!])/, 40)
  if (inside) ruleBroken('period-inside', where, `the full stop comes after the closing quotation mark or bracket: "${inside}"`)
  // The owner's spelling, 23.12.2026: דו״ח and דו״חות, never דוח.
  const report = found(text, /(?<![א-ת])[ושכמבלה]{0,4}דוח(ות)?(?![א-ת])/, 30)
  if (report) ruleBroken('report-spelling', where, `write דו״ח, not דוח: "${report}"`)
  // A bold word is bold from its first letter: **שמישהו**, not ש**מישהו**.
  const half = text.match(/(?<![א-ת*])[א-ת]{1,3}\*\*(?=[א-ת])[^*]{1,60}\*\*/)
  if (half) ruleBroken('whole-word-bold', where, `a bold word is bold from its first letter: "${half[0]}"`)
  // A reference names the thing: "the second question" alone makes the reader recall which one that was.
  const ordinal = found(text, /השאלה (הראשונה|השנייה|השלישית)(?!,| היא | שואלת|:| \()/, 30)
  if (ordinal) ruleBroken('ordinal-reference', where, `say what the question is, not only its number: "${ordinal}"`)
}
/** An exercise: a quoted sentence ends its paragraph, and in a long paragraph the question starts a new one. */
export function checkExercise(blocks, where) {
  for (const b of blocks) {
    if (b.t !== 'p') continue
    const quoted = b.text.match(/״(?:[^״\s]+\s+){4,}[^״]*״\.\s+\S.{0,30}/)
    const asked = b.text.length >= 130 && /[^?.]{8}\.\s+[^.?״]+\?$/.test(b.text) && !/שאל את עצמך|אחר כך/.test(b.text)
    if (quoted || asked) ruleBroken('exercise-one-paragraph', where, `an exercise in one running paragraph: "${(quoted?.[0] ?? b.text).slice(-90)}"`)
  }
}
