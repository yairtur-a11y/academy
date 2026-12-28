import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joinAnswers, numberedTail, splitAnswers } from '../src/lesson/answer-fields.ts'

test('a prompt that ends with numbered questions is split into lead and questions', () => {
  const r = numberedTail('מקרה מהעבודה.\n\nענה על השאלות:\n\n1. מה היית בודק?\n2. איזו עובדה?\n3. למה?')
  assert.deepEqual(r.items, ['מה היית בודק?', 'איזו עובדה?', 'למה?'])
  assert.equal(r.lead, 'מקרה מהעבודה.\n\nענה על השאלות:')
})

test('a prompt with no numbered questions, or only one, stays whole', () => {
  assert.deepEqual(numberedTail('כתוב בשני משפטים.').items, [])
  assert.deepEqual(numberedTail('הסבר.\n\n1. רק שאלה אחת').items, [])
  assert.deepEqual(numberedTail('ב-2019 היו 3. עכשיו יש 4.').items, [])
})

test('answers round-trip through one saved text', () => {
  const parts = ['ראשון', 'שני\nעם שורה', 'שלישי']
  assert.deepEqual(splitAnswers(joinAnswers(parts), 3), parts)
})

test('empty fields are left out and come back empty', () => {
  const text = joinAnswers(['', 'רק השני', ''])
  assert.equal(text, '2. רק השני')
  assert.deepEqual(splitAnswers(text, 3), ['', 'רק השני', ''])
  assert.equal(joinAnswers(['', ' ', '']), '')
})

test('a text written before the fields existed opens whole in the first field', () => {
  const old = 'מה שדורש הסבר הוא ההשבתה.\n\nההסבר הוא העומס.'
  assert.deepEqual(splitAnswers(old, 3), [old, '', ''])
})

test('text appended before the numbering is kept in the first field', () => {
  assert.deepEqual(splitAnswers('טיוטה ישנה\n\n1. חדש\n\n2. שני', 2), ['טיוטה ישנה\n\nחדש', 'שני'])
})

test('a number that is out of order or beyond the questions is not a field marker', () => {
  assert.deepEqual(splitAnswers('1. א\n\n5. לא שדה\n\n2. ב', 2), ['א\n\n5. לא שדה', 'ב'])
})

test('one question keeps a single plain field', () => {
  assert.deepEqual(splitAnswers('1. טקסט', 1), ['1. טקסט'])
  assert.equal(joinAnswers(['טקסט']), 'טקסט')
})
