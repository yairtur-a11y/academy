// The practice after an exam (exam-practice.ts): which ideas, which questions, and never the review itself. Synthetic answers only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Exam, ExamPart, ExamQuestion } from '../src/practice/exam-core.ts'
import { practiceRound, practisedIdeas, weakIdeas, type Outcome } from '../src/practice/exam-practice.ts'
import { hasMet, type Located, type ReviewState } from '../src/practice/review-select.ts'

const q = (id: string, ideas: string[], type = 'choice') => ({ id, ideas, type }) as unknown as ExamQuestion
const part = (...questions: ExamQuestion[]): ExamPart[] => [{ title: '', points: 100, intro: [], questions }]
const from = (o: Record<string, Outcome[] | null>) => (x: ExamQuestion) => o[x.id]

test('wrong answers come first, the most mistakes first, and empty ones only after them', () => {
  const parts = part(q('1', ['א']), q('2', ['ב']), q('t', ['ג', 'ב', '', 'ד']), q('5', ['ה']))
  const weak = weakIdeas(parts, from({ 1: ['wrong'], 2: ['wrong'], t: ['empty', 'wrong', 'wrong', 'right'], 5: ['empty'] }))
  assert.deepEqual(weak, [
    { idea: 'ב', wrong: 2, empty: 0 },
    { idea: 'א', wrong: 1, empty: 0 },
    { idea: 'ג', wrong: 0, empty: 1 },
    { idea: 'ה', wrong: 0, empty: 1 },
  ])
})

test('no mistakes, or mistakes in writing only, give nothing to practise', () => {
  assert.deepEqual(weakIdeas(part(q('1', ['א'])), from({ 1: ['right'] })), [])
  assert.deepEqual(weakIdeas(part(q('w', ['א', 'ב'], 'writing')), from({ w: null })), [])
})

const at = (id: string, skill: string, over: { review?: boolean; lesson?: string; mode?: string } = {}): Located => {
  const question = { id, skill, type: 'choice', prompt: [], options: [], answerId: 'a' }
  return {
    question,
    lesson: { id: over.lesson ?? 'l1', mode: over.mode ?? 'practice', caseText: [], example: null, questions: over.review ? [] : [question], reviewQuestions: over.review ? [question] : [] },
  } as unknown as Located
}
const state = (over: Partial<ReviewState> = {}): ReviewState => ({ completed: ['l1'], tries: {}, submitted: {}, ...over })
const weak = (...ideas: string[]) => ideas.map((idea) => ({ idea, wrong: 1, empty: 0 }))
const never = () => ''

test('a round has up to three ideas, one question each, a new review question first', () => {
  const all = ['א', 'ב', 'ג', 'ד'].flatMap((s) => [at(`${s}1`, s), at(`${s}r`, s, { review: true })])
  assert.deepEqual(practiceRound(weak('א', 'ב', 'ג', 'ד'), [], all, state(), never).map((x) => x.show), ['אr', 'בr', 'גr'])
  const seen = (id: string) => (id === 'אr' ? '2026-12-24T08:00:00.000Z' : '')
  assert.equal(practiceRound(weak('א'), [], all, state(), seen)[0].show, 'א1')
  assert.deepEqual(practiceRound(weak('א', 'ב', 'ג', 'ד'), ['א', 'ב', 'ג'], all, state(), never).map((x) => x.idea), ['ד'])
})

test('an idea without a question that may be shown is passed over', () => {
  const all = [at('א1', 'א', { lesson: 'l9' }), at('ב1', 'ב', { lesson: 'q', mode: 'check' }), at('ג1', 'ג')]
  assert.deepEqual(practiceRound(weak('א', 'ב', 'ג', 'ד'), [], all, state({ completed: ['l1', 'q'] }), never).map((x) => x.show), ['ג1'])
  assert.deepEqual(practiceRound(weak('ד'), [], all, state(), never), [])
})

test('what was practised is read from the tools, and anything else there counts as nothing', () => {
  assert.deepEqual(practisedIdeas({ 'examPractice:m': { a: ['א'] } }, 'm', 'a'), ['א'])
  assert.deepEqual(practisedIdeas({ 'examPractice:m': { a: 'x' } }, 'm', 'a'), [])
  assert.deepEqual(practisedIdeas({}, 'm', 'b'), [])
})

test('in the built courses every idea of an exam has a question to practise once its lessons are done', () => {
  for (const id of ['logic', 'english-2']) {
    const c = JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
    const all: Located[] = c.lessons.flatMap((lesson: Located['lesson']) => [...lesson.questions, ...lesson.reviewQuestions].map((question) => ({ lesson, question })))
    for (const exam of c.exams as Exam[]) {
      const done = c.lessons.filter((l: { number: number }) => l.number >= exam.from && l.number <= exam.to).map((l: { id: string }) => l.id)
      const s = state({ completed: done, submitted: Object.fromEntries(done.map((x: string) => [x, true])) })
      for (const sitting of exam.sittings) {
        const ideas = [...new Set(sitting.parts.flatMap((x) => x.questions).filter((x) => x.type !== 'writing').flatMap((x) => x.ideas).filter(Boolean))]
        for (const idea of ideas) {
          const [item] = practiceRound(weak(idea), [], all, s, never)
          assert.ok(item, `${id} ${idea}`)
          assert.ok(hasMet(all.find((x) => x.question.id === item.show)!, s))
          assert.ok(!item.show.startsWith('exam-'))
        }
      }
    }
  }
})
