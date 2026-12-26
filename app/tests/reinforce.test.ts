// The reinforcement lesson (reinforce-core.ts, scripts/reinforce.mjs): what counts as weak, what a round changes, and when it returns.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Lesson, Question, Unit } from '../src/content.ts'
import { mergeRecords, nextRecord, recordsOf, reinforceKey, roundQuestions, unitOver, weakSkills, type Learned, type OpenFeedback, type Reinforce, type SkillRecords } from '../src/reinforce-core.ts'
// @ts-expect-error a build script, without types
import { compileReinforce } from '../scripts/reinforce.mjs'

const q = (id: string, skill: string) => ({ id, skill, type: 'choice', prompt: [], options: [], answerId: 'a', feedback: {}, principle: '' }) as unknown as Question
const lesson = (id: string, mode: string, questions: Question[], reviewQuestions: Question[] = []) =>
  ({ id, mode, questions, reviewQuestions, caseText: [], example: null, explain: [{ heading: 'קטע' }] }) as unknown as Lesson
const lessons = [
  lesson('l1', 'practice', [q('p1', 'א'), q('p2', 'ב')], [q('ra1', 'א'), q('ra2', 'א'), q('ra3', 'א'), q('rb1', 'ב'), q('rb2', 'ב')]),
  lesson('l2', 'check', [q('t1', 'א'), q('t2', 'ג')], [q('rc1', 'ג'), q('rc2', 'ג')]),
  lesson('l3', 'practice', [q('z', 'א')]),
]
const unit = { id: 'u1', number: 1, lessonIds: ['l1', 'l2'] } as unknown as Unit
const plan: Reinforce = { unit: 'u1', skills: ['א', 'ב', 'ג'].map((label) => ({ label, sections: [], focus: [] })) }
const state = (over: Partial<Learned> = {}): Learned => ({
  completed: ['l1'],
  submitted: { l2: true },
  tries: { p1: ['a'], p2: ['a'] },
  choices: { t1: 'a', t2: 'a' },
  quiz: { l2: { attempts: 1 } },
  srs: {},
  tools: {},
  ...over,
})
const right = (x: Question, c: string | undefined) => c === x.answerId
const now = { today: '2026-12-27', day: (iso: string) => iso.slice(0, 10) }
const weak = (p: Learned, feedback: OpenFeedback[] = []) => weakSkills(plan, unit, lessons, p, feedback, right, now)
const labels = (p: Learned, f?: OpenFeedback[]) => weak(p, f).map((w) => w.label)
const kept = (r: SkillRecords) => ({ [reinforceKey('u1')]: r })
const fb = (over: Partial<OpenFeedback> = {}): OpenFeedback => ({ answer: 'x1', item: 'i1', lesson: 'l1', verdict: 'partial', received: '2026-12-26T08:00:00Z', skills: ['ב'], ...over })

test('nothing to strengthen before the test is handed in, or when all was right', () => {
  assert.equal(unitOver(unit, lessons, state({ submitted: {} })), false)
  assert.deepEqual(labels(state({ submitted: {}, choices: { t1: 'b' } })), [])
  assert.deepEqual(labels(state()), [])
})

test('a mistake in the test comes before one in practice', () => {
  assert.deepEqual(labels(state({ tries: { p1: ['a'], p2: ['b', 'a'] }, choices: { t1: 'a', t2: 'b' } })), ['ג', 'ב'])
})

test('a practice mistake that the test or a review made up for does not count', () => {
  assert.deepEqual(labels(state({ tries: { p1: ['b', 'a'], p2: ['a'] } })), [])
  assert.deepEqual(labels(state({ tries: { p1: ['a'], p2: ['b', 'a'] }, srs: { p2: { box: 1 } } })), [])
  assert.deepEqual(labels(state({ tries: { p1: ['a'], p2: ['b', 'a'] }, srs: { p2: { box: 0 } } })), ['ב'])
})

test('an unanswered test question counts as missed', () => {
  const [w] = weak(state({ choices: { t1: 'a' } }))
  assert.equal(w.label, 'ג')
  assert.equal(w.mistakes[0].picked, '')
})

test('feedback names an idea even when its closed questions were right, and only the newest on a question counts', () => {
  assert.deepEqual(weak(state(), [fb()])[0].feedback, ['x1'])
  assert.deepEqual(labels(state(), [fb({ lesson: 'l3' })]), [])
  assert.deepEqual(labels(state(), [fb({ lesson: null })]), ['ב'])
  assert.deepEqual(labels(state(), [fb({ skills: undefined })]), [])
  assert.deepEqual(labels(state(), [fb(), fb({ answer: 'x2', verdict: 'good', skills: undefined, received: '2026-12-27T08:00:00Z' })]), [])
})

