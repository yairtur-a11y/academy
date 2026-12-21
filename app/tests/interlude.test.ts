// Package ד: interludes between the worked example and the practice. The rules (interlude-core.ts), the
// content check (scripts/interludes.mjs) and the review session without repeats (review-select.ts), on the
// real built courses, with answers recorded by the real recorder of package ג2 into the in-memory store.
// Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileInterludes } from '../scripts/interludes.mjs'
import { dayOf, decide, evidence, offerIn, spacedChoice, targetIn, typedRight, type InterludePlan } from '../src/interlude-core.ts'
import { memoryStore } from '../src/memory-db.ts'
import { recorder } from '../src/memory-record.ts'
import { assignShows } from '../src/review-select.ts'

const built = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
const EN: InterludePlan = built('english-2').interludes
const LOGIC: InterludePlan = built('logic').interludes

// ---------- a learner on one device, with a clock ----------

function learner(plan: InterludePlan, course: string) {
  const mem = memoryStore()
  let now = '2027-01-01T08:00:00.000Z'
  let session = 's1'
  const rec = recorder({
    enabled: () => true,
    restoring: () => false,
    device: () => 'phone',
    session: () => session,
    epoch: () => '',
    target: (c, item) => (c === course ? targetIn(plan, item) : null),
    store: () => mem.store,
    now: () => now,
  })
  const tick = () => (now = new Date(Date.parse(now) + 60_000).toISOString())
  return {
    mem,
    rec,
    /** A day of the trial (1 = 1 January 2027), at a time in the morning, in a new session. */
    day(n: number, s = `s${n}`) {
      now = new Date(Date.UTC(2027, 0, n, 8)).toISOString()
      session = s
    },
    get now() {
      return now
    },
    get session() {
      return session
    },
    /** A practice question as Lesson.tsx records it: each try an attempt; the try after feedback is 'hint'. */
    async practice(item: string, tries: boolean[]) {
      for (const [i, right] of tries.entries()) {
        tick()
        const attempt = await rec.offer({ course, item, mode: 'practice', queue: null })
        tick()
        await rec.answer({ task: { course, item, mode: 'practice', queue: null }, attempt, correct: right, assistance: i ? 'hint' : 'none' })
      }
    },
    async review(item: string, key: string, right: boolean) {
      tick()
      const attempt = await rec.offer({ course, item, mode: 'review', queue: key })
      tick()
      await rec.answer({ task: { course, item, mode: 'review', queue: key }, attempt, correct: right, assistance: 'none' })
    },
    /** What the app does at the point: decide and record the offer in one transaction. */
    async atPoint(opts: { started?: boolean; covered?: boolean } = {}) {
      const ev = evidence(await mem.store.all(course), plan, { course, resetAt: '', ready: true })
      let out: ReturnType<typeof offerIn> | null = null
      await mem.store.change({ where: (e) => e.kind !== 'erase' && e.mode === 'interlude' }, (found) => {
        out = offerIn(found, { plan, course, evidence: ev, session, now, started: !!opts.started, covered: !!opts.covered, device: 'phone', epoch: '' })
        return { add: out.add }
      })
      return out!
    },
    async answerInterlude(attempt: string, item: string, right: boolean | null, helped = false) {
      tick()
      if (helped) await rec.mark(attempt, 'help')
      await rec.answer({ task: { course, item, mode: 'interlude', queue: null }, attempt, correct: right, assistance: helped ? 'hint' : 'none' })
    },
  }
}

// ---------- the trial table (PACKAGE_D_TRIAL.md): days 1 and 10, the point on day 12 ----------

test('trial: two right answers on their own, days 1 and 10: no interlude; spaced choice, reasoning not assessed', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [true])
  l.day(10)
  await l.practice('u02-l07-q6', [true])
  l.day(12)
  const r = await l.atPoint()
  assert.equal(r.decision.kind, 'none')
  assert.equal((r.decision as { spaced?: boolean }).spaced, true)
  assert.equal(r.add.length, 0, 'nothing is shown, so nothing is counted')
})

