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

/** Uploads the whole log as logs/academy-log-<time>.json. Resolves to a message for the learner. */
export async function sendLog(): Promise<{ ok: boolean; message: string }> {
  const key = sendKey()
  if (!key) return { ok: false, message: 'קודם צריך להדביק את מפתח השליחה.' }
  const now = new Date().toISOString()
  const body = JSON.stringify({ exported: now, entries: read() }, null, 1)
  return uploadReport(body, 'academy-log')
}

export async function uploadReport(body: string, prefix: 'academy-log' | 'placement') {
  const key = sendKey()
  if (!key) return {ok:false,message:'Missing key'}
  const now = new Date().toISOString()
  const bytes = new TextEncoder().encode(body)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  const path = `logs/${prefix}-${now.replace(/[:.]/g, '-')}.json`
  try {
    const res = await fetch(`https://api.github.com/repos/${SEND_REPO}/contents/${path}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify({ message: `Log ${now}`, content: btoa(bin) }),
    })
    if (res.ok) return { ok: true, message: `היומן נשלח (${read().length} תשובות). אפשר לבקש מ-Claude לבדוק אותו.` }
    if (res.status === 401 || res.status === 403 || res.status === 404)
      return { ok: false, message: 'השליחה נדחתה: המפתח לא תקין, פג תוקפו, או שאין לו הרשאה למאגר היומנים.' }
    return { ok: false, message: `השליחה נכשלה (קוד ${res.status}). נסה שוב מאוחר יותר.` }
  } catch {
    return { ok: false, message: 'אין חיבור לאינטרנט. נסה שוב כשיש חיבור.' }
  }
}

const SENT_KEY = 'academy:log-sent'

/**
 * Sends the log at the end of a lesson, if a key is saved and there are answers not sent yet
 * (so reopening the end screen doesn't create another file). Never throws; resolves to
 * 'sent', 'failed', or 'skipped'.
 */
let inFlight: Promise<'sent' | 'failed' | 'skipped'> | null = null
export function autoSendLog(): Promise<'sent' | 'failed' | 'skipped'> {
  // One send at a time: the end screen may mount twice (development) or be reopened quickly.
  inFlight ??= doAutoSend().finally(() => (inFlight = null))
  return inFlight
}

async function doAutoSend(): Promise<'sent' | 'failed' | 'skipped'> {
  if (!sendKey()) return 'skipped'
  const all = read()
  const last = all.length ? all[all.length - 1].t : ''
  if (!last || localStorage.getItem(SENT_KEY) === last) return 'skipped'
  const r = await sendLog()
  if (!r.ok) return 'failed'
  localStorage.setItem(SENT_KEY, last)
  return 'sent'
}
