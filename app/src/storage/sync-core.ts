// One sync round against the progress file online, with the network and the local progress passed in,
// so the tests in app/tests drive it with fake responses. sync.ts wires it to fetch and to progress.ts.
//
// Write guard (December 2026 upgrade, package א). It has no switch and always stays on.
// This device writes its progress back only when it read the file online and merged it:
// - the file does not exist yet (404): the first save creates it;
// - the file was read, is a progress file this version knows (schemaVersion 2), and merged without error.
// A file that cannot be read, cannot be parsed, has another version (an older one, or one written by
// a newer version of the app), or that the merge rejects, is left as it is: the result is 'blocked'.
// Before this guard, such a file was overwritten with this device's progress.

export const SCHEMA_VERSION = 2

/** 'held': this device does not know for sure what it holds (progress.ts syncPayload), so it sent nothing. */
export type SyncResult = 'synced' | 'offline' | 'denied' | 'skipped' | 'blocked' | 'held'

// ---------- checking a progress file before anything is merged or written ----------
// Every course is checked before the merge, so a damaged file changes nothing on this device
// and is not written back. A known field that is missing is fine (an older save, a partial save):
// the merge fills it from the empty course. A known field that is present must have the right type.
// A field this version does not know, in the file or in a course, blocks the sync: the merge keeps
// known fields only, so writing back would drop it. A new field therefore needs a new schemaVersion
// (CLAUDE.md: a change in structure comes with a conversion of the saved data).

type Check = (v: unknown) => boolean
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const str: Check = (v) => typeof v === 'string'
const bool: Check = (v) => typeof v === 'boolean'
const num: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const count: Check = (v) => num(v) && Number.isInteger(v) && (v as number) >= 0
const listOf = (c: Check): Check => (v) => Array.isArray(v) && v.every(c)
const mapOf = (c: Check): Check => (v) => isObj(v) && Object.values(v).every(c)
/**
 * A time exactly as the app writes it (new Date().toISOString(), UTC with milliseconds), or '' (never).
 * mergeCourse compares these as text, which is right only in this one format, and only for a time that
 * exists: Date.parse accepts 2026-11-31, which then sorts after 30 November and could erase progress.
 */
const time: Check = (v) =>
  typeof v === 'string' &&
  (v === '' ||
    (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v))
/** A calendar day, YYYY-MM-DD, that exists. */
const day: Check = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}
/** Leitner boxes 0-4, as INTERVALS in progress.ts. */
const BOXES = 5
const srsEntry: Check = (v) =>
  isObj(v) && count(v.box) && (v.box as number) < BOXES && day(v.due) && (v.n === undefined || count(v.n))
const quizResult: Check = (v) => isObj(v) && ['last', 'best', 'attempts', 'total'].every((k) => num(v[k]))
const active: Check = (v) => v === null || (isObj(v) && str(v.lessonId) && count(v.step))

/** The known fields of CourseProgress (progress.ts), each with its check. */
const COURSE_FIELDS: Record<string, Check> = {
  active,
  completed: listOf(str),
  choices: mapOf(str),
  tries: mapOf(listOf(str)),
  submitted: mapOf(bool),
  quiz: mapOf(quizResult),
  writing: mapOf(str),
  criteria: mapOf(listOf(bool)),
  notes: mapOf(str),
  srs: mapOf(srsEntry),
  saved: listOf(str),
  summaries: mapOf(str),
  tools: isObj,
  touched: time,
  resetAt: time,
}

/** The first problem in one course, or null when it can be merged. */
export function courseProblem(c: unknown): string | null {
  if (!isObj(c)) return 'not an object'
  const unknown = Object.keys(c).find((k) => !Object.hasOwn(COURSE_FIELDS, k))
  if (unknown) return `unknown field ${unknown}`
  for (const [field, ok] of Object.entries(COURSE_FIELDS)) if (c[field] !== undefined && !ok(c[field])) return field
  return null
}

/**
 * True for a progress file this version can merge: schemaVersion 2 and every course valid.
 * mergeRemote in progress.ts uses the same check, so neither path takes in a damaged course.
 */
export function isKnownProgressFile(remote: unknown): remote is { schemaVersion: 2; courses: Record<string, unknown> } {
  if (!isObj(remote) || remote.schemaVersion !== SCHEMA_VERSION || !isObj(remote.courses)) return false
  if (Object.keys(remote).some((k) => k !== 'schemaVersion' && k !== 'courses')) return false
  return Object.values(remote.courses).every((c) => courseProblem(c) === null)
}

export type SyncDeps = {
  fetch: (url: string, init?: RequestInit) => Promise<Response>
  url: string
  key: string
  /** Merges the file into this device's progress. May throw. */
  merge: (remote: unknown) => unknown
  /** This device's progress after the merge, as saved online; null to send nothing. */
  payload: () => unknown
  now?: () => Date
}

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

/** Pull, merge and save back once. 'conflict' when the other device saved in between. */
export async function syncOnce(d: SyncDeps): Promise<SyncResult | 'conflict'> {
  const res = await d.fetch(d.url, { headers: headers(d.key), cache: 'no-store' })
  if (res.status === 401 || res.status === 403) return 'denied'
  let sha: string | undefined
  let remoteText = ''
  if (res.ok) {
    let file: { sha?: string; content?: string }
    try {
      file = (await res.json()) as { sha?: string; content?: string }
    } catch {
      return 'blocked'
    }
    if (!file || typeof file.sha !== 'string') return 'blocked'
    sha = file.sha
    try {
      if (file.content) remoteText = fromBase64(file.content)
      else {
        // Files over 1 MB come without content; fetch the raw file instead.
        const raw = await d.fetch(d.url, { headers: { ...headers(d.key), Accept: 'application/vnd.github.raw' }, cache: 'no-store' })
        if (!raw.ok) return raw.status === 401 || raw.status === 403 ? 'denied' : 'offline'
        remoteText = await raw.text()
      }
    } catch {
      return 'blocked'
    }
    let remote: unknown
    try {
      remote = JSON.parse(remoteText)
    } catch {
      return 'blocked'
    }
    if (!isKnownProgressFile(remote)) return 'blocked'
    try {
      d.merge(remote)
    } catch {
      return 'blocked'
    }
  } else if (res.status !== 404) return 'offline'
  const data = d.payload()
  if (data === null) return 'held'
  const body = JSON.stringify(data)
  if (body === remoteText) return 'synced'
  const put = await d.fetch(d.url, {
    method: 'PUT',
    headers: headers(d.key),
    body: JSON.stringify({
      message: `Progress ${(d.now?.() ?? new Date()).toISOString()}`,
      content: toBase64(body),
      ...(sha ? { sha } : {}),
    }),
  })
  if (put.ok) return 'synced'
  if (put.status === 409 || put.status === 422) return 'conflict'
  // 404 on a write: the key does not reach the private repository (GitHub hides it instead of refusing).
  if (put.status === 401 || put.status === 403 || put.status === 404) return 'denied'
  return 'offline'
}

/** Up to two rounds: a conflict means the other device saved in between, so read again and merge. */
export async function syncRounds(d: SyncDeps): Promise<SyncResult> {
  let r = await syncOnce(d)
  if (r === 'conflict') r = await syncOnce(d)
  return r === 'conflict' ? 'offline' : r
}