test('trial: the second answer right only after feedback: a new typed case without help, for its own family', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [true])
  l.day(10)
  await l.practice('u02-l07-q6', [false, true])
  l.day(12)
  const r = await l.atPoint()
  assert.deepEqual([r.decision.kind, (r.decision as { item: string }).item], ['offer', 'en.head.books'])
  const offer = r.add[0] as { mode: string; target: string; version: number; family: string }
  assert.deepEqual([offer.mode, offer.target, offer.version, offer.family], ['interlude', 'en.head', 1, 'relative-clause'])
  const item = EN.items.find((x) => x.id === 'en.head.books')!
  assert.equal(item.hint, undefined, 'a retry shows no help')
})

test('trial: two wrong answers: the teaching item, with its optional hint', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [true])
  l.day(10)
  await l.practice('u02-l07-q6', [false, false])
  l.day(12)
  const r = await l.atPoint()
  assert.deepEqual([r.decision.kind, (r.decision as { item: string }).item], ['offer', 'en.head.box'])
})

test('trial: no evidence, or the lesson practises the target anyway: the lesson goes on', async () => {
  const l = learner(EN, 'english-2')
  l.day(12)
  assert.equal((await l.atPoint()).decision.kind, 'none')
  l.day(1)
  await l.practice('u02-l05-q5', [false, false])
  l.day(12)
  assert.equal((await l.atPoint({ covered: true })).decision.kind, 'none')
})

test('a correction after feedback waits for a later session; the same day in a new session is fine', async () => {
  const l = learner(EN, 'english-2')
  l.day(5, 'morning')
  await l.practice('u02-l05-q5', [false, true])
  assert.equal((await l.atPoint()).decision.kind, 'none', 'same session, same day')
  l.day(5, 'evening')
  const r = await l.atPoint()
  assert.deepEqual([r.decision.kind, (r.decision as { item: string }).item], ['offer', 'en.head.color'])
})

test('one wrong answer alone, or a right answer that came after a wrong one in another task, is not acted on', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [false])
  l.day(3)
  assert.equal((await l.atPoint()).decision.kind, 'none')
  await l.review('u02-l07-q6', 'u02-l05-q5', true)
  l.day(4)
  assert.equal((await l.atPoint()).decision.kind, 'none', 'right on its own: the review comes back to it')
})

test('two wrong answers in review, in different sessions, are two wrong answers: teach', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.review('u02-l05-q5', 'u02-l05-q5', false)
  l.day(2)
  await l.review('u02-l07-q6', 'u02-l05-q5', false)
  l.day(3)
  assert.equal((await l.atPoint()).decision.kind, 'offer')
})

// ---------- what an interlude shown means for the next ones ----------

test('shown and not finished: the same interlude comes back with the same attempt, and is counted once', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [false, false])
  l.day(2)
  const first = await l.atPoint()
  assert.equal(first.decision.kind, 'offer')
  const again = await l.atPoint()
  assert.deepEqual([again.decision.kind, again.attempt, again.add.length], ['resume', first.attempt, 0])
  // Even if the learner has started the practice meanwhile (a reload, a second tab), it is the same one.
  assert.equal((await l.atPoint({ started: true })).decision.kind, 'resume')
})

test('finished today: nothing more for this target today; a new day may bring the next step', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [false, true])
  l.day(2)
  const r = await l.atPoint()
  assert.equal((r.decision as { item: string }).item, 'en.head.color')
  await l.answerInterlude(r.attempt!, 'en.head.color', false)
  assert.equal((await l.atPoint()).decision.kind, 'none', 'one per target per day')
  l.day(3)
  const next = await l.atPoint()
  assert.deepEqual([next.decision.kind, (next.decision as { item: string }).item], ['offer', 'en.head.box'], 'the new case was wrong: teach')
  await l.answerInterlude(next.attempt!, 'en.head.box', true, true)
  l.day(4)
  assert.equal((await l.atPoint()).decision.kind, 'none', 'after teaching, nothing loops')
})

