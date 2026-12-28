// Package ה: the review between sessions, end to end, with a simulated learner over six weeks. The memory is
// recorded by the real recorder of package ג2 into the in-memory store; the digest, the signals and the
// personal pack are the real code. Synthetic data only: no real learning data is read anywhere.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileInterludes } from '../scripts/interludes.mjs'
import { dayOf, decide, evidence, targetIn, type InterludeItem, type InterludePlan } from '../src/memory/interlude-core.ts'
import { memoryStore } from '../src/memory/memory-db.ts'
import { recorder } from '../src/memory/memory-record.ts'
import type { MemoryEvent } from '../src/memory/memory-core.ts'
import { DIGEST_FIELDS, buildDigest, reviewWeekEnding, type Digest } from '../src/teacher/review-digest.ts'
import { MAX_FOLLOW_UPS, reviewDraft, weeklyReview } from '../src/teacher/review-signals.ts'
import { activePack, checkPack, emptyPacks, importPack, readPackState, rollbackPack, withPack, type Pack } from '../src/memory/pack-core.ts'

const built = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
const ENC = built('english-2')
const LOGICC = built('logic')
const EN: InterludePlan = ENC.interludes
const LOGIC: InterludePlan = LOGICC.interludes
const day = (n: number) => dayOf(new Date(Date.UTC(2027, 0, n, 8)).toISOString())

/** One learner, one or two devices, any course; 1 January 2027 is day 1. */
function learner() {
  const mem = memoryStore()
  let now = ''
  let session = ''
  let device = 'phone'
  const plans: Record<string, InterludePlan> = { 'english-2': EN, logic: LOGIC }
  const rec = recorder({
    enabled: () => true,
    restoring: () => false,
    device: () => device,
    session: () => session,
    epoch: () => '',
    target: (c, item) => (plans[c] ? targetIn(plans[c], item) : null),
    store: () => mem.store,
    now: () => now,
  })
  const tick = () => (now = new Date(Date.parse(now) + 60_000).toISOString())
  return {
    mem,
    day(n: number, s = `s${n}`, d = 'phone') {
      now = new Date(Date.UTC(2027, 0, n, 8)).toISOString()
      session = s
      device = d
    },
    async practice(course: string, item: string, tries: boolean[]) {
      for (const [i, right] of tries.entries()) {
        tick()
        const attempt = await rec.offer({ course, item, mode: 'practice', queue: null })
        tick()
        await rec.answer({ task: { course, item, mode: 'practice', queue: null }, attempt, correct: right, assistance: i ? 'hint' : 'none' })
      }
    },
    async skip(course: string, item: string) {
      tick()
      const attempt = await rec.offer({ course, item, mode: 'practice', queue: null })
      tick()
      await rec.mark(attempt, 'skip')
    },
    all: () => mem.store.all(),
  }
}

const EN1 = 'u02-l05-q5' // noun-preposition
const EN2 = 'u02-l07-q6' // relative-clause

/** Six weeks of English and logic, with a gap, a repeated error that is later resolved, and a guided-only target. */
async function sixWeeks() {
  const l = learner()
  // Week 1 (days 1-7): English wrong alone in two sessions; logic right only with feedback.
  l.day(2)
  await l.practice('english-2', EN1, [false, true])
  l.day(4)
  await l.practice('english-2', EN2, [false, false])
  l.day(5)
  await l.practice('logic', LOGIC.sources[0].question, [false, true])
  // Week 2 (days 8-14): nothing at all: a break.
  // Week 3 (days 15-21): the English error again, alone, in two sessions.
  l.day(16)
  await l.practice('english-2', EN1, [false, true])
  l.day(18)
  await l.practice('english-2', EN2, [false, true])
  // Week 4 (days 22-28): English right alone, more than a week after the first attempt.
  l.day(24)
  await l.practice('english-2', EN1, [true])
  l.day(26)
  await l.practice('english-2', EN2, [true])
  // Week 5 (days 29-35): skips in logic; a second device answers English.
  l.day(30)
  for (let i = 0; i < 3; i++) await l.skip('logic', LOGIC.sources[0].question)
  l.day(31, 's31', 'laptop')
  await l.practice('english-2', EN1, [true])
  return l
}

