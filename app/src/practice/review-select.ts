// Which question spaced review shows for a due item. Pure rules, no React and no storage,
// so the tests in app/tests run them directly on the built course content.
//
// A due question may be shown as a parallel question with the same skill, so review tests the
// idea and not the memory of one question. A parallel question is allowed only when the learner
// has already met it (December 2026 upgrade, package א):
// - a question in a quiz lesson only after that quiz attempt was submitted. A quiz that is not
//   submitted, or was opened again for another attempt, stays closed;
// - any other question only when its lesson is completed, or the question itself was answered.
// The highest lesson reached does not count: lessons the learner skipped stay closed.
// Dedicated review questions come first, then practice, then quiz questions.
// When no parallel question is safe, the due question itself is shown, or the item is skipped
// when even that would open a quiz attempt in progress.
import type { Block, Lesson, Question } from '../content'

/** The progress fields the rules read. Same shape as in CourseProgress. */
export type ReviewState = {
  completed: string[]
  tries: Record<string, string[]>
  submitted: Record<string, boolean>
}

/** `bank`: a question of the bank, asked in the daily and the free practice. It holds all its facts. */
export type Located = { lesson: Lesson; question: Question; bank?: true }

/**
 * The code the learner names a question by, and Claude finds it by (the owner, 30.12.2026): the lesson, then the question.
 * 24-11 is question 11 of lesson 24 in the bank. The lesson's own questions count from 101, its review questions from 201.
 */
export function questionCode(id: string): string {
  const [, lesson, kind, n] = /-l(\d+)-([bqr])(\d+)$/.exec(id) ?? []
  return kind ? `${Number(lesson)}-${Number(n) + { b: 0, q: 100, r: 200 }[kind as 'b' | 'q' | 'r']}` : ''
}

/** Same rule as practiceState in progress.ts: settled when right, or after two tries. */
const settled = (tries: string[] | undefined, answerId: string) =>
  !!tries && (tries[tries.length - 1] === answerId || tries.length >= 2)

const isDedicated = (x: Located) => x.lesson.reviewQuestions.some((q) => q.id === x.question.id)

/** Whether the learner has already met this question, under the rules above. */
export function hasMet(x: Located, s: ReviewState): boolean {
  if (x.lesson.mode === 'check') return s.submitted[x.lesson.id] === true
  if (s.completed.includes(x.lesson.id)) return true
  return !isDedicated(x) && settled(s.tries[x.question.id], x.question.answerId)
}

// ---------- what review shows next to the question ----------

/** A practice question gets its lesson's example only when the question points at it. */
const POINTS_AT_EXAMPLE = /דוגמ|מקרה|לעיל|למעלה|שלפניך|בטבלה/

/**
 * Context shown with a question in review. Quiz questions need their case: it holds the facts. A question about
 * numbered lines of the case gets only those lines, in view, and nothing when it already quotes them.
 * The worked example of a practice lesson often shows the rule being tested, so it is a hint,
 * and is shown only when the question refers to it. The lesson title and the skill label are not shown.
 */
export function reviewContext(x: Located): { label: string; blocks: Block[]; lines?: true } | null {
  const { lesson, question } = x
  if (x.bank) return null
  if (lesson.mode === 'check') {
    const lines = citedLines(lesson.caseText, question)
    if (lines) return lines.length ? { label: lines.length === 1 ? 'השורה מהמקרה' : 'השורות מהמקרה', blocks: lines, lines: true } : null
    return lesson.caseText.length ? { label: 'המקרה מהמבדק', blocks: lesson.caseText } : null
  }
  const blocks = lesson.example?.blocks ?? []
  if (!blocks.length || !POINTS_AT_EXAMPLE.test(plain(question.prompt))) return null
  return { label: 'הדוגמה מהשיעור', blocks }
}

/**
 * The numbered lines of the case that a question is about ("שורה 7", "שורות 2, 4 ו-5", or table rows that start
 * with "12."), without lines the question quotes in full. Null when it names no line: it then needs the whole case.
 */
