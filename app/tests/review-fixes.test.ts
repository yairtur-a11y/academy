// The fixes after Codex's acceptance review of 21.12.2026 (Codex's REVIEW_C2_H.md): sending that
// stops when turned off, answers from before a reset, results and packs checked fully, interludes across a reset,
// numbers written in another unit, the order of choice options, and the weekly run with damaged or reset data.
// Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { answersFile, checkResult, emptyInbox, isDevice, putFile, takeIn, type OpenAnswer, type Repo } from '../src/teacher/review-channel-core.ts'
import { dayOf, decide, type InterludePlan } from '../src/memory/interlude-core.ts'
import { grade, shownOrder, unitClash, type Sequence } from '../src/memory/socratic-core.ts'

const built = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
const answer = (over: Partial<OpenAnswer> = {}): OpenAnswer => ({
  id: 'a1',
  course: 'logic',
  source: 'socratic',
  item: 'logic.ded.why:s2',
  lesson: 'u02-l09',
  at: '2027-01-05T10:00:00.000Z',
  text: 'כי המסקנה מוכרחת מההנחות.',
  ticked: null,
  ...over,
})

test('putFile asks before every request: turned off between the read and the write, nothing is written', async () => {
  const calls: string[] = []
  let on = true
  const fetch = async (_u: string, init?: RequestInit) => {
    calls.push(init?.method ?? 'GET')
    on = false // the learner turns sending off while the first request is on its way
    return new Response('{}', { status: 404 })
  }
  const r: Repo = { fetch, base: 'mock://x', key: 'k' }
  assert.equal(await putFile(r, 'review/inbox/d/answers.json', '{}', 'm', () => on), 'stopped')
  assert.deepEqual(calls, ['GET'], 'no PUT after it was turned off')
  calls.length = 0
  assert.equal(await putFile(r, 'review/inbox/d/answers.json', '{}', 'm', () => false), 'stopped')
  assert.deepEqual(calls, [], 'off before it began: no request at all')
})

test('answers from before a reset, or dated in the future, are not sent', () => {
  const now = '2027-01-09T10:00:00.000Z'
  const all = [
    answer({ id: 'old', at: '2027-01-03T10:00:00.000Z' }),
    answer({ id: 'new', at: '2027-01-07T10:00:00.000Z' }),
    answer({ id: 'future', at: '2027-12-01T10:00:00.000Z' }),
    answer({ id: 'other', course: 'english-2', at: '2027-01-03T10:00:00.000Z' }),
  ]
  const f = answersFile('phone', all, now, { logic: '2027-01-05T00:00:00.000Z', 'english-2': '' })
  assert.deepEqual(f.answers.map((a) => a.id), ['other', 'new'])
})

test('an installation id is one folder name', () => {
  for (const ok of ['f96dfff97da24934b663cab1d570900c', 'phone', 'dev-1_a']) assert.equal(isDevice(ok), true, ok)
  for (const bad of ['other/path', '../x', '', 'a.b', 'x'.repeat(81), null]) assert.equal(isDevice(bad), false, String(bad))
})

test('a result with a pack that is not an object is refused; an older result changes nothing, not even the list', () => {
  const now = '2027-01-10T10:00:00.000Z'
  const base = { schema: 'academy-review-result', version: 1, id: 'review-2027-01-09', created: '2027-01-10T08:00:00.000Z', deep: false, report: [], feedback: [], packs: [] }
  assert.equal(checkResult(base, now).ok, true)
  assert.equal(checkResult({ ...base, packs: [null] }, now).ok, false)
  assert.equal(checkResult({ ...base, packs: [[1]] }, now).ok, false)
  const c = checkResult(base, now)
  assert.ok(c.ok)
  const first = takeIn(emptyInbox(), c.result, now).inbox
  const older = checkResult({ ...base, id: 'review-2027-01-02', created: '2027-01-03T08:00:00.000Z' }, now)
  assert.ok(older.ok)
  const after = takeIn(first, older.result, now)
  assert.equal(after.fresh, false)
  assert.deepEqual(after.inbox, first)
})

test('an interlude left open before a reset is not resumed; the daily limit still counts it', () => {
  const EN: InterludePlan = built('english-2').interludes
  const now = '2027-03-10T10:00:00.000Z'
  const today = dayOf(now)
  const open = { course: 'english-2', target: EN.target.id, item: EN.items[0].id, attempt: 'old', ended: false, day: today, epoch: '' }
  const base = { plan: EN, course: 'english-2', evidence: { paused: false, list: [] }, session: 's', now, started: false, covered: false }
  assert.equal(decide({ ...base, offers: [open], epoch: '' }).kind, 'resume', 'same reset: resumed')
  const after = decide({ ...base, offers: [open], epoch: '2027-03-10T09:00:00.000Z' })
  assert.equal(after.kind, 'none', 'after the reset: not resumed, and no new one today')
})

