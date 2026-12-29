// Package ח in the browser: sending what the weekly review needs to the learner's private log repository, and
// taking its result back in. The rules and checks are in review-channel-core.ts.
//
// What is kept where (all on this device, outside the progress and the backups):
//   'academy:answers'      the open answers written in a card, 120 days: sent to the review, never synced
//                          into the progress;
//   'academy:review-send'  'off' when the learner turned sending off. On by default (the learner's decision,
//                          21.12.2026); without a send key nothing is ever sent;
//   'academy:review'       the results taken in: the latest report, and the feedback on each answer;
//   'academy:review-state' when this device last sent and last checked, and what it sent.
// Learning never waits for any of this: offline, without a key, or with a damaged file, lessons go on as before.
import { useSyncExternalStore } from 'react'
import { sendKey } from '../storage/log'
import { installId, memoryEnabled, memoryStore, restoreUnfinished } from '../memory/memory'
import { newId } from '../memory/memory-core.ts'
import { importPackText } from '../memory/packs'
import { awaitingReply, forgetCourseQuestions, keepQuestion, markSent, retryQuestion, takeTeacherFile, teacherState, unsentQuestions } from './questions'
import { questionsBody } from './teacher-core.ts'
import { progressIn } from '../storage/progress'
import {
  answersBody,
  awaitingFeedback,
  checkAnswer,
  emptyInbox,
  isDevice,
  keepMine,
  markOne,
  memoryBody,
  pickExplain,
  putFile,
  readAnswerList,
  readFile,
  readInbox,
  readOtherAnswers,
  readRecent,
  RECENT_SCHEMA,
  takeIn,
  unread,
  withoutMine,
  type Fetch,
  type FeedbackEntry,
  type OpenAnswer,
  type Remote,
  type Repo,
  type ReviewInbox,
} from './review-channel-core.ts'

const BASE = 'https://api.github.com/repos/yairtur-a11y/academy-logs/contents'
const ANSWERS = 'academy:answers'
/** A copy of an answers list this device could not read, kept once before a new list replaces it. */
const DAMAGED = 'academy:answers-damaged'
const PROGRESS = 'academy:progress'
const SWITCH = 'academy:review-send'
const MEMORY = 'academy:memory'
const INBOX = 'academy:review'
const STATE = 'academy:review-state'
const SEND_EVERY = 60 * 60_000
// The result is one small read: checked at every opening, at most every 15 minutes, so a review pushed in the
// morning shows the next time the app is opened (it was 3 hours, which hid a fresh review for hours).
const CHECK_EVERY = 15 * 60_000
// Feedback is written as soon as an answer arrives (docs/weekly-review.md, section 4), usually within a minute or two:
// for ten minutes after an answer the app looks for it every half a minute, while it is on the screen.
const WATCH_FOR = 10 * 60_000
const WATCH_EVERY = 30_000

const safe = <T,>(f: () => T, fallback: T): T => {
  try {
    return f()
  } catch {
    return fallback
  }
}
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((f) => f())

/**
 * Raised when sending is turned off or a course is reset, here or in another tab: a send that began before it
 * makes no further request, even if sending is turned on again meanwhile.
 */
let generation = 0
const stopSending = () => void generation++
/**
 * Raised when the learning memory is turned off or on, here or in another tab: a send that began before it sends
 * no memory, while the open answers it carries may still go (they have their own switch, above).
 */
let memoryGeneration = 0
export const memoryChanged = () => void memoryGeneration++
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === SWITCH || e.key === PROGRESS || e.key === ANSWERS || e.key === null) stopSending()
    if (e.key === MEMORY || e.key === null) memoryChanged()
  })

// ---------- the switch ----------

export const reviewSendOn = () => safe(() => localStorage.getItem(SWITCH) !== 'off', false)
export function setReviewSend(on: boolean) {
  if (!on) stopSending()
  safe(() => (on ? localStorage.removeItem(SWITCH) : localStorage.setItem(SWITCH, 'off')), undefined)
  changed()
  if (on) void sendForReview(true)
}
/** Will what the learner writes now reach the review? (The card says so next to the box.) */
export const answersReachReview = () => reviewSendOn() && (!!sendKey() || devFetch !== null)

