// Package ח: the weekly review through the private log repository. The channel's checks, the device's inbox of
// results, the file writes against a fake repository, and the weekly run end to end on a temporary folder with
// a simulated learner over four weeks: a week of learning, a quiet week, and a long break. Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { memoryStore } from '../src/memory/memory-db.ts'
import { recorder } from '../src/memory/memory-record.ts'
import { targetIn, type InterludePlan } from '../src/memory/interlude-core.ts'
import {
  answersFile,
  checkAnswer,
  checkResult,
  emptyInbox,
  fromBase64,
  markOne,
  memoryFile,
  nextUnread,
  putFile,
  readFile,
  MAX_RECENT,
  takeIn,
  readRecent,
  recentFile,
  RECALL_PROMPT,
  recallItem,
  toBase64,
  unread,
  type OpenAnswer,
  type ReviewInbox,
  type ReviewResult,
} from '../src/teacher/review-channel-core.ts'
import { markRead } from './fixtures/mark-read.ts'

const RUN = fileURLToPath(new URL('../scripts/weekly-run.mjs', import.meta.url))
const LOGIC = JSON.parse(readFileSync(new URL('../src/content/courses/logic.json', import.meta.url), 'utf8'))
const PLAN: InterludePlan = LOGIC.interludes
const at = (d: string, h = 8) => new Date(`${d}T0${h}:00:00.000Z`).toISOString()

const answer = (over: Partial<OpenAnswer> = {}): OpenAnswer => ({
  id: 'a1',
  course: 'logic',
  source: 'socratic',
  item: 'logic.ded.why:s3',
  lesson: 'u02-l06',
  at: at('2027-01-05'),
  text: 'הטיעון תקף כי אם שתי ההנחות נכונות, המסקנה חייבת להיות נכונה.',
  ticked: [0, 2],
  ...over,
})

const result = (over: Partial<ReviewResult> = {}): ReviewResult => ({
  schema: 'academy-review-result',
  version: 1,
  id: 'review-2027-01-09',
  created: at('2027-01-10'),
  deep: false,
  report: [{ course: 'logic', lines: ['השבוע למדת יומיים, והנימוק על תקפות התחזק.'] }],
  feedback: [{ answer: 'a1', course: 'logic', item: 'logic.ded.why:s3', lesson: 'u02-l06', prompt: 'למה הטיעון תקף?', verdict: 'partial', text: 'הכיוון נכון.' }],
  packs: [],
  ...over,
})

test('answers: only checked answers of the last 120 days are sent, oldest first, with nothing added', () => {
  assert.ok(checkAnswer(answer()))
  for (const bad of [answer({ text: '   ' }), answer({ source: 'other' as 'socratic' }), answer({ ticked: [12] }), { ...answer(), extra: 1 }])
    assert.equal(checkAnswer(bad), false)
  const f = answersFile('dev1', [answer({ id: 'new', at: at('2027-01-06') }), answer({ id: 'old', at: at('2026-08-01') }), answer({ id: 'a1' }), { junk: true }], at('2027-01-10'))
  assert.deepEqual(f.answers.map((a) => a.id), ['a1', 'new'])
  assert.deepEqual(Object.keys(f), ['schema', 'version', 'device', 'answers'])
})

test("memory: only this installation's own events are sent, and they hold no text", async () => {
  const l = await learner()
  await l.week1()
  const events = await l.all()
  const mine = memoryFile('phone', events, at('2027-01-10'))
  assert.ok(mine.events.length > 0)
  assert.ok(mine.events.every((e) => e.device === 'phone'))
  assert.ok(memoryFile('laptop', events, at('2027-01-10')).events.length < events.length)
  assert.ok(!JSON.stringify(mine).match(/[\u0590-\u05FF]/), 'no Hebrew text in the memory')
})

test('result: the app takes in only a result it knows exactly', () => {
  const now = at('2027-01-10', 9)
  assert.equal(checkResult(result(), now).ok, true)
  const bad: [string, unknown][] = [
    ['unknown field', { ...result(), extra: 1 }],
    ['five lines', result({ report: [{ course: 'logic', lines: ['1', '2', '3', '4', '5'] }] })],
    ['bad verdict', result({ feedback: [{ ...result().feedback[0], verdict: 'great' as 'good' }] })],
    ['the same answer twice', result({ feedback: [result().feedback[0], result().feedback[0]] })],
    ['future', result({ created: at('2027-01-20') })],
    ['feedback with a field', result({ feedback: [{ ...result().feedback[0], score: 3 } as never] })],
    ['four packs', result({ packs: [{}, {}, {}, {}] })],
    ['not a result', { schema: 'academy-pack' }],
  ]
  for (const [why, r] of bad) assert.equal(checkResult(r, now).ok, false, why)
})

