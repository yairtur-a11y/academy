// The learner's questions to the teacher, and the answers (docs/teacher.md). Pure: no storage and no network. The browser
// side is questions.ts, the files travel through review-channel.ts, and scripts/teacher.mjs answers with the same checks.
//   review/inbox/<installation>/questions.json   the questions of this installation, 120 days;
//   review/outbox/teacher.json                   the last answers, each with its question, so every device shows both.
import { isId, isTime } from '../memory/memory-core.ts'
import { KEEP_DAYS, type Remote } from './review-channel-core.ts'

const DAY = 86_400_000
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const only = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k))
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max

export const MAX_QUESTION = 1000
export const MAX_REPLY = 5000
const MAX_QUOTE = 400
/** Marked text as it is quoted: one line, cut at a word when it is long. Null when no word was marked. */
export function quoteOf(marked: string): string | null {
  const one = marked.replace(/\s+/g, ' ').trim()
  if (!/[\p{L}\p{N}]/u.test(one)) return null
  return one.length <= MAX_QUOTE ? one : `${one.slice(0, MAX_QUOTE).replace(/\s\S*$/, '')}…`
}
/** The question comes first, because lists show its opening words. The quote is part of the text, so every device shows it. */
export const withQuote = (question: string, quote: string | null) => (quote ? `${question.trim()}\n\nעל הקטע: ״${quote}״` : question)
/** Where it was asked, with the heading of the section that was in view. */
export const placeOf = (step: string, heading: string | null) => (heading ? `${step}, בקטע ״${heading.slice(0, 60)}״` : step)
/** Answers in the file the app reads. Every answer ever given is in review/teacher/replies.json. */
export const MAX_REPLIES = 60

export type TeacherQuestion = {
  id: string
  /** The id of the first question in the exchange: a follow-up has the same one. */
  thread: string
  course: string
  lesson: string
  at: string
  text: string
  /** Where in the lesson it was asked, in the words of the screen. */
  place: string
  /** The exercise on the screen, if any, and whether the learner had answered it (only then may its solution be told). */
  item: string | null
  answered: boolean
  /** How many times "send again" was pressed: it changes the file, and so starts another run. */
  retry: number
}
export type TeacherReply = { question: string; thread: string; course: string; lesson: string; asked: string; askedAt: string; text: string; created: string }

export function checkQuestion(q: unknown): q is TeacherQuestion {
  if (!isObj(q) || !only(q, ['id', 'thread', 'course', 'lesson', 'at', 'text', 'place', 'item', 'answered', 'retry'])) return false
  return (
    isId(q.id) && isId(q.thread) && isId(q.course) && isId(q.lesson) && isTime(q.at) && text(q.text, MAX_QUESTION) &&
    typeof q.place === 'string' && q.place.length <= 100 && (q.item === null || isId(q.item)) &&
    typeof q.answered === 'boolean' && Number.isInteger(q.retry) && (q.retry as number) >= 0
  )
}
export function checkReply(r: unknown): r is TeacherReply {
  if (!isObj(r) || !only(r, ['question', 'thread', 'course', 'lesson', 'asked', 'askedAt', 'text', 'created'])) return false
  return isId(r.question) && isId(r.thread) && isId(r.course) && isId(r.lesson) && text(r.asked, MAX_QUESTION) && isTime(r.askedAt) && text(r.text, MAX_REPLY) && isTime(r.created)
}

/** The questions in a file of `device`; null when it is not such a file, or holds a row this version does not know. */
export function readQuestions(v: unknown, device: string): TeacherQuestion[] | null {
  if (!isObj(v) || v.schema !== 'academy-questions' || v.version !== 1 || v.device !== device || !Array.isArray(v.questions)) return null
  return v.questions.every(checkQuestion) ? v.questions : null
}

/**
 * The questions file to write, given what the repository holds now, under the rules of answersBody: what is there is
 * kept, except what is from before its course's reset or past KEEP_DAYS, and a file that cannot be read is left as it is.
 */