function citedLines(caseText: Block[], q: Question): Block[] | null {
  const lists = caseText.flatMap((b) => (b.t === 'quote' ? b.blocks : [b])).filter((b) => b.t === 'ol')
  if (lists.length !== 1) return null
  const items = lists.flatMap((b) => (b.t === 'ol' ? b.items : []))
  const texts = [...q.prompt, ...(q.after ?? [])].flatMap((b) => ('text' in b ? [b.text] : 'items' in b ? b.items : []))
  texts.push(...q.options.map((o) => o.text))
  const named = new Set<number>()
  for (const t of texts) for (const m of t.matchAll(/שור(?:ה|ות) (\d+(?:(?:, | ו-)\d+)*)/g)) for (const n of m[1].match(/\d+/g)!) named.add(Number(n))
  for (const r of q.table?.rows ?? []) {
    const n = r[0]?.text.match(/^(\d+)\. /)
    if (n) named.add(Number(n[1]))
  }
  const cited = [...named].filter((n) => n >= 1 && n <= items.length).sort((a, b) => a - b)
  if (!cited.length) return null
  const shown = plain(texts)
  return cited.filter((n) => !shown.includes(plain(items[n - 1]).slice(1, -1))).map((n) => ({ t: 'p', text: `${n}. ${items[n - 1]}` }))
}

const plain = (b: unknown) => JSON.stringify(b).replace(/\*\*/g, '').toLowerCase()

/** The right answer as text: the right option, or the values of the blank table cells. */
function answerTexts(q: Question): string[] {
  if (q.type === 'choice') {
    const o = q.options.find((x) => x.id === q.answerId)
    return o ? [o.text] : []
  }
  return (q.table?.rows ?? []).flat().flatMap((c) => (c.blank && c.v ? c.v.split(' / ') : []))
}

/** True when the context shown with the question contains its answer (answers under 4 letters are ignored). */
export function contextRevealsAnswer(x: Located): boolean {
  const ctx = reviewContext(x)
  if (!ctx) return false
  const text = plain(ctx.blocks)
  return answerTexts(x.question)
    .map((a) => a.replace(/\*\*/g, '').trim().toLowerCase())
    .some((a) => a.length >= 4 && text.includes(a))
}

// ---------- choosing ----------

const ORDER = (x: Located) => (isDedicated(x) ? 0 : x.lesson.mode === 'check' ? 2 : 1)

/** Written for practice after the lesson: a review question or one of the bank. A lesson's own questions are not (30.12.2026). */
export const isShared = (x: Located | undefined) => !!x && (!!x.bank || isDedicated(x))

/**
 * The questions review takes turns through for a due question, the due question first.
 * `all` is the open course only, with its bank, so another course (or an archived one) is never drawn from.
 * Returns [] when the item should be skipped.
 */
export function reviewVersions(
  key: string,
  find: (id: string) => Located | undefined,
  all: Iterable<Located>,
  s: ReviewState,
  opts: { alternates: boolean } = { alternates: true },
): string[] {
  const own = find(key)
  if (!own) return []
  // The due question itself: skipped while its quiz is open for a new attempt.
  if (own.lesson.mode === 'check' && s.submitted[own.lesson.id] !== true) return []
  const skill = own.question.skill
  if (!opts.alternates || !skill) return [key]
  const others = [...all]
    .filter((x) => x.question.skill === skill && x.question.id !== key && hasMet(x, s) && !contextRevealsAnswer(x))
    .map((x, i) => ({ x, i }))
    .sort((a, b) => ORDER(a.x) - ORDER(b.x) || a.i - b.i)
    .map(({ x }) => x.question.id)
  return [key, ...others]
}

/** When a question was last answered here (ISO time), or '' when there is no record of it. */
export type LastSeen = (id: string) => string

/**
 * The versions of a due question in the order review prefers them: what the learner has not seen for the longest
 * comes first, so the answer comes from the idea and not from the memory of one question.
 * - a new question comes before everything: one of the shared pool (isShared) never answered. So a lesson's own questions
 *   return only when the new ones of the idea are used up (the owner, 30.12.2026);
 * - then by the day last answered, the oldest first. A practice or quiz question with no record was answered
 *   long ago, or on another device, and counts as the oldest;
 * - on the same day, the due question itself comes last: right after its lesson it is the one remembered best.
 */