// ---------- the open answers ----------

/**
 * The answers kept here; null when they cannot be trusted: storage refused, the list is not a list, or any row in
 * it fails the check (one damaged row is enough). Then no answers file is sent, so a list that lost rows on this
 * device never replaces the file in the repository.
 */
function storedAnswers(): OpenAnswer[] | null {
  return safe(() => {
    const l = readAnswerList(localStorage.getItem(ANSWERS))
    return l.damaged ? null : l.answers
  }, null)
}
/** The rows that pass the check, even in a damaged list: a new answer is added to them, not to an empty list. */
const readAnswers = () => safe(() => readAnswerList(localStorage.getItem(ANSWERS)).answers, [] as OpenAnswer[])
function writeAnswers(list: OpenAnswer[]): boolean {
  const keep = Date.now() - 120 * 86_400_000
  return safe(() => {
    // A damaged list is not thrown away unseen: one copy is kept before the new list takes its place.
    if (storedAnswers() === null && localStorage.getItem(DAMAGED) === null) localStorage.setItem(DAMAGED, localStorage.getItem(ANSWERS) ?? '')
    localStorage.setItem(ANSWERS, JSON.stringify(list.filter((a) => Date.parse(a.at) >= keep)))
    return true
  }, false)
}

/** Keeps an open answer the learner chose to submit. Returns false when the device would not keep it. */
export function recordOpenAnswer(a: Omit<OpenAnswer, 'id' | 'at' | 'ticked'> & { ticked?: number[] | null }): boolean {
  if (!reviewSendOn() || !a.course || !a.text.trim()) return false
  const answer: OpenAnswer = { ...a, text: a.text.slice(0, 4000), id: newId(), at: new Date().toISOString(), ticked: a.ticked ?? null }
  if (!checkAnswer(answer)) return false
  const ok = writeAnswers([...readAnswers(), answer])
  if (ok) {
    void sendNow()
    watchForFeedback()
  }
  return ok
}

/** Sends what was just written: after a send that is under way, which may have passed its file already. */
const sendNow = () => (sending ? sending.then(() => sendForReview(true)) : sendForReview(true))

/** A question to the teacher (docs/teacher.md). Returns false when the device would not keep it. */
export function askTeacher(q: Parameters<typeof keepQuestion>[0]): boolean {
  if (!answersReachReview() || !keepQuestion(q)) return false
  void sendNow()
  watchForFeedback()
  return true
}
export function sendAgain(id: string) {
  retryQuestion(id)
  watchedFrom = Date.now()
  void sendNow()
  watchForFeedback()
}

/** The rubric lines ticked after the model answer was shown, on the latest answer to that item. */
export function updateTicks(course: string, item: string, ticked: number[]) {
  const list = readAnswers()
  for (let i = list.length - 1; i >= 0; i--)
    if (list[i].course === course && list[i].item === item) {
      list[i] = { ...list[i], ticked: [...ticked].sort((a, b) => a - b) }
      writeAnswers(list)
      return
    }
}

/** How many open answers from these lessons still wait for feedback; none when answers do not reach the review. */
export function answersWaiting(i: ReviewInbox, course: string, lessons: string[]): number {
  if (!answersReachReview()) return 0
  const items = new Map(readAnswers().filter((a) => a.course === course && a.lesson && lessons.includes(a.lesson)).map((a) => [a.item, a.id]))
  return [...items.values()].filter((id) => !i.feedback[id]).length
}

/** What the learner wrote: kept beside the feedback, or in this device's own list until then. */
export const answerTo = (f: FeedbackEntry) => f.mine ?? readAnswers().find((a) => a.id === f.answer)?.text ?? null

/**
 * After "התחלה מחדש" in a course: its open answers and their feedback leave this device, and the next send
 * writes the answers file without them. (What was pushed before stays in the repository's history; the weekly
 * run also leaves out answers from before the reset, by the reset time in the synced progress.)
 */
