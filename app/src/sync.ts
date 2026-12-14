// Progress sync between devices (computer and phone). The progress lives in one file in the
// learner's private log repository, read and written with the same key that sends the log.
// Each device merges that file into its own progress (see mergeRemote), then saves the result back.
// Without a key, or offline, nothing happens and the app works as before.
import { sendKey } from './log'
import { mergeRemote, syncPayload } from './progress'

const REPO = 'yairtur-a11y/academy-logs'
const PATH = 'progress/progress.json'
const URL_ = `https://api.github.com/repos/${REPO}/contents/${PATH}`
const LAST_KEY = 'academy:last-sync'

export type SyncResult = 'synced' | 'offline' | 'denied' | 'skipped'

function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
function fromBase64(b64: string) {
  const bin = atob(b64.replace(/\s/g, ''))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

const headers = (key: string) => ({ Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' })

async function once(key: string): Promise<SyncResult | 'conflict'> {
  const res = await fetch(URL_, { headers: headers(key), cache: 'no-store' })
  if (res.status === 401 || res.status === 403) return 'denied'
  let sha: string | undefined
  let remoteText = ''
  if (res.ok) {
    const file = (await res.json()) as { sha: string; content?: string; download_url?: string }
    sha = file.sha
    // Files over 1 MB come without content; fetch the raw file instead.
    remoteText = file.content
      ? fromBase64(file.content)
      : await (await fetch(URL_, { headers: { ...headers(key), Accept: 'application/vnd.github.raw' }, cache: 'no-store' })).text()
    try {
      mergeRemote(JSON.parse(remoteText))
    } catch {
      /* an unreadable file is replaced by this device's progress */
    }
  } else if (res.status !== 404) return 'offline'
  const body = JSON.stringify(syncPayload())
  if (body === remoteText) return 'synced'
  const put = await fetch(URL_, {
    method: 'PUT',
    headers: headers(key),
    body: JSON.stringify({ message: `Progress ${new Date().toISOString()}`, content: toBase64(body), ...(sha ? { sha } : {}) }),
  })
  if (put.ok) return 'synced'
  if (put.status === 409 || put.status === 422) return 'conflict' // the other device saved in between
  if (put.status === 401 || put.status === 403) return 'denied'
  return 'offline'
}

let inFlight: Promise<SyncResult> | null = null
/** Pulls, merges and saves back. One run at a time; never throws. */
export function syncProgress(): Promise<SyncResult> {
  inFlight ??= (async (): Promise<SyncResult> => {
    const key = sendKey()
    if (!key || !navigator.onLine) return key ? 'offline' : 'skipped'
    try {
      let r = await once(key)
      if (r === 'conflict') r = await once(key)
      if (r === 'conflict') return 'offline'
      if (r === 'synced') localStorage.setItem(LAST_KEY, new Date().toISOString())
      return r
    } catch {
      return 'offline'
    }
  })().finally(() => (inFlight = null))
  return inFlight
}

export const lastSync = () => localStorage.getItem(LAST_KEY)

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
