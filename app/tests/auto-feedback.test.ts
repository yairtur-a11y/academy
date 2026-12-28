// Feedback as soon as an answer arrives (scripts/auto-feedback.mjs), with a made-up Claude, and when the app looks for it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { awaitingFeedback, emptyInbox, type OpenAnswer, type ReviewInbox } from '../src/teacher/review-channel-core.ts'
import { examRepo } from './fixtures/exam-run.ts'

const RUN = fileURLToPath(new URL('../scripts/auto-feedback.mjs', import.meta.url))
const DAY = '2026-12-28'
const INBOX = 'review/inbox/dev1/answers.json'
const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'))

/** `replies`: what Claude returns, call after call. The last prompt it was given is kept next to it. */
function go(waiting: boolean, replies: object[], body: (repo: string, r: { status: number | null; stdout: string; stderr: string }, prompt: string) => void) {
  const repo = mkdtempSync(join(tmpdir(), 'academy-auto-'))
  try {
    examRepo(repo, `${DAY}T09:00:00.000Z`)
    if (waiting) {
      const f = json(join(repo, INBOX))
      const s1 = { id: 's1', course: 'logic', source: 'summary', item: 'summary:u01-l04', lesson: 'u01-l04', at: `${DAY}T09:30:00.000Z`, text: 'הנחה שלא נאמרה.', ticked: null }
      writeFileSync(join(repo, INBOX), JSON.stringify({ ...f, answers: [...f.answers, s1] }))
    }
    const mock = join(repo, 'claude.mjs')
    writeFileSync(
      mock,
      `import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const at = ${JSON.stringify(join(repo, 'calls'))}
const n = existsSync(at) ? Number(readFileSync(at, 'utf8')) : 0
writeFileSync(at, String(n + 1))
writeFileSync(${JSON.stringify(join(repo, 'prompt'))}, readFileSync(0, 'utf8'))
console.log(JSON.stringify(${JSON.stringify(replies)}[n]))`,
    )
    const r = spawnSync(process.execPath, [RUN, repo, DAY], { encoding: 'utf8', env: { ...process.env, ACADEMY_MOCK_CLAUDE: mock } })
    body(repo, r, existsSync(join(repo, 'prompt')) ? readFileSync(join(repo, 'prompt'), 'utf8') : '')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
}
const reply = (f: object) => ({ is_error: false, structured_output: { feedback: [{ answer: 's1', verdict: 'good', text: 'תשובה טובה – ומדויקת.', skills: [], ...f }] } })

test('an answer that arrived gets feedback, with its lesson in front of Claude, and an exam answer is left out', () => {
  go(true, [reply({})], (repo, r, prompt) => {
    assert.equal(r.status, 0, r.stderr)
    const [result] = json(join(repo, 'review/outbox/recent.json')).results
    assert.equal(result.id, `daily-${DAY}`)
    assert.deepEqual(result.feedback.map((f: { answer: string; text: string }) => [f.answer, f.text]), [['s1', 'תשובה טובה - ומדויקת.']])
    assert.match(prompt, /## שיעור 4 /)
    assert.doesNotMatch(prompt, /exam-midterm/)
    assert.doesNotMatch(r.stdout + r.stderr, /הנחה שלא נאמרה/)
  })
})

test('with nothing waiting Claude is not asked', () => {
  go(false, [], (repo, r) => {
    assert.equal(r.status, 0, r.stderr)
    assert.ok(!existsSync(join(repo, 'calls')))
  })
})

test('feedback the check refuses is asked for once more, with the reason, and never written when it is refused again', () => {
  const bad = reply({ verdict: 'partial', skills: ['רעיון שלא קיים'] })
  go(true, [bad, reply({ verdict: 'partial', skills: [] })], (repo, r, prompt) => {
    assert.equal(r.status, 0, r.stderr)
    assert.match(prompt, /exactly as in context\.skills/)
    assert.ok(existsSync(join(repo, 'review/outbox/recent.json')))
  })
  go(true, [bad, bad], (repo, r) => {
    assert.equal(r.status, 1)
    assert.ok(!existsSync(join(repo, 'review/outbox/recent.json')))
  })
})

test('a failed call ends with an error and writes no result', () => {
  go(true, [{ is_error: true, result: 'usage limit' }], (repo, r) => {
    assert.equal(r.status, 1)
    assert.match(r.stderr, /usage limit/)
    assert.ok(!existsSync(join(repo, 'review/outbox/recent.json')))
  })
})

test('the app looks for feedback only while a fresh answer, not of an exam, is without it', () => {
  const now = Date.parse(`${DAY}T10:00:00.000Z`)
  const a = (id: string, minutes: number, source = 'summary') => ({ id, source, at: new Date(now - minutes * 60_000).toISOString() }) as OpenAnswer
  const has = (id: string) => ({ ...emptyInbox(), feedback: { [id]: {} } }) as unknown as ReviewInbox
  const within = 10 * 60_000
  assert.ok(awaitingFeedback([a('x', 2)], emptyInbox(), now, within))
  assert.ok(!awaitingFeedback([a('x', 2)], has('x'), now, within))
  assert.ok(!awaitingFeedback([a('x', 11)], emptyInbox(), now, within))
  assert.ok(!awaitingFeedback([a('x', 2, 'exam')], emptyInbox(), now, within))
})
