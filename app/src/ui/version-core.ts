// The version number of the app: its parts that need no browser, so they can be tested.
// The number is the count of commits, set by vite.config.ts at build time, so it goes up by itself with
// every published change. The published site also carries version.json, and the app compares itself to it.

export type Version = { number: number; builtAt: string }

/** The content of version.json, or null when it is not what we expect (an error page, for example). */
export function parseVersion(raw: unknown): Version | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Partial<Version>
  if (!Number.isSafeInteger(v.number) || (v.number as number) < 1) return null
  if (typeof v.builtAt !== 'string' || Number.isNaN(Date.parse(v.builtAt))) return null
  return { number: v.number as number, builtAt: v.builtAt }
}

/** The number as the learner sees it: 281 is 2.8.1, 300 is 3.0.0, 1000 is 10.0.0. */
export const versionName = (v: Version) => `${Math.floor(v.number / 100)}.${Math.floor(v.number / 10) % 10}.${v.number % 10}`

export type VersionState = 'latest' | 'old' | 'unknown'

/** Is the installed version the published one? A build of the same number at another time has the same content. */
export function compareVersions(installed: Version, published: Version | null): VersionState {
  if (!published) return 'unknown'
  return published.number > installed.number ? 'old' : 'latest'
}

/** The day and time of the build, as in Israel, wherever the build ran. */
export function builtLabel(v: Version): string {
  return new Date(v.builtAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Jerusalem' })
}
