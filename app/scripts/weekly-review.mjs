// Package ה: the weekly review, step 2, for a session (Claude or Codex) in the user's own subscription.
// Deterministic: the same digests give the same files. It reads nothing from the network and sends nothing.
//
//   node scripts/weekly-review.mjs digest <events.json> <to-day|YYYY-MM-DD> <out.json> [--partial] [--seen <earlier-digest.json>]
//       builds a digest of one week from an export of memory events (synthetic in development)
//   node scripts/weekly-review.mjs review <digest dir> <out dir>
//       reads every digest-*.json in the folder, oldest first, and writes review.json and review.md
//       for the latest week; every 4th review is the deep one
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DIGEST_FIELDS, buildDigest } from '../src/review-digest.ts'
import { reviewDraft, weeklyReview } from '../src/review-signals.ts'

const [, , cmd, ...args] = process.argv
const fail = (m) => {
  console.error(m)
  process.exit(1)
}
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const NAMES = { 'english-2': 'אנגלית מדויקת', logic: 'לוגיקה ובניית טיעון', 'mergers-acquisitions': 'מיזוגים ורכישות' }

/** A digest holds only the fields it is allowed to hold: refuse anything else, so no text can slip in. */
export function checkDigest(d) {
  const only = (o, keys, where) => {
    for (const k of Object.keys(o)) if (!keys.includes(k)) fail(`digest ${where}: unexpected field ${k}`)
  }
  only(d, DIGEST_FIELDS.root, 'root')
  for (const [id, c] of Object.entries(d.courses)) {
    only(c, DIGEST_FIELDS.course, id)
    for (const a of c.attempts) only(a, DIGEST_FIELDS.attempt, `${id} attempt`)
  }
}

if (cmd === 'digest') {
  const [eventsFile, to, out] = args
  if (!eventsFile || !to || !out) fail('usage: digest <events.json> <to> <out.json> [--partial] [--seen <digest.json>]')
  const day = /^\d+$/.test(to) ? Number(to) : Date.parse(`${to}T12:00:00Z`) / 86_400_000 | 0
  const seenAt = args.indexOf('--seen')
  const seen = seenAt > 0 ? read(args[seenAt + 1]).events : undefined
  const raw = read(eventsFile)
  const d = buildDigest(Array.isArray(raw) ? raw : raw.events, { to: day, partial: args.includes('--partial'), seen })
  checkDigest(d)
  writeFileSync(out, JSON.stringify(d, null, 1) + '\n')
  console.log(`digest ${d.run}: days ${d.window.from}-${d.window.to}, ${Object.keys(d.courses).length} courses`)
} else if (cmd === 'review') {
  const [dir, outDir] = args
  if (!dir || !outDir) fail('usage: review <digest dir> <out dir>')
  const files = readdirSync(dir).filter((f) => /^digest-.*\.json$/.test(f)).sort()
  if (!files.length) fail('no digest-*.json in the folder')
  const digests = files.map((f) => read(join(dir, f)))
  digests.forEach(checkDigest)
  const r = weeklyReview(digests)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'review.json'), JSON.stringify(r, null, 1) + '\n')
  writeFileSync(join(outDir, 'review.md'), reviewDraft(r, NAMES) + '\n')
  console.log(`review ${r.run}${r.deep ? ' (deep)' : ''}: ${r.courses.map((c) => `${c.course} ${c.pace}`).join(', ')}`)
} else fail('usage: weekly-review.mjs digest|review ...')
