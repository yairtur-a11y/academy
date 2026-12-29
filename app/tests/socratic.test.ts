// Package ו: Socratic sequences. The content check (scripts/socratic.mjs) on the real built courses and on
// broken plans, and the rules (socratic-core.ts): when a sequence opens, how a step is checked, where it
// leads, what counts as evidence, and when memory lets a probe be left out. Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileSocratic } from '../scripts/socratic.mjs'
import {
  alreadyReasoned,
  caseAndQuestion,
  chooseAfter,
  finished,
  fresh,
  grade,
  itemOf,
  nextAfter,
  nextOf,
  opensAt,
  parseNumber,
  pathFrom,
  scored,
  stillThere,
  type Sequence,
} from '../src/memory/socratic-core.ts'
import type { MemoryEvent } from '../src/memory/memory-core.ts'

const built = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
const EN = built('english-2')
const LOGIC = built('logic')
/** Sequences of several steps, kept apart from the course: its own cards may be shortened (24.12.2026). */
const STEPS = JSON.parse(readFileSync(new URL('./fixtures/socratic-steps.json', import.meta.url), 'utf8')) as { why: Sequence; base: Sequence }
const block = (o: unknown) => '```academy-socratic\n' + JSON.stringify(o) + '\n```\n'
const course = { units: EN.units, lessons: EN.lessons }
const base = () => structuredClone(STEPS.why)
const compile = (seqs: unknown[]) => compileSocratic(course, block({ sequences: seqs }))

test('the pilot sequences are built into both courses', () => {
  assert.ok(EN.socratic.length >= 4 && LOGIC.socratic.length >= 4)
  for (const c of [EN, LOGIC])
    for (const s of c.socratic as Sequence[]) {
      const lesson = c.lessons.find((l: { id: string }) => l.id === s.lesson)
      assert.equal(lesson.mode, 'practice', s.id)
    }
  const kinds = new Set([...EN.socratic, ...LOGIC.socratic].flatMap((s: Sequence) => s.steps.map((x) => x.kind)))
  for (const k of ['choice', 'typed', 'open']) assert.ok(kinds.has(k), k)
  const purposes = new Set([...EN.socratic, ...LOGIC.socratic].map((s: Sequence) => s.purpose))
  for (const p of ['predict', 'reason', 'step', 'assumption', 'whatif']) assert.ok(purposes.has(p), p)
})

test('a course without socratic.md has no socratic field', () => {
  assert.equal('socratic' in built('mergers-acquisitions') && !built('mergers-acquisitions').socratic, false)
  assert.equal(compileSocratic(course, undefined), course)
})

test('the converter refuses broken plans', () => {
  const quiz = EN.lessons.find((l: { mode: string }) => l.mode === 'check')
  const cases: [string, (s: Sequence) => void, RegExp][] = [
    ['quiz lesson', (s) => ((s as { lesson: string }).lesson = quiz.id), /never in a quiz/],
    ['unknown question', (s) => ((s.at as { question: string }).question = 'u01-l01-q99'), /no practice question/],
    ['a loop', (s) => ((s.steps[1] as { next?: string }).next = 's1'), /no loops/],
    ['a missing step', (s) => ((s.steps[0] as { next?: string }).next = 's9'), /no step s9/],
    ['no valid option', (s) => s.steps[0].kind === 'choice' && s.steps[0].options.forEach((o) => (o.valid = false)), /at least one option/],
    ['unknown field', (s) => ((s as unknown as Record<string, unknown>).score = 3), /unexpected field score/],
    ['too many steps', (s) => (s.steps = Array.from({ length: 7 }, (_, i) => ({ ...s.steps[1], id: `x${i}` }))), /1 to 6/],
    ['bad purpose', (s) => ((s as { purpose: string }).purpose = 'quiz'), /purpose must be/],
  ]
  for (const [name, change, msg] of cases) {
    const s = base()
    change(s)
    assert.throws(() => compile([s]), msg, name)
  }
})

test('a wrong-try sequence names a wrong option, and two sequences never share a moment', () => {
  const near = structuredClone(EN.socratic.find((s: Sequence) => s.id === 'en.head.near'))
  near.at.option = 'a' // the answer of u01-l01-q2
  assert.throws(() => compile([near]), /cannot be the answer/)
  const twice = base()
  const other = { ...base(), id: 'en.head.why2' }
  assert.throws(() => compile([twice, other]), /same moment/)
})

test('a prediction is never scored, and is placed only before the explanation', () => {
  const p = structuredClone(EN.socratic.find((s: Sequence) => s.id === 'en.head.predict'))
  p.steps[0] = { id: 's1', kind: 'typed', prompt: 'Type something here please', accept: ['x'], explanation: 'מה שיהיה' }
  assert.throws(() => compile([p]), /never scored/)
  const q = base()
  q.at = { explain: true }
  assert.throws(() => compile([q]), /prediction/)
})

