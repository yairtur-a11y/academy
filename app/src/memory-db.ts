// Where the learning memory is kept (December 2026 upgrade, packages ג2 and ג3). It lives in IndexedDB, apart
// from the course progress (localStorage, academy:progress, unchanged): the memory grows with every answer,
// and localStorage has room for a few megabytes only. Each change is one IndexedDB transaction, so a quiz
// is saved whole or not at all. This module does not import progress.ts: the restore recovery in main.tsx
// runs it before the progress is loaded.
import { checkEvent, sameEvent, type MemoryEvent } from './memory-core.ts'

/** Courses whose memory does not match the progress for sure (after a restore): package ד leaves them alone. */
export type Alignment = Record<string, { paused: true; since: string; reason: 'restore' }>

/**
 * Which events a change sees: by slot, by attempt, and (package ד) by a test on every event, which reads the
 * whole store inside the same transaction. Kept for small checks, such as today's interludes on this device.
 */
export type Query = { slots?: string[]; attempts?: string[]; where?: (e: MemoryEvent) => boolean }
/** `known`: package ג4, the event ids a sync has seen on the remote, stored with the events in one write. */
export type Change = { add: MemoryEvent[]; alignment?: Alignment; known?: string[] }

export interface MemoryStore {
  /** Every event, or the events of one course. */
  all(course?: string): Promise<MemoryEvent[]>
  alignment(): Promise<Alignment>
  /**
   * One atomic change. `fn` sees the events found by the query and returns what to add. An event whose id is
   * there already is skipped when it is the same, and stops the whole change when it differs. All or nothing.
   */
  change(query: Query, fn: (found: MemoryEvent[], alignment: Alignment) => Change): Promise<void>
  /** Takes events out by id and sets the alignment, atomically. Only for rolling back a restore. */
  remove(ids: string[], alignment: Alignment): Promise<void>
  /** How many of these ids are there: to check a write by reading it back. */
  count(ids: string[]): Promise<number>
  /** Package ג4: how many events there are, and the ids the last sync verified on the remote. */
  size?(): Promise<number>
  known?(): Promise<string[]>
}

/** Where an attempt is looked for when a task is offered again: same installation, course, reset and task. */
export function slotOf(e: { device: string; course: string; epoch: string; mode: string; item: string; queue: string | null }) {
  return JSON.stringify([e.device, e.course, e.epoch, e.mode, e.item, e.queue])
}
const slotOfEvent = (e: MemoryEvent) => (e.kind === 'erase' ? '' : slotOf(e))

// ---------- IndexedDB ----------

const DB = 'academy-memory'
type Row = { id: string; slot: string; attempt: string; course: string; event: MemoryEvent }

const done = (r: IDBRequest | IDBTransaction) =>
  new Promise<void>((ok, fail) => {
    if ('oncomplete' in r) {
      r.oncomplete = () => ok()
      r.onabort = r.onerror = () => fail(r.error ?? new Error('aborted'))
    } else {
      r.onsuccess = () => ok()
      r.onerror = () => fail(r.error)
    }
  })
const result = <T,>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fail(r.error)
  })

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    if (typeof indexedDB === 'undefined') return fail(new Error('no IndexedDB'))
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      const events = db.createObjectStore('events', { keyPath: 'id' })
      events.createIndex('slot', 'slot')
      events.createIndex('attempt', 'attempt')
      events.createIndex('course', 'course')
      db.createObjectStore('meta')
    }
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
    req.onblocked = () => fail(new Error('blocked by an older tab'))
  })
}

