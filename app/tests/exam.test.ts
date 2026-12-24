// Exams (exam-core.ts): the clock, the sittings, the score and the lessons to go back to. Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clock, examState, gradeExam, nextSitting, openSitting, secondsLeft, type Exam, type ExamPart } from '../src/exam-core.ts'

const start = '2026-12-24T10:00:00.000Z'
const at = (min: number) => Date.parse(start) + min * 60_000

test('the clock counts from the start and stops at zero', () => {
  assert.equal(secondsLeft(start, 25, at(0)), 1500)
  assert.equal(secondsLeft(start, 25, at(24)), 60)
  assert.equal(secondsLeft(start, 25, at(300)), 0)
  assert.equal(secondsLeft(start, 25, at(-60)), 1500, 'a clock moved back gives no extra time')
  assert.equal(clock(1500), '25:00')
  assert.equal(clock(61), '1:01')
})

test('the second sitting opens only after the first is handed in, and there is no third', () => {
  const end = '2026-12-24T10:20:00.000Z'
  assert.equal(nextSitting({}), 'a')
  assert.equal(nextSitting({ a: { start } }), null)
  assert.equal(openSitting({ a: { start } }), 'a')
  assert.equal(nextSitting({ a: { start, end, score: 90 } }), 'b')
  assert.equal(openSitting({ a: { start, end }, b: { start } }), 'b')
  assert.equal(nextSitting({ a: { start, end }, b: { start, end } }), null)
  assert.deepEqual(examState({}, 'x'), {})
})

test('the score weighs the parts, counts each blank, and names the lessons with mistakes', () => {
  const q = (id: string, lessons: number[]) => ({ id, lessons }) as unknown as ExamPart['questions'][number]
  const parts: ExamPart[] = [
    { title: 'א', points: 40, intro: [], questions: [q('c1', [1]), q('c2', [2])] },
    { title: 'ב', points: 60, intro: [], questions: [q('t', [2, 3, 5])] },
  ]
  const marks: Record<string, boolean[]> = { c1: [true], c2: [false], t: [false, true, false] }
  const r = gradeExam(parts, (x) => marks[x.id])
  assert.equal(r.score, 40)
  assert.deepEqual(r.lessons, [{ number: 2, missed: 2 }, { number: 5, missed: 1 }])
  assert.equal(gradeExam(parts, (x) => marks[x.id].map(() => true)).score, 100)
  assert.equal(gradeExam(parts, (x) => marks[x.id].map(() => false)).score, 0)
})

test('the built English midterm: two sittings, no sentence twice, and not one that a lesson already shows', () => {
  const course = JSON.parse(readFileSync(new URL('../src/content/courses/english-2.json', import.meta.url), 'utf8'))
  const exam = course.exams.find((e: Exam) => e.id === 'midterm-1') as Exam
  assert.deepEqual(exam.sittings.map((s) => s.id), ['a', 'b'])
  const sentences: string[] = []
  const all = [...exam.samples, ...exam.sittings.flatMap((s) => s.parts.flatMap((p) => p.questions))]
  for (const q of all) {
    sentences.push(...q.options.map((o) => o.text), ...(q.table?.rows.map((r) => r[0].text.replace(/^\d+\. /, '')) ?? []))
    sentences.push(...q.prompt.flatMap((b) => (b.t === 'p' && !/[א-ת]/.test(b.text) ? [b.text] : [])))
  }
  const long = sentences.filter((s) => s.split(' ').length > 4 && !/[א-ת]/.test(s))
  assert.equal(new Set(long).size, long.length)
  const taught = JSON.stringify([course.lessons, course.glossary])
  assert.deepEqual(long.filter((s) => taught.includes(s)), [])
})