test('a number written in another unit is neither right nor wrong: the learner is asked again', () => {
  const unit = 'מיליון דולר'
  for (const a of ['10%', '10 שקלים', '10 ש״ח', '10 דולר', '10 אחוז']) assert.equal(unitClash(a, unit), true, a)
  for (const a of ['10', '10 מיליון דולר', '10,000,000 דולר', '$10m', '10 מיליון']) assert.equal(unitClash(a, unit), false, a)
  const step = { id: 's', kind: 'number', prompt: 'כמה?', answer: 10, unit, explanation: 'x' } as const
  assert.equal(grade(step, '10%').right, null)
  assert.equal(grade(step, '10%').clash, true)
  assert.equal(grade(step, '10 מיליון דולר').right, true)
  assert.equal(grade(step, '12').right, false)
})

test('the right option is not always where it was written: positions spread over the built courses', () => {
  const where: number[] = []
  for (const id of ['logic', 'english-2', 'mergers-acquisitions']) {
    for (const s of (built(id).socratic ?? []) as Sequence[])
      for (const st of s.steps) {
        if (st.kind !== 'choice' || s.purpose === 'predict') continue
        const order = shownOrder(s.id, st.id, st.options)
        assert.deepEqual(shownOrder(s.id, st.id, st.options), order, 'the same order every time')
        const i = order.findIndex((o) => o.valid)
        if (i >= 0) where.push(i)
      }
  }
  assert.ok(where.length >= 10, `choice steps found: ${where.length}`)
  const first = where.filter((i) => i === 0).length / where.length
  assert.ok(first < 0.6, `the right option first in ${Math.round(first * 100)}% of the steps`)
})

const RUN = fileURLToPath(new URL('../scripts/weekly-run.mjs', import.meta.url))
const write = (p: string, v: unknown) => {
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v, null, 1))
}

test('weekly run: nothing from before a reset; a damaged log makes the week partial and claims no break', () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-fix-'))
  const reset = '2027-01-06T00:00:00.000Z'
  write(join(repo, 'progress/progress.json'), { schemaVersion: 2, courses: { logic: { resetAt: reset, completed: [] }, 'english-2': { completed: [] } } })
  write(
    join(repo, 'review/inbox/phone/answers.json'),
    { schema: 'academy-answers', version: 1, device: 'phone', answers: [answer({ id: 'before', at: '2027-01-05T10:00:00.000Z' }), answer({ id: 'after', at: '2027-01-07T10:00:00.000Z' })] },
  )
  write(join(repo, 'review/inbox/laptop/answers.json'), { schema: 'academy-answers', version: 1, device: 'phone', answers: [answer({ id: 'stray' })] })
  // Logic activity only before the reset; English activity two weeks ago, and one log file damaged.
  write(join(repo, 'logs/academy-log-2027-01-05T10-00-00-000Z.json'), { entries: [{ t: '2027-01-05T10:00:00.000Z', course: 'logic', q: 'q', kind: 'practice' }] })
  write(join(repo, 'logs/academy-log-2026-12-24T10-00-00-000Z.json'), { entries: [{ t: '2026-12-24T10:00:00.000Z', course: 'english-2', q: 'q', kind: 'practice' }] })
  write(join(repo, 'logs/academy-log-2027-01-08T10-00-00-000Z.json'), '{ damaged')
  const r = spawnSync(process.execPath, [RUN, 'prepare', repo, '2027-01-10'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const dir = join(repo, 'review/runs/2027-01-09')
  const pending = JSON.parse(readFileSync(join(dir, 'answers.json'), 'utf8')).map((a: OpenAnswer) => a.id)
  assert.deepEqual(pending, ['after'], 'the answer from before the reset, and a file naming another installation, are left out')
  const status = JSON.parse(readFileSync(join(dir, 'status.json'), 'utf8'))
  assert.equal(status.partial, true)
  assert.ok(status.problems.some((p: string) => p.includes('academy-log-2027-01-08')), JSON.stringify(status.problems))
  assert.ok(status.problems.some((p: string) => p.includes('another installation')), JSON.stringify(status.problems))
  assert.equal(status.courses.logic, undefined, 'activity from before the reset does not count')
  assert.equal(status.courses['english-2'].unsure, true)
  assert.equal(status.courses['english-2'].line, null, 'no claim of a break on partial data')
})
