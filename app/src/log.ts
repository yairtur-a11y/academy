// Answer log: one entry per answer the learner gives, in every course, kept on the device
// under its own key (separate from progress, so backups and "start over" don't touch it).
// The learner exports it from Settings and asks Claude where they go wrong most.
import { lessons, type Lesson, type Question } from './content'
import { activeLessonId, currentCourseId, shareFile } from './progress'

const KEY = 'academy:log'
/** Oldest entries are dropped beyond this, so the log never fills the device storage. */
const MAX_ENTRIES = 20000

export type LogKind = 'practice' | 'quiz' | 'review' | 'fix-line' | 'fix-option'

export type LogEntry = {
  /** ISO time of the answer. */
  t: string
  course: string | null
  lesson: string | null
  lessonNo?: number
  lessonTitle?: string
  kind: LogKind
  /** Question id, or the tool id for the fix tool. */
  q: string
  skill?: string
  /** What the learner answered: the option (label and text), the typed cells, or the tapped line. */
  answer: string
  /** The right answer, when it is not the answer given. */
  expected?: string
  correct: boolean
  /** 1 or 2 in practice, where a second try is allowed. */
  attempt?: number
}

function read(): LogEntry[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function append(e: LogEntry) {
  try {
    const all = read()
    all.push(e)
    localStorage.setItem(KEY, JSON.stringify(all.slice(-MAX_ENTRIES)))
  } catch {
    // The log is a convenience: a full or blocked storage must never stop the lesson.
  }
}

const lessonOf = (qid: string): Lesson | undefined =>
  lessons.find((l) => l.questions.some((q) => q.id === qid) || l.reviewQuestions.some((q) => q.id === qid))

const where = (l: Lesson | undefined) => ({
  course: currentCourseId(),
  lesson: l?.id ?? null,
  lessonNo: l?.number,
  lessonTitle: l?.title,
})

const optionText = (q: Question, id: string) => {
  const o = q.options.find((x) => x.id === id)
  return o ? `${o.label} ${o.text.replace(/\*\*/g, '')}` : id
}

/** A multiple-choice answer. */
export function logChoice(q: Question, kind: LogKind, optionId: string, attempt?: number) {
  const correct = optionId === q.answerId
  append({
    t: new Date().toISOString(),
    ...where(lessonOf(q.id)),
    kind,
    q: q.id,
    skill: q.skill,
    answer: optionText(q, optionId),
    ...(correct ? {} : { expected: optionText(q, q.answerId) }),
    correct,
    ...(attempt ? { attempt } : {}),
  })
}

/** A table answer: the cells as typed or chosen, and the expected cells. */
export function logTable(q: Question, kind: LogKind, cells: string[], expected: string[], correct: boolean, attempt?: number) {
  append({
    t: new Date().toISOString(),
    ...where(lessonOf(q.id)),
    kind,
    q: q.id,
    skill: q.skill,
    answer: cells.join(' | '),
    ...(correct ? {} : { expected: expected.join(' | ') }),
    correct,
    ...(attempt ? { attempt } : {}),
  })
}

/** A step in the fix tool, inside the open lesson. */
export function logTool(toolId: string, kind: LogKind, answer: string, correct: boolean, expected?: string) {
  const id = activeLessonId()
  append({
    t: new Date().toISOString(),
    ...where(lessons.find((l) => l.id === id)),
    kind,
    q: toolId,
    answer,
    ...(correct || !expected ? {} : { expected }),
    correct,
  })
}

export const logCount = () => read().length

export async function exportLog() {
  const date = new Date().toISOString().slice(0, 10)
  const body = { exported: new Date().toISOString(), entries: read() }
  const file = new File([JSON.stringify(body, null, 1)], `academy-log-${date}.json`, { type: 'application/json' })
  await shareFile(file, 'יומן למידה')
}
