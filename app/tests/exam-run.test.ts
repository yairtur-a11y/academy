// The check after an exam (scripts/weekly-run.mjs exam, finish-exam), on a made-up submission.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { emptyInbox, readRecent, takeIn, type ReviewResult } from '../src/teacher/review-channel-core.ts'
import { examRepo, Q } from './fixtures/exam-run.ts'

const RUN = fileURLToPath(new URL('../scripts/weekly-run.mjs', import.meta.url))
const run = (cmd: string, repo: string, day = '2026-12-28') => execFileSync(process.execPath, [RUN, cmd, repo, day], { encoding: 'utf8' })
const refused = (cmd: string, repo: string, day = '2026-12-28') => {
  const r = spawnSync(process.execPath, [RUN, cmd, repo, day], { encoding: 'utf8' })
  assert.equal(r.status, 1, r.stdout)
  return r.stderr
}
const DIR = 'review/runs/exam-2026-12-28'
const W1 = { answer: 'w1', verdict: 'partial', text: 'הכיוון נכון.', skills: [], met: [0, 1] }
const W2 = { answer: 'w2', verdict: 'good', text: 'תשובה טובה.', met: [0, 1, 2, 3, 4] }
const draft = (repo: string, dir: string, feedback: object[]) => writeFileSync(join(repo, dir, 'result.draft.json'), JSON.stringify({ report: [], feedback, packs: [] }))
const withRepo = (body: (repo: string) => void) => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-exam-'))
  try {
    examRepo(repo, '2026-12-28T09:00:00.000Z')
    body(repo)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
}
const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'))

test('an exam is checked in the middle of the week, apart from the weekly review, and once', () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-exam-'))
  try {
    examRepo(repo, '2026-12-28T09:00:00.000Z')
    // The review of that week was already sent, and the device took it in.
    const weekly: ReviewResult = { schema: 'academy-review-result', version: 1, id: 'review-2026-12-26', created: '2026-12-27T08:00:00.000Z', deep: false, report: [], feedback: [], packs: [] }
    mkdirSync(join(repo, 'review/runs/2026-12-26'), { recursive: true })
    writeFileSync(join(repo, 'review/runs/2026-12-26/result.json'), JSON.stringify(weekly))
    const before = takeIn(emptyInbox(), weekly, '2026-12-27T09:00:00.000Z').inbox

    run('exam', repo)
    const dir = join(repo, 'review/runs/exam-2026-12-28')
    const [r] = json(join(dir, 'exams.json'))
    assert.deepEqual(r.closed, { score: 35, of: 50 })
    assert.deepEqual(r.missed.map((m: { question: string; outcome: string }) => [m.question, m.outcome]), [[Q(4), 'empty'], [Q(8), 'wrong'], [Q(10), 'wrong']])
    const bias = r.missed[1]
    assert.equal(bias.lesson, 12)
    assert.ok(bias.skill)
    // Not the mistake of the same day, and not the practice right after an exam.
    assert.deepEqual(bias.otherDays.map((x: { question: string }) => x.question), ['earlier-1', 'earlier-2'])
    assert.deepEqual(json(join(dir, 'answers.json')).map((a: { id: string }) => a.id), ['w1', 'w2'])

    writeFileSync(
      join(dir, 'result.draft.json'),
      JSON.stringify({
        report: [{ course: 'logic', lines: ['המבחן נבדק.'] }],
        feedback: [
          { answer: 'w1', verdict: 'partial', text: 'הכיוון נכון.', skills: [], met: [0, 1] },
          { answer: 'w2', verdict: 'good', text: 'תשובה טובה.', met: [0, 1, 2, 3, 4] },
        ],
        packs: [],
      }),
    )
    // 35 of 50 in the closed questions, and 7 of 10 lines in the written ones, worth 50.
    assert.match(run('finish-exam', repo), /final score 70/)
    const recent = readRecent(json(join(repo, 'review/outbox/recent.json')), new Date(Date.now() + 86_400_000 * 30).toISOString())!
    const mine = recent.results.find((x) => x.id === 'exam-2026-12-28')!
    assert.ok(mine)
    // The app takes it in although it already has the result of that week.
    const after = takeIn(before, { ...mine, created: '2026-12-28T12:00:00.000Z' }, '2026-12-28T12:01:00.000Z')
    assert.ok(after.fresh)
    assert.deepEqual(after.inbox.feedback.w1.met, [0, 1])
    assert.equal(existsSync(join(repo, 'review/digests')), false)

    const again = spawnSync(process.execPath, [RUN, 'exam', repo, '2026-12-28'], { encoding: 'utf8' })
    assert.equal(again.status, 1)
    assert.match(again.stderr, /no exam waits/)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('an exam is not closed while a written answer has no feedback: nothing is written, and it can be finished later', () =>
  withRepo((repo) => {
    run('exam', repo)
    draft(repo, DIR, [W1])
    assert.match(refused('finish-exam', repo), /no feedback yet on w2/)
    for (const f of [`${DIR}/result.json`, 'review/outbox/recent.json', 'review/outbox/latest.json', 'review/feedback-given.json']) assert.equal(existsSync(join(repo, f)), false, f)
    // It still waits, with both answers.
    run('exam', repo)
    assert.deepEqual(json(join(repo, DIR, 'answers.json')).map((a: { id: string }) => a.id), ['w1', 'w2'])
    draft(repo, DIR, [W1, W2])
    assert.match(run('finish-exam', repo), /final score 70/)
    assert.match(refused('exam', repo), /no exam waits/)
  }))

test('an exam with an answer that did not arrive stays open, and is closed when it does', () =>
  withRepo((repo) => {
    const inbox = join(repo, 'review/inbox/dev1/answers.json')
    const all = json(inbox)
    writeFileSync(inbox, JSON.stringify({ ...all, answers: all.answers.slice(0, 1) }))
    assert.match(run('exam', repo), new RegExp(`problem: ${Q(12)}: written`))
    draft(repo, DIR, [W1])
    assert.match(run('finish-exam', repo), /NO FINAL SCORE/)
    writeFileSync(inbox, JSON.stringify(all))
    run('exam', repo)
    assert.deepEqual(json(join(repo, `${DIR}-2`, 'answers.json')).map((a: { id: string }) => a.id), ['w2'])
    draft(repo, `${DIR}-2`, [W2])
    // The feedback of the first run counts too.
    assert.match(run('finish-exam', repo), /final score 70/)
    assert.match(refused('exam', repo), /no exam waits/)
  }))

test('feedback the weekly review already gave on an exam answer counts in the final score', () =>
  withRepo((repo) => {
    const weekly = { schema: 'academy-review-result', version: 1, id: 'review-2026-12-26', created: '2026-12-24T08:00:00.000Z', deep: false, report: [], packs: [], feedback: [{ ...W1, course: 'logic', item: Q(11), lesson: null, prompt: 'השאלה' }] }
    mkdirSync(join(repo, 'review/runs/2026-12-26'), { recursive: true })
    writeFileSync(join(repo, 'review/runs/2026-12-26/result.json'), JSON.stringify(weekly))
    writeFileSync(join(repo, 'review/feedback-given.json'), JSON.stringify(['w1']))
    run('exam', repo)
    draft(repo, DIR, [W2])
    assert.match(run('finish-exam', repo), /final score 70/)
  }))
