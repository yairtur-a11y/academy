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

test('bridge: what is left at each stop is worked out, and a wrong total is refused', () => {
  const b = PICTURES.bridge('הכנסות: 1,000\n- עלות: 1,200\n= הפסד\n+ מכירת מבנה: 700\n= רווח: 500')
  assert.ok(typeof b !== 'string' && b.t === 'bridge')
  assert.deepEqual(b.rows.map((r) => r.n), [1000, 1200, -200, 700, 500])
  assert.equal(b.zero, 16.67)
  assert.deepEqual(b.rows.map((r) => [r.at, r.width]), [[16.67, 83.33], [0, 100], [0, 16.67], [0, 58.33], [16.67, 41.66]], 'a step begins where the last one ended')
  assert.deepEqual(pictureLines(b)?.slice(1, 4), ['פחות עלות: 1200', 'הפסד: -200', 'ועוד מכירת מבנה: 700'])
  assert.equal(PICTURES.bridge('א: 10\n- ב: 3\n= ג: 6'), 'bridge: "ג" is 7, not 6')
  assert.equal(typeof PICTURES.bridge('א: 10\n- ב: 3\n- ג: 2'), 'string', 'no total at the end')
  assert.equal(typeof PICTURES.bridge('א: 10\n- ב: -3\n= ג'), 'string', 'two signs')
})

test('parts: one scale for all the bars, and one colour for each name', () => {
  const b = PICTURES.parts('- נכסים\n  נכסים: 1,000\n- מי מימן\n  חובות: 900\n  הון: 100\n- קטנה\n  הון: 500')
  assert.ok(typeof b !== 'string' && b.t === 'parts')
  assert.deepEqual(b.rows.map((r) => [r.sum, ...r.parts.map((p) => `${p.colour}:${p.width}`)]), [[1000, '0:100'], [1000, '1:90', '2:10'], [500, '2:50']])
  assert.equal(b.total, 'סך הכול')
  assert.deepEqual(pictureLines(PICTURES.parts('סכום: EBITDA\n- מפעל\n  פחת: 0.2\n  רווח: 4.8') as { t: string }), ['מפעל, EBITDA: 5', 'פחת: 0.2', 'רווח: 4.8'])
  assert.equal(typeof PICTURES.parts('- א\n  הון: -100'), 'string', 'a part below zero has no length')
  assert.equal(typeof PICTURES.parts('- א\n  a: 1\n  b: 1\n  c: 1\n  d: 1\n  e: 1'), 'string', 'five colours')
})

test('timing: one number for each period, and the sum of each line', () => {
  const b = PICTURES.timing('תקופות: שנה 1 / שנה 2\n- מזומן: -60 | 0\n- רווח: -30 | -30')
  assert.ok(typeof b !== 'string' && b.t === 'timing')
  assert.deepEqual(b.rows.map((r) => [r.sum, ...r.cells.map((c) => c.size)]), [[-60, 100, 0], [-60, 50, 50]])
  assert.deepEqual(pictureLines(b)?.slice(0, 2), ['מזומן, שנה 1: -60', 'מזומן, שנה 2: 0'])
  assert.equal(typeof PICTURES.timing('תקופות: א / ב\n- מזומן: 1 | 2\n- רווח: 3'), 'string', 'a period with no number')
  assert.equal(typeof PICTURES.timing('תקופות: א / ב\n- מזומן: 1 | 2'), 'string', 'one line')
})
