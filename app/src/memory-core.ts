// Learning memory, the rules only (Academy Upgrade, package ג2). Pure functions: no storage, no network.
// The memory is a set of small events about tasks the learner was offered and answered. It keeps no
// free text, no chosen option and no settings: only which item, in which course and reset, how it ended,
// and how much help was given. Events are facts: they are only added, never changed. Two copies are
// combined by event id, so merging again, in any order, adds nothing.
// The rules match Codex's reference model (Academy Upgrade/Codex/C-reference.mjs). No mastery is
// computed here: project() only sorts attempts, for package ד to choose from.

export const MEMORY_SCHEMA = 1

export type Mode = 'practice' | 'quiz' | 'review' | 'interlude'
export type Kind = 'offer' | 'help' | 'reveal' | 'skip' | 'answer' | 'erase'
export type Outcome = 'right' | 'wrong' | 'unscored'
export type Source = 'local' | 'self'
export type Assistance = 'none' | 'hint' | 'solution' | 'unknown'

type Base = {
  /** Random, fixed for the event: sending the same event again changes nothing. */
  id: string
  /** The installation that wrote it: random, never a person, a name or hardware. */
  device: string
  /** Course id, with its edition (english-2). */
  course: string
  /** The course's reset ("התחלה מחדש") known when the attempt began: '' for the first generation. */
  epoch: string
  /** When it happened on the device (UTC). */
  at: string
  /** Links the events of one attempt at one task. */
  attempt: string
}
type Context = {
  /** One sitting: an attempt made after feedback gets a new attempt id in the same session. */
  session: string
  /** The item shown. */
  item: string
  /** In review only: the queue key the item was shown for (it may show an alternative item). */
  queue: string | null
  /** A verified target, its version and the case family, or all null until such a mapping exists. */
  target: string | null
  version: number | null
  family: string | null
  mode: Mode
}
export type AnswerFields = { outcome: Outcome; source: Source; assistance: Assistance }
export type MemoryEvent =
  | (Base & { kind: 'erase' })
  | (Base & Context & { kind: 'offer' | 'help' | 'reveal' | 'skip' })
  | (Base & Context & AnswerFields & { kind: 'answer' })
export type Batch = { schema: 1; events: MemoryEvent[] }

export class InvalidMemory extends Error {
  constructor(why = 'invalid learning memory') {
    super(why)
  }
}
const invalid = (why?: string): never => {
  throw new InvalidMemory(why)
}

export const isId = (x: unknown): x is string => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(x)
/** A time exactly as new Date().toISOString() writes it, and one that exists. */
export const isTime = (x: unknown): x is string =>
  typeof x === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString() === x
const isEpoch = (x: unknown): x is string => x === '' || isTime(x)

const BASE = ['id', 'device', 'course', 'epoch', 'at', 'attempt', 'kind'] as const
const CONTEXT = ['session', 'item', 'queue', 'target', 'version', 'family', 'mode'] as const
const ANSWER = ['outcome', 'source', 'assistance'] as const
const MODES: readonly string[] = ['practice', 'quiz', 'review', 'interlude']

function exactKeys(o: unknown, keys: readonly string[]): asserts o is Record<string, unknown> {
  if (!o || typeof o !== 'object' || Array.isArray(o)) invalid('not an object')
  const own = Object.keys(o as object)
  if (own.length !== keys.length || !keys.every((k) => Object.hasOwn(o as object, k))) invalid('unexpected fields')
}

/** Throws unless `e` is an event this version knows, with nothing more in it. */
export function checkEvent(e: unknown): asserts e is MemoryEvent {
  const kind = (e as { kind?: unknown })?.kind
  const erase = kind === 'erase'
  const answer = kind === 'answer'
  exactKeys(e, [...BASE, ...(erase ? [] : CONTEXT), ...(answer ? ANSWER : [])])
  if (!isId(e.id) || !isId(e.device) || !isId(e.course) || !isId(e.attempt) || !isTime(e.at) || !isEpoch(e.epoch))
    invalid('bad identity')
  if (erase) return
  if (!['offer', 'help', 'reveal', 'skip', 'answer'].includes(kind as string)) invalid('unknown kind')
  if (!isId(e.session) || !isId(e.item) || !MODES.includes(e.mode as string)) invalid('bad context')
  if (e.mode === 'review' ? !isId(e.queue) : e.queue !== null) invalid('bad queue')
  if (
    e.target === null
      ? e.version !== null || e.family !== null
      : !isId(e.target) || !Number.isSafeInteger(e.version) || (e.version as number) < 1 || !isId(e.family)
  )
    invalid('bad target')
  if (answer) {
    if (!['right', 'wrong', 'unscored'].includes(e.outcome as string)) invalid('bad outcome')
    if (!['local', 'self'].includes(e.source as string)) invalid('bad source')
    if (!['none', 'hint', 'solution', 'unknown'].includes(e.assistance as string)) invalid('bad assistance')
    if (e.source === 'self' && e.outcome !== 'unscored') invalid('a self comparison is not a score')
  }
}

