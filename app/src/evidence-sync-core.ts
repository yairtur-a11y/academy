// Package ג4: an optional, private sync of the learning memory between installations, against a remote that
// gives a complete snapshot at one revision and writes a file only if that revision is still the latest.
// Pure: no network, no storage. The browser side is evidence-sync.ts; no real remote exists yet.
//
// One file per installation and UTC month (pathFor). Each installation writes only its own events, and
// reads everyone's. A write is conditioned on the revision of the whole snapshot it read, not of the one
// file: a delete written by another installation into another file, after the read, makes the write fail,
// and the next read sees the delete before anything is uploaded again (Codex, PACKAGE_C4_SYNC.md).
//
// The course progress file is not touched. No answer text, notes, keys or user identity are sent: events
// carry none (checkEvent refuses any field it does not know), and the snapshot is checked the same way.
import { checkBatch, isId, merge, pathFor, type Batch, type MemoryEvent } from './memory-core.ts'

export type Snapshot = { rev: number; complete: boolean; files: Map<string, unknown> }
export type PutResult = 'ok' | 'conflict' | 'denied' | 'offline'
export interface Remote {
  /** Every evidence file at one revision. Throws Error('denied') or Error('offline') when it cannot. */
  snapshot(): Promise<Snapshot>
  /** Writes one file only if the remote is still at `rev`. May throw like snapshot. */
  put(path: string, batch: Batch, rev: number): Promise<PutResult | string>
}

/**
 * This installation, as the sync sees it. Read again after every wait: `refresh` (when given) runs first.
 * `commit` stores the merged events and the verified ids together, and only if `generation` is still the one
 * given: false means nothing was stored.
 */
export interface Local {
  device: string
  local: Batch
  known: string[]
  generation: unknown
  enabled?: boolean
  durable?: boolean
  restoring?: boolean
  busy?: boolean
  refresh?: () => Promise<void> | void
  commit(generation: unknown, all: Batch, ids: string[]): boolean | Promise<boolean>
}

export type EvidenceStatus =
  | 'off' // not turned on: nothing was read or sent
  | 'busy' // another sync of this installation is running (this tab or another)
  | 'paused' // the device cannot confirm a durable write, or a restore is running
  | 'synced' // everything of this installation is there, and everyone's is here
  | 'archive' // as synced, but some events here came from another installation (a backup): they stay here, unsent
  | 'stale' // something changed here, or the sync was turned off, during the run: run again later
  | 'conflict' // others kept writing: wait and run again
  | 'pending' // the remote said ok but did not keep the write: wait and run again
  | 'blocked' // the remote's data is not what this version knows, or contradicts what was verified: nothing sent
  | 'denied'
  | 'offline'

export const LIMITS = { conflicts: 3, writes: 8 }

const PATH = /^progress\/evidence\/([^/]+)\/(\d{4}-\d{2})\.json$/
const running = new WeakSet<object>()

class Blocked extends Error {}
const failure = (e: unknown): EvidenceStatus => {
  if (e instanceof Blocked) return 'blocked'
  return e instanceof Error && e.message === 'denied' ? 'denied' : 'offline'
}

/**
 * Checks a snapshot completely before anything is used: complete, with a revision, every path one installation
 * and month, every file a known, non-empty batch whose events all belong to that path. Returns the events.
 */
export function readSnapshot(s: Snapshot): Map<string, Batch> {
  if (!s || s.complete !== true || typeof s.rev !== 'number' || !Number.isFinite(s.rev) || !(s.files instanceof Map))
    throw new Blocked('incomplete snapshot')
  const out = new Map<string, Batch>()
  for (const [path, file] of s.files) {
    const m = PATH.exec(path)
    if (!m || !isId(m[1])) throw new Blocked('unknown path')
    try {
      checkBatch(file)
    } catch {
      throw new Blocked('unknown file')
    }
    if (file.events.length === 0) throw new Blocked('empty file')
    for (const e of file.events) if (pathFor(e.device, e.at) !== path) throw new Blocked('another owner or month')
    out.set(path, file)
  }
  return out
}

/** Attempts deleted by an erase, anywhere. */
const erasedIn = (events: MemoryEvent[]) => new Set(events.filter((e) => e.kind === 'erase').map((e) => e.attempt))