test('the text of a quiz or review question is never repeated in a sequence', () => {
  const quiz = EN.lessons.find((l: { mode: string; questions: unknown[] }) => l.mode === 'check' && l.questions.length)
  const text = quiz.questions[0].prompt
    .map((b: { text?: string }) => b.text ?? '')
    .filter((t: string) => t.length > 20)
    .pop()
  assert.ok(text)
  const s = base()
  s.intro = `הנה משהו: ${text}`
  assert.throws(() => compile([s]), /kept for checking/)
  const t = base()
  t.steps[1].prompt = EN.lessons[0].questions[1].prompt.map((b: { text?: string }) => b.text ?? '').join(' ')
  assert.throws(() => compile([t]), /repeats question/)
})

// ---------- the rules ----------

const why = () => STEPS.why
const near = () => EN.socratic.find((s: Sequence) => s.id === 'en.head.near') as Sequence

test('when a sequence opens', () => {
  assert.equal(opensAt(why(), [], 'a'), false)
  assert.equal(opensAt(why(), ['a'], 'a'), true)
  assert.equal(opensAt(why(), ['c', 'a'], 'a'), true, 'right on the second try')
  assert.equal(opensAt(why(), ['c', 'b'], 'a'), false, 'never right')
  assert.equal(opensAt(near(), ['c'], 'a'), true, 'after the expected wrong option')
  assert.equal(opensAt(near(), ['b'], 'a'), false, 'another wrong option')
  assert.equal(opensAt(near(), ['c', 'a'], 'a'), true, 'stays after the second try')
  const done = { ...why(), at: { question: 'q', on: 'done' as const } }
  assert.equal(opensAt(done, ['b'], 'a'), false)
  assert.equal(opensAt(done, ['b', 'c'], 'a'), true)
})

test('checking a step: choices, typed words and numbers; open answers are never checked', () => {
  const s = why()
  assert.deepEqual(grade(s.steps[0], 'a').right, true)
  assert.deepEqual(grade(s.steps[0], 'b').right, false)
  assert.equal(grade(s.steps[1], ' ARE ').right, true)
  assert.equal(grade(s.steps[1], 'is').right, false)
  const n = { id: 'n', kind: 'number' as const, prompt: '', answer: 3_000_000, tolerance: 0, explanation: '' }
  for (const t of ['3000000', '3,000,000', '₪3,000,000', '3 מיליון', '3m']) assert.equal(grade(n, t).right, true, t)
  assert.equal(grade(n, '3,000,001').right, false)
  assert.equal(grade(n, 'שלושה').right, false)
  assert.equal(parseNumber('12.5%'), 12.5)
  const open = STEPS.base.steps[2]
  assert.equal(grade(open, 'anything at all').right, null)
})

test('branching runs forward and always ends', () => {
  const s = why()
  assert.equal(nextOf(s, s.steps[0], 'a', true), 's2')
  assert.equal(nextOf(s, s.steps[2], 'is', true), 'end')
  const branchy: Sequence = structuredClone(s)
  const first = branchy.steps[0]
  if (first.kind !== 'choice') throw new Error('choice')
  first.options[1].next = 's3'
  assert.equal(nextOf(branchy, first, 'b', false), 's3')
  const typed = branchy.steps[1]
  if (typed.kind !== 'typed') throw new Error('typed')
  typed.wrongNext = 'end'
  assert.equal(nextOf(branchy, typed, 'is', false), 'end')
  assert.equal(nextOf(branchy, typed, 'are', true), 's3')
  // Every built sequence ends from every start, along any branch.
  for (const seq of [...EN.socratic, ...LOGIC.socratic] as Sequence[]) {
    const reach = (id: string, depth: number): void => {
      assert.ok(depth <= seq.steps.length, `${seq.id} loops`)
      if (id === 'end') return
      const step = seq.steps.find((x) => x.id === id)!
      const answers = step.kind === 'choice' ? step.options.map((o) => [o.id, o.valid] as const) : [['x', true] as const, ['y', false] as const]
      for (const [a, r] of answers) reach(nextOf(seq, step, a, step.kind === 'open' || step.kind === 'reveal' ? null : r), depth + 1)
    }
    reach(fresh(seq).step, 0)
  }
})

test('the count shown to the learner is the number of questions really asked, whatever is answered', () => {
  // "שאלה 2 מתוך 3" is counted ahead of the answers, so no answer may lead to a longer or a shorter way.
  for (const id of ['english-2', 'financial-statements', 'game-theory', 'logic', 'mergers-acquisitions', 'philosophy'])
    for (const seq of built(id).socratic as Sequence[]) {
      const lengths = (at: string): number[] => {
        const step = seq.steps.find((s) => s.id === at)
        if (!step) return [0]
        const answers = step.kind === 'choice' ? step.options.map((o) => o.id) : ['right', 'wrong', 'self']
        return answers.flatMap((a) => lengths(nextAfter(seq, step, a))).map((n) => n + 1)
      }
      assert.deepEqual([...new Set(lengths(seq.steps[0].id))], [pathFrom(seq, seq.steps[0].id).length], `${id} ${seq.id}`)
    }
})

