import test from 'node:test'
import assert from 'node:assert/strict'
import { boldColon, splitLeadIn } from '../src/lead-in.ts'

test('the sentence that introduces an example is split from the explanation before it', () => {
  assert.deepEqual(splitLeadIn('אבל אותו פרט יכול להיות חלק מנימוק בטיעון אחר. נניח שהמזכירה הייתה כותבת:'), {
    before: 'אבל אותו פרט יכול להיות חלק מנימוק בטיעון אחר.',
    lead: 'נניח שהמזכירה הייתה כותבת:',
  })
  assert.deepEqual(splitLeadIn('למשל:'), { before: '', lead: 'למשל:' })
  assert.equal(splitLeadIn('משפט רגיל.'), null)
})

test('a bold phrase is never cut in the middle', () => {
  assert.deepEqual(splitLeadIn('**קודם. אחר כך** נאמר:'), { before: '', lead: '**קודם. אחר כך** נאמר:' })
  assert.deepEqual(splitLeadIn('**כלל.** המנהל אמר:'), { before: '**כלל.**', lead: 'המנהל אמר:' })
})

test('a colon that ends a bold phrase leaves the bold; a colon in the middle stays', () => {
  assert.deepEqual(boldColon('לכן:'), ['לכן', ':'])
  assert.deepEqual(boldColon('שלב 1: מה המסקנה'), ['שלב 1: מה המסקנה', ''])
  assert.deepEqual(boldColon('\u2066have\u2069:'), ['\u2066have\u2069', ':'])
})