/** The same event, whatever the order of its fields. */
export const sameEvent = (a: object, b: object) => canonical(a) === canonical(b)
const canonical = (e: object) => JSON.stringify(Object.entries(e).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** Throws unless `b` is a batch this version knows. */
export function checkBatch(b: unknown): asserts b is Batch {
  exactKeys(b, ['schema', 'events'])
  if (b.schema !== MEMORY_SCHEMA || !Array.isArray(b.events)) invalid('unknown schema')
  ;(b.events as unknown[]).forEach(checkEvent)
}

/**
 * Combines batches by event id. The same id with other content is a contradiction: it throws, and the
 * caller writes nothing. Inputs are not changed. The result is sorted by id, so the order of merging
 * does not matter.
 */
export function merge(...batches: unknown[]): Batch {
  const all = new Map<string, MemoryEvent>()
  for (const b of batches) {
    checkBatch(b)
    for (const e of b.events) {
      const there = all.get(e.id)
      if (there && !sameEvent(there, e)) invalid('one id, two contents')
      all.set(e.id, { ...e })
    }
  }
  return { schema: 1, events: [...all.values()].sort(byId) }
}

export type AttemptState = 'independent' | 'guided' | 'unscored' | 'skipped' | 'pending' | 'incomplete' | 'conflict'
export type AttemptView = {
  id: string
  state: AttemptState
  /** Only for an attempt that was scored (independent or guided). */
  outcome: 'right' | 'wrong' | null
  item: string
  queue: string | null
  session: string
  family: string | null
}
export type Scope = { course: string; resetAt: unknown; ready: unknown; target: string; version: number }

/**
 * The attempts at one target, in one course and reset, as package ד will read them. Paused when the
 * scope is not a verified current state (`ready`, a valid reset): the learner then goes on with the
 * regular lesson. Erased attempts are left out. An attempt with two endings is a conflict and scores nothing.
 */
export function project(batch: unknown, scope: Scope): { state: 'paused' | 'ready'; attempts: AttemptView[] } {
  const events = merge(batch).events
  const { course, resetAt, ready, target, version } = scope
  if (ready !== true || !isEpoch(resetAt) || !isId(course) || !isId(target) || !Number.isSafeInteger(version) || version < 1)
    return { state: 'paused', attempts: [] }
  const relevant = events.filter((e) => e.course === course && e.epoch === resetAt)
  const erased = new Set(relevant.filter((e) => e.kind === 'erase').map((e) => e.attempt))
  const groups = new Map<string, Exclude<MemoryEvent, { kind: 'erase' }>[]>()
  for (const e of relevant) {
    if (e.kind === 'erase' || erased.has(e.attempt)) continue
    const g = groups.get(e.attempt) ?? []
    g.push(e)
    groups.set(e.attempt, g)
  }
  const attempts: AttemptView[] = []
  for (const [attempt, g] of groups) {
    const f = g[0]
    const keys = [...CONTEXT, 'device'] as const
    if (!g.every((e) => keys.every((k) => e[k] === f[k]))) invalid('one attempt, two contexts')
    if (f.target !== target || f.version !== version) continue
    const offered = g.some((e) => e.kind === 'offer')
    const endings = g.filter((e) => e.kind === 'answer' || e.kind === 'skip')
    const end = endings[0]
    const helped = g.some((e) => e.kind === 'help' || e.kind === 'reveal')
    const state: AttemptState =
      endings.length > 1
        ? 'conflict'
        : !offered
          ? 'incomplete'
          : !end
            ? 'pending'
            : end.kind === 'skip'
              ? 'skipped'
              : end.kind === 'answer' && end.outcome === 'unscored'
                ? 'unscored'
                : (end.kind === 'answer' && end.assistance !== 'none') || helped
                  ? 'guided'
                  : 'independent'
    const scored = state === 'independent' || state === 'guided'
    attempts.push({
      id: attempt,
      state,
      outcome: scored && end.kind === 'answer' ? (end.outcome as 'right' | 'wrong') : null,
      item: f.item,
      queue: f.queue,
      session: f.session,
      family: f.family,
    })
  }
  return { state: 'ready', attempts: attempts.sort(byId) }
}

// ---------- for a later, optional sync (package ג4): one file per installation and month ----------

export function pathFor(device: string, at: string) {
  if (!isId(device) || !isTime(at)) invalid('bad path')
  return `progress/evidence/${device}/${at.slice(0, 7)}.json`
}

/** The file one installation writes for one month: only its own events, after checking both sides. */
export function prepareFile(device: string, at: string, previous: unknown, incoming: unknown): Batch {
  const path = pathFor(device, at)
  const result = merge(previous, incoming)
  if (result.events.some((e) => pathFor(e.device, e.at) !== path)) invalid('another owner or month')
  return result
}

/** A random id that passes isId. */
export function newId(): string {
  const c = globalThis.crypto
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, '')
  const bytes = new Uint8Array(16)
  c.getRandomValues(bytes)
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}
