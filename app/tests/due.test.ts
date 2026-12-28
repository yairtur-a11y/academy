// The number of waiting questions (due-core.ts) must be what the review can really show, for every built course.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { badge, canShow, questionsLeft, type DueCourse } from '../src/practice/due-core.ts'
import { reviewVersions, type Located, type ReviewState } from '../src/practice/review-select.ts'
import { markOne, unread, type ReviewInbox } from '../src/teacher/review-channel-core.ts'
import type { Lesson } from '../src/content.ts'

const read = (p: string) => JSON.parse(readFileSync(new URL(`../src/content/${p}`, import.meta.url), 'utf8'))
const catalog: (DueCourse & { id: string })[] = read('catalog.json')

test('every question of every course is counted exactly when the review can show it', () => {
  for (const c of catalog) {
    const course: { lessons: Lesson[]; glossary: { term: string }[] } = read(`courses/${c.id}.json`)
    const all = new Map<string, Located>(course.lessons.flatMap((lesson) => [...lesson.questions, ...lesson.reviewQuestions].map((question) => [question.id, { lesson, question }] as const)))
    const checks = course.lessons.filter((l) => l.mode === 'check').map((l) => l.id)
    // Half of the quizzes handed in, the others open.
    const submitted = Object.fromEntries(checks.map((id, i) => [id, i % 2 === 0]))
    const s: ReviewState = { completed: [], tries: {}, submitted }
    for (const id of all.keys()) assert.equal(canShow(id, c, submitted), reviewVersions(id, (x) => all.get(x), [], s, { alternates: false }).length > 0, `${c.id} ${id}`)
    for (const l of course.lessons) {
      for (const k of [`${l.id}-q${l.questions.length + 1}`, `${l.id}-r${l.reviewQuestions.length + 1}`, `${l.id}-q0`, `sec:${l.id}:${l.explain.length}`]) assert.equal(canShow(k, c, submitted), false, k)
      l.explain.forEach((_, i) => assert.ok(canShow(`sec:${l.id}:${i}`, c, submitted)))
    }
    for (const g of course.glossary) assert.ok(canShow(`term:${g.term}`, c, submitted))
  }
  assert.equal(canShow('term:אין מונח כזה', catalog[0], {}), false)
  assert.equal(canShow('u99-l99-q1', catalog[0], {}), false)
  assert.equal(canShow(`spell:${catalog[0].index[0].id}-q1:word`, catalog[0], {}), true)
})

test('the real number is said, and only the small badge is cut short', () => {
  assert.equal(questionsLeft(1), 'נשארה שאלה אחת')
  assert.equal(questionsLeft(137), 'נשארו 137 שאלות')
  assert.equal(badge(99), '99')
  assert.equal(badge(137), '99+')
})

test('opening one feedback marks only that one as read', () => {
  const f = (answer: string) => ({ answer, course: 'logic', item: 'x', lesson: null, prompt: 'p', verdict: 'good' as const, text: 't', result: 'r', received: '2026-12-26T08:00:00.000Z', read: false })
  const i: ReviewInbox = { results: ['r'], latest: { id: 'r', created: '2026-12-26T08:00:00.000Z', deep: false, report: [], read: false }, feedback: { a: f('a'), b: f('b') }, explain: {} }
  assert.equal(unread(i), 3)
  const a = markOne(i, 'a')
  assert.equal(unread(a), 2)
  assert.equal(a.feedback.b.read, false)
  assert.equal(markOne(a, 'a'), a, 'nothing to write the second time')
  assert.equal(markOne(a, 'no-such'), a)
  assert.equal(unread(markOne(a, 'report')), 1)
})
