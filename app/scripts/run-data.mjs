// What the runs read from a copy of the learner's private log repository: weekly-run.mjs (the reviews) and teacher.mjs
// (answers to the learner's questions).
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isDevice } from '../src/teacher/review-channel-core.ts'

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const dateOf = (day) => new Date(day * 86_400_000).toISOString().slice(0, 10)

/** Every file of one kind in review/inbox/<installation>/, checked; a damaged file is left out and noted. */
export function inbox(repo, name, check) {
  const dir = join(repo, 'review', 'inbox')
  const out = []
  const problems = []
  if (!existsSync(dir)) return { out, problems }
  for (const device of readdirSync(dir).sort()) {
    const p = join(dir, device, name)
    if (!existsSync(p)) continue
    if (!isDevice(device)) {
      problems.push(`${device}: not an installation folder`)
      continue
    }
    try {
      out.push(check(readJson(p), device))
    } catch (e) {
      problems.push(`${device}/${name}: ${e.message}`)
    }
  }
  return { out, problems }
}

/**
 * The answer log as sent at the end of lessons (logs/academy-log-<time>.json). Each file holds the
 * answers not sent before it (files from before 22.12.2026 hold the whole log), and does not say which device sent
 * it, so every file of the last 130 days is read and the entries are joined without repeats. Only the time and the course are used here: when the learner was active.
 * Entries from before a course's latest reset are left out. A file that cannot be read is noted in `problems`.
 */
export function answerLog(repo, to, resets, problems) {
  const dir = join(repo, 'logs')
  if (!existsSync(dir)) return []
  const from = dateOf(to - 130)
  const files = readdirSync(dir).filter((f) => /^academy-log-.*\.json$/.test(f) && f.slice(12, 22) >= from).sort()
  const seen = new Set()
  const out = []
  for (const f of files) {
    let v
    try {
      v = readJson(join(dir, f))
    } catch (e) {
      problems.push(`logs/${f}: ${e.message}`)
      continue
    }
    for (const e of Array.isArray(v?.entries) ? v.entries : []) {
      if (!e || typeof e.t !== 'string' || typeof e.course !== 'string' || Number.isNaN(Date.parse(e.t))) continue
      if (resets[e.course] && e.t < resets[e.course]) continue
      const k = `${e.t}|${e.course}|${e.q}|${e.kind}`
      if (seen.has(k)) continue
      seen.add(k)
      out.push(e)
    }
  }
  return out
}
