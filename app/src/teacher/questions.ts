// The questions to the teacher on this device (docs/teacher.md): kept under 'academy:teacher', outside the progress and the
// backups, as the open answers are. Sending them, and fetching the answers, is review-channel.ts.
import { useSyncExternalStore } from 'react'
import { newId } from '../memory/memory-core.ts'
import { progressIn } from '../storage/progress'
import { KEEP_DAYS } from './review-channel-core.ts'
import { checkQuestion, emptyTeacher, readReplies, readTeacher, takeReplies, threadsOf, unanswered, type TeacherQuestion, type TeacherState } from './teacher-core.ts'

const KEY = 'academy:teacher'
const listeners = new Set<() => void>()
let cache: { raw: string | null; state: TeacherState } | null = null

export function teacherState(): TeacherState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    /* storage refused: nothing is kept */
  }
  if (!cache || cache.raw !== raw) cache = { raw, state: raw ? readTeacher(raw) : emptyTeacher() }
  return cache.state
}
function save(s: TeacherState): boolean {
  const from = Date.now() - KEEP_DAYS * 86_400_000
  let ok = true
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, questions: s.questions.filter((q) => Date.parse(q.at) >= from) }))
  } catch {
    ok = false
  }
  listeners.forEach((f) => f())
  return ok
}
const resetOf = (course: string) => progressIn(course).resetAt ?? ''

/** Keeps a new question. False when it is not valid, or the device would not keep it. */
export function keepQuestion(q: Omit<TeacherQuestion, 'id' | 'thread' | 'at' | 'retry'> & { thread?: string }): boolean {
  const id = newId()
  const question: TeacherQuestion = { ...q, text: q.text.trim(), id, thread: q.thread ?? id, at: new Date().toISOString(), retry: 0 }
  const s = teacherState()
  return checkQuestion(question) && save({ ...s, questions: [...s.questions, question] })
}
/** Asks for the answer again: the same question, so there is never a second answer to it. */
export function retryQuestion(id: string) {
  const s = teacherState()
  save({ ...s, sent: s.sent.filter((x) => x !== id), questions: s.questions.map((q) => (q.id === id ? { ...q, retry: q.retry + 1 } : q)) })
}
export function markSent(questions: TeacherQuestion[]) {
  const s = teacherState()
  // One changed meanwhile ("send again") is not yet sent as it is now.
  const fresh = questions.filter((q) => !s.sent.includes(q.id) && s.questions.some((x) => x.id === q.id && x.retry === q.retry)).map((q) => q.id)
  if (fresh.length) save({ ...s, sent: [...s.sent, ...fresh].slice(-300) })
}
export const unsentQuestions = () => teacherState().questions.some((q) => !teacherState().sent.includes(q.id))
/** Was a question asked in the last `within` milliseconds, and is it still without an answer? */
export const awaitingReply = (now: number, within: number) => unanswered(teacherState()).some((q) => now - Date.parse(q.at) < within)

/** Takes in review/outbox/teacher.json as it was read. */
export function takeTeacherFile(raw: string | null) {
  if (raw === null) return
  let list
  try {
    list = readReplies(JSON.parse(raw))
  } catch {
    return
  }
  const s = teacherState()
  const next = list ? takeReplies(s, list, resetOf) : s
  if (next !== s) save(next)
}
export function markRepliesRead(ids: string[]) {
  const s = teacherState()
  if (s.replies.some((r) => !r.read && ids.includes(r.question))) save({ ...s, replies: s.replies.map((r) => (ids.includes(r.question) ? { ...r, read: true } : r)) })
}
export function forgetCourseQuestions(course: string) {
  const s = teacherState()
  save({ ...s, questions: s.questions.filter((q) => q.course !== course), replies: s.replies.filter((r) => r.course !== course) })
}

export const useTeacher = () =>
  useSyncExternalStore((f) => {
    listeners.add(f)
    const onStorage = (e: StorageEvent) => e.key === KEY && f()
    addEventListener('storage', onStorage)
    return () => {
      listeners.delete(f)
      removeEventListener('storage', onStorage)
    }
  }, teacherState)
export const unreadReplies = (s: TeacherState) => threadsOf(s).reduce((n, t) => n + t.unread, 0)
