// Personal explanations: which ideas may get one (reinforce-core.ts), what a review result may hold, and the way from
// the weekly run to the app. All on made-up answers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stuckIdeas, type LoggedAnswer } from '../src/practice/reinforce-core.ts'
import { checkResult, emptyInbox, explainList, markOne, nextUnread, pickExplain, readInbox, readRecent, takeIn, unread, type Explain, type ReviewResult } from '../src/teacher/review-channel-core.ts'
import { examRepo } from './fixtures/exam-run.ts'
import { markRead } from './fixtures/mark-read.ts'

const day = (iso: string) => iso.slice(0, 10)
const at = (d: number, h = 9) => `2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00.000Z`
const a = (d: number, kind: string, correct: boolean, h = 9): LoggedAnswer => ({ t: at(d, h), course: 'logic', q: `q${d}-${h}`, kind, skill: 'רעיון', correct })
const stuck = (log: LoggedAnswer[], closed: { course: string; skill: string; at: string }[] = []) => stuckIdeas(log, closed, day).map((s) => s.misses.length)

test('an idea is stuck only when it went wrong again on a later day than its reinforcement lesson', () => {
  const before = [a(1, 'quiz', false), a(2, 'reinforce', true)]
  assert.deepEqual(stuck([a(1, 'quiz', false), a(3, 'review', false)]), [], 'no reinforcement lesson yet')
  assert.deepEqual(stuck(before), [])
  assert.deepEqual(stuck([...before, a(2, 'review', false, 11)]), [], 'the same day')
  assert.deepEqual(stuck([...before, a(3, 'exam-practice', false)]), [], 'right after an exam')
  assert.deepEqual(stuck([...before, a(3, 'review', false)]), [2])
  assert.deepEqual(stuck([a(2, 'reinforce', false), a(3, 'reinforce', false)]), [2], 'a second round went wrong')
  assert.deepEqual(stuck([...before, a(3, 'review', false), a(3, 'review', true, 10)]), [2], 'right on the same day proves nothing')
  assert.deepEqual(stuck([...before, a(3, 'review', false), a(5, 'review', true)]), [], 'right on a later day')
})

test('after an explanation, or once the learner took the idea off, only a new mistake counts', () => {
  const log = [a(2, 'reinforce', false), a(3, 'review', false)]
  const closed = [{ course: 'logic', skill: 'רעיון', at: at(4) }]
  assert.deepEqual(stuck(log, closed), [])
  assert.deepEqual(stuck(log, [{ ...closed[0], course: 'english-2' }]), [2])
  assert.deepEqual(stuck([...log, a(6, 'review', false)], closed), [3])
})

const explain = (over: Partial<Explain> = {}): Explain => ({
  id: 'explain-2026-12-26-1',
  course: 'logic',
  lesson: 'u01-l04',
  skill: 'רעיון',
  pattern: 'מה משותף.',
  mixup: 'איפה מתבלבל.',
  angle: 'דרך אחרת.',
  question: { prompt: 'שאלה?', options: ['א', 'ב', 'ג'].map((text) => ({ text, why: `הסבר ${text}` })), right: 1 },
  ...over,
})
const result = (over: Partial<ReviewResult> = {}): ReviewResult => ({ schema: 'academy-review-result', version: 1, id: 'review-2026-12-26', created: at(27), deep: false, report: [], feedback: [], packs: [], explain: [explain()], ...over })

test('a result may hold one or two whole explanations, and one without them is as before', () => {
  const ok = (r: unknown) => checkResult(r, at(28)).ok
  assert.ok(ok(result()))
  const { explain: _none, ...plain } = result()
  assert.ok(ok(plain))
  assert.ok(ok(result({ explain: [explain(), explain({ id: 'explain-2' })] })))
  const q = explain().question
  const bad: [string, Explain[]][] = [
    ['none', []],
    ['three', [1, 2, 3].map((n) => explain({ id: `explain-${n}` }))],
    ['twice', [explain(), explain()]],
    ['no angle', [explain({ angle: ' ' })]],
    ['too long', [explain({ angle: 'א'.repeat(1801) })]],
    ['no question', [explain({ question: undefined as never })]],
    ['two options', [explain({ question: { ...q, options: q.options.slice(0, 2) } })]],
    ['an option with no why', [explain({ question: { ...q, options: [...q.options.slice(0, 2), { text: 'ג', why: '' }] } })]],
    ['no right option', [explain({ question: { ...q, right: 3 } })]],
    ['a field more', [{ ...explain(), extra: 1 } as Explain]],
  ]
  for (const [why, x] of bad) assert.equal(ok(result({ explain: x })), false, why)
})

