// Package ג4 in the browser: when, and whether, the learning memory syncs. Off by default, and off unless a
// remote exists: none does in the app yet. In development only, a mock remote in this browser's storage
// (evidence-mock.ts) lets the flow be tried with synthetic data. The progress sync (sync.ts) is not changed,
// and does not depend on any of this.
import { nextDelay, syncEvidence, type EvidenceStatus, type Remote } from './evidence-sync-core.ts'
import { storeLocal } from './evidence-local.ts'
import { RESTORE_LOCK } from './journal.ts'
import { installId, memoryEnabled, memoryStore, restoreUnfinished } from './memory'

const FLAG = 'academy:memory-sync'
const STATE = 'academy:memory-sync-state'

export type EvidenceState = {
  status: EvidenceStatus | 'waiting' // waiting: on, but there is no remote to sync with
  at: string | null // the last run
  synced: string | null // the last run that ended synced (or archive)
  failures: number // runs in a row that did not end synced
}

const listeners = new Set<() => void>()
let remote: Remote | null = null
/** The remote to sync with. Only the development mock sets one; a real remote needs its own approval. */
export const setEvidenceRemote = (r: Remote | null) => void (remote = r)
export const evidenceRemoteAvailable = () => remote !== null

const read = <T,>(f: () => T, fallback: T) => {
  try {
    return f()
  } catch {
    return fallback
  }
}
export const evidenceSyncOn = () => read(() => localStorage.getItem(FLAG) === 'on', false)
export function setEvidenceSync(on: boolean) {
  read(() => (on ? localStorage.setItem(FLAG, 'on') : localStorage.removeItem(FLAG)), undefined)
  if (on) void syncEvidenceNow()
  else clearTimeout(timer)
  listeners.forEach((f) => f())
}

export function evidenceState(): EvidenceState {
  const none: EvidenceState = { status: 'off', at: null, synced: null, failures: 0 }
  if (!evidenceSyncOn()) return none
  const saved = read(() => JSON.parse(localStorage.getItem(STATE) ?? 'null') as EvidenceState | null, null)
  return saved && typeof saved === 'object' ? { ...none, ...saved } : { ...none, status: remote ? 'stale' : 'waiting' }
}
const save = (s: EvidenceState) => read(() => localStorage.setItem(STATE, JSON.stringify(s)), undefined)

/**
 * The memory here may be missing what another installation has, or may not match what was verified: a later
 * weekly review marks such data partial. Interludes stop only when the remote's data was found not to be what
 * it should be (blocked); while waiting for a connection they go on with what this device has, which is
 * always complete for this device. Not having synced never means "did not learn".
 */
export const evidencePartial = () => evidenceSyncOn() && evidenceState().status !== 'synced'
export const evidenceUncertain = () => evidenceSyncOn() && evidenceState().status === 'blocked'

export function onEvidenceState(f: () => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}

let timer: ReturnType<typeof setTimeout> | undefined

/** One run now, under the lock that restores use (in every tab). Never throws. */
export async function syncEvidenceNow(): Promise<EvidenceStatus | 'waiting'> {
  if (!evidenceSyncOn() || !memoryEnabled()) return 'off'
  const r = remote
  const before = evidenceState()
  if (!r) {
    save({ ...before, status: 'waiting' })
    listeners.forEach((f) => f())
    return 'waiting'
  }
  let status: EvidenceStatus
  if (read(() => navigator.onLine === false, false)) status = 'offline'
  else {
    const locks = read(() => navigator.locks, undefined)
    status = !locks
      ? 'paused' // without a lock across tabs a restore could run at the same time: no sync on this browser
      : ((await locks
          .request(RESTORE_LOCK, { ifAvailable: true }, async (lock) => (lock ? run(r) : 'busy'))
          .catch(() => 'offline')) as EvidenceStatus)
  }
  const now = new Date().toISOString()
  const done = status === 'synced' || status === 'archive'
  const next: EvidenceState = {
    status,
    at: now,
    synced: done ? now : before.synced,
    failures: done ? 0 : status === 'busy' ? before.failures : before.failures + 1,
  }
  if (evidenceSyncOn()) save(next)
  listeners.forEach((f) => f())
  clearTimeout(timer)
  const wait = evidenceSyncOn() ? nextDelay(status, next.failures) : null
  if (wait !== null) timer = setTimeout(() => void syncEvidenceNow(), wait * 60_000)
  return status
}

async function run(r: Remote): Promise<EvidenceStatus> {
  const device = installId()
  if (!device) return 'paused'
  try {
    const local = await storeLocal(memoryStore(), device, {
      enabled: () => evidenceSyncOn() && memoryEnabled(),
      restoring: restoreUnfinished,
    })
    return await syncEvidence(local, r)
  } catch {
    return 'paused' // the memory here could not be read: nothing was sent
  }
}

/** At start, when the connection comes back and when the app comes to the front. Nothing while off. */
export function startEvidenceSync() {
  const later = () => {
    if (!evidenceSyncOn()) return
    clearTimeout(timer)
    timer = setTimeout(() => void syncEvidenceNow(), 3000)
  }
  later()
  addEventListener('online', later)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && later())
}

/** The words for the settings screen, next to the progress sync. */
export function evidenceWords(s: EvidenceState): string {
  switch (s.status) {
    case 'synced':
      return 'הזיכרון מסונכרן'
    case 'archive':
      return 'הזיכרון מסונכרן. תשובות שהגיעו מגיבוי של מכשיר אחר נשמרות כאן ולא נשלחות'
    case 'busy':
      return 'הזיכרון מסתנכרן עכשיו בלשונית אחרת'
    case 'paused':
      return 'סנכרון הזיכרון ממתין שהשמירה במכשיר תסתיים'
    case 'denied':
      return 'סנכרון הזיכרון נדחה: אין הרשאה'
    case 'blocked':
      return 'סנכרון הזיכרון נעצר, כי הנתונים בשרת לא נקראו כראוי. לא נשלח דבר, והזיכרון במכשיר שמור'
    case 'off':
      return 'סנכרון הזיכרון כבוי'
    default:
      return 'הזיכרון ממתין לחיבור'
  }
}
