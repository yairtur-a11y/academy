// Exams (exam-core.ts): the clock, the sittings, the score and the lessons to go back to. Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { clock, examState, gradeExam, nextSitting, openSitting, secondsLeft, writingMarks, type Exam, type ExamPart, type WritingQuestion } from '../src/practice/exam-core.ts'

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

test('the built English exams: two sittings each, no sentence twice in any of them, and not one that a lesson already shows', () => {
  const course = JSON.parse(readFileSync(new URL('../src/content/courses/english-2.json', import.meta.url), 'utf8'))
  const exams = course.exams as Exam[]
  assert.ok(exams.length)
  for (const exam of exams) assert.deepEqual(exam.sittings.map((s) => s.id), ['a', 'b'])
  const sentences: string[] = []
  const all = exams.flatMap((exam) => [...exam.samples, ...exam.sittings.flatMap((s) => s.parts.flatMap((p) => p.questions))])
  for (const q of all) {
    sentences.push(...q.options.map((o) => o.text), ...(q.table?.rows.map((r) => r[0].text.replace(/^\d+\. /, '')) ?? []))
    sentences.push(...q.prompt.flatMap((b) => (b.t === 'p' && !/[א-ת]/.test(b.text) ? [b.text] : [])))
  }
  const long = sentences.filter((s) => s.split(' ').length > 4 && !/[א-ת]/.test(s))
  assert.deepEqual(long.filter((s, i) => long.indexOf(s) !== i), [])
  const taught = JSON.stringify([course.lessons, course.glossary])
  assert.deepEqual(long.filter((s) => taught.includes(s)), [])
})

test('writing: an unchecked answer leaves its part out, ticks give a score for now, and the review decides', () => {
  const w = { id: 'w1', type: 'writing', prompt: [], solution: [], criteria: ['א', 'ב', 'ג', 'ד'], lessons: [3, 4, 4, 2] } as WritingQuestion
  const closed = { id: 'c1', type: 'choice', lessons: [1] } as unknown as ExamPart['questions'][number]
  const parts: ExamPart[] = [
    { title: 'סגור', points: 60, intro: [], questions: [closed] },
    { title: 'כתיבה', points: 40, intro: [], questions: [w] },
  ]
  const grade = (m: ReturnType<typeof writingMarks>) => gradeExam(parts, (q) => (q.type === 'writing' ? m.marks : [true]))
  const waiting = writingMarks(w, 'תשובה')
  assert.deepEqual(waiting, { marks: null, final: false })
  assert.deepEqual([grade(waiting).score, grade(waiting).max, grade(waiting).parts[1].right], [60, 60, null])
  assert.deepEqual(grade(waiting).lessons, [], 'nothing is a mistake before it was checked')
  const own = writingMarks(w, 'תשובה', undefined, [true, true, true, true])
  assert.deepEqual([grade(own).score, grade(own).max, own.final], [100, 100, false])
  const reviewed = writingMarks(w, 'תשובה', [0, 3], [true, true, true, true])
  assert.deepEqual([grade(reviewed).score, reviewed.final], [80, true])
  assert.deepEqual(grade(reviewed).lessons, [{ number: 4, missed: 2 }])
  assert.deepEqual([grade(writingMarks(w, '  ')).score, writingMarks(w, '').final], [60, true], 'an empty answer waits for nobody')
})

/** Every text a question shows as a quote: a case, a message, a passage. */
const quoted = (blocks: ExamPart['intro']) => blocks.flatMap((b) => (b.t === 'quote' ? b.blocks.flatMap((x) => ('text' in x ? [x.text] : 'items' in x ? x.items : [])) : []))

for (const [id, exams] of [['logic', 3], ['financial-statements', 1], ['game-theory', 2], ['philosophy', 3], ['mergers-acquisitions', 4]] as const)
  test(`the built exams of ${id}: two written questions in a sitting, and no case that repeats or that a lesson already shows`, () => {
    const course = JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
    const built = course.exams as Exam[]
    assert.equal(built.length, exams)
    const taught = JSON.stringify([course.lessons, course.interludePlans, course.interludes, course.socratic])
    const texts: string[] = []
    const prompts: string[] = []
    for (const s of built.flatMap((e) => e.sittings)) {
      const questions = s.parts.flatMap((p) => p.questions)
      assert.equal(questions.filter((q) => q.type === 'writing').length, 2)
      texts.push(...s.parts.flatMap((p) => quoted(p.intro)), ...questions.flatMap((q) => quoted(q.prompt)))
      prompts.push(...questions.map((q) => JSON.stringify([q.prompt, q.type === 'writing' ? [] : q.options.map((o) => o.text)])))
    }
    assert.ok(texts.length)
    assert.equal(new Set(texts).size, texts.length)
    assert.equal(new Set(prompts).size, prompts.length)
    assert.deepEqual(texts.filter((t) => taught.includes(JSON.stringify(t).slice(1, -1))), [])
  })

test('the second sitting asks for new thinking: no right answer is worded as in the first', () => {
  const dir = new URL('../src/content/courses/', import.meta.url)
  let compared = 0
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    for (const e of (JSON.parse(readFileSync(new URL(f, dir), 'utf8')).exams ?? []) as Exam[]) {
      const [a, b] = e.sittings.map((s) =>
        s.parts.flatMap((p) => p.questions).flatMap((q) => (q.type === 'choice' ? [JSON.stringify(q.options.find((o) => o.id === q.answerId)!.text)] : [])))
      compared += a.length
      assert.deepEqual(b.filter((t) => a.includes(t)), [], `${f} ${e.id}`)
    }
  }
  assert.ok(compared > 0)
})
