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
import {
  answersFile,
  checkAnswer,
  checkResult,
  emptyInbox,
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

// ---------- the switch ----------

export const reviewSendOn = () => safe(() => localStorage.getItem(SWITCH) !== 'off', false)
export function setReviewSend(on: boolean) {
  safe(() => (on ? localStorage.removeItem(SWITCH) : localStorage.setItem(SWITCH, 'off')), undefined)
  changed()
  if (on) void sendForReview(true)
}
/** Will what the learner writes now reach the review? (The card says so next to the box.) */
export const answersReachReview = () => reviewSendOn() && (!!sendKey() || devFetch !== null)

// ---------- the open answers ----------

function readAnswers(): OpenAnswer[] {
  return safe(() => {
    const v = JSON.parse(localStorage.getItem(ANSWERS) ?? '[]')
    return Array.isArray(v) ? v.filter(checkAnswer) : []
  }, [])
}
function writeAnswers(list: OpenAnswer[]): boolean {
  const keep = Date.now() - 120 * 86_400_000
  return safe(() => {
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

let sending: Promise<string> | null = null
/** Sends this installation's memory and open answers, if anything changed. Never throws. */
export function sendForReview(now = false): Promise<string> {
  sending ??= (async () => {
    const r = repo()
    const device = installId()
    if (!reviewSendOn() || !r || !device || restoreUnfinished()) return 'skipped'
    if (safe(() => navigator.onLine === false, false)) return 'offline'
    const st = readState()
    if (!now && st.sent && Date.now() - st.sent < SEND_EVERY) return 'skipped'
    const at = new Date().toISOString()
    const files: [string, string][] = [[`review/inbox/${device}/answers.json`, JSON.stringify(answersFile(device, readAnswers(), at), null, 1)]]
    if (memoryEnabled()) {
      const events = await memoryStore()
        .all()
        .catch(() => null)
      if (events) files.push([`review/inbox/${device}/memory.json`, JSON.stringify(memoryFile(device, events, at))])
    }
    const bodies = { ...(st.bodies ?? {}) }
    let result = 'same'
    for (const [path, body] of files) {
      if (bodies[path] === print(body)) continue
      const res = await putFile(r, path, body, `Review inbox ${at}`)
      if (res === 'sent' || res === 'same') bodies[path] = print(body)
      else result = res
      if (res === 'sent' && result === 'same') result = 'sent'
    }
    saveState({ ...readState(), sent: Date.now(), bodies })
    return result
  })()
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
    if (!fresh) {
      saveInbox(inbox)
      return 'same'
    }
    // Packs first: a pack that fails its own checks is left out, and the rest of the result is still kept.
    for (const p of c.result.packs) await importPackText(JSON.stringify(p)).catch(() => undefined)
    saveInbox(inbox)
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
