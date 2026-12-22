// Restoring the progress and the learning memory together, safely (December 2026 upgrade, package ג3).
// The two live in different stores (localStorage and IndexedDB), and no browser transaction spans both.
// So a restore keeps a small journal in localStorage before it changes anything:
//
//   1. journal 'pending': the progress before and after, the ids of the events the restore adds, and the
//      learning-memory alignment before and after. Read back; with no room for it, nothing changes.
//   2. the memory: the new events and the alignment, in one IndexedDB transaction. Read back.
//   3. the progress: written and read back (progress.ts applyBackup).
//   4. journal 'committed', read back; then the journal is removed.
//
// Only the disk is written here. The tab that restores shows the restored progress, and offers it to the
// sync, only after the journal is gone (backup.ts finishRestore); a restore rolled back is never seen.
// A restore and a recovery never run at the same time in this browser: both hold one Web Lock (see
// restoreAlone and recoverAlone below). Without Web Locks, a restore that writes the memory is refused.
// The journal also has its own id, and the restore checks that its journal is still there, untouched,
// after every wait and before it writes the progress or the 'committed' mark.
//
// While a journal exists no tab saves progress, records memory or syncs (progress.ts, memory.ts). On the
// next start, before the progress is loaded (main.tsx), recover() finishes what was cut off: a 'pending'
// restore is rolled back to the state before it, a 'committed' one is completed. If what is saved is
// neither the state before nor the state after, nothing is overwritten: the journal stays, saving and
// syncing stay held, and the learner is offered to save both to a file.
//
// The memory part of a restore only adds events (events are facts, see memory-core.ts), so rolling back
// takes out exactly the ids the journal lists. This module does not import progress.ts or the browser.
import type { Alignment, MemoryStore } from './memory-db.ts'
import { checkEvent, isId, isTime, newId, sameEvent, type MemoryEvent } from './memory-core.ts'

export const JOURNAL_KEY = 'academy:restore-journal'
export const PROGRESS_KEY = 'academy:progress'

export type Journal = {
  version: 1
  /** Which restore wrote it: a restore goes on only while its own journal is there. */
  id: string
  phase: 'pending' | 'committed'
  at: string
  /** The saved progress text before the restore (null: nothing was saved) and after it. */
  before: string | null
  after: string
  /** Ids of the events the restore adds to the memory. None of them was there before. */
  added: string[]
  alignBefore: Alignment
  alignAfter: Alignment
}

