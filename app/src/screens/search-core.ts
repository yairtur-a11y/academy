// Search over all the courses: matching and ranking, without the screen. The index is built by scripts/search-index.mjs.

/** [screen of the lesson, explanation section or -1, heading, text (one line per paragraph)] */
export type Place = [step: number, sec: number, heading: string, text: string]
export type SearchLesson = { id: string; n: number; title: string; sub: string; places: Place[] }
export type SearchTerm = { term: string; en: string; text: string }
export type SearchCourse = { id: string; lessons: SearchLesson[]; terms: SearchTerm[] }

export type Query = { words: RegExp[]; phrase: RegExp | null }
export type LessonHit = { lesson: SearchLesson; step: number; sec: number; heading: string; snippet: string; score: number }
export type CourseHits = { id: string; lessons: LessonHit[]; terms: SearchTerm[] }

const PREFIX = '(?:[ומשהבכל]{1,3})?'
const START = '(^|[^א-תa-z0-9])'
const FINAL: Record<string, string> = { כ: 'ך', מ: 'ם', נ: 'ן', פ: 'ף', צ: 'ץ' }
const OPEN: Record<string, string> = Object.fromEntries(Object.entries(FINAL).map(([open, final]) => [final, open]))

const escape = (s: string) =>
  [...s].map((c) => (/["״“”]/.test(c) ? '["״“”]' : /['׳’]/.test(c) ? "['׳’]" : c.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&'))).join('')
/** The end of a stem as it is written at the end of a word: סעיפ → סעיף. */
const closed = (stem: string) => escape(stem.slice(0, -1)) + escape(FINAL[stem.at(-1)!] ?? stem.at(-1)!)

/** The ways a typed word may appear: singular and plural, a final letter that opens up, and without a leading ה. */
function forms(word: string): string[] {
  const out: string[] = []
  const add = (w: string) => {
    const last = w.at(-1)!
    if (OPEN[last]) out.push(`${escape(w.slice(0, -1))}[${last}${OPEN[last]}]`)
    else out.push(escape(w))
    if (/ה$/.test(w) && w.length >= 4) out.push(`${escape(w.slice(0, -1))}(?:ות|ת|ים)`)
    if (/ות$/.test(w) && w.length >= 5) out.push(`${escape(w.slice(0, -2))}(?:ה|ת)(?![א-ת])`)
    if (/ים$/.test(w) && w.length >= 5) out.push(`${escape(w.slice(0, -2))}[הי](?![א-ת])`, `${closed(w.slice(0, -2))}(?![א-ת])`)
  }
  add(word)
  if (/^ה[א-ת]{4,}/.test(word)) add(word.slice(1))
  return out
}

/** Null when there is nothing to look for yet (fewer than two letters). */
export function parseQuery(text: string): Query | null {
  const words = [...new Set(text.toLowerCase().split(/[\s,.;:?!()–—־-]+/).filter((w) => /[א-תa-z0-9]/.test(w)))].slice(0, 6)
  if (!words.length || words.join('').replace(/[^א-תa-z0-9]/g, '').length < 2) return null
  const alts = words.map((w) => `(?:${forms(w).join('|')})`)
  return {
    words: alts.map((a) => new RegExp(`${START}(${PREFIX})(${a})`, 'gi')),
    phrase: words.length > 1 ? new RegExp(START + PREFIX + alts.join(`[א-תa-z]*[\\s־-]+${PREFIX}`), 'i') : null,
  }
}

const count = (re: RegExp, s: string) => {
  re.lastIndex = 0
  let n = 0
  while (re.exec(s)) n++
  return n
}
const hasAll = (q: Query, s: string) => q.words.every((re) => s.search(re) >= 0)
/** How well a text answers the query: every word found, then the words side by side. */
export const strength = (q: Query, s: string) => q.words.filter((re) => s.search(re) >= 0).length * 2 + (q.phrase?.test(s) ? 1 : 0)

/** Where the query's words are in a text, in order and without overlaps: the parts to mark. */
export function ranges(q: Query, s: string): [number, number][] {
  const all: [number, number][] = []
  for (const re of q.words) {
    re.lastIndex = 0
    for (let m = re.exec(s); m; m = re.exec(s)) {
      const from = m.index + m[1].length + m[2].length
      all.push([from, from + m[3].length])
    }
  }
  all.sort((a, b) => a[0] - b[0])
  return all.filter((r, i) => i === 0 || r[0] >= Math.max(...all.slice(0, i).map((x) => x[1])))
}

/** Little before the word and more after it: on the screen a result has one line. */
const BEFORE = 14
const AFTER = 110
/** The paragraph that answers best, cut at whole words around the first match. */
export function snippetOf(q: Query, text: string): string {
  let best = ''
  let top = 0
  for (const line of text.split('\n')) {
    const s = strength(q, line)
    if (s > top) [best, top] = [line, s]
  }
  if (!best) return ''
  const at = ranges(q, best)[0]?.[0] ?? 0
  let from = Math.max(0, at - BEFORE)
  let to = Math.min(best.length, at + AFTER)
  if (from > 0) from = best.indexOf(' ', from) + 1
  if (from > at) from = at
  if (to < best.length) to = Math.max(best.lastIndexOf(' ', to), at + 1)
  return `${from > 0 ? '…' : ''}${best.slice(from, to)}${to < best.length ? '…' : ''}`
}

function searchLesson(q: Query, l: SearchLesson): LessonHit | null {
  const title = `${l.title} ${l.sub}`
  const inPlaces = l.places.map(([, , heading, text]) => `${heading}\n${text}`)
  if (!q.words.every((re) => title.search(re) >= 0 || inPlaces.some((t) => t.search(re) >= 0))) return null
  let best = -1
  let top = 0
  let total = 0
  l.places.forEach(([, , heading], i) => {
    const s = strength(q, inPlaces[i])
    if (!s) return
    const n = q.words.reduce((sum, re) => sum + count(re, inPlaces[i]), 0)
    total += n
    const score = s * 100 + (hasAll(q, heading) ? 50 : 0) + Math.min(n, 40)
    if (score > top) [best, top] = [i, score]
  })
  const [step, sec, heading, text] = l.places[best] ?? [0, -1, '', '']
  return { lesson: l, step, sec, heading, snippet: snippetOf(q, text), score: (hasAll(q, title) ? 10_000 : 0) + top * 10 + Math.min(total, 99) }
}

/** Every course with a hit, in the given order of courses; in a course, the best lessons first. */
export function search(index: SearchCourse[], q: Query, order: string[] = []): CourseHits[] {
  const place = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
  return [...index]
    .sort((a, b) => place(a.id) - place(b.id))
    .map((c) => ({
      id: c.id,
      lessons: c.lessons
        .map((l) => searchLesson(q, l))
        .filter((h) => h !== null)
        .sort((a, b) => b.score - a.score || a.lesson.n - b.lesson.n),
      terms: c.terms.filter((t) => hasAll(q, `${t.term} ${t.en}`)),
    }))
    .filter((c) => c.lessons.length || c.terms.length)
}

/** The address of a hit, inside its course. Opening it shows the words without moving "continue where you stopped". */
export const hitPath = (h: LessonHit, typed: string) =>
  `lesson/${h.lesson.id}/${h.step}/find/${h.sec}/${encodeURIComponent(typed.trim())}`

/** The search part of a lesson's address: …/<step>/find/<section>/<words>. */
export type Find = { sec: number; text: string }
export function parseFind(rest: string[]): Find | undefined {
  if (rest[0] !== 'find') return undefined
  return { sec: Number(rest[1] ?? -1), text: decode(rest[2]) }
}
export function decode(s: string | undefined): string {
  try {
    return decodeURIComponent(s ?? '')
  } catch {
    return ''
  }
}