export function forgetCourseReview(course: string) {
  stopSending()
  const list = storedAnswers()
  if (list) writeAnswers(list.filter((a) => a.course !== course))
  forgetCourseQuestions(course)
  const inbox = loadInbox()
  const feedback = Object.fromEntries(Object.entries(inbox.feedback).filter(([, f]) => f.course !== course))
  const explain = Object.fromEntries(Object.entries(inbox.explain).filter(([, x]) => x.course !== course))
  saveInbox({ ...inbox, feedback, explain })
  const st = readState()
  saveState({ ...st, sent: undefined, bodies: {} })
  void sendForReview(true)
}

// ---------- the repository ----------

let devFetch: Fetch | null = null
/** Development only: a mock repository in this browser (review-mock.ts). */
export const setReviewFetch = (f: Fetch | null) => void (devFetch = f)

function repo(): Repo | null {
  if (devFetch) return { fetch: devFetch, base: 'mock://academy-logs', key: 'mock' }
  const key = sendKey()
  return key ? { fetch: (u, i) => fetch(u, i), base: BASE, key } : null
}

/** `sought`: answers that no installation has (too old, or never sent), so they are not looked for again. */
type State = { sent?: number; checked?: number; bodies?: Record<string, string>; last?: string; sought?: string[] }
const readState = (): State => safe(() => JSON.parse(localStorage.getItem(STATE) ?? '{}') as State, {})
const saveState = (s: State) => safe(() => localStorage.setItem(STATE, JSON.stringify(s)), undefined)

/** A short fingerprint of what was sent, so an unchanged file is not read again from the network. */
function print(s: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return `${s.length}:${(h >>> 0).toString(16)}`
}

type Locks = { request: (name: string, opts: { ifAvailable: boolean }, f: (lock: unknown) => Promise<string>) => Promise<string> }
/** One send at a time on this device, across tabs: a tab that finds another sending leaves it to that one. */
function alone(f: () => Promise<string>): Promise<string> {
  const locks = safe(() => (navigator as unknown as { locks?: Locks }).locks, undefined)
  if (!locks) return f()
  return locks.request('academy-review-send', { ifAvailable: true }, (lock) => (lock ? f() : Promise.resolve('skipped')))
}

/** Each course's latest reset in the stored progress ('' for none); a course not there is missing. */
function knownResets(): Record<string, string> {
  return safe(() => {
    const p = JSON.parse(localStorage.getItem(PROGRESS) ?? '{}') as { courses?: Record<string, { resetAt?: unknown }> }
    const out: Record<string, string> = {}
    for (const [id, c] of Object.entries(p?.courses ?? {})) out[id] = typeof c?.resetAt === 'string' ? c.resetAt : ''
    return out
  }, {})
}

let sending: Promise<string> | null = null
/**
 * Sends this installation's memory and open answers, if anything changed. Never throws.
 * Everything is read inside one lock, and before every request it is checked again that sending is still on,
 * with the same key and installation, and that nothing was turned off or reset since it began.
 */
