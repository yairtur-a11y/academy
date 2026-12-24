// Ideas and skills: every scored answer names the idea it checks, and every idea belongs to one skill. Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { labelProblems, readSkillMap } from '../scripts/coverage.mjs'
import { examIdeas } from '../scripts/exam-ideas.mjs'

const q = (id: string, skill: string) => ({ id, skill })
const course = (over: { questions?: unknown[]; reviewQuestions?: unknown[] } = {}) => ({
  lessons: [{ questions: [q('1', 'א'), q('2', 'א')], reviewQuestions: [q('3', 'א'), q('4', 'א')], ...over }],
})
const map = (...labels: string[][]) => ({ skills: labels.map((l, i) => ({ id: `x.${i}`, labels: l })), labelsLater: null })

test('a course whose ideas are all linked has no problems', () => {
  assert.deepEqual(labelProblems(course(), map(['א'])), [])
})

test('each broken rule is reported, so --check stops the publishing', () => {
  const one = (c: unknown, m: unknown, re: RegExp) => {
    const p = labelProblems(c, m)
    assert.ok(p.some((x: string) => re.test(x)), `${re} in ${JSON.stringify(p)}`)
  }
  one(course({ questions: [q('1', ''), q('2', 'א')] }), map(['א']), /^1: the question has no idea/)
  one(course({ questions: [q('1', 'א')] }), map(['א']), /has 3 questions/)
  one(course({ questions: [q('1', 'א'), q('2', 'א'), q('5', 'א')], reviewQuestions: [q('3', 'א')] }), map(['א']), /1 of them review/)
  one(course(), map(['ב']), /belongs to no skill/)
  one(course(), map(['א', 'ב']), /no question has the idea "ב"/)
  one(course(), map(['א'], ['א']), /listed twice/)
  one(course(), map(['א'], []), /x\.1: no idea belongs/)
})

test('a course may say its links come later, but its questions are still checked', () => {
  const later = { skills: [{ id: 'x.a' }], labelsLater: 'בשכתוב' }
  assert.deepEqual(labelProblems(course(), later), [])
  assert.equal(labelProblems(course({ questions: [q('1', '')] }), later).length, 2)
  const block = (v: unknown) => '```academy-skills\n' + JSON.stringify(v) + '\n```\n'
  const skill = { id: 'x.a', title: 't', lessons: ['l'], central: true }
  assert.throws(() => readSkillMap(block({ labelsLater: ' ', skills: [skill] }), 'x'), /labelsLater/)
  assert.throws(() => readSkillMap(block({ skills: [{ ...skill, labels: 'א' }] }), 'x'), /labels/)
})

test('the build refuses an exam answer without an idea, with an unknown one, or with a wrong number of them', () => {
  const known = new Set(['א', 'ב'])
  assert.deepEqual(examIdeas('א', 3, known), { ideas: ['א'], problem: null })
  assert.deepEqual(examIdeas('א | - | ב', 3, known), { ideas: ['א', '', 'ב'], problem: null })
  assert.match(examIdeas(undefined, 1, known).problem!, /missing/)
  assert.match(examIdeas('ג', 1, known).problem!, /"ג"/)
  assert.match(examIdeas('א | ב', 3, known).problem!, /3 answers/)
  assert.match(examIdeas('א | | ב', 3, known).problem!, /empty/)
})

test('every scored answer of a built exam names an idea of its lessons, and the label is not in the text', () => {
  const catalog = JSON.parse(readFileSync(new URL('../src/content/catalog.json', import.meta.url), 'utf8')) as { id: string }[]
  let exams = 0
  for (const { id } of catalog) {
    const c = JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
    for (const e of c.exams ?? []) {
      exams++
      for (const s of e.sittings)
        for (const x of s.parts.flatMap((p: { questions: unknown[] }) => p.questions)) {
          const answers = x.criteria?.length ?? x.table?.rows.flat().filter((cell: { blank?: boolean }) => cell.blank).length ?? 1
          assert.ok(x.ideas.length === 1 || x.ideas.length === answers, x.id)
          assert.doesNotMatch(JSON.stringify(x.prompt), /\*\*מיומנות/, x.id)
          assert.equal(x.skill ?? '', '', `${x.id}: marking must not depend on the label`)
        }
    }
  }
  assert.ok(exams >= 2)
})