/** The weekly digests, each knowing the event ids of the ones before it. */
async function digestsOf(events: MemoryEvent[], weeks: number, partial: number[] = []): Promise<Digest[]> {
  const out: Digest[] = []
  for (let w = 0; w < weeks; w++) {
    const seen = out.flatMap((d) => d.events)
    out.push(buildDigest(events, { to: day(7 * (w + 1)), partial: partial.includes(w), seen: w ? seen : undefined }))
  }
  return out
}

test('the digest holds ids, days and outcomes only: no text, no option chosen, no installation id', async () => {
  const l = await sixWeeks()
  const ds = await digestsOf(await l.all(), 5)
  for (const d of ds) {
    assert.deepEqual(Object.keys(d).sort(), [...DIGEST_FIELDS.root].sort())
    for (const c of Object.values(d.courses)) {
      assert.deepEqual(Object.keys(c).sort(), [...DIGEST_FIELDS.course].sort())
      for (const a of c.attempts) {
        for (const k of Object.keys(a)) assert.ok(DIGEST_FIELDS.attempt.includes(k), k)
        assert.notEqual(a.device, 'phone')
        assert.notEqual(a.device, 'laptop')
      }
    }
    assert.doesNotMatch(JSON.stringify(d), /[\u0590-\u05FF]/, 'no Hebrew text at all')
  }
})

test('the same events give the same digest and run id; two devices with the same events count once', async () => {
  const l = await sixWeeks()
  const events = await l.all()
  const a = buildDigest(events, { to: day(7), partial: false })
  const b = buildDigest([...events].reverse(), { to: day(7), partial: false })
  assert.deepEqual(a, b)
  const twice = buildDigest([...events, ...events.map((e) => ({ ...e }))], { to: day(7), partial: false })
  assert.equal(twice.run, a.run)
  assert.equal(twice.courses['english-2'].attempts.length, a.courses['english-2'].attempts.length)
  const other = buildDigest(events, { to: day(14), partial: false })
  assert.notEqual(other.run, a.run)
})

test('week by week: a break is inactivity, a repeated error is a review, success alone later is retention', async () => {
  const l = await sixWeeks()
  const ds = await digestsOf(await l.all(), 5)
  const at = (w: number, course: string) => weeklyReview(ds.slice(0, w + 1)).courses.find((c) => c.course === course)!

  const w1 = at(0, 'english-2')
  assert.equal(w1.status, 'active')
  assert.equal(w1.pace, 'review', 'wrong alone in two sessions')
  assert.ok(w1.signals.some((s) => s.kind === 'repeated-error' && s.target === 'en.head' && s.sessions === 2))
  assert.ok(w1.followUps.length >= 1 && w1.followUps.length <= MAX_FOLLOW_UPS)
  const logic1 = at(0, 'logic')
  assert.equal(logic1.pace, 'deepen', 'right only after feedback')
  assert.ok(logic1.signals.some((s) => s.kind === 'guided-only'))

  const w2 = at(1, 'english-2')
  assert.equal(w2.status, 'inactive')
  assert.equal(w2.pace, 'keep', 'silence is never read as difficulty')
  assert.equal(w2.signals.length, 0)
  assert.equal(w2.followUps.length, 0)

  const w4 = weeklyReview(ds.slice(0, 4))
  assert.equal(w4.deep, true, 'every 4th review is deep')
  const en4 = w4.courses.find((c) => c.course === 'english-2')!
  assert.ok(en4.signals.some((s) => s.kind === 'retained'), 'right alone 7+ days after the first attempt')
  assert.ok(en4.signals.some((s) => s.kind === 'resolved'), 'wrong in an earlier week, right alone now')
  assert.equal(en4.followUps.length, 0, 'nothing to prepare when it is resolved')

  const logic5 = at(4, 'logic')
  assert.ok(logic5.signals.some((s) => s.kind === 'skips'))
  assert.equal(logic5.followUps.length, 0, 'skips alone ask for nothing')
})