const missed = () => state({ choices: { t1: 'a', t2: 'b' } })
const rec = (over: Partial<SkillRecords[string]> = {}) => ({ at: '2026-12-26T10:00:00Z', ok: true, rounds: 1, quiz: 1, feedback: [], ...over })

test('a strengthened idea leaves the list, and a new attempt at the test or new feedback brings it back', () => {
  assert.deepEqual(labels({ ...missed(), tools: kept({ ג: rec() }) }), [])
  assert.deepEqual(labels({ ...missed(), quiz: { l2: { attempts: 2 } }, tools: kept({ ג: rec() }) }), ['ג'])
  assert.deepEqual(labels({ ...state(), tools: kept({ ב: rec({ feedback: ['x1'] }) }) }, [fb()]), [])
  assert.deepEqual(labels({ ...state(), tools: kept({ ב: rec({ feedback: ['x1'] }) }) }, [fb({ answer: 'x2' })]), ['ב'])
})

test('an idea still weak returns the next day, with its mistake, and not on the same day', () => {
  const [next] = weak({ ...missed(), tools: kept({ ג: rec({ ok: false }) }) })
  assert.deepEqual([next.again, next.later, next.mistakes.length], [true, false, 1])
  const [same] = weak({ ...missed(), tools: kept({ ג: rec({ ok: false, at: '2026-12-27T01:00:00Z' }) }) })
  assert.equal(same.later, true)
})

test('an idea taken off the list stays off until there is new evidence', () => {
  const off = kept({ ג: rec({ ok: false, off: true }) })
  assert.deepEqual(labels({ ...missed(), tools: off }), [])
  assert.deepEqual(labels({ ...missed(), quiz: { l2: { attempts: 2 } }, tools: off }), ['ג'])
})

test('a round asks two other questions on the idea, the ones never seen first', () => {
  const p = state({ tries: { p1: ['b', 'a'], p2: ['a'] }, choices: { t1: 'b', t2: 'a' } })
  const all = lessons.slice(0, 2).flatMap((l) => [...l.questions, ...l.reviewQuestions].map((question) => ({ lesson: l, question })))
  const [w] = weak(p)
  assert.deepEqual(roundQuestions(w, all, p, () => ''), ['ra1', 'ra2'])
  const seen: Record<string, string> = { ra1: '2026-12-26T10:00:00Z', ra2: '2026-12-26T10:00:00Z' }
  assert.equal(roundQuestions(w, all, p, (id) => seen[id] ?? '')[0], 'ra3')
})

test('a record counts rounds and keeps the feedback it dealt with; taking off is no round', () => {
  const one = nextRecord(undefined, { at: 't1', ok: false, quiz: 1, feedback: ['x1'] })
  assert.deepEqual(nextRecord(one, { at: 't2', ok: true, quiz: 2, feedback: ['x2'] }), { at: 't2', ok: true, rounds: 2, quiz: 2, feedback: ['x1', 'x2'] })
  assert.deepEqual([nextRecord(one, { at: 't3', ok: false, quiz: 1, feedback: [], off: true }).rounds], [1])
})

test('two devices: the later record of each idea wins, and damaged data is left out', () => {
  const a = { א: rec({ at: '2026-12-26T10:00:00Z' }), ב: rec({ at: '2026-12-25T10:00:00Z', rounds: 1 }) }
  const b = { ב: rec({ at: '2026-12-26T10:00:00Z', rounds: 2 }) }
  assert.equal(mergeRecords(a, b).ב.rounds, 2)
  assert.equal(mergeRecords(b, a).ב.rounds, 2)
  assert.ok(mergeRecords(a, b).א)
  assert.deepEqual(recordsOf({ [reinforceKey('u1')]: { א: null, ב: 3 } }, 'u1'), {})
})

test('the build refuses a wrong section, an unknown idea, a missing one and too few review questions', () => {
  const split = (b: { h: number; heading: string; blocks: unknown[] }[]) => [[], b]
  const s = (heading: string, line: string) => ({ heading, blocks: [{ t: 'p', text: line }, { t: 'p', text: 'דגש' }] })
  const run = (...skills: unknown[]) => compileReinforce([{ heading: 'u1', blocks: skills }], split, { units: [unit], lessons }).errors.join('\n')
  const out = run(s('א', '**קטע** · l1 · אין כזה'), s('ד', '**קטע** · l1 · קטע'))
  assert.match(out, /l1 has no section/)
  assert.match(out, /no question of the unit has this idea/)
  assert.match(out, /the idea "ב" is missing/)
  assert.match(out, /3 review questions, and two rounds need 4/)
})