test('an interlude already answered is never offered again; a skipped one may be, on another day', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [false, false])
  l.day(2)
  const r = await l.atPoint()
  await l.rec.mark(r.attempt!, 'skip')
  assert.equal((await l.atPoint()).decision.kind, 'none', 'skipped today: the lesson goes on')
  l.day(3)
  const again = await l.atPoint()
  assert.equal((again.decision as { item: string }).item, 'en.head.box')
  await l.answerInterlude(again.attempt!, 'en.head.box', true)
  l.day(4)
  await l.practice('u02-l07-q6', [false, false])
  assert.equal((await l.atPoint()).decision.kind, 'none', 'no teaching item left')
})

test('the practice started already: no new interlude', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [false, false])
  l.day(2)
  assert.equal((await l.atPoint({ started: true })).decision.kind, 'none')
})

test('daily limits on this device: one per course, two in all, shown ones only', () => {
  const ev = { paused: false, list: [] }
  const now = '2027-03-10T10:00:00.000Z'
  const today = dayOf(now)
  const base = { plan: EN, course: 'english-2', evidence: ev, session: 's', now, started: false, covered: false }
  const o = (course: string, attempt: string, day = today) => ({ course, target: 'x', item: 'i', attempt, ended: true, day })
  assert.match((decide({ ...base, offers: [o('english-2', 'a')] }) as { why: string }).why, /course had its interlude/)
  assert.match((decide({ ...base, course: 'mergers', offers: [o('english-2', 'a'), o('logic', 'b')] }) as { why: string }).why, /two interludes/)
  assert.match((decide({ ...base, offers: [o('english-2', 'a', today - 1), o('logic', 'b', today - 1)] }) as { why: string }).why, /no evidence/)
})

test('two tabs at the point at once: the transaction records one offer, the other tab resumes it', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [false, false])
  l.day(2)
  const [a, b] = await Promise.all([l.atPoint(), l.atPoint()])
  assert.deepEqual([a.decision.kind, b.decision.kind].sort(), ['offer', 'resume'])
  assert.equal(a.attempt, b.attempt)
  const offers = (await l.mem.store.all()).filter((e) => e.kind === 'offer' && e.mode === 'interlude')
  assert.equal(offers.length, 1)
})

test('a course paused after a restore, a reset, or a new target version: nothing counts', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  await l.practice('u02-l05-q5', [false, false])
  const events = await l.mem.store.all('english-2')
  assert.equal(evidence(events, EN, { course: 'english-2', resetAt: '', ready: false }).paused, true)
  assert.equal(evidence(events, EN, { course: 'english-2', resetAt: '2027-01-01T09:00:00.000Z', ready: true }).list.length, 0)
  const v2 = { ...EN, target: { ...EN.target, version: 2 } }
  assert.equal(evidence(events, v2, { course: 'english-2', resetAt: '', ready: true }).list.length, 0)
})

test('an answer without a target (recorded before the mapping, or another course) is never evidence', async () => {
  const l = learner(EN, 'logic')
  l.day(1)
  await l.practice('u02-l05-q5', [false, false])
  assert.equal(evidence(await l.mem.store.all(), EN, { course: 'english-2', resetAt: '', ready: true }).list.length, 0)
})

test('a conflict (two endings on one attempt, from two tabs) scores nothing', async () => {
  const l = learner(EN, 'english-2')
  l.day(1)
  const attempt = await l.rec.offer({ course: 'english-2', item: 'u02-l05-q5', mode: 'practice', queue: null })
  const task = { course: 'english-2', item: 'u02-l05-q5', mode: 'practice' as const, queue: null }
  await l.rec.answer({ task, attempt, correct: false, assistance: 'none' })
  await l.rec.answer({ task, attempt, correct: false, assistance: 'none' })
  assert.equal(evidence(await l.mem.store.all(), EN, { course: 'english-2', resetAt: '', ready: true }).list.length, 0)
})