/**
 * What this installation still has to write, file by file, deletes first: its own events that the remote does
 * not have, except events of an attempt that an erase (from any installation) already deleted.
 */
export function uploads(device: string, local: Batch, remote: Map<string, Batch>, all: Batch): [string, Batch][] {
  const there = new Set([...remote.values()].flatMap((b) => b.events.map((e) => e.id)))
  const erased = erasedIn(all.events)
  const byPath = new Map<string, MemoryEvent[]>()
  for (const e of local.events) {
    if (e.device !== device || there.has(e.id)) continue
    if (e.kind !== 'erase' && erased.has(e.attempt)) continue
    const path = pathFor(e.device, e.at)
    byPath.set(path, [...(byPath.get(path) ?? []), e])
  }
  return [...byPath]
    .map(([path, add]): [string, Batch, boolean] => [path, merge(remote.get(path) ?? { schema: 1, events: [] }, { schema: 1, events: add }), add.some((e) => e.kind === 'erase')])
    .sort((a, b) => Number(b[2]) - Number(a[2]) || (a[0] < b[0] ? -1 : 1))
    .map(([path, batch]) => [path, batch])
}

/** One sync run. Never throws. Sends nothing unless every check passed on the snapshot it was read with. */
export async function syncEvidence(d: Local, remote: Remote, limits = LIMITS): Promise<EvidenceStatus> {
  if (d.enabled !== true) return 'off'
  if (d.busy || running.has(d)) return 'busy'
  if (d.durable === false || d.restoring) return 'paused'
  running.add(d)
  try {
    return await run(d, remote, limits)
  } finally {
    running.delete(d)
  }
}

async function run(d: Local, remote: Remote, limits: typeof LIMITS): Promise<EvidenceStatus> {
  const generation = d.generation
  /** After any wait: is it still the run that started? */
  const still = async () => {
    await d.refresh?.()
    return d.enabled === true && d.durable !== false && !d.restoring && d.generation === generation
  }
  let writes = 0
  let conflicts = 0
  for (;;) {
    let snap: Snapshot
    let files: Map<string, Batch>
    try {
      snap = await remote.snapshot()
      files = readSnapshot(snap)
    } catch (e) {
      return failure(e)
    }
    if (!(await still())) return 'stale'
    const remoteIds = new Set([...files.values()].flatMap((b) => b.events.map((e) => e.id)))
    // Verified before and gone now: never read as "nothing there". Trimming an archive needs its own mechanism.
    if (d.known.some((id) => !remoteIds.has(id))) return 'blocked'
    let all: Batch
    try {
      all = merge(d.local, ...files.values())
    } catch {
      return 'blocked' // one id with two contents
    }
    const todo = uploads(d.device, d.local, files, all)
    if (todo.length === 0) {
      if (!(await still())) return 'stale'
      if (!(await d.commit(generation, all, [...remoteIds].sort()))) return 'paused'
      // Events from another installation that the remote does not have (a restored backup): kept, never sent.
      const foreign = d.local.events.some((e) => e.device !== d.device && !remoteIds.has(e.id))
      return foreign ? 'archive' : 'synced'
    }
    if (writes >= limits.writes) return 'pending'
    const [path, batch] = todo[0]
    if (!(await still())) return 'stale'
    writes++
    let r: PutResult | string
    try {
      r = await remote.put(path, batch, snap.rev)
    } catch (e) {
      return failure(e)
    }
    if (r === 'conflict') {
      if (++conflicts >= limits.conflicts) return 'conflict'
    } else if (r === 'denied' || r === 'offline') return r
    else if (r !== 'ok') return 'blocked'
    // After ok or conflict: read again, check again. An ok is believed only when a read shows it.
    if (!(await still())) return 'stale'
  }
}

/** Minutes to wait before the next automatic run, after `failures` runs in a row that did not finish. */
export function nextDelay(status: EvidenceStatus, failures: number): number | null {
  if (status === 'synced' || status === 'archive') return null
  if (status === 'off' || status === 'blocked' || status === 'denied') return null // needs a person, not a retry
  return Math.min(5 * 2 ** Math.max(0, failures - 1), 24 * 60)
}
