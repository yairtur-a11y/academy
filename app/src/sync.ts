// Progress sync between devices (computer and phone). The progress lives in one file in the
// learner's private log repository, read and written with the same key that sends the log.
// Each device merges that file into its own progress (see mergeRemote), then saves the result back.
// Without a key, or offline, nothing happens and the app works as before.
import { sendKey } from './log'
import { mergeRemote, syncPayload } from './progress'
import { syncRounds, type SyncResult } from './sync-core'

const REPO = 'yairtur-a11y/academy-logs'
const PATH = 'progress/progress.json'
const URL_ = `https://api.github.com/repos/${REPO}/contents/${PATH}`
const LAST_KEY = 'academy:last-sync'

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
      return r
    } catch {
      return 'offline'
    }
  })().finally(() => (inFlight = null))
  return inFlight
}

export function lastSync(): string | null {
  try {
    return localStorage.getItem(LAST_KEY)
  } catch {
    return null
  }
}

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