export function byLeastSeen(versions: string[], seen: LastSeen, isNew: (id: string) => boolean): string[] {
  const own = versions[0]
  const day = (id: string) => (seen(id) ? seen(id).slice(0, 10) : isNew(id) ? '' : '0')
  return versions
    .map((id, i) => ({ id, i, day: day(id), own: id === own ? 1 : 0, at: seen(id) }))
    .sort((a, b) => cmp(a.day, b.day) || a.own - b.own || cmp(a.at, b.at) || a.i - b.i)
    .map((x) => x.id)
}

/** Days before an advanced question may again come ahead of the basic ones: sooner, its answer is still remembered. */
export const ADVANCED_REST = 14

/**
 * The versions of a due question by level (the owner, 27.12.2026). `ordered` comes from byLeastSeen, and keeps its
 * order inside each group. `box` is the item's place in review: 0 after a mistake, higher after a right answer.
 * - After a right answer, also in the lesson's practice, the advanced questions come first, then the basic ones, and
 *   last the advanced ones seen in the last days.
 * - After a mistake the basic questions come first. A right answer to one brings the advanced ones back.
 * An idea with no advanced questions keeps the order it had.
 */
export function byLevel(ordered: string[], box: number, isAdvanced: (id: string) => boolean, seen: LastSeen, now: Date = new Date()): string[] {
  const since = new Date(now.getTime() - ADVANCED_REST * 86_400_000).toISOString()
  const group = (id: string) => (!isAdvanced(id) ? 1 : box > 0 && seen(id) < since ? 0 : 2)
  return [0, 1, 2].flatMap((g) => ordered.filter((id) => group(id) === g))
}

/** In a round about a third of the questions are basic and the rest advanced (the owner, 30.12.2026). */
export const basicIn = (n: number) => Math.round(n / 3)

/**
 * Which items of a daily round get a basic question, by their boxes. A mistake (box 0) always does. When these are fewer
 * than a third, the items that were right the fewest times join them.
 */
export function basicItems(boxes: number[]): boolean[] {
  const order = boxes.map((box, i) => ({ box, i })).sort((a, b) => a.box - b.box || a.i - b.i)
  const basic = new Set(order.slice(0, basicIn(boxes.length)).map((x) => x.i))
  return boxes.map((box, i) => box <= 0 || basic.has(i))
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** True for a question written for review only, which the learner meets first in review. */
export const isReviewOnly = (x: Located | undefined) => !!x && isDedicated(x)

/**
 * The questions one review session shows, each at most once (package ד, a finding of Codex: two due items
 * could both show the same parallel question). `items` are the session's due questions in queue order, each with
 * its versions in the order preferred (byLeastSeen). Each takes the first version still free; an item left with
 * none asks the items before it to move to another of theirs. Every item has its own question among its versions
 * and keys are unique, so everyone gets one. An item whose versions are empty (its quiz is open) stays out (null).
 * `taken` are questions already shown in this session: an item that could only show one of them waits for a
 * later session, with no change to its date and no credit (null).
 */
export function assignShows(
  items: { key: string; versions: string[] }[],
  taken: ReadonlySet<string> = new Set(),
): Map<string, string | null> {
  const holder = new Map<string, number>()
  const free = items.map((i) => i.versions.filter((q) => !taken.has(q)))
  const place = (i: number, tried: Set<string>): boolean => {
    const open = free[i].find((q) => !holder.has(q) && !tried.has(q))
    if (open) {
      holder.set(open, i)
      return true
    }
    for (const q of free[i]) {
      if (tried.has(q)) continue
      tried.add(q)
      if (place(holder.get(q)!, tried)) {
        holder.set(q, i)
        return true
      }
    }
    return false
  }
  items.forEach((_, i) => place(i, new Set()))
  const show = new Map<string, string | null>(items.map((i) => [i.key, null]))
  for (const [q, i] of holder) show.set(items[i].key, q)
  return show
}

// ---------- how the waiting reviews are announced ----------

/** What still waits after a round. */
export const moreLabel = (n: number) => (n <= 0 ? '' : n === 1 ? 'עוד אחת ממתינה' : `עוד ${n} ממתינות`)
