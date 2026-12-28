// How the answer to a table is marked, with no screen and no storage, so it can be tested alone.
import type { Question } from '../content'
import { answerOk, spellingSlip, type Slip } from './table-core.ts'

/** A question with a table: of a lesson, or of an exam, where the labels are in `ideas`. */
export type TableQuestion = Question & { ideas?: string[] }

export const isFill = (q: TableQuestion) => q.type === 'fillTable'
/** The right value of each blank, in reading order. */
export const expected = (q: TableQuestion): string[] =>
  isFill(q) ? q.table!.rows.flatMap((r) => r.filter((c) => c.blank).map((c) => c.v ?? '')) : [...q.answerId]
const blankCount = (q: TableQuestion) => expected(q).length
export const decode = (q: TableQuestion, s: string | undefined): string[] => {
  const n = blankCount(q)
  if (!s) return Array(n).fill(isFill(q) ? '' : '-')
  return isFill(q) ? s.split('|').concat(Array(n).fill('')).slice(0, n) : [...s]
}
/** For each blank: the text of its row, and whether it is typed. */
const blanks = (q: TableQuestion) =>
  q.table!.rows.flatMap((r) => {
    const given = r.map((c) => (c.blank ? '' : c.text)).join(' ')
    return r.filter((c) => c.blank).map((c) => ({ given, typed: !c.choices }))
  })
/**
 * Whether blank `i` teaches spelling (its label is named "איות…"): there a misspelled word is a mistake.
 * A practice table has one label, `skill`. An exam table has `ideas` instead: one for all its blanks, or one for each.
 */
export const teachesSpelling = (q: TableQuestion, i: number) => {
  const label = q.ideas?.length ? q.ideas[q.ideas.length > 1 ? i : 0] : q.skill
  return /^איות/.test(label ?? '')
}
/** The misspelled word in a cell whose form is right, or null. */
export const slip = (q: TableQuestion, v: string[], i: number): Slip | null => {
  if (!isFill(q) || teachesSpelling(q, i)) return null
  const b = blanks(q)[i]
  return b?.typed ? spellingSlip(expected(q)[i], v[i], b.given) : null
}
/** The words misspelled in an answer whose form is right, as they should be written. */
export const slips = (q: TableQuestion, v: string[]) => [...new Set(v.flatMap((_, i) => slip(q, v, i)?.word ?? []))]
export const slipWords = (q: TableQuestion, stored: string | undefined) => slips(q, decode(q, stored))
export const cellOk = (q: TableQuestion, v: string[], i: number) =>
  isFill(q) ? answerOk(expected(q)[i], v[i]) || !!slip(q, v, i) : v[i] === q.answerId[i]
const isEmpty = (q: TableQuestion, v: string) => (isFill(q) ? v.trim() === '' : v === '-')
export const complete = (q: TableQuestion, v: string[]) => v.every((x) => !isEmpty(q, x))

/** True when a stored answer (quiz choice) is right. */
export const tableCorrect = (q: TableQuestion, stored: string | undefined) => {
  const v = decode(q, stored)
  return complete(q, v) && v.every((_, i) => cellOk(q, v, i))
}

/** Which blanks of a stored answer are right, in reading order. An empty blank is not. */
export const tableMarks = (q: TableQuestion, stored: string | undefined): boolean[] => {
  const v = decode(q, stored)
  return v.map((_, i) => cellOk(q, v, i))
}

/**
 * The points of a practice question, by its first try: 1 when it was right, and half a point for a table with at
 * least half of its blanks right (the owner, 28.12.2026). The second try adds nothing: the wrong blanks are marked by then.
 */
export const practicePoints = (q: TableQuestion, tries: string[]): number => {
  if (!tries.length) return 0
  if (tries[0] === q.answerId) return 1
  if (q.type === 'choice') return 0
  const marks = tableMarks(q, tries[0])
  return marks.filter(Boolean).length * 2 >= marks.length ? 0.5 : 0
}

/** What happened to each blank of an exam table: right, wrong, or left empty. */
export const tableOutcomes = (q: TableQuestion, stored: string | undefined) => {
  const v = decode(q, stored)
  return v.map((x, i) => (cellOk(q, v, i) ? 'right' : isEmpty(q, x) ? 'empty' : 'wrong') as 'right' | 'wrong' | 'empty')
}
