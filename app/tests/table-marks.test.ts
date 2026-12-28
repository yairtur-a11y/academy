// Marking a table answer cell by cell: where a spelling slip is forgiven, and where spelling is what the cell checks.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expected, practicePoints, slipWords, tableCorrect, tableMarks, tableOutcomes, teachesSpelling, type TableQuestion } from '../src/lesson/table-marks.ts'

const table = (answers: string[], labels: { skill?: string; ideas?: string[] }) =>
  ({ id: 't', type: 'fillTable', answerId: '', table: { rows: answers.map((v) => [{ text: 'We ___ it.' }, { blank: true, v }]) }, ...labels }) as unknown as TableQuestion

test('a mixed exam table: a slip is forgiven in a grammar cell and is a mistake in a spelling cell', () => {
  const q = table(['written', 'occurred', 'received'], { ideas: ['סביל', 'איות: מתי כותבים אות כפולה', 'איות: ie או ei'] })
  assert.deepEqual([0, 1, 2].map((i) => teachesSpelling(q, i)), [false, true, true])
  assert.deepEqual(tableMarks(q, 'writen|occured|receeved'), [true, false, false])
  assert.deepEqual(tableOutcomes(q, 'writen|occured|'), ['right', 'wrong', 'empty'])
  assert.deepEqual(slipWords(q, 'writen|occured|receeved'), ['written'], 'only the forgiven word is shown as a slip')
  assert.equal(tableCorrect(q, 'writen|occurred|received'), true)
  assert.equal(tableCorrect(q, 'written|occured|received'), false)
})

test('one idea for the whole table covers every cell, and a cell with no idea forgives', () => {
  assert.deepEqual(tableMarks(table(['occurred', 'received'], { ideas: ['איות: חזרה מעורבת'] }), 'occured|receeved'), [false, false])
  assert.deepEqual(tableMarks(table(['occurred', 'received'], { ideas: ['סביל'] }), 'occured|receeved'), [true, true])
  assert.deepEqual(tableMarks(table(['occurred', 'received'], { ideas: ['', 'איות: ie או ei'] }), 'occured|receeved'), [true, false])
})

test('a lesson table still follows its skill', () => {
  assert.deepEqual(tableMarks(table(['occurred'], { skill: 'איות: מתי כותבים אות כפולה' }), 'occured'), [false])
  assert.deepEqual(tableMarks(table(['occurred'], { skill: 'זמנים' }), 'occured'), [true])
})

test('every spelling cell of the built exams rejects a dropped letter, and accepts the right answer', () => {
  const { exams } = JSON.parse(readFileSync(new URL('../src/content/courses/english-2.json', import.meta.url), 'utf8'))
  let checked = 0
  for (const exam of exams)
    for (const sitting of exam.sittings)
      for (const q of sitting.parts.flatMap((p: { questions: TableQuestion[] }) => p.questions).filter((x: TableQuestion) => x.type === 'fillTable') as TableQuestion[]) {
        const right = expected(q).map((v) => v.split(' / ')[0])
        assert.ok(tableMarks(q, right.join('|')).every(Boolean), q.id)
        right.forEach((word, i) => {
          if (!teachesSpelling(q, i)) return
          checked++
          for (let at = 1; at < word.length; at++) {
            const typed = right.with(i, word.slice(0, at) + word.slice(at + 1))
            assert.equal(tableMarks(q, typed.join('|'))[i], false, `${q.id}: ${typed[i]} for ${word}`)
          }
        })
      }
  assert.ok(checked >= 4)
})

test('practice points: a table at least half right on the first try is half a point, and the second try adds nothing', () => {
  const q = { ...table(['lost / been losing', 'be', 'have missed', 'take'], { skill: 'is said to' }), answerId: 'ok' } as TableQuestion
  assert.equal(practicePoints(q, ['ok']), 1)
  assert.equal(practicePoints(q, ['lost|being|havemissed|take', 'ok']), 0.5)
  assert.equal(practicePoints(q, ['lost|being|havemissed|take', 'lost|been|havemissed|take']), 0.5)
  assert.equal(practicePoints(q, ['lost|being|missed|take', 'ok']), 0.5)
  assert.equal(practicePoints(q, ['lost|being|missed|taken', 'ok']), 0)
  assert.equal(practicePoints(q, []), 0)
  const choice = { id: 'c', type: 'choice', answerId: 'b', options: [] } as unknown as TableQuestion
  assert.equal(practicePoints(choice, ['b']), 1)
  assert.equal(practicePoints(choice, ['a', 'b']), 0)
})
