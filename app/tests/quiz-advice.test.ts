// After a quiz: the advice on how to go on belongs to the quiz, and not to its last question. And no "imaginary case" label.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import type { Lesson } from '../src/content.ts'

const dir = new URL('../src/content/courses/', import.meta.url)
const courses = readdirSync(dir).map((f) => ({ f, text: readFileSync(new URL(f, dir), 'utf8') }))

test('the advice after a quiz is apart from the feedback of its last question', () => {
  const quizzes = courses.flatMap(({ text }) => (JSON.parse(text).lessons as Lesson[]).filter((l) => l.mode === 'check'))
  assert.ok(quizzes.filter((l) => l.advice?.length).length >= 14)
  for (const l of quizzes) for (const q of l.questions) assert.ok(!q.principle.includes('המלצה להתקדמות'), q.id)
})

test('a case opens without the label "תרחיש מדומה"', () => {
  for (const { f, text } of courses) assert.doesNotMatch(text, /(תרחיש|מקרה) מדומה/, f)
})