test('inbox: a result is taken in once; an older one never replaces a newer one; reading clears the notice', () => {
  const now = at('2027-01-10', 9)
  let { inbox, fresh } = takeIn(emptyInbox(), result(), now)
  assert.equal(fresh, true)
  assert.equal(unread(inbox), 2)
  assert.equal(takeIn(inbox, result(), now).fresh, false, 'the same file again changes nothing')
  const older = takeIn(inbox, result({ id: 'review-2027-01-02', created: at('2027-01-03') }), now)
  assert.equal(older.fresh, false)
  assert.equal(older.inbox.latest?.id, 'review-2027-01-09')
  inbox = markRead(inbox)
  assert.equal(unread(inbox), 0)
  const next = takeIn(inbox, result({ id: 'review-2027-01-16', created: at('2027-01-17'), feedback: [] }), now)
  assert.equal(next.fresh, true)
  assert.equal(next.inbox.feedback.a1.read, true, 'earlier feedback stays, and stays read')
})

test('recent results: two weeks unopened both reach the phone, and one seen before is not taken in again', () => {
  const now = at('2027-01-24', 9)
  const w1 = result()
  const w2 = result({ id: 'review-2027-01-16', created: at('2027-01-17'), feedback: [{ ...result().feedback[0], answer: 'a2' }] })
  const file = JSON.parse(JSON.stringify(recentFile([w2, w1])))
  const read = readRecent({ ...file, results: [...file.results, { schema: 'x' }] }, now)
  assert.equal(read?.bad, 1, 'a damaged result is left out, the rest are kept')
  let inbox = emptyInbox()
  for (const r of read!.results) inbox = takeIn(inbox, r, now).inbox
  assert.deepEqual(Object.keys(inbox.feedback).sort(), ['a1', 'a2'])
  assert.equal(inbox.latest?.id, 'review-2027-01-16')
  for (const r of read!.results) assert.equal(takeIn(inbox, r, now).fresh, false)
  const many = Array.from({ length: MAX_RECENT + 2 }, (_, i) => result({ id: `r${i}`, created: new Date(Date.UTC(2027, 0, 1 + i)).toISOString() }))
  assert.deepEqual(recentFile(many).results.map((r) => r.id), many.slice(2).map((r) => r.id))
  assert.equal(readRecent({ schema: 'academy-review-result' }, now), null)
})

test('next feedback: the unread ones in list order, from the open one down and then from the top', () => {
  const entry = (answer: string, day: number, read = false) =>
    ({ answer, course: 'logic', item: 'i', verdict: 'good', prompt: 'p', text: 't', result: 'r', received: at(`2027-01-0${day}`), read }) as ReviewInbox['feedback'][string]
  const latest = { id: 'review-1', created: at('2027-01-05'), deep: false, report: [], read: false }
  let inbox: ReviewInbox = { results: [], latest, feedback: { a: entry('a', 4), b: entry('b', 3, true), c: entry('c', 2), d: entry('d', 1) }, explain: {} }
  const seen: string[] = []
  for (let id: string | null = 'c'; id; id = nextUnread(inbox, id)) {
    seen.push(id)
    inbox = markOne(inbox, id)
  }
  assert.deepEqual(seen, ['c', 'd', 'report', 'a'])
  assert.equal(unread(inbox), 0)
  assert.equal(nextUnread({ ...emptyInbox(), feedback: { a: entry('a', 1) } }, 'a'), null, 'the open one is never next')
})

