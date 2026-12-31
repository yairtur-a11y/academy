// The daily check of open answers (scripts/weekly-run.mjs daily, finish-daily), on made-up answers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { emptyInbox, MAX_RECENT, readRecent, recentFile, takeIn, unread, type ReviewResult } from '../src/teacher/review-channel-core.ts'
import { examRepo } from './fixtures/exam-run.ts'

const RUN = fileURLToPath(new URL('../scripts/weekly-run.mjs', import.meta.url))
const go = (cmd: string, repo: string, day = '2026-12-28') => spawnSync(process.execPath, [RUN, cmd, repo, day], { encoding: 'utf8' })
const run = (cmd: string, repo: string, day?: string) => {
  const r = go(cmd, repo, day)
  assert.equal(r.status, 0, r.stderr)
  return r.stdout
}
const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const INBOX = 'review/inbox/dev1/answers.json'
const DIR = 'review/runs/daily-2026-12-28'
const summary = (id: string, lesson = 'u01-l04') => ({ id, course: 'logic', source: 'summary', item: `summary:${lesson}`, lesson, at: '2026-12-28T09:30:00.000Z', text: 'הנחה שלא נאמרה.', ticked: null })
/** The repository of the exam fixture (two written exam answers wait in it), with more answers. */
const withRepo = (extra: object[], body: (repo: string) => void) => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-daily-'))
  try {
    examRepo(repo, '2026-12-28T09:00:00.000Z')
    const f = json(join(repo, INBOX))
    writeFileSync(join(repo, INBOX), JSON.stringify({ ...f, answers: [...f.answers, ...extra] }))
    body(repo)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
}
const draft = (repo: string, dir: string, v: object) => writeFileSync(join(repo, dir, 'result.draft.json'), JSON.stringify({ report: [], feedback: [], packs: [], ...v }))
const good = (answer: string) => ({ answer, verdict: 'good', text: 'תשובה טובה.' })

test('with nothing waiting, or only an exam or a question that is gone, the daily check writes nothing', () => {
  withRepo([summary('gone', 'u99-l99')], (repo) => {
    const out = run('daily', repo)
    assert.match(out, /nothing to do/)
    assert.match(out, /exam check: 2/)
    assert.ok(!existsSync(join(repo, 'review/runs')))
  })
})

