// Free practice (free-core.ts): which questions a round may ask, and which come first.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import type { Lesson, Question } from '../src/content.ts'
import { freePool, freeRound, isNewTo, toReview, type FreeState } from '../src/practice/free-core.ts'
import { questionCode, reviewContext, type Located } from '../src/practice/review-select.ts'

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

test('a round of all levels is about a third basic, and a level that runs out is filled from the other', () => {
  const make = (basic: number, hard: number) =>
    Array.from({ length: basic + hard }, (_, i) => ({ lesson: lessons[0], question: { ...q(`${i < basic ? 'b' : 'h'}${i}`), advanced: i >= basic || undefined } }) as Located)
  const basics = (pool: Located[], size: number) => freeRound(pool, state(), never, size).filter((id) => id.startsWith('b')).length
  assert.equal(basics(make(30, 30), 10), 3)
  assert.equal(basics(make(30, 30), 5), 2)
  assert.equal(basics(make(30, 4), 10), 6)
  assert.equal(basics(make(1, 30), 10), 1)
  assert.equal(freeRound(make(2, 3), state(), never, 10).length, 5)
})

test('a bank question opens with its lesson, is new until answered, and shows no context', () => {
  const quiz = { ...lessons[1], caseText: [{ t: 'p', text: 'מקרה' }] } as Lesson
  const bank: Located[] = [lessons[0], quiz, lessons[2]].map((l) => ({ lesson: l, question: q(`${l.id}-b1`), bank: true }))
  assert.deepEqual(ids(freePool([...all, ...bank], state(), '')), ['p1', 'p2', 'r1', 'r2', 'l1-b1'])
  assert.deepEqual(ids(freePool(bank, state({ submitted: { l2: true } }), '')), ['l1-b1', 'l2-b1'])
  assert.equal(isNewTo(bank[0], state(), never), true)
  assert.equal(isNewTo(bank[0], state(), () => '2026-12-28T08:00:00Z'), false)
  assert.equal(reviewContext(bank[1]), null)
})

test('a mistake in a bank question brings back a question of its lesson, never the bank question', () => {
  const skilled = all.map((x) => ({ ...x, question: { ...x.question, skill: 'א' } }))
  const missed: Located = { lesson: lessons[0], question: { ...q('l1-b1'), skill: 'א' }, bank: true }
  assert.deepEqual(toReview(missed, skilled), { ids: ids(skilled), show: 'r1' })
  assert.deepEqual(toReview(skilled[0], skilled), { ids: ids(skilled), show: 'p1' })
})

test('the built banks: ids of their own, and every idea is asked in the same lesson', () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(`../src/content/${p}`, import.meta.url), 'utf8'))
  const files = readdirSync(new URL('../src/content/bank/', import.meta.url))
  assert.ok(files.includes('logic.json'))
  for (const f of files) {
    const course: Located[] = read(`courses/${f}`).lessons.flatMap((lesson: Lesson) => [...lesson.questions, ...lesson.reviewQuestions].map((question) => ({ lesson, question })))
    const used = new Set(ids(course))
    for (const [id, list] of Object.entries(read(`bank/${f}`) as Record<string, Question[]>)) {
      const lesson = course.find((x) => x.lesson.id === id)!.lesson
      for (const question of list) {
        assert.ok(!used.has(question.id), question.id)
        used.add(question.id)
        const { show } = toReview({ lesson, question, bank: true }, course)
        assert.equal(course.find((x) => x.question.id === show)?.lesson.id, id, question.id)
      }
    }
  }
})

test('every question of every course has its own code, by its lesson', () => {
  assert.equal(questionCode('u04-l24-b11'), '24-11')
  assert.equal(questionCode('u04-l24-q3'), '24-103')
  assert.equal(questionCode('u04-l24-r3'), '24-203')
  const dir = new URL('../src/content/', import.meta.url)
  for (const f of readdirSync(new URL('courses/', dir))) {
    const { lessons: list } = JSON.parse(readFileSync(new URL(`courses/${f}`, dir), 'utf8')) as { lessons: Lesson[] }
    const bank = readdirSync(new URL('bank/', dir)).includes(f) ? (JSON.parse(readFileSync(new URL(`bank/${f}`, dir), 'utf8')) as Record<string, Question[]>) : {}
    const codes = list.flatMap((l) =>
      [...l.questions, ...l.reviewQuestions, ...(bank[l.id] ?? [])].map((x) => {
        assert.ok(questionCode(x.id).startsWith(`${l.number}-`), `${f}: ${x.id}`)
        return questionCode(x.id)
      }),
    )
    assert.equal(new Set(codes).size, codes.length, f)
  }
})