/** A fake of the repository's file API: files with a sha, a conditional write, and switches to misbehave. */
function fakeRepo() {
  const files = new Map<string, { sha: string; text: string }>()
  let n = 0
  let deny = false
  let raceOnce = false
  let puts = 0
  const fetch = async (url: string, init?: RequestInit) => {
    const path = url.replace('fake://repo/', '')
    if (deny) return new Response('{}', { status: 401 })
    if (!init?.method) {
      const f = files.get(path)
      return f ? new Response(JSON.stringify({ sha: f.sha, content: toBase64(f.text) })) : new Response('{}', { status: 404 })
    }
    puts++
    const body = JSON.parse(String(init.body))
    if (raceOnce) {
      raceOnce = false
      files.set(path, { sha: `x${n++}`, text: 'other' })
    }
    const there = files.get(path)
    if ((there?.sha ?? undefined) !== body.sha) return new Response('{}', { status: 409 })
    files.set(path, { sha: `s${n++}`, text: fromBase64(body.content) })
    return new Response('{}', { status: 201 })
  }
  return {
    repo: { fetch, base: 'fake://repo', key: 'k' },
    files,
    deny: () => (deny = true),
    race: () => (raceOnce = true),
    puts: () => puts,
  }
}

test('files: a write is skipped when the file already holds it, retried once after a race, and refused without access', async () => {
  const r = fakeRepo()
  assert.equal(await putFile(r.repo, 'review/inbox/d/answers.json', 'one', 'm'), 'sent')
  assert.equal(await putFile(r.repo, 'review/inbox/d/answers.json', 'one', 'm'), 'same')
  assert.equal(r.puts(), 1)
  r.race()
  assert.equal(await putFile(r.repo, 'review/inbox/d/answers.json', 'two', 'm'), 'sent')
  assert.equal(r.files.get('review/inbox/d/answers.json')?.text, 'two')
  assert.equal(await readFile(r.repo, 'review/outbox/latest.json'), null)
  r.deny()
  assert.equal(await putFile(r.repo, 'x.json', 'y', 'm'), 'denied')
  await assert.rejects(readFile(r.repo, 'x.json'), /denied/)
})

// ---------- the weekly run, end to end ----------

async function learner() {
  const mem = memoryStore()
  let now = ''
  let device = 'phone'
  let session = 's1'
  const rec = recorder({
    enabled: () => true,
    restoring: () => false,
    device: () => device,
    session: () => session,
    epoch: () => '',
    target: (c, item) => (c === 'logic' ? targetIn(PLAN, item) : null),
    store: () => mem.store,
    now: () => now,
  })
  const tick = () => (now = new Date(Date.parse(now) + 60_000).toISOString())
  const practice = async (item: string, tries: boolean[]) => {
    for (const [i, right] of tries.entries()) {
      tick()
      const attempt = await rec.offer({ course: 'logic', item, mode: 'practice', queue: null })
      tick()
      await rec.answer({ task: { course: 'logic', item, mode: 'practice', queue: null }, attempt, correct: right, assistance: i ? 'hint' : 'none' })
    }
  }
  return {
    all: () => mem.store.all(),
    async week1() {
      now = at('2027-01-04')
      await practice(PLAN.sources[0].question, [false, true])
      now = at('2027-01-06')
      session = 's2'
      device = 'laptop'
      await practice(PLAN.sources[0].question, [true])
      device = 'phone'
    },
  }
}

