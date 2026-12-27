// Free practice (free-core.ts): which questions a round may ask, and which come first.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Lesson, Question } from '../src/content.ts'
import { freePool, freeRound, isNewTo, type FreeState } from '../src/free-core.ts'
import type { Located } from '../src/review-select.ts'

const q = (id: string) => ({ id, type: 'choice', prompt: [], options: [], answerId: 'a', feedback: {}, principle: '' }) as unknown as Question
const lesson = (id: string, unitId: string, mode: string, own: string[], review: string[]) =>
  ({ id, unitId, mode, questions: own.map(q), reviewQuestions: review.map(q), caseText: [], example: null }) as unknown as Lesson
const lessons = [
  lesson('l1', 'u1', 'practice', ['p1', 'p2'], ['r1', 'r2']),
  lesson('l2', 'u1', 'check', ['t1'], ['rt1']),
  lesson('l3', 'u2', 'practice', ['p3'], ['r3']),
]
const all: Located[] = lessons.flatMap((l) => [...l.questions, ...l.reviewQuestions].map((question) => ({ lesson: l, question })))
const state = (over: Partial<FreeState> = {}): FreeState => ({ completed: ['l1'], tries: { p1: ['a'], p2: ['a'] }, submitted: {}, srs: {}, ...over })
const ids = (list: Located[]) => list.map((x) => x.question.id)
const never = () => ''

test('only lessons already learned, and an open quiz stays closed', () => {
  assert.deepEqual(ids(freePool(all, state(), '')), ['p1', 'p2', 'r1', 'r2'])
  assert.deepEqual(ids(freePool(all, state({ submitted: { l2: true } }), '')), ['p1', 'p2', 'r1', 'r2', 't1', 'rt1'])
  assert.deepEqual(ids(freePool(all, state({ completed: [], tries: {} }), '')), [])
})

test('a lesson not learned yet stays closed also when it is asked for, and opens when it is completed', () => {
  assert.deepEqual(ids(freePool(all, state(), 'l3')), [])
  assert.deepEqual(ids(freePool(all, state({ completed: ['l1', 'l3'] }), '')), ['p1', 'p2', 'r1', 'r2', 'p3', 'r3'])
})

test('a unit or a lesson narrows the choice', () => {
  const s = state({ submitted: { l2: true } })
  assert.deepEqual(ids(freePool(all, s, 'u1')), ['p1', 'p2', 'r1', 'r2', 't1', 'rt1'])
  assert.deepEqual(ids(freePool(all, s, 'l2')), ['t1', 'rt1'])
  assert.deepEqual(ids(freePool(all, s, 'u2')), [])
})

test('new questions come first, then the ones not seen for the longest', () => {
  const s = state()
  const pool = freePool(all, s, '')
  const seen = (id: string) => (({ p1: '2026-12-20T08:00:00Z', p2: '2026-12-25T08:00:00Z', r1: '2026-12-22T08:00:00Z' }) as Record<string, string>)[id] ?? ''
  for (let i = 0; i < 20; i++) {
    assert.deepEqual(freeRound(pool, s, seen, 1), ['r2'])
    assert.deepEqual(freeRound(pool, s, seen, 3).sort(), ['p1', 'r1', 'r2'])
  }
})

test('what the saved progress shows as answered is not new', () => {
  const at = (id: string) => all.find((x) => x.question.id === id)!
  assert.equal(isNewTo(at('r1'), state(), never), true)
  assert.equal(isNewTo(at('r1'), state({ srs: { r1: { box: 0 } } }), never), false)
  assert.equal(isNewTo(at('p1'), state(), never), false)
  assert.equal(isNewTo(at('t1'), state({ submitted: { l2: true } }), never), false)
})

test('a round is random, with no question twice, and never longer than what there is', () => {
  const s = state()
  const pool = freePool(all, s, '')
  const first = new Set<string>()
  for (let i = 0; i < 200; i++) {
    const r = freeRound(pool, s, never, 10)
    assert.equal(r.length, 4)
    assert.equal(new Set(r).size, 4)
    first.add(r[0])
  }
  assert.equal(first.size, 4)
})

test('only the advanced questions, when asked for', () => {
  const marked = all.map((x) => (x.question.id === 'r1' || x.question.id === 'r3' ? { ...x, question: { ...x.question, advanced: true as const } } : x))
  assert.deepEqual(ids(freePool(marked, state(), '', true)), ['r1'])
  assert.equal(freePool(marked, state(), '').length, 4)
})