export type KeyStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type Deps = {
  ls: KeyStore
  store: MemoryStore
  /** Writes the progress `after` and reads it back; returns an error message, or null. */
  writeProgress: () => string | null
  now?: () => string
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const isAlignment = (v: unknown): v is Alignment =>
  isObj(v) &&
  Object.values(v).every(
    (x) => isObj(x) && Object.keys(x).length === 3 && x.paused === true && isTime(x.since) && x.reason === 'restore',
  )
export const checkAlignment = isAlignment

/** The journal as saved, if this version knows it exactly; null when it does not. */
export function readJournal(text: string): Journal | null {
  let j: unknown
  try {
    j = JSON.parse(text)
  } catch {
    return null
  }
  const keys = ['version', 'id', 'phase', 'at', 'before', 'after', 'added', 'alignBefore', 'alignAfter']
  if (!isObj(j) || Object.keys(j).length !== keys.length || !keys.every((k) => Object.hasOwn(j, k))) return null
  if (j.version !== 1 || !isId(j.id) || (j.phase !== 'pending' && j.phase !== 'committed') || !isTime(j.at)) return null
  if ((j.before !== null && typeof j.before !== 'string') || typeof j.after !== 'string') return null
  if (!Array.isArray(j.added) || !j.added.every((x) => typeof x === 'string')) return null
  if (!isAlignment(j.alignBefore) || !isAlignment(j.alignAfter)) return null
  return j as Journal
}

function put(ls: KeyStore, key: string, value: string) {
  ls.setItem(key, value)
  if (ls.getItem(key) !== value) throw new Error('readback')
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export type RestoreResult = 'saved' | 'stale' | 'blocked' | 'no-room'

/**
 * Writes a checked restore into both stores. `before` is the saved progress the restore was planned on:
 * if it changed since, nothing is written ('stale'). Throws when a step failed after the journal was
 * written; it then tries to roll back at once, and if that fails too, the next start does.
 */
export async function restoreBoth(
  d: Deps,
  plan: { before: string | null; after: string; add: MemoryEvent[]; alignAfter: Alignment },
): Promise<RestoreResult> {
  if (d.ls.getItem(JOURNAL_KEY) !== null) return 'blocked'
  if (d.ls.getItem(PROGRESS_KEY) !== plan.before) return 'stale'
  plan.add.forEach(checkEvent)
  const ids = plan.add.map((e) => e.id)
  if ((await d.store.count(ids)) !== 0) return 'stale'
  const journal: Journal = {
    version: 1,
    id: newId(),
    phase: 'pending',
    at: (d.now ?? (() => new Date().toISOString()))(),
    before: plan.before,
    after: plan.after,
    added: ids,
    alignBefore: await d.store.alignment(),
    alignAfter: plan.alignAfter,
  }
  const pending = JSON.stringify(journal)
  const committed = JSON.stringify({ ...journal, phase: 'committed' })
  const mine = () => {
    const now = d.ls.getItem(JOURNAL_KEY)
    return now === pending || now === committed
  }
  try {
    put(d.ls, JOURNAL_KEY, pending)
  } catch {
    try {
      if (d.ls.getItem(JOURNAL_KEY) !== null) d.ls.removeItem(JOURNAL_KEY)
    } catch {
      // A journal that may be partly written is checked on the next start.
    }
    return 'no-room'
  }
  try {
    await d.store.change({}, () => ({ add: plan.add, alignment: plan.alignAfter }))
    if ((await d.store.count(ids)) !== ids.length || !same(await d.store.alignment(), plan.alignAfter))
      throw new Error('memory readback')
    // The last wait is over. From here to the 'committed' mark nothing waits, so nothing in this tab can
    // run in between; if anything took the journal during the waits, stop before writing the progress.
    if (!mine()) throw new Error('journal taken')
    const error = d.writeProgress()
    if (error) throw new Error(error)
    if (d.ls.getItem(PROGRESS_KEY) !== plan.after) throw new Error('progress readback')
    if (!mine()) throw new Error('journal taken')
    put(d.ls, JOURNAL_KEY, committed)
  } catch (e) {
    // Roll back only a journal of this restore; one that is gone or changed belongs to whoever took it.
    if (mine()) await recover(d).catch(() => 'blocked')
    throw e
  }
  // Committed: if the journal cannot be removed now, the next start completes and removes it.
  d.ls.removeItem(JOURNAL_KEY)
  return 'saved'
}

export type Recovery = 'ready' | 'rolled-back' | 'completed' | 'blocked'

// ---------- one restore or recovery at a time ----------
export const RESTORE_LOCK = 'academy-restore'
export type Locks = Pick<LockManager, 'request'>

/**
 * Runs a restore only if no restore or recovery runs in this browser; otherwise returns `busy` at once.
 * Without Web Locks it cannot know, and returns `unsupported` without running it.
 */
export function restoreAlone<T>(locks: Locks | undefined, fn: () => Promise<T>, busy: T, unsupported: T): Promise<T> {
  if (!locks) return Promise.resolve(unsupported)
  return locks.request(RESTORE_LOCK, { ifAvailable: true }, (lock) => (lock ? fn() : busy))
}

/**
 * Runs a recovery once no restore runs in this browser, waiting for it to end. If it does not end within
 * `wait` ms, returns 'blocked' without recovering: the journal then stays, and the app holds saving and
 * syncing until it is gone. Without Web Locks no restore writes the memory (restoreAlone), so the
 * recovery runs at once.
 */
export async function recoverAlone(locks: Locks | undefined, fn: () => Promise<Recovery>, wait = 10000): Promise<Recovery> {
  if (!locks) return fn()
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), wait)
  try {
    return await locks.request(RESTORE_LOCK, { signal: stop.signal }, () => {
      clearTimeout(timer)
      return fn()
    })
  } catch {
    return 'blocked'
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Finishes a restore that was cut off. Safe to run again after it was itself cut off. Returns 'blocked'
 * (and changes nothing) when the journal is unknown or what is saved fits neither side of it.
 */
export async function recover(d: Pick<Deps, 'ls' | 'store'>): Promise<Recovery> {
  const text = d.ls.getItem(JOURNAL_KEY)
  if (text === null) return 'ready'
  const j = readJournal(text)
  if (!j) return 'blocked'
  const progress = d.ls.getItem(PROGRESS_KEY)
  if (progress !== j.before && progress !== j.after) return 'blocked'
  if (j.phase === 'pending') {
    await d.store.remove(j.added, j.alignBefore)
    if ((await d.store.count(j.added)) !== 0 || !same(await d.store.alignment(), j.alignBefore)) return 'blocked'
    if (progress !== j.before) {
      if (j.before === null) d.ls.removeItem(PROGRESS_KEY)
      else put(d.ls, PROGRESS_KEY, j.before)
      if (d.ls.getItem(PROGRESS_KEY) !== j.before) return 'blocked'
    }
    d.ls.removeItem(JOURNAL_KEY)
    return 'rolled-back'
  }
  // Committed: the memory was written and checked before this phase was saved. If it is gone, stop.
  if ((await d.store.count(j.added)) !== j.added.length) return 'blocked'
  if (!same(await d.store.alignment(), j.alignAfter)) await d.store.change({}, () => ({ add: [], alignment: j.alignAfter }))
  if (progress !== j.after) put(d.ls, PROGRESS_KEY, j.after)
  d.ls.removeItem(JOURNAL_KEY)
  return 'completed'
}

// ---------- the combined backup: progress, learning memory and alignment in one file ----------
// A backup holds the memory only when there is some: without it, the file is the regular progress backup
// (schemaVersion 2) that every version reads. With it, the file is an envelope an older version refuses as
// a whole, without writing anything (it has no schemaVersion). Never in a backup: the sync key, this
// installation's id, the session, the answer log, or the restore journal.

export const BACKUP_KIND = 'academy-backup'
export const BACKUP_VERSION = 1
export type Envelope = {
  kind: typeof BACKUP_KIND
  version: 1
  exported: string
  /** The regular progress backup, exactly as progress.ts writes it (schemaVersion 2, with settings). */
  progress: unknown
  memory: { schema: 1; events: MemoryEvent[] }
  alignment: Alignment
}
const ENVELOPE_KEYS = ['kind', 'version', 'exported', 'progress', 'memory', 'alignment']

export const isEnvelope = (data: unknown) => isObj(data) && data.kind === BACKUP_KIND

/** Checks an envelope's frame and memory. The progress inside is checked by progress.ts readBackup. */
export function parseEnvelope(data: Record<string, unknown>): Envelope | 'newer' | 'damaged' {
  if (typeof data.version === 'number' && data.version > BACKUP_VERSION) return 'newer'
  if (data.version !== BACKUP_VERSION) return 'damaged'
  if (Object.keys(data).some((k) => !ENVELOPE_KEYS.includes(k))) return 'newer'
  if (!ENVELOPE_KEYS.every((k) => Object.hasOwn(data, k))) return 'damaged'
  if (!isTime(data.exported) || !isObj(data.progress) || !isAlignment(data.alignment)) return 'damaged'
  const m = data.memory
  if (isObj(m) && typeof m.schema === 'number' && m.schema > 1) return 'newer'
  try {
    if (!isObj(m) || Object.keys(m).length !== 2 || m.schema !== 1 || !Array.isArray(m.events)) return 'damaged'
    m.events.forEach(checkEvent)
  } catch {
    return 'damaged'
  }
  return data as Envelope
}

/**
 * What a restore does to the memory. Events in the backup that are not here are added (events are only
 * ever added; an erasure stays an erasure). A course whose progress the restore replaces may then hold
 * memory that does not fit its new progress: it is paused for package ד, unless every event here for it
 * is also in the backup (the backup knows all that this device knows). Throws when one id has two
 * contents: then nothing is restored.
 */
export function planMemory(
  local: MemoryEvent[],
  localAlignment: Alignment,
  backup: { events: MemoryEvent[]; alignment: Alignment } | null,
  replaced: string[],
  now: string,
): { add: MemoryEvent[]; alignAfter: Alignment; paused: string[] } {
  const here = new Map(local.map((e) => [e.id, e]))
  const add: MemoryEvent[] = []
  const inBackup = new Set<string>()
  for (const e of backup?.events ?? []) {
    checkEvent(e)
    inBackup.add(e.id)
    const there = here.get(e.id)
    if (there && !sameEvent(there, e)) throw new Error('one id, two contents')
    if (!there && !add.some((x) => x.id === e.id)) add.push(e)
  }
  const alignAfter: Alignment = { ...localAlignment }
  const paused: string[] = []
  for (const course of replaced) {
    const unknownToBackup = local.some((e) => e.course === course && !inBackup.has(e.id))
    const pausedInBackup = !!backup?.alignment[course]
    if (unknownToBackup || pausedInBackup) {
      alignAfter[course] = alignAfter[course] ?? { paused: true, since: now, reason: 'restore' }
      paused.push(course)
    } else delete alignAfter[course]
  }
  return { add, alignAfter, paused }
}
