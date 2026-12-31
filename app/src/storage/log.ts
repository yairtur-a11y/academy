// Answer log: one entry per answer the learner gives, in every course, kept on the device
// under its own key (separate from progress, so backups and "start over" don't touch it).
// The learner exports it from Settings and asks Claude where they go wrong most.
import { exams, findBankQuestion, lessons, type Lesson, type Question } from '../content'
import { trimLog, unsent } from './log-core.ts'
import { toBase64 } from '../teacher/review-channel-core.ts'
import { activeLessonId, currentCourseId } from './progress'

const KEY = 'academy:log'
/** The time of the last answer the private repository already has. */
const SENT_KEY = 'academy:log-sent'

export type LogKind = 'practice' | 'quiz' | 'exam' | 'exam-practice' | 'reinforce' | 'free' | 'review' | 'fix-line' | 'fix-option' | 'read' | 'effect' | 'game' | 'argument' | 'spelling' | 'unclear'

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
  /** In an `unclear` entry from a lesson: the screen and the section, and the text that was marked in it. */
  place?: string
  quote?: string
  /** Missing in an `unclear` entry, which is not an answer. */
  correct?: boolean
  /** Words misspelled in an answer whose form is right, as they should be written. */
  spelling?: string[]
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

function sentMark(): string {
  try {
    return localStorage.getItem(SENT_KEY) ?? ''
  } catch {
    return ''
  }
}

function append(e: LogEntry) {
  const all = [...read(), e]
  const now = new Date().toISOString()
  try {
    localStorage.setItem(KEY, JSON.stringify(trimLog(all, sentMark(), now)))
  } catch {
    try {
      // The storage is full: the answers already in the private repository make room.
      localStorage.setItem(KEY, JSON.stringify(trimLog(all, sentMark(), now, 0)))
    } catch {
      // The log is a convenience: a full or blocked storage must never stop the lesson.
    }
  }
}

const lessonOf = (qid: string): Lesson | undefined =>
  lessons.find((l) => l.questions.some((q) => q.id === qid) || l.reviewQuestions.some((q) => q.id === qid)) ?? findBankQuestion(qid)?.lesson

const where = (l: Lesson | undefined) => ({
  course: currentCourseId(),
  lesson: l?.id ?? null,
  lessonNo: l?.number,
  lessonTitle: l?.title,
})

/** Where a question belongs: its lesson, or the exam it is in. */
const whereQuestion = (qid: string) => {
  const exam = exams.find((e) => qid.startsWith(`exam-${e.id}-`))
  return exam ? { ...where(undefined), lessonTitle: exam.title } : where(lessonOf(qid))
}

const optionText = (q: Question, id: string) => {
  const o = q.options.find((x) => x.id === id)
  return o ? `${o.label} ${o.text.replace(/\*\*/g, '')}` : id
}

/** A multiple-choice answer. */
export function logChoice(q: Question, kind: LogKind, optionId: string, attempt?: number) {
  const correct = optionId === q.answerId
  append({
    t: new Date().toISOString(),
    ...whereQuestion(q.id),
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
export function logTable(q: Question, kind: LogKind, cells: string[], expected: string[], correct: boolean, attempt?: number, spelling: string[] = []) {
  append({
    t: new Date().toISOString(),
    ...whereQuestion(q.id),
    kind,
    q: q.id,
    skill: q.skill,
    answer: cells.join(' | '),
    ...(correct ? {} : { expected: expected.join(' | ') }),
    correct,
    ...(spelling.length ? { spelling } : {}),
    ...(attempt ? { attempt } : {}),
  })
}

/** A step in a tool (fix, read, effect, game), inside the open lesson. */
export function logTool(toolId: string, kind: LogKind, answer: string, correct: boolean, expected?: string, skill?: string) {
  const id = activeLessonId()
  append({
    t: new Date().toISOString(),
    ...where(lessons.find((l) => l.id === id)),
    kind,
    q: toolId,
    ...(skill ? { skill } : {}),
    answer,
    ...(correct || !expected ? {} : { expected }),
    correct,
  })
}

/** The learner marked how a question is worded as unclear. Not an answer: whatever counts answers skips it. */
export function logUnclear(qid: string) {
  append({ t: new Date().toISOString(), ...whereQuestion(qid), kind: 'unclear', q: qid, answer: '' })
}

/** The same for a lesson: a screen, or the text marked in it. Sent at once, since a lesson may take days. */
export function logUnclearIn(lesson: Lesson, place: string, qid: string | null, quote: string | null) {
  append({ t: new Date().toISOString(), ...where(lesson), kind: 'unclear', q: qid ?? lesson.id, answer: '', place, ...(quote ? { quote } : {}) })
  void autoSendLog()
}

/** When each question of the open course was last answered on this device (ISO time), in practice, a quiz or review. */
export function lastAnswered(): Map<string, string> {
  const course = currentCourseId()
  const out = new Map<string, string>()
  for (const e of read()) if (e.course === course && e.kind !== 'unclear' && e.t > (out.get(e.q) ?? '')) out.set(e.q, e.t)
  return out
}

// Sending the log: the learner's own private GitHub repository receives each export as a file,
// so Claude can fetch it from there. The key is a fine-grained token the learner creates for that
// repository only (Contents: read and write). It stays on this device, under its own storage key,
// outside progress and backups.
const SEND_REPO = 'yairtur-a11y/academy-logs'
const SEND_KEY = 'academy:log-send-key'

export function sendKey(): string {
  try {
    return localStorage.getItem(SEND_KEY) ?? ''
  } catch {
    return '' // storage blocked: no key, so nothing is sent
  }
}
export function setSendKey(key: string) {
  if (key.trim()) localStorage.setItem(SEND_KEY, key.trim())
  else localStorage.removeItem(SEND_KEY)
}

export type SendState = 'sent' | 'failed' | 'denied' | 'skipped'

let inFlight: Promise<SendState> | null = null
/**
 * Uploads the answers not sent yet as logs/academy-log-<time>.json; the weekly review joins the files. One send at
 * a time: the end screen may mount twice (development) or be reopened quickly. Never throws.
 */
function send() {
  inFlight ??= upload().finally(() => (inFlight = null))
  return inFlight
}

async function upload(): Promise<SendState> {
  const key = sendKey()
  if (!key) return 'skipped'
  const entries = unsent(read(), sentMark())
  if (!entries.length) return 'skipped'
  const now = new Date().toISOString()
  const path = `logs/academy-log-${now.replace(/[:.]/g, '-')}.json`
  try {
    const res = await fetch(`https://api.github.com/repos/${SEND_REPO}/contents/${path}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify({ message: `Log ${now}`, content: toBase64(JSON.stringify({ exported: now, entries }, null, 1)) }),
    })
    if (res.ok) {
      localStorage.setItem(SENT_KEY, entries[entries.length - 1].t)
      return 'sent'
    }
    if (res.status === 401 || res.status === 403 || res.status === 404)
      return 'denied'
    return 'failed'
  } catch {
    return 'failed'
  }
}

/** Sends what was not sent yet, and says only what happened. */
export const autoSendLog = () => send()
