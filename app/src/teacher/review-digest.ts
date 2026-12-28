// Package ה, step 1: the weekly digest. A deterministic summary of the learning memory (package ג2) for
// one week, for the review between sessions. It holds ids, days and outcomes only: never text, never an
// option chosen, never the device's or the learner's identity beyond a short device tag. The same events
// always give the same digest, word for word, and the same run id.
import { checkBatch, merge, type MemoryEvent, type Mode } from '../memory/memory-core.ts'
import { dayOf } from '../memory/interlude-core.ts'

export const DIGEST_SCHEMA = 'academy-digest'
export const DIGEST_VERSION = 1

/** How an attempt ended, as the review reads it. */
export type AttemptState =
  | 'independent' // right, alone
  | 'guided' // right after a hint, feedback or a second try
  | 'wrong' // wrong, alone
  | 'wrong-guided' // wrong, even with help
  | 'unscored' // an open answer compared alone: written, never graded
  | 'revealed' // the solution was shown without an answer
  | 'skipped'
  | 'open' // shown and not ended: says nothing about understanding
  | 'conflict' // two endings (two tabs or devices): scores nothing

export type DigestAttempt = {
  attempt: string
  item: string
  target: string | null
  version: number | null
  family: string | null
  mode: Mode
  session: string
  device: string
  day: number
  state: AttemptState
  /** Ended before the window, but reached the review only now (a late sync). */
  late?: true
}
export type CourseDigest = { activeDays: number; sessions: number; attempts: DigestAttempt[] }
export type Digest = {
  schema: typeof DIGEST_SCHEMA
  version: typeof DIGEST_VERSION
  run: string
  window: { from: number; to: number }
  /** Some data may be missing (a device not synced, a sync that stopped): no trend is read from it. */
  partial: boolean
  courses: Record<string, CourseDigest>
  /** The event ids in this digest, so the next one knows what arrived late. */
  events: string[]
}

export type DigestInput = {
  /** The last day of the week (a dayOf number), inclusive; the week is the 7 days ending on it. */
  to: number
  partial: boolean
  /** Event ids already in earlier digests: an older attempt not among them is late. */
  seen?: string[]
  /** The current reset of each course ("התחלה מחדש"): attempts from before it are left out. */
  epochs?: Record<string, string>
}

/** FNV-1a, 32 bits, twice with different seeds: a short stable id, not a security measure. */
function hash(text: string): string {
  const one = (seed: number) => {
    let h = seed
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    return (h >>> 0).toString(16).padStart(8, '0')
  }
  return one(0x811c9dc5) + one(0x01000193)
}
/** A short device tag: enough to tell devices apart in one review, not the installation id itself. */
const tag = (device: string) => hash(`device:${device}`).slice(0, 6)

function stateOf(events: MemoryEvent[]): { state: AttemptState; at: string } {
  const offer = events.find((e) => e.kind === 'offer')
  const endings = events.filter((e) => e.kind === 'answer' || e.kind === 'skip')
  const helped = events.some((e) => e.kind === 'help' || e.kind === 'reveal')
  if (endings.length > 1) return { state: 'conflict', at: endings[endings.length - 1].at }
  const end = endings[0]
  if (!end) {
    const reveal = events.find((e) => e.kind === 'reveal')
    if (reveal) return { state: 'revealed', at: reveal.at }
    return { state: 'open', at: (offer ?? events[0]).at }
  }
  if (end.kind === 'skip') return { state: helped && events.some((e) => e.kind === 'reveal') ? 'revealed' : 'skipped', at: end.at }
  if (end.kind !== 'answer') return { state: 'open', at: end.at }
  const assisted = helped || end.assistance !== 'none'
  if (end.outcome === 'unscored') return { state: 'unscored', at: end.at }
  if (end.outcome === 'right') return { state: assisted ? 'guided' : 'independent', at: end.at }
  return { state: assisted ? 'wrong-guided' : 'wrong', at: end.at }
}

export function buildDigest(events: unknown[], x: DigestInput): Digest {
  const batch = merge({ schema: 1, events })
  checkBatch(batch)
  const from = x.to - 6
  const seen = new Set(x.seen ?? [])
  const erased = new Set(batch.events.filter((e) => e.kind === 'erase').map((e) => e.attempt))
  const byAttempt = new Map<string, MemoryEvent[]>()
  for (const e of batch.events) {
    if (e.kind === 'erase' || erased.has(e.attempt)) continue
    const list = byAttempt.get(e.attempt) ?? []
    list.push(e)
    byAttempt.set(e.attempt, list)
  }
  const courses: Record<string, CourseDigest> = {}
  const used: string[] = []
  const days = new Map<string, Set<number>>()
  const sessions = new Map<string, Set<string>>()
  const ended = new Map<string, string>() // attempt -> when it ended: for the order only, never in the digest
  for (const [attempt, list] of byAttempt) {
    list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1))
    const first = list[0]
    if (first.kind === 'erase') continue
    if (x.epochs && x.epochs[first.course] !== undefined && first.epoch !== x.epochs[first.course]) continue
    const { state, at } = stateOf(list)
    const day = dayOf(at)
    const fresh = list.some((e) => !seen.has(e.id))
    const late = day < from && fresh && x.seen !== undefined
    if (day > x.to || (day < from && !late)) continue
    const c = (courses[first.course] ??= { activeDays: 0, sessions: 0, attempts: [] })
    c.attempts.push({
      attempt,
      item: first.item,
      target: first.target,
      version: first.version,
      family: first.family,
      mode: first.mode,
      session: first.session,
      device: tag(first.device),
      day,
      state,
      ...(late ? { late: true as const } : {}),
    })
    ended.set(attempt, at)
    used.push(...list.map((e) => e.id))
    if (!late) {
      ;(days.get(first.course) ?? days.set(first.course, new Set()).get(first.course)!).add(day)
      ;(sessions.get(first.course) ?? sessions.set(first.course, new Set()).get(first.course)!).add(first.session)
    }
  }
  const sorted: Record<string, CourseDigest> = {}
  for (const id of Object.keys(courses).sort()) {
    const c = courses[id]
    const when = (a: DigestAttempt) => ended.get(a.attempt) ?? ''
    c.attempts.sort((a, b) => (when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : a.attempt < b.attempt ? -1 : 1))
    c.activeDays = days.get(id)?.size ?? 0
    c.sessions = sessions.get(id)?.size ?? 0
    sorted[id] = c
  }
  used.sort()
  const window = { from, to: x.to }
  return {
    schema: DIGEST_SCHEMA,
    version: DIGEST_VERSION,
    run: hash(JSON.stringify({ window, used, partial: x.partial })),
    window,
    partial: x.partial,
    courses: sorted,
    events: used,
  }
}

/** The Friday review covers the 7 days ending on the Thursday before (Asia/Jerusalem). */
export function reviewWeekEnding(now: string): number {
  const today = dayOf(now)
  const weekday = new Date(today * 86_400_000).getUTCDay() // 0 Sunday ... 4 Thursday
  return today - ((weekday - 4 + 7) % 7 || 7)
}

/** The fields a digest may hold, for the privacy check: anything else is refused. */
export const DIGEST_FIELDS = {
  root: ['schema', 'version', 'run', 'window', 'partial', 'courses', 'events'],
  course: ['activeDays', 'sessions', 'attempts'],
  attempt: ['attempt', 'item', 'target', 'version', 'family', 'mode', 'session', 'device', 'day', 'state', 'late'],
}
