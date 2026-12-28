// The reinforcement lesson (reinforce-core.ts, scripts/reinforce.mjs): what counts as weak, what a round changes, and when it returns.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Lesson, Question, Unit } from '../src/content.ts'
import { mergeRecords, nextRecord, recordsOf, reinforceKey, roundQuestions, sectionsFor, unitOver, weakSkills, withoutExercises, type Learned, type OpenFeedback, type Reinforce, type SkillRecords } from '../src/practice/reinforce-core.ts'
// @ts-expect-error a build script, without types
import { compileReinforce, takeMarks } from '../scripts/reinforce.mjs'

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

test('an idea with too few other questions asks the mistake again, last', () => {
  const few = [lesson('l1', 'practice', [q('p1', 'א'), q('p2', 'א')])]
  const p = state({ tries: { p1: ['b', 'a'], p2: ['a'] }, submitted: {} })
  const all = few.flatMap((l) => l.questions.map((question) => ({ lesson: l, question })))
  const w = { label: 'א', mistakes: [{ question: few[0].questions[0], lesson: few[0], picked: 'b', from: 'practice' as const }], feedback: [], again: false, later: false }
  assert.deepEqual(roundQuestions(w, all, p, () => ''), ['p2', 'p1'])
})

const para = (text: string) => ({ t: 'p', text })
const part = (text: string) => ({ t: 'h', depth: 4, text })
const split = (b: { h: number; heading: string; blocks: unknown[] }[]) => [[], b]
const marked = (id: string, ...explain: { heading: string; blocks: unknown[] }[]) => ({ ...lessons.find((l) => l.id === id)!, explain }) as unknown as Lesson

test('a mark is taken out of the lesson, and covers its section or its part only', () => {
  const l = marked('l1', { heading: 'קטע', blocks: [para('**מלמד** · א | ב'), para('1'), part('חלק'), para('**מלמד גם** · ג'), para('2'), part('עוד'), para('3')] })
  const { marks, errors } = takeMarks(l)
  assert.deepEqual(errors, [])
  assert.deepEqual(l.explain[0].blocks, [para('1'), part('חלק'), para('2'), part('עוד'), para('3')])
  assert.deepEqual(
    marks.map((m: { label: string; main: boolean; section: { from: number; to: number; heading: string } }) => [m.label, m.main, m.section.from, m.section.to, m.section.heading]),
    [['א', true, 0, 5, 'קטע'], ['ב', true, 0, 5, 'קטע'], ['ג', false, 2, 3, 'חלק']],
  )
})

test('a mark in the middle of a text, or outside the explanation, is an error', () => {
  assert.match(takeMarks(marked('l1', { heading: 'קטע', blocks: [para('1'), para('**מלמד** · א')] })).errors.join(), /right under a heading/)
  const l = { ...marked('l1'), opening: [para('**מלמד** · א')] } as unknown as Lesson
  assert.match(takeMarks(l).errors.join(), /works only right under/)
})

test('an exercise inside a section is left out, up to the next part', () => {
  const blocks = [para('1'), part('נסה בעצמך - תרגיל'), para('2'), part('עוד'), para('3')] as Parameters<typeof withoutExercises>[0]
  assert.deepEqual(withoutExercises(blocks), [para('1'), part('עוד'), para('3')])
})

test('the section of the lesson where the mistake was comes first, then those of the unit, then the rest', () => {
  const at = (id: string) => ({ lesson: id, index: 0, from: 0, to: 1, heading: id })
  const p = { label: 'א', focus: [], sections: ['z1', 'l2', 'l1', 'z2', 'z3', 'z4'].map(at) }
  const order = (...mistakes: { lesson: Lesson }[]) => sectionsFor(p, unit, mistakes).map((x) => x.lesson)
  assert.deepEqual(order({ lesson: lessons[0] }), ['l1', 'l2', 'z1', 'z2', 'z3', 'z4'])
  assert.deepEqual(order(), ['l2', 'l1', 'z1', 'z2', 'z3', 'z4'])
  assert.deepEqual(sectionsFor({ ...p, sections: ['z1', 'z2'].map(at) }, unit, []).map((x) => x.lesson), ['z1', 'z2'])
})

test('the worked example can be marked too', () => {
  const l = { ...marked('l1'), example: { subtitle: 'דוגמה', blocks: [para('**מלמד** · א'), para('1')], enrichment: null } } as unknown as Lesson
  const { marks, errors } = takeMarks(l)
  assert.deepEqual(errors, [])
  assert.deepEqual(marks[0].section, { lesson: 'l1', index: -1, from: 0, to: 1, heading: 'דוגמה' })
  assert.deepEqual(l.example!.blocks, [para('1')])
})

const compile = (ls: Lesson[], focus: unknown = null) => compileReinforce(focus, split, { units: [unit], lessons: ls, marks: ls.flatMap((l) => takeMarks(l).marks) })
const s = (heading: string, ...marks: string[]) => ({ heading, blocks: [...marks.map(para), para('טקסט')] })

test('the build gathers the sections of each idea by itself, the main one first, without later lessons', () => {
  const { reinforce, errors } = compile([
    marked('l1', s('נוסף', '**מלמד גם** · א'), s('ראשי', '**מלמד** · א | ב | ג')),
    marked('l2'),
    marked('l3', s('מאוחר', '**מלמד גם** · א')),
  ])
  assert.deepEqual(errors, [])
  assert.deepEqual(reinforce[0].skills.map((x: { label: string; sections: { heading: string }[] }) => [x.label, ...x.sections.map((y) => y.heading)]), [['א', 'ראשי', 'נוסף'], ['ב', 'ראשי'], ['ג', 'ראשי']])
})

test('a highlight for every unit is used where the unit has none of its own', () => {
  const ls = () => [marked('l1', s('ראשי', '**מלמד** · א | ב | ג')), marked('l2')]
  const every = { heading: 'כל היחידות', blocks: [s('א'), s('ב')] }
  const own = { heading: 'u1', blocks: [{ heading: 'ב', blocks: [para('של היחידה')] }] }
  const { reinforce, errors } = compile(ls(), [every, own])
  assert.deepEqual(errors, [])
  assert.deepEqual(reinforce[0].skills.map((x: { focus: unknown[] }) => x.focus), [[para('טקסט')], [para('של היחידה')], []])
  assert.match(compile(ls(), [{ heading: 'כל היחידות', blocks: [s('אין')] }]).errors.join(), /no question has this idea/)
})

test('the build refuses an idea without a main section, with two, unknown, or taught only later', () => {
  const out = compile([marked('l1', s('1', '**מלמד** · ב | אין'), s('2', '**מלמד** · ב')), marked('l2'), marked('l3', s('3', '**מלמד** · ג'))]).errors.join('\n')
  assert.match(out, /no question has the idea "אין"/)
  assert.match(out, /the idea "א" needs one section .* has 0/)
  assert.match(out, /the idea "ב" needs one section .* has 2/)
  assert.match(out, /the idea "ג" has no marked section up to the end of the unit/)
})