function run(cmd: string, repo: string, date: string) {
  const r = spawnSync(process.execPath, [RUN, cmd, repo, date], { encoding: 'utf8' })
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` }
}
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const write = (p: string, v: unknown) => {
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, JSON.stringify(v, null, 1))
}

test('weekly run: a week of learning, a quiet week and a long break, with feedback taken in once', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-h-'))
  const l = await learner()
  await l.week1()
  const events = await l.all()
  for (const d of ['phone', 'laptop']) write(join(repo, 'review/inbox', d, 'memory.json'), memoryFile(d, events, at('2027-01-09')))
  write(join(repo, 'review/inbox/phone/answers.json'), answersFile('phone', [answer()], at('2027-01-09')))
  write(join(repo, 'progress/progress.json'), { schemaVersion: 2, courses: { logic: { active: { lessonId: 'u02-l07', step: 2 }, completed: ['u01-l04', 'u02-l06'] } } })
  // English only in the answer log: the memory never saw it, the activity still counts.
  write(join(repo, 'logs/academy-log-2027-01-05T10-00-00-000Z.json'), { exported: at('2027-01-05'), entries: [{ t: at('2027-01-05'), course: 'english-2', lesson: 'x', kind: 'practice', q: 'q', answer: 'a', correct: true }] })

  // Sunday 10 January: the week of 3-9 January.
  let r = run('prepare', repo, '2027-01-10')
  assert.ok(r.ok, r.out)
  const dir = join(repo, 'review/runs/2027-01-09')
  const status = read(join(dir, 'status.json'))
  assert.equal(status.courses.logic.state, 'active')
  assert.equal(status.courses['english-2'].state, 'active', 'activity from the answer log')
  const pending = read(join(dir, 'answers.json'))
  assert.equal(pending.length, 1)
  assert.equal(pending[0].context.found, true)
  assert.ok(pending[0].context.model && pending[0].context.rubric.length >= 2)
  assert.ok(existsSync(join(dir, 'review.md')))

  // A draft that names an answer not waiting is refused, and nothing is written.
  write(join(dir, 'result.draft.json'), { report: [], feedback: [{ answer: 'nope', verdict: 'good', text: 'x' }] })
  assert.equal(run('finish', repo, '2027-01-10').ok, false)
  assert.equal(existsSync(join(repo, 'review/outbox/latest.json')), false)

  const sample = fileURLToPath(new URL('./fixtures/pack-logic-sample.draft.json', import.meta.url))
  const packs = [read(sample)]
  // The ideas the feedback may name come with the answer, and an answer that missed something names them.
  const ideas: string[] = read(join(dir, 'answers.json')).find((a: { id: string }) => a.id === 'a1').context.skills
  assert.ok(ideas.length > 2)
  const draft = (skills?: string[]) =>
    write(join(dir, 'result.draft.json'), {
      report: [{ course: 'logic', lines: ['השבוע למדת יומיים בלוגיקה.'] }],
      feedback: [{ answer: 'a1', verdict: 'partial', text: 'הכיוון נכון. חסר לומר שהתקפות תלויה במבנה בלבד.', ...(skills ? { skills } : {}) }],
      packs,
    })
  draft()
  assert.equal(run('finish', repo, '2027-01-10').ok, false, 'the ideas are missing')
  draft(['רעיון שאין בקורס'])
  assert.equal(run('finish', repo, '2027-01-10').ok, false, 'an idea that is not in the course')
  draft([ideas[0]])
  r = run('finish', repo, '2027-01-10')
  assert.ok(r.ok, r.out)
  const latest = read(join(repo, 'review/outbox/latest.json'))
  const c = checkResult(latest, new Date().toISOString())
  assert.ok(c.ok)
  assert.equal(latest.feedback[0].lesson, 'u02-l06')
  assert.deepEqual(latest.feedback[0].skills, [ideas[0]])
  assert.ok(latest.feedback[0].prompt.length > 10, 'the question travels with the feedback')
  assert.equal(latest.packs.length, packs.length)
  assert.match(latest.packs[0].checked, /^[0-9a-f]{16}$/)
  assert.deepEqual(read(join(repo, 'review/feedback-given.json')), ['a1'])

  // The app reads the last results together, so a week in which it was not opened loses nothing.
  const recent = readRecent(read(join(repo, 'review/outbox/recent.json')), new Date().toISOString())
  assert.deepEqual(recent?.results.map((x) => x.id), ['review-2027-01-09'])

  // Sunday 17 January: nothing learned that week. The answer already reviewed is not asked about again.
  r = run('prepare', repo, '2027-01-17')
  assert.ok(r.ok, r.out)
  const quiet = read(join(repo, 'review/runs/2027-01-16/status.json'))
  assert.equal(quiet.courses.logic.state, 'idle-week')
  assert.match(quiet.courses.logic.line, /שיעור 7/)
  assert.doesNotMatch(quiet.courses.logic.line, /למה|חבל|צריך/)
  assert.equal(read(join(repo, 'review/runs/2027-01-16/answers.json')).length, 0)

  // Sunday 31 January: three weeks away. A short way back, starting with the last lessons learned.
  r = run('prepare', repo, '2027-01-31')
  assert.ok(r.ok, r.out)
  const away = read(join(repo, 'review/runs/2027-01-30/status.json'))
  assert.equal(away.courses.logic.state, 'idle-long')
  assert.match(away.courses.logic.line, /חזרה קצרה על שיעורים 4 ו-6/)
  assert.match(away.courses.logic.line, /לשיעור 7\./)
  // Every 4th review is the deep one: 9, 16, 30 January are three digests (23 January was never run).
  assert.equal(read(join(repo, 'review/runs/2027-01-30/review.json')).deep, false)
})

test('weekly run: the same week run twice gives the same digest and review', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-h2-'))
  const l = await learner()
  await l.week1()
  write(join(repo, 'review/inbox/phone/memory.json'), memoryFile('phone', await l.all(), at('2027-01-09')))
  run('prepare', repo, '2027-01-10')
  const a = readFileSync(join(repo, 'review/digests/digest-2027-01-09.json'), 'utf8') + readFileSync(join(repo, 'review/runs/2027-01-09/review.json'), 'utf8')
  run('prepare', repo, '2027-01-10')
  const b = readFileSync(join(repo, 'review/digests/digest-2027-01-09.json'), 'utf8') + readFileSync(join(repo, 'review/runs/2027-01-09/review.json'), 'utf8')
  assert.equal(a, b)
  // A damaged inbox file is left out and the week is marked partial, without stopping the run.
  writeFileSync(join(repo, 'review/inbox/phone/memory.json'), '{"schema":1,"events":[{"bad":true}]}')
  const r = spawnSync(process.execPath, [RUN, 'prepare', repo, '2027-01-10'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(read(join(repo, 'review/runs/2027-01-09/status.json')).partial, true)
})

test('weekly run: a summary from memory waits for feedback, read against the key points of its lesson', () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-recall-'))
  const dir = join(repo, 'review/inbox/phone')
  mkdirSync(dir, { recursive: true })
  const own = answer({ id: 'sum1', source: 'summary', item: recallItem('u02-l06'), ticked: null })
  const strange = answer({ id: 'sum2', source: 'summary', item: recallItem('u02-l07'), ticked: null })
  assert.ok(checkAnswer(own))
  writeFileSync(join(dir, 'answers.json'), JSON.stringify(answersFile('phone', [own, strange], at('2027-01-09'))))
  const r = spawnSync(process.execPath, [RUN, 'prepare', repo, '2027-01-10'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const pending = JSON.parse(readFileSync(join(repo, 'review/runs/2027-01-09/answers.json'), 'utf8')) as { id: string; context: { found: boolean; prompt: string; model: string } }[]
  const of = (id: string) => pending.find((a) => a.id === id)!.context
  assert.equal(of('sum1').found, true)
  assert.ok(of('sum1').prompt.startsWith(RECALL_PROMPT))
  const lesson = LOGIC.lessons.find((l: { id: string }) => l.id === 'u02-l06')
  for (const point of lesson.summary) assert.ok(of('sum1').model.includes(point))
  assert.equal(of('sum2').found, false, 'an item that names another lesson')
})

test('weekly run: a written exam answer is read with its case and its lines, and the lines found come back', () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-exam-'))
  const dir = join(repo, 'review/inbox/phone')
  mkdirSync(dir, { recursive: true })
  const q = LOGIC.exams[0].sittings[0].parts.flatMap((p: { questions: { type: string }[] }) => p.questions).find((x: { type: string }) => x.type === 'writing')
  const own = answer({ id: 'ex1', source: 'exam', item: q.id, lesson: null, ticked: null })
  assert.ok(checkAnswer(own))
  writeFileSync(join(dir, 'answers.json'), JSON.stringify(answersFile('phone', [own], at('2027-01-09'))))
  const go = (cmd: string) => spawnSync(process.execPath, [RUN, cmd, repo, '2027-01-10'], { encoding: 'utf8' })
  const first = go('prepare')
  assert.equal(first.status, 0, first.stdout + first.stderr)
  const runDir = join(repo, 'review/runs/2027-01-09')
  const [a] = JSON.parse(readFileSync(join(runDir, 'answers.json'), 'utf8'))
  assert.equal(a.context.found, true)
  assert.deepEqual(a.context.rubric, q.criteria)
  assert.ok(a.context.prompt.length > 100 && a.context.prompt.length <= 1500 && a.context.model.length > 100)
  const draft = (met?: number[]) =>
    writeFileSync(join(runDir, 'result.draft.json'), JSON.stringify({ report: [], feedback: [{ answer: 'ex1', verdict: 'partial', text: 'הכיוון נכון.', skills: [], ...(met ? { met } : {}) }], packs: [] }))
  draft()
  assert.notEqual(go('finish').status, 0, 'an exam answer needs its lines')
  draft([9])
  assert.notEqual(go('finish').status, 0, 'a line that does not exist')
  draft([2, 0])
  const done = go('finish')
  assert.equal(done.status, 0, done.stdout + done.stderr)
  const out = JSON.parse(readFileSync(join(repo, 'review/outbox/latest.json'), 'utf8')) as ReviewResult
  assert.deepEqual(out.feedback[0].met, [0, 2])
  assert.equal(checkResult(out, new Date().toISOString()).ok, true)
})