test('logic: two wrong answers: the open teaching item; a guided success: nothing yet', async () => {
  const wrong = learner(LOGIC, 'logic')
  wrong.day(1)
  await wrong.practice('u01-l04-q1', [false, false])
  wrong.day(8)
  const r = await wrong.atPoint()
  assert.deepEqual([r.decision.kind, (r.decision as { item: string }).item], ['offer', 'logic.sample.form'])
  // The open answer is compared by the learner alone: unscored, never independent success.
  await wrong.answerInterlude(r.attempt!, 'logic.sample.form', null)
  const ev = evidence(await wrong.mem.store.all(), LOGIC, { course: 'logic', resetAt: '', ready: true })
  assert.equal(ev.list.at(-1)!.state, 'unscored')
  const guided = learner(LOGIC, 'logic')
  guided.day(1)
  await guided.practice('u01-l04-q1', [false, true])
  guided.day(8)
  assert.equal((await guided.atPoint()).decision.kind, 'none')
})

// ---------- spacing, days and typed answers ----------

test('spaced choice: not on the same day, not across a wrong answer, not from a day with a mistake', async () => {
  const same = learner(EN, 'english-2')
  same.day(1)
  await same.practice('u02-l05-q5', [true])
  await same.practice('u02-l07-q6', [true])
  assert.equal(spacedChoice(evidence(await same.mem.store.all(), EN, { course: 'english-2', resetAt: '', ready: true }).list, EN), false)
  const broken = learner(EN, 'english-2')
  broken.day(1)
  await broken.practice('u02-l05-q5', [true])
  broken.day(5)
  await broken.review('u02-l05-q5', 'u02-l05-q5', false)
  broken.day(10)
  await broken.practice('u02-l07-q6', [true])
  assert.equal(spacedChoice(evidence(await broken.mem.store.all(), EN, { course: 'english-2', resetAt: '', ready: true }).list, EN), false)
  const dirty = learner(EN, 'english-2')
  dirty.day(1)
  await dirty.review('u02-l07-q6', 'u02-l07-q6', false)
  await dirty.practice('u02-l05-q5', [true])
  dirty.day(10)
  await dirty.practice('u02-l07-q6', [true])
  assert.equal(spacedChoice(evidence(await dirty.mem.store.all(), EN, { course: 'english-2', resetAt: '', ready: true }).list, EN), false)
})

test('the day is the calendar day in Jerusalem: across midnight, daylight saving and a new year', () => {
  assert.equal(dayOf('2026-12-31T21:59:59.000Z') + 1, dayOf('2026-12-31T22:00:00.000Z'), 'midnight in winter is 22:00 UTC')
  assert.equal(dayOf('2027-07-01T20:59:59.000Z') + 1, dayOf('2027-07-01T21:00:00.000Z'), 'midnight in summer is 21:00 UTC')
  assert.equal(dayOf('2027-03-26T12:00:00.000Z') + 1, dayOf('2027-03-27T12:00:00.000Z'), 'one day across the spring change')
  assert.equal(dayOf('2026-10-25T12:00:00.000Z') + 1, dayOf('2026-10-26T12:00:00.000Z'), 'one day across the autumn change')
  assert.equal(dayOf('2027-01-01T00:30:00.000Z') - dayOf('2026-12-30T23:30:00.000Z'), 1)
})

test('typed answers: case, spaces and a final full stop do not matter; anything else does', () => {
  assert.ok(typedRight(['is'], ' Is. '))
  assert.ok(typedRight(['are'], 'ARE'))
  assert.ok(!typedRight(['is'], 'are'))
  assert.ok(!typedRight(['is'], 'is not'))
  assert.ok(!typedRight(['are'], "'re"))
})

// ---------- the content check (scripts/interludes.mjs) ----------

const enCourse = built('english-2')
const plan = (over: Record<string, unknown> = {}) =>
  '```academy-interludes\n' + JSON.stringify({ point: EN.point, target: EN.target, sources: EN.sources.map(({ question, family }) => ({ question, family })), items: EN.items, ...over }) + '\n```'
const item = (over: Record<string, unknown>) => [{ ...EN.items[0], ...over }]

