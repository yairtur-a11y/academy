// The rules of the "read" and "effect" tools, without the screen, so tests can run them.

export type ReadAnswer = { a?: string; rows: string[]; miss?: string; done?: boolean }
export type ReadRule = { accept: string[]; key: string[]; also: string[]; missing: string | null }

export const PICKS = 2

/** Tapping a row marks or clears it. A third row replaces the first one marked. */
export const toggleRow = (rows: string[], key: string) =>
  rows.includes(key) ? rows.filter((x) => x !== key) : [...rows, key].slice(-PICKS)

/** Does this answer say that the documents here can't settle the question? Then a missing document is asked for, not a row. */
export const asksMissing = (a: string | undefined, answers: string[], absent: string[]) =>
  absent.length > 0 && a === answers[answers.length - 1]

export const readyToCheck = (x: ReadAnswer, answers: string[], absent: string[]) =>
  !!x.a && (asksMissing(x.a, answers, absent) ? !!x.miss : x.rows.length > 0)

/** 'right': the answer and its evidence. 'weak': the answer, with evidence that supports it less. 'wrong': another answer. */
export function judgeRead(q: ReadRule, x: ReadAnswer): 'right' | 'weak' | 'wrong' {
  if (!x.a || !q.accept.includes(x.a)) return 'wrong'
  if (q.missing && x.miss) return x.miss === q.missing ? 'right' : 'weak'
  return x.rows.some((r) => q.key.includes(r)) ? 'right' : 'weak'
}

export type Direction = 'up' | 'down' | 'same'
export const directionOf = (d: number | undefined): Direction => (!d ? 'same' : d > 0 ? 'up' : 'down')

/** The value of a row before event `k`. */
export const valueBefore = (start: number, id: string, events: { change: Record<string, number> }[], k: number) =>
  events.slice(0, k).reduce((n, e) => n + (e.change[id] ?? 0), start)