test('the case is told apart from the question only when the prompt ends with a question', () => {
  assert.deepEqual(caseAndQuestion('עובדה.\n\nעוד עובדה.\n\nמה נכון?'), { given: 'עובדה.\n\nעוד עובדה.', question: 'מה נכון?' })
  assert.deepEqual(caseAndQuestion('מה נכון?'), { given: null, question: 'מה נכון?' })
  assert.deepEqual(caseAndQuestion('מה נכון כאן?\n\nThe box is here.'), { given: null, question: 'מה נכון כאן?\n\nThe box is here.' })
})

test('what counts as evidence: checked steps of a non-prediction; ids never collide with questions', () => {
  const all = [...EN.socratic, ...LOGIC.socratic] as Sequence[]
  const predict = all.find((s) => s.purpose === 'predict')!
  assert.equal(scored(predict, predict.steps[0]), false)
  const s = why()
  assert.equal(scored(s, s.steps[0]), true)
  const open = STEPS.base
  assert.equal(scored(open, open.steps[2]), false)
  const questionIds = new Set([...EN.lessons, ...LOGIC.lessons].flatMap((l) => l.questions.map((q: { id: string }) => q.id)))
  for (const seq of all) for (const step of seq.steps) {
    const id = itemOf(seq, step)
    assert.match(id, /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/)
    assert.equal(questionIds.has(id), false)
  }
  assert.equal(finished(undefined), false)
  assert.equal(finished({ ...fresh(s), step: 'end' }), true)
  assert.equal(finished({ ...fresh(s), skipped: true }), true)
})

test('memory: a "why" given alone in another sitting lets the probe be left out', () => {
  const s = why()
  const t = s.target!
  const ev = (over: Partial<MemoryEvent>): MemoryEvent =>
    ({
      id: 'e1', device: 'd', course: 'english-2', epoch: '', at: '2027-01-10T08:00:00.000Z', attempt: 'a1', kind: 'answer',
      session: 'old', item: 'en.head.why:s1', queue: null, target: t.id, version: t.version, family: t.family, mode: 'practice',
      outcome: 'right', source: 'local', assistance: 'none', ...over,
    }) as MemoryEvent
  const now = '2027-01-20T08:00:00.000Z'
  assert.equal(alreadyReasoned([ev({})], s, 'new', now), true)
  assert.equal(alreadyReasoned([ev({ session: 'new' })], s, 'new', now), false, 'the same sitting')
  assert.equal(alreadyReasoned([ev({ assistance: 'hint' })], s, 'new', now), false, 'after a hint')
  assert.equal(alreadyReasoned([ev({ outcome: 'wrong' })], s, 'new', now), false)
  assert.equal(alreadyReasoned([ev({ version: 2 })], s, 'new', now), false, 'another version')
  assert.equal(alreadyReasoned([ev({ at: '2026-10-01T08:00:00.000Z' })], s, 'new', now), false, 'too long ago')
  assert.equal(alreadyReasoned([], s, 'new', now), false, 'no memory: shown')
  const step = near()
  assert.equal(alreadyReasoned([ev({})], step, 'new', now), false, 'only a reasoning probe')
})

test('at most one follow-up per question: the step back wins over the "why"', () => {
  const all = EN.socratic as Sequence[]
  assert.equal(chooseAfter(all, 'u01-l01-q2', ['a'], 'a')?.id, 'en.head.why')
  assert.equal(chooseAfter(all, 'u01-l01-q2', ['c'], 'a')?.id, 'en.head.near')
  assert.equal(chooseAfter(all, 'u01-l01-q2', ['c', 'a'], 'a')?.id, 'en.head.near', 'right after the step back: no second card')
  assert.equal(chooseAfter(all, 'u01-l01-q2', ['b', 'a'], 'a')?.id, 'en.head.why', 'right after another error')
  assert.equal(chooseAfter(all, 'u01-l01-q2', [], 'a'), null)
  assert.equal(chooseAfter(all, 'u01-l01-q3', ['c'], 'c'), null, 'a question with no sequence')
})

test('a saved card whose current step was taken out of the course counts as ended, and any other state is unchanged', () => {
  const seq = { ...base(), steps: base().steps.slice(0, 1) }
  const at = (step: string) => ({ ...fresh(seq), step, answers: { s1: 'a' } })
  assert.equal(finished(stillThere(seq, at('gone'))), true)
  assert.deepEqual(stillThere(seq, at('gone'))!.answers, { s1: 'a' })
  const open = at(seq.steps[0].id)
  assert.equal(stillThere(seq, open), open)
  assert.equal(stillThere(seq, undefined), undefined)
})
