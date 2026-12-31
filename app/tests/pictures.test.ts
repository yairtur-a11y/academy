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

const TABLE = '| | שוק | נמל |\n| --- | --- | --- |\n| שוק | 2, 7 | 9, 4 |\n| נמל | 6, 8 | 3, 5 |'
const payoff = (mark: string, table = TABLE) => PICTURES.payoff(`שמות: אני / המתחרה\nמסמנים: ${mark}\n${table}`)
const best = (b: ReturnType<typeof payoff>) => (typeof b === 'string' || b.t !== 'payoff' ? b : b.rows.map((r) => r.map((c) => c.best.map(Number).join(''))))

test('payoff: the best number of each side is worked out, not written', () => {
  assert.deepEqual(best(payoff('המתחרה')), [['01', '00'], ['01', '00']], 'theirs: compared along a row')
  assert.deepEqual(best(payoff('אני')), [['00', '10'], ['10', '00']], 'mine: compared down a column')
  assert.deepEqual(best(payoff('יציב')), [['01', '10'], ['11', '00']])
  const lines = pictureLines(payoff('יציב') as { t: string })
  assert.equal(lines?.[2], 'אני: נמל, המתחרה: שוק - 6, 8 (יציב)')
  assert.deepEqual(best(payoff('אני', TABLE.replace(/, \d/g, ''))), [['0', '1'], ['1', '0']].map((r) => r.map((c) => `${c}0`)), 'one number in a cell')
  assert.equal(typeof payoff('יציב', TABLE.replace(/, \d/g, '')), 'string', 'stable cells need both numbers')
  assert.equal(typeof payoff('מישהו אחר'), 'string')
  assert.equal(typeof payoff('אני', TABLE.replace('9, 4', '9')), 'string', 'a cell with a number missing')
})

test('range: whether the two sides overlap, and by how much, is worked out', () => {
  const b = PICTURES.range('- לפני\n  המוכר: 70 ומעלה\n  הקונה: עד 100\n  = הערה\n- אחרי\n  המוכר: 90 ומעלה\n  הקונה: עד 80')
  assert.ok(typeof b !== 'string' && b.t === 'range')
  assert.deepEqual(b.rows.map((r) => r.says), ['יש טווח: בין 70 ל-100. הרוחב שלו: 30.', 'אין טווח. חסרים 10.'])
  assert.deepEqual(b.rows.map((r) => [r.from.pct, r.to.pct]), [[20, 80], [60, 40]], 'one scale for all the drawings')
  assert.deepEqual(pictureLines(b)?.slice(0, 5), ['לפני', 'המוכר: 70 ומעלה', 'הקונה: עד 100', 'יש טווח: בין 70 ל-100. הרוחב שלו: 30.', 'הערה'])
  assert.equal(typeof PICTURES.range('- א\n  המוכר: 70 ומעלה'), 'string', 'one side')
  assert.equal(typeof PICTURES.range('- א\n  המוכר: 70 ומעלה\n  הקונה: עד 70'), 'string', 'the same number')
  assert.equal(typeof PICTURES.range('- א\n  המוכר: 70 ומעלה\n  הקונה: 100'), 'string', 'which way is not said')
})

test('turns: from the last decision to the first, and the best option of each', () => {
  const b = PICTURES.turns('1. החברה | להסכים?\n   להסכים: -10\n   לסרב: -30\n2. הלקוח | כמה לשלם?\n   50: 40\n   20: 70 | החברה תסכים')
  assert.deepEqual(typeof b !== 'string' && b.t === 'turns' && b.steps.map((s) => s.options.map((o) => o.best)), [[true, false], [false, true]])
  assert.deepEqual(pictureLines(b as { t: string })?.slice(3), ['הלקוח: כמה לשלם?', '50: 40', '20: 70, החברה תסכים (עדיף)'])
  assert.equal(typeof PICTURES.turns('1. א | ב?\n   כן: 1\n   לא: 2'), 'string', 'one decision')
  assert.equal(typeof PICTURES.turns('1. א | ב?\n   כן: 1\n   לא: 1\n2. א | ב?\n   כן: 1\n   לא: 2'), 'string', 'a tie')
})
