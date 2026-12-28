// Package ז: the deep pilot in the logic course, and one representative example in M&A. These tests keep
// the shape the pilot promises: consecutive practice lessons, every kind of reasoning, writing of one's own,
// a step back for a common error, and assessment over time (a reason target per lesson).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chooseAfter, grade, numberIn, type Sequence } from '../src/memory/socratic-core.ts'

test('a thousand or more in a unit of thousands is read as it is written', () => {
  const step = { id: 's1', kind: 'number' as const, prompt: 'p', answer: 1400, unit: 'אלף ש״ח', explanation: 'e' }
  for (const a of ['1400', '1,400', '1400 אלף', '1,400 אלף ש״ח', '1,400,000', '1,400,000 ש״ח']) assert.equal(grade(step, a).right, true, a)
  for (const a of ['1.4', '1400 ש״ח', '140', '']) assert.notEqual(grade(step, a).right, true, a)
})

const built = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
const LOGIC = built('logic')
const MA = built('mergers-acquisitions')

test('the logic pilot runs through consecutive practice lessons, each with a deep sequence and a step back', () => {
  const seqs = LOGIC.socratic as Sequence[]
  const lessons = ['u01-l04', 'u02-l06', 'u02-l07', 'u02-l08', 'u02-l09', 'u03-l11']
  for (const l of lessons) {
    const here = seqs.filter((s) => s.lesson === l)
    const right = here.filter((s) => 'question' in s.at && s.at.on === 'right')
    assert.equal(right.length, 1, `${l}: one deep sequence after a right answer`)
    assert.ok(right[0].target, `${l}: the deep sequence has a reason target, so it is assessed over time`)
    assert.ok(right[0].steps.some((x) => x.kind === 'open'), `${l}: the learner writes something of their own`)
    assert.ok(here.some((s) => 'option' in s.at), `${l}: a step back for a common error`)
  }
  const unit2 = LOGIC.lessons.filter((l: { id: string; mode: string }) => l.id.startsWith('u02-') && l.mode === 'practice').map((l: { id: string }) => l.id)
  assert.deepEqual(unit2.filter((l: string) => !lessons.includes(l)), [], 'every practice lesson of unit 2 is in the pilot')
  const targets = seqs.flatMap((s) => (s.target ? [s.target.id] : []))
  assert.equal(new Set(targets).size, targets.length, 'one reason target per deep sequence')
  const purposes = new Set(seqs.map((s) => s.purpose))
  for (const p of ['assumption', 'counter', 'whatif', 'transfer', 'recommend', 'step']) assert.ok(purposes.has(p as Sequence['purpose']), p)
})

test('a step back opens only on its error, and never on the right answer', () => {
  const seqs = LOGIC.socratic as Sequence[]
  for (const s of seqs.filter((x) => 'option' in x.at)) {
    const at = s.at as { question: string; option: string }
    assert.equal(chooseAfter(seqs, at.question, [at.option], at.option)?.id, s.id)
    const q = LOGIC.lessons.flatMap((l: { questions: { id: string; answerId?: string }[] }) => l.questions).find((x: { id: string }) => x.id === at.question)
    assert.notEqual(q.answerId, at.option, `${s.id} is not on the right answer`)
  }
})

test('the M&A pilot sequence keeps its checked number, several fair answers and a referral', () => {
  // Package יג added sequences in every unit (courses/<id>/socratic/*.md); the pilot one stays first.
  const seqs = MA.socratic as Sequence[]
  const s = seqs.find((x) => x.id === 'ma.earnout.basis')!
  assert.ok(s)
  assert.equal(seqs[0].id, 'ma.earnout.basis')
  const n = s.steps.find((x) => x.kind === 'number')!
  assert.equal(grade(n, '10 מיליון').right, true)
  for (const ok of ['10', '10 מיליון דולר', '10 מיליון', '$10m', '10,000,000']) assert.equal(grade(n, ok).right, true, ok)
  for (const no of ['7.5', '15', '10 אלף']) assert.equal(grade(n, no).right, false, no)
  const open = s.steps.find((x) => x.kind === 'open') as Extract<Sequence['steps'][number], { kind: 'open' }>
  assert.ok(open.alternatives && open.alternatives.length >= 2)
  assert.ok(open.escalate)
})

test('a number answer is read in the step unit, and a plain unit keeps its scale words', () => {
  assert.equal(numberIn('2.5 מיליון', 'דולר'), 2_500_000)
  assert.equal(numberIn('2.5', 'מיליון דולר'), 2.5)
  assert.equal(numberIn('40%', '%'), 40)
  for (const a of ['34', '34%', '34 אחוז', '34 אחוזים']) assert.equal(numberIn(a, 'אחוזים'), 34, a)
  assert.equal(numberIn('אין לי מושג', 'מיליון דולר'), null)
})
