// Progress sync between devices (computer and phone). The progress lives in one file in the
// learner's private log repository, read and written with the same key that sends the log.
// Each device merges that file into its own progress (see mergeRemote), then saves the result back.
// Without a key, or offline, nothing happens and the app works as before.
import { useSyncExternalStore } from 'react'
import { sendKey } from './log'
import { mergeRemote, syncPayload } from './progress'
import { syncRounds, type SyncResult } from './sync-core'

const REPO = 'yairtur-a11y/academy-logs'
const PATH = 'progress/progress.json'
const URL_ = `https://api.github.com/repos/${REPO}/contents/${PATH}`
const LAST_KEY = 'academy:last-sync'
/** Why the sync stopped, when only the learner can fix it. Kept until a sync works again. */
const STOPPED_KEY = 'academy:sync-stopped'

export type { SyncResult }

let inFlight: Promise<SyncResult> | null = null
/** Pulls, merges and saves back. One run at a time; never throws. */
export function syncProgress(): Promise<SyncResult> {
  inFlight ??= (async (): Promise<SyncResult> => {
    const key = sendKey()
    if (!key || !navigator.onLine) return key ? 'offline' : 'skipped'
    try {
      // The write guard lives in sync-core.ts: an unreadable or unknown file online is never overwritten.
      const r = await syncRounds({ fetch: (u, i) => fetch(u, i), url: URL_, key, merge: mergeRemote, payload: syncPayload })
      if (r === 'synced') localStorage.setItem(LAST_KEY, new Date().toISOString())
      if (r === 'synced') setStopped(null)
      else if (r === 'denied' || r === 'blocked') setStopped(r)
      return r
    } catch {
      return 'offline'
    }
  })().finally(() => (inFlight = null))
  return inFlight
}

function lastSync(): string | null {
  try {
    return localStorage.getItem(LAST_KEY)
  } catch {
    return null
  }
}

export type Stopped = 'denied' | 'blocked'
const listeners = new Set<() => void>()
function setStopped(s: Stopped | null) {
  try {
    if (s) localStorage.setItem(STOPPED_KEY, s)
    else localStorage.removeItem(STOPPED_KEY)
  } catch {
    /* storage unavailable: the progress banner already says so */
  }
  listeners.forEach((f) => f())
}
function readStopped(): Stopped | null {
  try {
    const s = localStorage.getItem(STOPPED_KEY)
    return sendKey() && (s === 'denied' || s === 'blocked') ? s : null
  } catch {
    return null
  }
}
/** The reason the online backup stopped, for the notice on the home screen; null when all is well. */
export const useSyncStopped = () =>
  useSyncExternalStore((f) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }, readStopped)

/** When the progress was last synced on this device, kept up to date on screen. */
export const useLastSync = () =>
  useSyncExternalStore((f) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }, lastSync)

let lastRun = 0
/** Syncs when the app opens, when it comes back to the screen (at most once a minute), and when it goes to the background. */
export function startAutoSync() {
  const run = () => {
    lastRun = Date.now()
    void syncProgress()
  }
  run()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' || Date.now() - lastRun > 60_000) run()
  })
  window.addEventListener('online', run)
}