test('in the app: it arrives unread, opens once, and keeps the first answer', () => {
  let i = takeIn(emptyInbox(), result(), at(28)).inbox
  const id = explain().id
  assert.equal(unread(i), 2)
  assert.equal(nextUnread(i, 'report'), id)
  i = markOne(i, id)
  assert.equal(unread(i), 1)
  assert.equal(markOne(i, id), i)
  i = pickExplain(i, id, 2)
  assert.equal(pickExplain(i, id, 1), i)
  assert.equal(pickExplain(i, 'explain-x', 1), i)
  assert.equal(explainList(readInbox(JSON.stringify(i)))[0].picked, 2)
  assert.equal(unread(markRead(takeIn(emptyInbox(), result(), at(28)).inbox)), 0)
})

test('what a device kept before there were explanations still opens', () => {
  const { explain: _none, ...old } = takeIn(emptyInbox(), result({ explain: undefined }), at(28)).inbox
  const i = readInbox(JSON.stringify(old))
  assert.equal(i.latest!.id, 'review-2026-12-26')
  assert.deepEqual(explainList(i), [])
  assert.equal(unread(i), 1)
})

const RUN = fileURLToPath(new URL('../scripts/weekly-run.mjs', import.meta.url))
const go = (cmd: string, repo: string, date = '2026-12-28') => spawnSync(process.execPath, [RUN, cmd, repo, date], { encoding: 'utf8' })
const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const BIAS = 'הטיה בבחירת המדגם'

test('the weekly run lists the stuck ideas, refuses an explanation of any other, and sends it once', () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-explain-'))
  try {
    examRepo(repo, '2026-12-28T09:00:00.000Z')
    writeFileSync(join(repo, 'logs/academy-log-2026-12-25T00-00-00-000Z.json'), JSON.stringify({ entries: [{ t: at(22), course: 'logic', lesson: null, kind: 'reinforce', q: 'r1', skill: BIAS, answer: 'א׳', correct: true }] }))
    const dir = join(repo, 'review/runs/2026-12-26')
    const prepared = go('prepare', repo)
    assert.equal(prepared.status, 0, prepared.stderr)
    assert.match(prepared.stdout, /personal explanation: 1/)
    const list = json(join(dir, 'stuck.json'))
    assert.deepEqual(list.map((s: { skill: string }) => s.skill), [BIAS])
    assert.match(list[0].lesson, /^u\d+-l\d+$/)

    const { id: _id, lesson: _lesson, ...body } = explain({ skill: BIAS })
    const draft = (x: object[]) => writeFileSync(join(dir, 'result.draft.json'), JSON.stringify({ report: [], feedback: [], packs: [], explain: x }))
    draft([{ ...body, skill: 'רעיון אחר' }])
    assert.match(go('finish', repo).stderr, /not in stuck\.json/)
    draft([body, body])
    assert.match(go('finish', repo).stderr, /appears twice/)
    draft([{ ...body, question: undefined }])
    assert.match(go('finish', repo).stderr, /it needs a question|missing fields/)
    draft([body])
    const done = go('finish', repo)
    assert.equal(done.status, 0, done.stderr)
    const sent = readRecent(json(join(repo, 'review/outbox/recent.json')), new Date(Date.now() + 86_400_000 * 400).toISOString())!
    assert.equal(sent.bad, 0)
    assert.equal(sent.results[0].explain![0].id, 'explain-2026-12-26-1')
    assert.equal(sent.results[0].explain![0].lesson, list[0].lesson)

    // Outside the week there is no explanation, and the week after does not list the same mistakes again.
    writeFileSync(join(repo, 'review/runs/2026-12-26/result.json'), JSON.stringify({ ...json(join(dir, 'result.json')), created: at(28, 20) }))
    const next = go('prepare', repo, '2027-01-04')
    assert.equal(next.status, 0, next.stderr)
    assert.deepEqual(json(join(repo, 'review/runs/2027-01-02/stuck.json')), [])
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})