export function sendForReview(now = false): Promise<string> {
  sending ??= alone(async () => {
    const r = repo()
    const device = installId()
    if (!reviewSendOn() || !r || !isDevice(device) || restoreUnfinished()) return 'skipped'
    if (safe(() => navigator.onLine === false, false)) return 'offline'
    const st = readState()
    if (!now && st.sent && Date.now() - st.sent < SEND_EVERY) return 'skipped'
    const began = generation
    const memoryBegan = memoryGeneration
    const allowed = () => generation === began && reviewSendOn() && repo()?.key === r.key && installId() === device && !restoreUnfinished()
    // The memory has its own switch: turned off (or off and on again) since this send began, no memory goes out.
    const memoryAllowed = () => allowed() && memoryGeneration === memoryBegan && memoryEnabled()
    const at = new Date().toISOString()
    const resetOf = (c: string) => progressIn(c).resetAt ?? ''
    // Every course reset this device knows of, from the stored progress (also of a course with nothing here any
    // more). Part of each file's fingerprint, so a reset alone makes the files be written again without the old.
    const resets = knownResets()
    // Each file is written from what the repository holds at that moment (answersBody, memoryBody): what is
    // already there is kept, and a file there that cannot be read is left as it is.
    const files: { path: string; local: string; body: (remote: Remote) => string | null; ok: () => boolean }[] = []
    // A list that cannot be trusted is not sent: a file with fewer answers must never replace the answers already there.
    const answers = storedAnswers()
    if (answers) {
      files.push({
        path: `review/inbox/${device}/answers.json`,
        local: JSON.stringify([answers, resets]),
        body: (remote) => {
          // Read again at every round, so an answer kept here meanwhile is not left out after a conflict.
          const now = storedAnswers()
          return now ? answersBody(device, now, remote, at, resetOf) : null
        },
        ok: allowed,
      })
    }
    const questions = teacherState().questions
    const questionsPath = `review/inbox/${device}/questions.json`
    if (questions.length || st.bodies?.[questionsPath])
      files.push({
        path: questionsPath,
        local: JSON.stringify([questions, resets]),
        body: (remote) => questionsBody(device, teacherState().questions, remote, at, resetOf),
        ok: allowed,
      })
    if (memoryAllowed()) {
      const events = await memoryStore()
        .all()
        .catch(() => null)
      if (events && memoryAllowed()) {
        files.push({
          path: `review/inbox/${device}/memory.json`,
          local: JSON.stringify([events.length, events.map((e) => e.id).sort(), resets]),
          // A course this device has no progress for keeps its events: there is no reset to measure them by.
          body: (remote) => (memoryAllowed() ? memoryBody(device, events, remote, at, (c) => resets[c]) : null),
          ok: memoryAllowed,
        })
      }
    }
    if (!allowed()) return 'stopped'
    const bodies = { ...(st.bodies ?? {}) }
    let result = answers ? 'same' : 'damaged'
    for (const f of files) {
      if (bodies[f.path] === print(f.local)) {
        if (f.path === questionsPath) markSent(questions)
        continue
      }
      const res = await putFile(r, f.path, f.body, `Review inbox ${at}`, f.ok)
      if (res === 'sent' || res === 'same') {
        bodies[f.path] = print(f.local)
        if (f.path === questionsPath) markSent(questions)
      } else if (!(res === 'stopped' && f.ok !== allowed && allowed())) result = res
      if (res === 'stopped' && !allowed()) break
      if (res === 'sent' && result === 'same') result = 'sent'
    }
    if (result !== 'stopped') saveState({ ...readState(), sent: Date.now(), bodies })
    return result
  })
    .catch(() => 'offline')
    .finally(() => (sending = null))
  return sending
}

// ---------- the results ----------

let cache: { raw: string | null; inbox: ReviewInbox } | null = null
function loadInbox(): ReviewInbox {
  const raw = safe(() => localStorage.getItem(INBOX), null)
  if (!cache || cache.raw !== raw) cache = { raw, inbox: raw ? readInbox(raw) : emptyInbox() }
  return cache.inbox
}
function saveInbox(i: ReviewInbox): boolean {
  const ok = safe(() => {
    localStorage.setItem(INBOX, JSON.stringify(i))
    return true
  }, false)
  changed()
  return ok
}

/** Puts what the learner wrote beside each feedback: from this device, and what is missing from their other ones. */
async function bringAnswers(r: Repo) {
  const put = (answers: OpenAnswer[]) => {
    const now = loadInbox()
    const next = keepMine(now, answers)
    return next === now || saveInbox(next)
  }
  put(readAnswers())
  const sought = readState().sought ?? []
  if (!withoutMine(loadInbox()).some((id) => !sought.includes(id))) return
  const others = await readOtherAnswers(r, installId() ?? '')
  if (put(others)) saveState({ ...readState(), sought: withoutMine(loadInbox()).slice(-200) })
}

