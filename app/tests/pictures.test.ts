// Pictures in an explanation: what each fence becomes, and what the build refuses.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PICTURES, pictureLines } from '../scripts/pictures.mjs'

test('states: rows of marked and empty squares, each with its note', () => {
  assert.deepEqual(PICTURES.states('סימון: חתום, לא חתום\n- [xx-] שניים\n  הערה.\n- [--] אף אחד'), {
    t: 'states',
    on: 'חתום',
    off: 'לא חתום',
    rows: [
      { marks: [true, true, false], text: 'שניים', note: 'הערה.' },
      { marks: [false, false], text: 'אף אחד', note: '' },
    ],
  })
  assert.equal(typeof PICTURES.states('- [xx] בלי סימון'), 'string')
  assert.equal(typeof PICTURES.states('סימון: א, ב\n- בלי משבצות'), 'string')
})

test('links: who is connected to what, and one with no link stays in the drawing', () => {
  const b = PICTURES.links('- כותרת\n  דנה: א, ב\n  עומר:\n  = הערה')
  assert.deepEqual(b, { t: 'links', rows: [{ text: 'כותרת', from: ['דנה', 'עומר'], to: ['א', 'ב'], links: [[0, 0], [0, 1]], note: 'הערה' }] })
  const time = PICTURES.links('- כותרת\n  נותק: 9:30')
  assert.deepEqual(typeof time !== 'string' && time.t === 'links' && time.rows[0].to, ['9:30'], 'a name can be a time')
  assert.equal(typeof PICTURES.links('- כותרת\n  דנה:'), 'string', 'no link')
  assert.equal(typeof PICTURES.links('- כותרת\n  שם ארוך מאוד: א'), 'string', 'a name too long for a phone')
})

test('path: every question but the last has one answer that goes on', () => {
  const b = PICTURES.path('1. ראשונה?\n   כן: סוף.\n   לא: ממשיכים\n2. שנייה?\n   כן: כך.\n   לא: אחרת.')
  assert.deepEqual(b, { t: 'path', steps: [{ ask: 'ראשונה?', yes: 'סוף.', no: null }, { ask: 'שנייה?', yes: 'כך.', no: 'אחרת.' }] })
  assert.deepEqual(pictureLines(b as { t: string }), ['ראשונה?', 'כן: סוף.', 'שנייה?', 'כן: כך.', 'לא: אחרת.'])
  assert.equal(typeof PICTURES.path('1. ראשונה?\n   כן: סוף.\n   לא: סוף.\n2. שנייה?\n   כן: כך.\n   לא: אחרת.'), 'string', 'nothing leads to the second')
  assert.equal(typeof PICTURES.path('1. ראשונה?\n   כן: סוף.\n   לא: ממשיכים'), 'string', 'one question')
  assert.equal(pictureLines({ t: 'p' }), null)
})