test('the weekly run lists what was marked unclear and is still open, from any week, each once', () => {
  withRepo([], (repo) => {
    const mark = (t: string, q: string) => ({ t, course: 'logic', lesson: 'u02-l07', lessonNo: 7, kind: 'unclear', q, answer: '' })
    mkdirSync(join(repo, 'logs'), { recursive: true })
    const entries = [mark('2026-12-10T09:00:00.000Z', 'u02-l07-b1'), mark('2026-12-23T09:00:00.000Z', 'u02-l07-b12'), mark('2026-12-24T09:00:00.000Z', 'u02-l07-b12')]
    writeFileSync(join(repo, 'logs/academy-log-2026-12-24T10-00-00-000Z.json'), JSON.stringify({ entries }))
    assert.match(run('prepare', repo), /still open: 2\n {2}#1 logic lesson 7 u02-l07-b1\n {2}#2 logic lesson 7 u02-l07-b12 \(2 times\)\n/)
  })
})

test('a daily check gives feedback once, and a second one on the same day has its own id', () => {
  withRepo([summary('s1')], (repo) => {
    assert.match(run('daily', repo), /feedback: 1/)
    assert.deepEqual(json(join(repo, DIR, 'answers.json')).map((a: { id: string }) => a.id), ['s1'])
    draft(repo, DIR, {})
    assert.match(go('finish-daily', repo).stderr, /no feedback yet on s1/)
    draft(repo, DIR, { feedback: [good('s1')], report: [{ course: 'logic', lines: ['שורה'] }] })
    assert.match(go('finish-daily', repo).stderr, /feedback only/)
    draft(repo, DIR, { feedback: [good('s1')] })
    run('finish-daily', repo)
    assert.deepEqual(json(join(repo, 'review/outbox/recent.json')).results.map((r: { id: string }) => r.id), ['daily-2026-12-28'])
    assert.match(run('daily', repo), /nothing to do/)

    const f = json(join(repo, INBOX))
    writeFileSync(join(repo, INBOX), JSON.stringify({ ...f, answers: [...f.answers, summary('s2', 'u01-l03')] }))
    run('daily', repo)
    draft(repo, `${DIR}-2`, { feedback: [good('s2')] })
    run('finish-daily', repo)
    assert.deepEqual(json(join(repo, 'review/outbox/recent.json')).results.map((r: { id: string }) => r.id), ['daily-2026-12-28', 'daily-2026-12-28-2'])

    // The weekly review still prepares, and the exam still waits for its own check.
    execFileSync(process.execPath, [RUN, 'prepare', repo, '2026-12-28'])
    assert.deepEqual(json(join(repo, 'review/runs/2026-12-26/answers.json')).map((a: { id: string }) => a.id), ['w1', 'w2'])
  })
})

test('a daily check does not start in the middle of another run', () => {
  withRepo([summary('s1')], (repo) => {
    run('prepare', repo)
    assert.match(go('daily', repo).stderr, /another run is open: week/)
    writeFileSync(join(repo, '.run-lock.json'), JSON.stringify({ kind: 'week', at: new Date(Date.now() - 3 * 3_600_000).toISOString() }))
    run('daily', repo)
  })
})

const result = (id: string, created: string, more: Partial<ReviewResult> = {}): ReviewResult => ({ schema: 'academy-review-result', version: 1, id, created, deep: false, report: [], feedback: [], packs: [], ...more })
const fb = (answer: string) => ({ answer, course: 'logic', item: 'summary:u01-l04', lesson: 'u01-l04', prompt: 'שאלה', verdict: 'good' as const, text: 'טוב.' })

test('in the app, daily feedback arrives beside the week\'s report and does not replace it', () => {
  const now = '2027-01-10T09:00:00.000Z'
  const week = result('review-2027-01-02', '2027-01-03T08:00:00.000Z', { report: [{ course: 'logic', lines: ['דוח'] }] })
  let inbox = takeIn(emptyInbox(), week, now).inbox
  inbox = { ...inbox, latest: { ...inbox.latest!, read: true } }
  const day = takeIn(inbox, result('daily-2027-01-04', '2027-01-04T08:00:00.000Z', { feedback: [fb('a')] }), now)
  assert.ok(day.fresh)
  assert.equal(day.inbox.latest!.id, week.id)
  assert.equal(unread(day.inbox), 1)
  assert.equal(takeIn(day.inbox, result('daily-2027-01-04', '2027-01-04T08:00:00.000Z'), now).fresh, false)
  // The first thing ever to arrive may be a daily check.
  const alone = takeIn(emptyInbox(), result('daily-2027-01-04', '2027-01-04T08:00:00.000Z', { feedback: [fb('a')] }), now).inbox
  assert.equal(alone.latest, null)
  assert.equal(unread(alone), 1)
})

test('two weeks of daily checks and their reviews fit in the file of recent results', () => {
  assert.ok(MAX_RECENT >= 16)
  const days = Array.from({ length: 60 }, (_, i) => result(`daily-${i}`, new Date(Date.UTC(2026, 11, 1 + i)).toISOString()))
  const read = readRecent(recentFile(days), '2027-02-10T09:00:00.000Z')!
  assert.equal(read.results.length, MAX_RECENT)
  assert.equal(read.results.at(-1)!.id, 'daily-59')
  // Whoever took them all in is not shown any of them again: more ids are remembered than the file holds.
  let inbox = emptyInbox()
  for (const r of read.results) inbox = takeIn(inbox, r, '2027-02-10T09:00:00.000Z').inbox
  assert.ok(read.results.every((r) => !takeIn(inbox, r, '2027-02-10T09:00:00.000Z').fresh))
})