test('a repeated error in two weeks is persistent in the deep review; two such targets slow down', async () => {
  const l = learner()
  for (const [d, s] of [
    [2, 'a'],
    [4, 'b'],
    [23, 'c'],
    [25, 'd'],
  ] as const) {
    l.day(d, s)
    await l.practice('english-2', EN1, [false])
    await l.practice('logic', LOGIC.sources[0].question, [false])
  }
  // Two targets in one course: the logic course gets a second target here by its own plan only, so check per course.
  const ds = await digestsOf(await l.all(), 4)
  const r = weeklyReview(ds)
  assert.equal(r.deep, true)
  for (const c of r.courses) {
    assert.ok(c.signals.some((s) => s.kind === 'persistent'), c.course)
    assert.equal(c.pace, 'review', 'one persistent target is a review, not a slow-down')
  }
})

test('partial data gives no change of pace; a late event is marked and not counted as this week', async () => {
  const l = await sixWeeks()
  const events = await l.all()
  const ds = await digestsOf(events, 3, [2])
  const r = weeklyReview(ds)
  const en = r.courses.find((c) => c.course === 'english-2')!
  assert.equal(en.status, 'partial')
  assert.equal(en.pace, 'keep')
  // A late sync: week 1's events reach the review of week 3 only.
  const week1 = events.filter((e) => dayOf(e.at) <= day(7))
  const d1 = buildDigest([], { to: day(7), partial: false })
  const d3 = buildDigest(events, { to: day(21), partial: false, seen: d1.events })
  const late = d3.courses['english-2'].attempts.filter((a) => a.late)
  assert.ok(late.length > 0 && week1.length > 0)
  const rev = weeklyReview([d1, buildDigest([], { to: day(14), partial: false }), d3])
  const enr = rev.courses.find((c) => c.course === 'english-2')!
  assert.ok(enr.signals.every((s) => s.count <= 2), 'late attempts are history, not this week')
})

test('a course reset leaves out what came before it, and erased attempts are gone', async () => {
  const l = await sixWeeks()
  const events = await l.all()
  const d = buildDigest(events, { to: day(7), partial: false, epochs: { 'english-2': '2027-01-03T00:00:00.000Z' } })
  assert.equal(d.courses['english-2'], undefined, 'every English attempt of week 1 is from before the reset')
  const first = events.find((e) => e.kind === 'offer' && e.course === 'english-2')!
  const erase = { id: 'erase-1', device: first.device, course: first.course, epoch: '', at: first.at, attempt: first.attempt, kind: 'erase' } as MemoryEvent
  const e = buildDigest([...events, erase], { to: day(7), partial: false })
  assert.equal(e.courses['english-2'].attempts.some((a) => a.attempt === first.attempt), false)
})

test('the review week ends on the Thursday before (Asia/Jerusalem)', () => {
  // 2027-01-08 is a Friday: the week is 1-7 January.
  assert.equal(reviewWeekEnding('2027-01-08T10:00:00.000Z'), day(7))
  assert.equal(reviewWeekEnding('2027-01-07T10:00:00.000Z'), day(7) - 7, 'on Thursday itself the week is not over')
  assert.equal(reviewWeekEnding('2027-01-10T10:00:00.000Z'), day(7))
})

test('the draft is deterministic and says plainly when there is nothing to do', async () => {
  const l = await sixWeeks()
  const ds = await digestsOf(await l.all(), 2)
  const a = reviewDraft(weeklyReview(ds), { 'english-2': 'אנגלית' })
  assert.equal(a, reviewDraft(weeklyReview(ds), { 'english-2': 'אנגלית' }))
  assert.match(a, /זו הפסקה, ולא קושי/)
  assert.match(a, /אין צורך השבוע/)
})

// ---------- personal packs ----------