test('the real courses compile; a course without the file is unchanged', () => {
  for (const id of ['english-2', 'logic']) {
    const raw = readFileSync(new URL(`../../courses/${id}/interludes.md`, import.meta.url), 'utf8')
    const c = built(id)
    assert.deepEqual(compileInterludes(c, raw).interludes, c.interludes)
  }
  assert.equal(compileInterludes(enCourse, undefined), enCourse)
})

test('the content check refuses what the rules do not allow', () => {
  const bad: [Record<string, unknown>, RegExp][] = [
    [{ point: { lesson: 'u02-l09', at: 'example-practice' } }, /never a quiz|needs a worked example/],
    [{ point: { lesson: 'u02-l08', at: 'opening' } }, /example-practice/],
    [{ sources: [{ question: 'u02-l08-q1', family: 'x' }] }, /before the point/],
    [{ sources: [{ question: 'u02-l05-q2', family: 'x' }] }, /only a choice question/],
    [{ items: item({ hint: 'רמז' }) }, /no hint/],
    [{ items: item({ id: 'other.thing' }) }, /must start with the target/],
    [{ items: item({ extra: 1 }) }, /unexpected field/],
    [{ items: item({ answer: { kind: 'open', model: 'x', rubric: ['one'] } }) }, /2 to 5/],
    [{ items: item({ answer: { kind: 'typed', accept: [] } }) }, /non-empty/],
    [{ items: item({ followUp: { question: 'q', answer: 'a', accept: ['are'] } }) }, /needs a prompt/],
    [{ items: item({ prompt: 'The schedule of payments in both loan agreements ___ on page 4.' }) }, /repeats question u02-l05-q5/],
  ]
  for (const [over, why] of bad) assert.throws(() => compileInterludes(enCourse, plan(over)), why, JSON.stringify(over))
  assert.throws(() => compileInterludes(enCourse, 'no block'), /at least one academy-interludes block/)
})

test('an interlude never repeats the text of a quiz question', () => {
  const quiz = enCourse.lessons.find((l: { mode: string }) => l.mode === 'check')
  const q = quiz.questions[0]
  const text = q.prompt.map((b: { text?: string }) => b.text ?? '').join(' ')
  assert.throws(() => compileInterludes(enCourse, plan({ items: item({ explanation: `ראו: ${text}` }) })), /kept for checking/)
})

// ---------- review: no question twice in one session (Codex's finding, PACKAGE_D_HANDOFF.md) ----------

test('review: two due items that would both show one parallel question each show their own', () => {
  // Codex's case in english-2: q5 (reviewed once) would show q6 as its parallel question, and q6 is due too.
  const shows = assignShows([
    { key: 'u02-l05-q5', versions: ['u02-l05-q5', 'u02-l07-q6'], n: 1 },
    { key: 'u02-l07-q6', versions: ['u02-l07-q6', 'u02-l05-q5'], n: 0 },
  ])
  assert.deepEqual([...shows], [['u02-l05-q5', 'u02-l05-q5'], ['u02-l07-q6', 'u02-l07-q6']])
})

test('review: a chain of clashes is undone step by step; turns without a clash keep their parallel question', () => {
  const shows = assignShows([
    { key: 'a', versions: ['a', 'x'], n: 1 },
    { key: 'b', versions: ['b', 'x'], n: 1 },
    { key: 'c', versions: ['c', 'a'], n: 1 },
    { key: 'd', versions: ['d', 'y'], n: 1 },
    { key: 'e', versions: [], n: 0 },
  ])
  assert.deepEqual(Object.fromEntries(shows), { a: 'a', b: 'b', c: 'c', d: 'y', e: null })
  const values = [...shows.values()].filter(Boolean)
  assert.equal(new Set(values).size, values.length)
})

test('review: an item whose only question was shown already in the session waits, with no change', () => {
  const shows = assignShows([{ key: 'a', versions: ['a', 'x'], n: 0 }], new Set(['a']))
  assert.equal(shows.get('a'), null)
})