let checking: Promise<string> | null = null
/** Reads the recent review results and takes in, oldest first, each one not taken in yet. Never throws. */
export function checkForReview(now = false): Promise<string> {
  checking ??= (async () => {
    const r = repo()
    if (!r) return 'skipped'
    if (safe(() => navigator.onLine === false, false)) return 'offline'
    const st = readState()
    if (!now && st.checked && Date.now() - st.checked < CHECK_EVERY) return 'skipped'
    // The teacher's answers, in a file of their own: one that cannot be read now is read at the next check.
    await readFile(r, 'review/outbox/teacher.json').then(takeTeacherFile, () => {})
    let raw: string | null
    let recent = true
    try {
      raw = await readFile(r, 'review/outbox/recent.json')
      if (raw === null) {
        // A review written before the file of recent results existed.
        recent = false
        raw = await readFile(r, 'review/outbox/latest.json')
      }
    } catch (e) {
      return e instanceof Error ? e.message : 'offline'
    }
    saveState({ ...readState(), checked: Date.now() })
    if (raw === null) return 'none'
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return 'damaged'
    }
    const at = new Date().toISOString()
    const list = readRecent(recent ? parsed : { schema: RECENT_SCHEMA, version: 1, results: [parsed] }, at)
    if (!list) return 'damaged'
    let outcome = list.bad ? 'damaged' : 'same'
    for (const result of list.results) {
      const { inbox, fresh } = takeIn(loadInbox(), result, at)
      if (!fresh) continue
      // Packs first: a pack that fails its own checks is left out (and counted), and the rest of the result is kept.
      let left = 0
      for (const p of result.packs) {
        const ok = await importPackText(JSON.stringify(p)).then(
          (m) => m.ok,
          () => false,
        )
        if (!ok) left++
      }
      // Not kept on this device (storage full or refused): it is not counted as taken in, and the next check tries again.
      if (!saveInbox(inbox)) return 'storage'
      saveState({ ...readState(), last: left ? `${result.id}: ${left} of ${result.packs.length} packs left out` : result.id })
      outcome = 'new'
    }
    // Offline in the middle of this: the feedback is here, and the next check looks for the answers again.
    await bringAnswers(r).catch(() => {})
    return outcome
  })()
    .catch(() => 'offline')
    .finally(() => (checking = null))
  return checking
}

let watching: ReturnType<typeof setTimeout> | null = null
/** When "send again" was last pressed: an old question is watched for anew. */
let watchedFrom = 0
const awaiting = () => {
  const now = Date.now()
  return awaitingFeedback(readAnswers(), loadInbox(), now, WATCH_FOR) || awaitingReply(now, now - watchedFrom < WATCH_FOR ? Infinity : WATCH_FOR)
}
/** Looks for the feedback on a fresh answer, or the teacher's reply, until it is here, the ten minutes are over, or the app left the screen. */
function watchForFeedback() {
  if (watching !== null || !answersReachReview() || !awaiting()) return
  watching = setTimeout(() => {
    watching = null
    if (document.visibilityState !== 'visible') return // startReviewChannel begins again when the app is back
    void (unsentQuestions() ? sendForReview(true) : Promise.resolve(''))
      .then(() => checkForReview(true))
      .then(watchForFeedback)
  }, WATCH_EVERY)
}

const subscribe = (f: () => void) => {
  listeners.add(f)
  const onStorage = (e: StorageEvent) => (e.key === INBOX || e.key === SWITCH) && f()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(f)
    window.removeEventListener('storage', onStorage)
  }
}
export const useReviewInbox = () => useSyncExternalStore(subscribe, loadInbox)
export const useReviewSend = () => useSyncExternalStore(subscribe, reviewSendOn)
export const unreadCount = (i: ReviewInbox) => unread(i)
/** Marks what was opened as read; nothing is written when it already was. */
export function markOpened(id: string) {
  const now = loadInbox()
  const next = markOne(now, id)
  if (next !== now) saveInbox(next)
}

/** Keeps the learner's first answer to an explanation's question. */
export function answerExplain(id: string, picked: number) {
  const now = loadInbox()
  const next = pickExplain(now, id, picked)
  if (next !== now) saveInbox(next)
}

/** The latest feedback on an item (a step "<sequence>:<step>", or an interlude item) of a course. */
export function feedbackFor(i: ReviewInbox, course: string, item: string): FeedbackEntry | null {
  let best: FeedbackEntry | null = null
  for (const f of Object.values(i.feedback)) if (f.course === course && f.item === item && (!best || f.received > best.received)) best = f
  return best
}

/** At start, when the app comes back to the screen, and when the connection returns. */
export function startReviewChannel() {
  const run = () => {
    void sendForReview(unsentQuestions())
    // Back within the ten minutes after an answer: its feedback may be here already.
    void checkForReview(awaiting()).then(watchForFeedback)
  }
  setTimeout(run, 4000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && run())
  addEventListener('online', run)
}