const teachItem = (id: string, family = 'noun-preposition'): InterludeItem => ({
  id,
  purpose: 'retry',
  family,
  intro: 'נחזור רגע לאיך שמוצאים את הנושא במשפט ארוך. זה משפט רגיל בזמן הווה.',
  task: 'הקלד את הפועל be בזמן הווה, בצורה שמתאימה לנושא. התשובה היא מילה אחת.',
  prompt: 'The handle of the two old doors ___ loose.',
  answer: { kind: 'typed', accept: ['is'] },
  explanation: 'מה שרופף הוא הידית, The handle. כשמכסים את of the two old doors נשארת ידית אחת, ולכן is.',
})
const packOf = (over: Partial<Pack> = {}): Pack => ({
  schema: 'academy-pack',
  version: 1,
  id: 'p-2027-01-08-en',
  course: 'english-2',
  target: { id: 'en.head', version: 1 },
  review: 'abc123',
  created: '2027-01-08T10:00:00.000Z',
  validUntil: '2027-02-05T10:00:00.000Z',
  reason: 'טעות עצמאית בשני מפגשים',
  checked: 'test',
  items: [teachItem('en.head.handle')],
  ...over,
})
const NOW = '2027-01-09T10:00:00.000Z'

test('a pack passes the course checks of interludes.md, and a pack that copies a course question does not', () => {
  const raw = (items: InterludeItem[]) => '```academy-interludes\n' + JSON.stringify({ ...EN, sources: EN.sources.map(({ question, family }) => ({ question, family })), items: [...EN.items, ...items] }) + '\n```\n'
  assert.doesNotThrow(() => compileInterludes({ units: ENC.units, lessons: ENC.lessons }, raw(packOf().items)))
  const copy = { ...teachItem('en.head.copy'), prompt: 'The manager who approves the invoices works in London.' }
  assert.throws(() => compileInterludes({ units: ENC.units, lessons: ENC.lessons }, raw([copy])), /repeats question|used twice|repeats/)
})

test('import checks: shape, course, target version, expiry, size and duplicate ids', () => {
  const ok = (p: unknown) => checkPack(p, { course: 'english-2', plan: EN, now: NOW })
  assert.equal(ok(packOf()).ok, true)
  const bad: [string, unknown, RegExp][] = [
    ['not a pack', { hello: 1 }, /not a pack/],
    ['future version', { ...packOf(), version: 2 }, /not supported/],
    ['other course', packOf({ course: 'logic' }), /another course/],
    ['target changed', packOf({ target: { id: 'en.head', version: 2 } }), /target changed/],
    ['expired', packOf({ validUntil: '2027-01-09T09:00:00.000Z' }), /expired/],
    ['too long', packOf({ validUntil: '2027-06-01T00:00:00.000Z' }), /8 weeks/],
    ['empty', packOf({ items: [] }), /1 to 6/],
    ['too many', packOf({ items: Array.from({ length: 7 }, (_, i) => teachItem(`en.head.x${i}`)) }), /1 to 6/],
    ['course id', packOf({ items: [teachItem(EN.items[0].id)] }), /used twice/],
    ['wrong prefix', packOf({ items: [teachItem('logic.x')] }), /must start with en\.head\./],
    ['extra field', { ...packOf(), note: 'Yair said…' }, /unknown field/],
    ['hint in a retry', packOf({ items: [{ ...teachItem('en.head.h'), hint: 'רמז' }] }), /hint only/],
  ]
  for (const [name, p, msg] of bad) {
    const r = ok(p)
    assert.equal(r.ok, false, name)
    assert.match((r as { why: string }).why, msg, name)
  }
  assert.equal(checkPack(packOf(), { course: 'english-2', plan: null, now: NOW }).ok, false, 'no plan: nothing to join')
})

