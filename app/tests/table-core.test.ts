import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerOk, oneAnswer, rowNotes, spellingSlip } from '../src/lesson/table-core.ts'

test('one accepted answer, or several of them together, is right', () => {
  assert.ok(answerOk('hire / should hire', 'Hire'))
  assert.ok(answerOk('hire / should hire', 'hire / should hire'))
  assert.ok(answerOk('hire / should hire', 'hire/shouldhire'))
  assert.ok(answerOk('who / that', 'that, who'))
  assert.ok(!answerOk('hire / should hire', 'hire / hires'))
  assert.ok(!answerOk('hire', 'hire / hires'))
  assert.equal(oneAnswer('hire / should hire', 'hire, should hire'), 'hire')
  assert.equal(oneAnswer('hire / should hire', 'should hire'), 'should hire')
  assert.equal(oneAnswer('hire', 'hires'), 'hires')
  assert.ok(answerOk('1,200', '1200'))
  assert.ok(!answerOk('1/2', '1'))
})

test('a misspelled word in the right form is a slip', () => {
  for (const [right, typed, word] of [
    ['writing', 'writting', 'writing'],
    ['receives', 'recieves', 'receives'],
    ['beginning', 'begining', 'beginning'],
    ['leaving', 'leaveing', 'leaving'],
    ['written', 'writen', 'written'],
    ['been discharged', 'been dischargged', 'discharged'],
    ['receive / have received', 'have recieved', 'received'],
  ])
    assert.equal(spellingSlip(right, typed)?.word, word, `${typed} for ${right}`)
})

test('a different form or a different word is never a slip', () => {
  for (const [right, typed] of [
    ['works', 'work'],
    ['appears', 'appear'],
    ['drive', 'drove'],
    ['driving', 'drive'],
    ['written', 'wrotten'],
    ['writing', 'write'],
    ['receives', 'received'],
    ['approves', 'approve'],
    ['understood', 'understand'],
    ['choose', 'chose'],
    ['whose', "who's"],
    ['had', 'has'],
    ['left', 'leaved'],
    ['to close', 'close'],
    ['would close / could close', 'will close'],
    ['1200', '12000'],
  ])
    assert.equal(spellingSlip(right, typed), null, `${typed} for ${right}`)
  assert.equal(spellingSlip('writing', 'writing'), null)
  assert.equal(spellingSlip('meeting', 'meetin', 'We ___ (meetin)'), null)
})

test('an explanation is split only when every row has its own paragraph', () => {
  const n = rowNotes('משפט 1 א.\n\nIt works. ✓\n\nבמשפט 2 ב.\n\n- כלל כללי.', 2)
  assert.deepEqual(n, { rows: ['משפט 1 א.\n\nIt works. ✓', 'במשפט 2 ב.'], general: '- כלל כללי.' })
  assert.equal(rowNotes('משפט 1 ומשפט 3 יחד.\n\nמשפט 2 ב.', 3), null)
  assert.equal(rowNotes('הסבר אחד לכול.', 3), null)
  assert.equal(rowNotes('משפט 1 א.\n\nמשפט 3 ג.', 3), null)
})
