// The register of what was marked unclear (scripts/unclear.mjs), and the lesson to go on with (src/lesson/continue-core.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { takeMarks } from '../scripts/unclear.mjs'
import { continuePoint, isLook } from '../src/lesson/continue-core.ts'

const mark = (t: string, more: object = {}) => ({ t, course: 'logic', lesson: 'l1', kind: 'unclear', q: 'l1', answer: '', place: 'הסבר', ...more })

test('each mark enters the register once, and other log entries do not', () => {
  const log = [mark('2027-01-01'), mark('2027-01-02', { quote: 'הסקר' }), { ...mark('2027-01-03'), kind: 'practice' }]
  const once = takeMarks([], log)
  assert.deepEqual(once.map((m: { n: number; quote?: string }) => [m.n, m.quote]), [[1, undefined], [2, 'הסקר']])
  assert.deepEqual(takeMarks(once, log), once)
})

test('the same place marked again is counted while it is open, and is a new mark after it was closed', () => {
  const open = takeMarks([], [mark('2027-01-01'), mark('2027-01-02')])
  assert.deepEqual(open.map((m: { at: string[] }) => m.at), [['2027-01-01', '2027-01-02']])
  const closed = open.map((m: object) => ({ ...m, done: { at: '2027-01-03', what: 'נוסח מחדש' } }))
  const after = takeMarks(closed, [mark('2027-01-01'), mark('2027-01-02'), mark('2027-01-04')])
  assert.equal(after.length, 2)
  assert.equal(after[0].done.what, 'נוסח מחדש')
  assert.deepEqual([after[1].n, after[1].at, after[1].done], [2, ['2027-01-04'], null])
})

const index = ['l1', 'l2', 'l3', 'l4'].map((id) => ({ id }))

test('a look at the first screen of a lesson further on, or at a lesson already done, is not where the learner is', () => {
  const p = { active: { lessonId: 'l2', step: 3 }, completed: ['l1'] }
  assert.equal(isLook(index, p, 'l4', 0), true)
  assert.equal(isLook(index, p, 'l4', 1), false, 'reading on starts it')
  assert.equal(isLook(index, p, 'l1', 2), true)
  assert.equal(isLook(index, p, 'l2', 0), false)
  assert.equal(isLook(index, { active: null, completed: ['l1'] }, 'l2', 0), false, 'the next lesson starts at its first screen')
  assert.equal(isLook(index, { active: { lessonId: 'l4', step: 2 }, completed: ['l1'] }, 'l4', 0), false)
})

test('the lesson to go on with: the one in progress, or the first not done', () => {
  const at = (active: { lessonId: string; step: number } | null, completed: string[]) => {
    const c = continuePoint(index, { active, completed })
    return c && [c.lesson.id, c.step, c.inProgress]
  }
  assert.deepEqual(at({ lessonId: 'l2', step: 3 }, ['l1']), ['l2', 3, true])
  assert.deepEqual(at({ lessonId: 'l4', step: 2 }, ['l1']), ['l4', 2, true])
  assert.deepEqual(at({ lessonId: 'l4', step: 0 }, ['l1']), ['l2', 0, false], 'an old look that was saved')
  assert.deepEqual(at({ lessonId: 'l2', step: 0 }, ['l1']), ['l2', 0, true])
  assert.deepEqual(at(null, ['l1']), ['l2', 0, false])
  assert.equal(at(null, ['l1', 'l2', 'l3', 'l4']), null)
})
