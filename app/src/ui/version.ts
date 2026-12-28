import { parseVersion, type Version } from './version-core.ts'

declare const __APP_VERSION__: Version

/** The version running now on this device. */
export const APP_VERSION: Version = __APP_VERSION__

/** The version published on the site now; null without a connection. version.json is never cached by the app. */
export async function publishedVersion(): Promise<Version | null> {
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    return r.ok ? parseVersion(await r.json()) : null
  } catch {
    return null
  }
}

/** Resolves when the worker is downloaded and ready to take over; false when it failed or took too long. */
function installed(worker: ServiceWorker, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const check = () => {
      if (worker.state === 'installed') resolve(true)
      else if (worker.state === 'redundant') resolve(false)
    }
    worker.addEventListener('statechange', check)
    setTimeout(() => resolve(false), ms)
    check()
  })
}

/** Downloads the published version, switches to it and reloads. False when it could not be done now. */
export async function installUpdate(): Promise<boolean> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (!reg) {
      location.reload()
      return true
    }
    if (!reg.waiting) await reg.update()
    const next = reg.waiting ?? reg.installing
    if (!next || !(await installed(next, 60_000))) return false
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    next.postMessage({ type: 'SKIP_WAITING' })
    return true
  } catch {
    return false
  }
}