export function indexedStore(): MemoryStore {
  let db: Promise<IDBDatabase> | null = null
  const get = () => {
    db ??= open().then((d) => {
      // An older tab must not hold up a newer version of the database.
      d.onversionchange = () => d.close()
      return d
    })
    db.catch(() => (db = null))
    return db
  }
  return {
    async all(course) {
      const tx = (await get()).transaction('events')
      const s = tx.objectStore('events')
      const rows = await result<Row[]>(course === undefined ? s.getAll() : s.index('course').getAll(course))
      return rows.map((r) => r.event)
    },
    async alignment() {
      const tx = (await get()).transaction('meta')
      return ((await result(tx.objectStore('meta').get('alignment'))) as Alignment | undefined) ?? {}
    },
    async change(query, fn) {
      const tx = (await get()).transaction(['events', 'meta'], 'readwrite')
      const events = tx.objectStore('events')
      const meta = tx.objectStore('meta')
      const finished = done(tx)
      const fail = (e: unknown) => {
        try {
          tx.abort()
        } catch {
          // already finished
        }
        throw e
      }
      try {
        const reads: Promise<Row[]>[] = [
          ...(query.slots ?? []).map((k) => result<Row[]>(events.index('slot').getAll(k))),
          ...(query.attempts ?? []).map((k) => result<Row[]>(events.index('attempt').getAll(k))),
        ]
        if (query.where) reads.push(result<Row[]>(events.getAll()).then((rows) => rows.filter((r) => query.where!(r.event))))
        const align = result(meta.get('alignment')) as Promise<Alignment | undefined>
        const found = new Map<string, MemoryEvent>()
        for (const rows of await Promise.all(reads)) for (const r of rows) found.set(r.id, r.event)
        const change = fn([...found.values()], (await align) ?? {})
        for (const e of change.add) {
          checkEvent(e)
          const there = (await result(events.get(e.id))) as Row | undefined
          if (there && !sameEvent(there.event, e)) throw new Error('one id, two contents')
          if (!there) events.put({ id: e.id, slot: slotOfEvent(e), attempt: e.attempt, course: e.course, event: e } satisfies Row)
        }
        if (change.alignment) meta.put(change.alignment, 'alignment')
        if (change.known) meta.put(change.known, 'known')
      } catch (e) {
        fail(e)
      }
      await finished
    },
    async remove(ids, alignment) {
      const tx = (await get()).transaction(['events', 'meta'], 'readwrite')
      const events = tx.objectStore('events')
      for (const id of ids) events.delete(id)
      tx.objectStore('meta').put(alignment, 'alignment')
      await done(tx)
    },
    async count(ids) {
      const s = (await get()).transaction('events').objectStore('events')
      const there = await Promise.all(ids.map((id) => result(s.count(id))))
      return there.reduce((a, b) => a + b, 0)
    },
    async size() {
      return result((await get()).transaction('events').objectStore('events').count())
    },
    async known() {
      const tx = (await get()).transaction('meta')
      return ((await result(tx.objectStore('meta').get('known'))) as string[] | undefined) ?? []
    },
  }
}

// ---------- in memory, for tests: the same rules, with faults to inject ----------

export type Fault = 'quota' | 'crash' | null
export function memoryStore(seed: MemoryEvent[] = [], alignment: Alignment = {}) {
  const events = new Map<string, MemoryEvent>(seed.map((e) => [e.id, structuredClone(e)]))
  let align = structuredClone(alignment)
  let known: string[] = []
  const state = {
    events,
    get alignment() {
      return align
    },
    /** The next write: 'quota' fails and writes nothing; 'crash' writes, then throws (the page died after it). */
    fault: null as Fault,
    writes: 0,
  }
  const write = (apply: () => void) => {
    state.writes++
    const f = state.fault
    state.fault = null
    if (f === 'quota') throw new Error('QuotaExceededError')
    apply()
    if (f === 'crash') throw new Error('power cut')
  }
  const store: MemoryStore = {
    async all(course) {
      return [...events.values()].filter((e) => course === undefined || e.course === course).map((e) => structuredClone(e))
    },
    async alignment() {
      return structuredClone(align)
    },
    async change(query, fn) {
      const found = [...events.values()].filter(
        (e) => query.slots?.includes(slotOfEvent(e)) || query.attempts?.includes(e.attempt) || !!query.where?.(e),
      )
      const change = fn(structuredClone(found), structuredClone(align))
      const add: MemoryEvent[] = []
      for (const e of change.add) {
        checkEvent(e)
        const there = events.get(e.id)
        if (there && !sameEvent(there, e)) throw new Error('one id, two contents')
        if (!there) add.push(structuredClone(e))
      }
      write(() => {
        for (const e of add) events.set(e.id, e)
        if (change.alignment) align = structuredClone(change.alignment)
        if (change.known) known = [...change.known]
      })
    },
    async remove(ids, alignment) {
      write(() => {
        for (const id of ids) events.delete(id)
        align = structuredClone(alignment)
      })
    },
    async count(ids) {
      return ids.filter((id) => events.has(id)).length
    },
    async size() {
      return events.size
    },
    async known() {
      return [...known]
    },
  }
  return { store, state }
}
