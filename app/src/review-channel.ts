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
import { sendKey } from './log'
import { installId, memoryEnabled, memoryStore, restoreUnfinished } from './memory'
import { newId } from './memory-core.ts'
import { importPackText } from './packs'
import { progressIn } from './progress'
import {
  answersFile,
  checkAnswer,
  checkResult,
  emptyInbox,
  isDevice,
  markRead,
  memoryFile,
  putFile,
  readFile,
  readInbox,
  takeIn,
  unread,
  type Fetch,
  type FeedbackEntry,
  type OpenAnswer,
  type Repo,
  type ReviewInbox,
} from './review-channel-core.ts'

const BASE = 'https://api.github.com/repos/yairtur-a11y/academy-logs/contents'
const ANSWERS = 'academy:answers'
/** A copy of an answers list this device could not read, kept once before a new list replaces it. */
const DAMAGED = 'academy:answers-damaged'
const PROGRESS = 'academy:progress'
const SWITCH = 'academy:review-send'
const INBOX = 'academy:review'
const STATE = 'academy:review-state'
const SEND_EVERY = 60 * 60_000
// The result is one small read: checked at every opening, at most every 15 minutes, so a review pushed in the
// morning shows the next time the app is opened (it was 3 hours, which hid a fresh review for hours).
const CHECK_EVERY = 15 * 60_000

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
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === SWITCH || e.key === PROGRESS || e.key === ANSWERS || e.key === null) stopSending()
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

/** The answers kept here; null when they cannot be read (storage refused, or the list is damaged): then nothing is sent. */
function storedAnswers(): OpenAnswer[] | null {
  return safe(() => {
    const raw = localStorage.getItem(ANSWERS)
    if (raw === null) return []
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.filter(checkAnswer) : null
  }, null)
}
const readAnswers = () => storedAnswers() ?? []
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
  if (ok) void sendForReview(true)
  return ok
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

export const answerById = (id: string) => readAnswers().find((a) => a.id === id) ?? null

/**
 * After "התחלה מחדש" in a course: its open answers and their feedback leave this device, and the next send
 * writes the answers file without them. (What was pushed before stays in the repository's history; the weekly
 * run also leaves out answers from before the reset, by the reset time in the synced progress.)
 */
export function forgetCourseReview(course: string) {
  stopSending()
  const list = storedAnswers()
  if (list) writeAnswers(list.filter((a) => a.course !== course))
  const inbox = loadInbox()
  const feedback = Object.fromEntries(Object.entries(inbox.feedback).filter(([, f]) => f.course !== course))
  saveInbox({ ...inbox, feedback })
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

type State = { sent?: number; checked?: number; bodies?: Record<string, string>; last?: string }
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
    const allowed = () => generation === began && reviewSendOn() && repo()?.key === r.key && installId() === device && !restoreUnfinished()
    const at = new Date().toISOString()
    const files: [string, string][] = []
    // A list that cannot be read is not sent: an empty file must never replace the answers already there.
    const answers = storedAnswers()
    if (answers) {
      const resets = Object.fromEntries([...new Set(answers.map((a) => a.course))].map((c) => [c, progressIn(c).resetAt ?? '']))
      files.push([`review/inbox/${device}/answers.json`, JSON.stringify(answersFile(device, answers, at, resets), null, 1)])
    }
    if (memoryEnabled()) {
      const events = await memoryStore()
        .all()
        .catch(() => null)
      if (events) files.push([`review/inbox/${device}/memory.json`, JSON.stringify(memoryFile(device, events, at))])
    }
    if (!allowed()) return 'stopped'
    const bodies = { ...(st.bodies ?? {}) }
    let result = answers ? 'same' : 'damaged'
    for (const [path, body] of files) {
      if (bodies[path] === print(body)) continue
      const res = await putFile(r, path, body, `Review inbox ${at}`, allowed)
      if (res === 'sent' || res === 'same') bodies[path] = print(body)
      else result = res
      if (res === 'stopped') break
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

let checking: Promise<string> | null = null
/** Reads the latest review result and takes it in once. Never throws. */
export function checkForReview(now = false): Promise<string> {
  checking ??= (async () => {
    const r = repo()
    if (!r) return 'skipped'
    if (safe(() => navigator.onLine === false, false)) return 'offline'
    const st = readState()
    if (!now && st.checked && Date.now() - st.checked < CHECK_EVERY) return 'skipped'
    let raw: string | null
    try {
      raw = await readFile(r, 'review/outbox/latest.json')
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
    const c = checkResult(parsed, at)
    if (!c.ok) return 'damaged'
    const { inbox, fresh } = takeIn(loadInbox(), c.result, at)
    if (!fresh) return 'same'
    // Packs first: a pack that fails its own checks is left out (and counted), and the rest of the result is kept.
    let left = 0
    for (const p of c.result.packs) {
      const ok = await importPackText(JSON.stringify(p)).then(
        (m) => m.ok,
        () => false,
      )
      if (!ok) left++
    }
    // Not kept on this device (storage full or refused): it is not counted as taken in, and the next check tries again.
    if (!saveInbox(inbox)) return 'storage'
    saveState({ ...readState(), last: left ? `${c.result.id}: ${left} of ${c.result.packs.length} packs left out` : c.result.id })
    return 'new'
  })()
    .catch(() => 'offline')
    .finally(() => (checking = null))
  return checking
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
export const markReviewRead = () => saveInbox(markRead(loadInbox()))

/** The latest feedback on an item (a step "<sequence>:<step>", or an interlude item) of a course. */
export function feedbackFor(i: ReviewInbox, course: string, item: string): FeedbackEntry | null {
  let best: FeedbackEntry | null = null
  for (const f of Object.values(i.feedback)) if (f.course === course && f.item === item && (!best || f.received > best.received)) best = f
  return best
}

/** At start, when the app comes back to the screen, and when the connection returns. */
export function startReviewChannel() {
  const run = () => {
    void sendForReview()
    void checkForReview()
  }
  setTimeout(run, 4000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && run())
  addEventListener('online', run)
}