export function questionsBody(device: string, local: TeacherQuestion[], remote: Remote, now: string, resetOf: (course: string) => string): string | null {
  let there: TeacherQuestion[] = []
  if (remote.exists) {
    try {
      const read = readQuestions(JSON.parse(remote.text ?? ''), device)
      if (!read) return null
      there = read
    } catch {
      return null
    }
  }
  const mine = new Set(local.map((q) => q.id))
  const from = Date.parse(now) - KEEP_DAYS * DAY
  const questions = [...local, ...there.filter((q) => !mine.has(q.id))]
    .filter((q) => checkQuestion(q) && Date.parse(q.at) >= from && q.at >= resetOf(q.course))
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1))
  return JSON.stringify({ schema: 'academy-questions', version: 1, device, questions }, null, 1)
}

export const repliesFile = (all: TeacherReply[]) => ({
  schema: 'academy-teacher',
  version: 1,
  replies: [...all].sort((a, b) => (a.created < b.created ? -1 : 1)).slice(-MAX_REPLIES),
})
/** The answers in review/outbox/teacher.json; a damaged one is left out. Null when it is not that file. */
export function readReplies(v: unknown): TeacherReply[] | null {
  return isObj(v) && v.schema === 'academy-teacher' && v.version === 1 && Array.isArray(v.replies) ? v.replies.filter(checkReply) : null
}

// ---------- what the device keeps ----------

export type KeptReply = TeacherReply & { read: boolean }
export type TeacherState = { questions: TeacherQuestion[]; sent: string[]; replies: KeptReply[] }
export const emptyTeacher = (): TeacherState => ({ questions: [], sent: [], replies: [] })
const KEEP_REPLIES = 200

export function readTeacher(raw: string | null): TeacherState {
  try {
    const v = JSON.parse(raw ?? '')
    if (!isObj(v)) return emptyTeacher()
    return {
      questions: Array.isArray(v.questions) ? v.questions.filter(checkQuestion) : [],
      sent: Array.isArray(v.sent) ? v.sent.filter((x) => typeof x === 'string') : [],
      replies: Array.isArray(v.replies) ? v.replies.filter((r) => isObj(r) && typeof r.read === 'boolean' && checkReply((({ read: _, ...x }) => x)(r))) as KeptReply[] : [],
    }
  } catch {
    return emptyTeacher()
  }
}

/** Takes in the answers not here yet, except of a course that was reset after they were given. The same state when none is new. */
export function takeReplies(s: TeacherState, list: TeacherReply[], resetOf: (course: string) => string): TeacherState {
  const have = new Set(s.replies.map((r) => r.question))
  const fresh = list.filter((r) => !have.has(r.question) && r.askedAt >= resetOf(r.course))
  if (!fresh.length) return s
  return { ...s, replies: [...s.replies, ...fresh.map((r) => ({ ...r, read: false }))].slice(-KEEP_REPLIES) }
}

/** The questions kept here that have no answer yet. */
export const unanswered = (s: TeacherState) => s.questions.filter((q) => !s.replies.some((r) => r.question === q.id))

export type Turn = { id: string; at: string; asked: string; question: TeacherQuestion | null; reply: KeptReply | null }
export type Thread = { id: string; course: string; lesson: string; turns: Turn[]; unread: number }
/** The exchanges, the one with the newest question first. A question asked on another device is known from its answer. */
export function threadsOf(s: TeacherState): Thread[] {
  const threads = new Map<string, Thread>()
  const add = (id: string, course: string, lesson: string, turn: Turn) => {
    const t = threads.get(id) ?? { id, course, lesson, turns: [], unread: 0 }
    t.turns.push(turn)
    if (turn.reply && !turn.reply.read) t.unread++
    threads.set(id, t)
  }
  const replies = new Map(s.replies.map((r) => [r.question, r]))
  for (const q of s.questions) add(q.thread, q.course, q.lesson, { id: q.id, at: q.at, asked: q.text, question: q, reply: replies.get(q.id) ?? null })
  const mine = new Set(s.questions.map((q) => q.id))
  for (const r of s.replies) if (!mine.has(r.question)) add(r.thread, r.course, r.lesson, { id: r.question, at: r.askedAt, asked: r.asked, question: null, reply: r })
  for (const t of threads.values()) t.turns.sort((a, b) => (a.at < b.at ? -1 : 1))
  return [...threads.values()].sort((a, b) => (a.turns.at(-1)!.at < b.turns.at(-1)!.at ? 1 : -1))
}