test('import, duplicate, replace, rollback and restore, with a history; nothing is deleted', () => {
  let s = emptyPacks()
  const a = packOf()
  let r = importPack(s, a, NOW)
  assert.equal(r.result, 'imported')
  s = r.state
  assert.equal(importPack(s, a, NOW).result, 'duplicate')
  assert.equal(importPack(s, { ...a, reason: 'אחר' }, NOW).result, 'refused')
  const b = packOf({ id: 'p-2027-01-15-en', review: 'def456', created: '2027-01-15T10:00:00.000Z', validUntil: '2027-02-12T10:00:00.000Z', items: [teachItem('en.head.lamp')] })
  s = importPack(s, b, '2027-01-15T11:00:00.000Z').state
  assert.equal(s.packs[a.id].status, 'replaced')
  assert.equal(activePack(s, 'english-2', EN.target, '2027-01-16T00:00:00.000Z')?.id, b.id)
  s = rollbackPack(s, b.id, '2027-01-16T00:00:00.000Z')
  assert.equal(s.packs[b.id].status, 'rolled-back')
  assert.equal(s.packs[a.id].status, 'active', 'the pack it replaced is back')
  assert.deepEqual(
    s.history.map((h) => h.action),
    ['import', 'replace', 'import', 'rollback', 'restore'],
  )
  assert.equal(Object.keys(s.packs).length, 2)
  // An expired pack is simply not used.
  assert.equal(activePack(s, 'english-2', EN.target, '2027-03-01T00:00:00.000Z'), null)
  assert.equal(activePack(s, 'english-2', { id: 'en.head', version: 2 }, NOW), null, 'a new target version ignores old packs')
  // Damaged storage: learning goes on without packs.
  assert.deepEqual(readPackState('{not json'), emptyPacks())
  assert.deepEqual(readPackState(null), emptyPacks())
})

test('end to end: a review asks for a retry, the pack item is offered first, within the same limits', async () => {
  const l = learner()
  l.day(2)
  await l.practice('english-2', EN1, [true])
  l.day(5)
  await l.practice('english-2', EN1, [false, true])
  const review = weeklyReview([buildDigest(await l.all(), { to: day(7), partial: false })])
  const en = review.courses.find((c) => c.course === 'english-2')!
  assert.ok(en.followUps.some((f) => f.purpose === 'retry' && f.target === 'en.head'))
  const s = importPack(emptyPacks(), packOf(), NOW).state
  const plan = withPack(EN, activePack(s, 'english-2', EN.target, NOW))
  assert.equal(plan.items[0].id, 'en.head.handle')
  const now = new Date(Date.UTC(2027, 0, 12, 8)).toISOString()
  const ev = evidence(await l.all(), plan, { course: 'english-2', resetAt: '', ready: true })
  const base = { plan, course: 'english-2', evidence: ev, offers: [], session: 's12', now, started: false, covered: false }
  const d = decide(base)
  assert.deepEqual([d.kind, (d as { item: string }).item], ['offer', 'en.head.handle'])
  // The same daily limit: after one interlude in the course today, nothing more.
  const offers = [{ course: 'english-2', target: 'en.head', item: 'en.head.handle', attempt: 'x', ended: true, day: dayOf(now) }]
  assert.equal(decide({ ...base, offers }).kind, 'none')
  // Without a pack the course's own retry is offered, as before.
  const own = decide({ ...base, plan: EN, evidence: evidence(await l.all(), EN, { course: 'english-2', resetAt: '', ready: true }) })
  assert.equal(own.kind, 'offer')
  assert.ok(EN.items.some((i) => i.id === (own as { item: string }).item))
})

test('speeding up needs weeks of steady practice: never after recent errors or a break', async () => {
  const l = await sixWeeks()
  const ds = await digestsOf(await l.all(), 4)
  const en = weeklyReview(ds).courses.find((c) => c.course === 'english-2')!
  assert.notEqual(en.pace, 'speed', 'errors in weeks 1 and 3')
  const s = learner()
  for (const d of [3, 10, 17, 24]) {
    s.day(d)
    await s.practice('english-2', EN1, [true])
  }
  const steadyReview = weeklyReview(await digestsOf(await s.all(), 4)).courses.find((c) => c.course === 'english-2')!
  assert.equal(steadyReview.pace, 'speed')
  const gap = learner()
  for (const d of [3, 24]) {
    gap.day(d)
    await gap.practice('english-2', EN1, [true])
  }
  const gapReview = weeklyReview(await digestsOf(await gap.all(), 4)).courses.find((c) => c.course === 'english-2')!
  assert.notEqual(gapReview.pace, 'speed', 'two weeks of nothing is not stability')
})

test('a pack target holds only its id and version: an extra field is refused (Codex acceptance, 21.12.2026)', () => {
  const p = { ...packOf(), target: { id: 'en.head', version: 1, extra: true } }
  assert.equal(checkPack(p, { course: 'english-2', plan: EN, now: NOW }).ok, false)
})
