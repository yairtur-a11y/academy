// How many review items really wait, counted without loading a course: the catalog lists what each lesson has.
// The rule is the one of the review itself (readyItems in Review.tsx): what cannot be shown now is not counted,
// so the number the learner sees reaches zero when everything was answered.

/** What the catalog says about a lesson: how many questions, review questions and explanation sections it has. */
export type DueLesson = { id: string; mode: 'practice' | 'check'; q: number; r: number; s: number }
export type DueCourse = { index: DueLesson[]; terms: string[] }

export function canShow(key: string, c: DueCourse, submitted: Record<string, boolean>): boolean {
  if (key.startsWith('term:')) return c.terms.includes(key.slice(5))
  const lesson = (id: string) => c.index.find((l) => l.id === id)
  if (key.startsWith('sec:')) {
    const m = key.match(/^sec:(.+):(\d+)$/)
    const l = m && lesson(m[1])
    return !!l && Number(m[2]) < l.s
  }
  // "spell:<question id>:<word>" waits with its question; an open quiz does not hold it back.
  const spell = key.startsWith('spell:')
  const m = (spell ? key.split(':')[1] : key).match(/^(.+)-([qr])(\d+)$/)
  const l = m && lesson(m[1])
  if (!l || Number(m[3]) < 1 || Number(m[3]) > l[m[2] as 'q' | 'r']) return false
  return spell || l.mode !== 'check' || submitted[l.id] === true
}

export const questionsLeft = (n: number) => (n === 1 ? 'נשארה שאלה אחת' : `נשארו ${n} שאלות`)
/** A badge has room for two digits; the line beside it gives the whole number. */
export const badge = (n: number) => (n > 99 ? '99+' : String(n))
