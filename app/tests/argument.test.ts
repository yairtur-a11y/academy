// The "argument" tool: what stands when a premise falls, how a learner's map is judged, and the converter's checks.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseArgument } from '../scripts/argument.mjs'
import {
  EMPTY_FREE, NO_DOUBT, addStep, apply, canPredict, canSupport, evaluate, freeMap, freeText, hasCircle, judge, placed, readyFree, sameSteps,
  type ArgMap, type Step,
} from '../src/tools/argument-core.ts'

type Any = any // the demo course is plain JSON
const demo = JSON.parse(readFileSync(new URL('../src/content/courses/tools-demo.json', import.meta.url), 'utf8'))
const maps: Any[] = demo.lessons.find((l: Any) => l.number === 9).explain.flatMap((s: Any) => s.blocks).filter((b: Any) => b.t === 'tool').map((b: Any) => b.data)

const step = (s: string): Step => ({ from: s.split('>')[0].split('+').map((x) => x.trim()), to: s.split('>')[1].trim() })
const map = (n: number, conclusion: string, ...steps: string[]): ArgMap => ({
  claims: Array.from({ length: n }, (_, i) => ({ id: String(i + 1), text: `s${i + 1}` })), conclusion, steps: steps.map(step),
})
const end = (m: ArgMap, fallen: string[], rejected: number[] = []) => evaluate(m, { fallen, rejected })[m.conclusion]

test('linked premises fall together', () => {
  const m = map(3, '3', '1+2>3')
  assert.equal(end(m, []), 'held')
  assert.equal(end(m, ['1']), 'lost')
  assert.equal(end(m, ['2']), 'lost')
  assert.equal(end(m, [], [0]), 'lost')
  assert.equal(canPredict(m), false)
})

test('a separate reason keeps its support', () => {
  const m = map(4, '4', '1+2>4', '3>4')
  assert.equal(end(m, ['1']), 'fewer')
  assert.equal(end(m, ['3']), 'fewer')
  assert.equal(end(m, ['1', '3']), 'lost')
  assert.equal(end(m, [], [1]), 'fewer')
  assert.equal(canPredict(m), true)
})

test('a fall passes through a conclusion in the middle', () => {
  const m = map(5, '5', '1+2>3', '3+4>5')
  assert.equal(evaluate(m, { fallen: ['1'], rejected: [] })['3'], 'lost')
  assert.equal(end(m, ['1']), 'lost')
  const two = map(5, '5', '1>3', '2>3', '3+4>5')
  assert.equal(end(two, ['1']), 'fewer')
  assert.equal(end(two, ['1', '2']), 'lost')
})

test('a premise can serve two reasons', () => {
  const m = map(4, '4', '1+2>4', '1+3>4')
  assert.equal(end(m, ['2']), 'fewer')
  assert.equal(end(m, ['1']), 'lost')
})

test('objections: to a premise, to a step, and to the conclusion', () => {
  const m = map(4, '4', '1+2>4', '3>4')
  assert.deepEqual(apply(m, NO_DOUBT, { k: 'claim', id: '2' }).fallen, ['2'])
  assert.deepEqual(apply(m, NO_DOUBT, { k: 'step', i: 1 }).rejected, [1])
  assert.deepEqual(apply(m, NO_DOUBT, { k: 'claim', id: '4' }), NO_DOUBT)
  // A word that shifts breaks its own step, and the separate reason stays.
  const word = { k: 'word', word: 'w', i: 0 } as const
  assert.equal(evaluate(m, apply(m, NO_DOUBT, word))['4'], 'fewer')
  assert.ok(placed('word', word) && placed('s0', word))
  assert.ok(!placed('s1', word) && !placed('c1', word) && !placed('word', { k: 'step', i: 0 }))
})

test('a map is judged by its support, not by the order it was built in', () => {
  const real = [step('1+2>5'), step('3>5')]
  assert.equal(judge([step('3>5'), step('2+1>5')], [real], ['4']), 'right')
  assert.ok(sameSteps([step('2+1>5')], [step('1+2>5')]))
})

test('each kind of mistake gets its own name', () => {
  const real = [step('1+2>5'), step('3>5')]
  const j = (...s: string[]) => judge(s.map(step), [real], ['4'])
  assert.equal(j(), 'empty')
  assert.equal(j('1>5', '2>5', '3>5'), 'split')
  assert.equal(j('1+2+3>5'), 'merged')
  assert.equal(j('1+2>5', '3+4>5'), 'background')
  assert.equal(j('1+2>5'), 'missing')
  const mid = [step('1+2>3'), step('3+4>5')]
  assert.equal(judge([step('3>1'), step('1+4>5')], [mid], []), 'reversed')
  assert.equal(judge([step('1+2+4>5'), step('3>5')], [mid], []), 'place')
})

test('a second accepted structure is right too', () => {
  const a = [step('1+2>4'), step('3>4')]
  const b = [step('1+2+3>4')]
  assert.equal(judge(b, [a, b], []), 'right')
  assert.equal(judge(b, [a], []), 'merged')
})

test('part of a second accepted structure is unfinished, not wrong', () => {
  const a = [step('1+4+6>5'), step('3+5>2')]
  const b = [step('3>6'), ...a]
  assert.equal(judge([step('3>6')], [a, b], []), 'missing')
  assert.equal(judge([step('3>6'), step('1+4+6>5')], [a, b], []), 'missing')
  assert.notEqual(judge([step('3>6')], [a], []), 'missing')
})

test('building refuses circles and repeats', () => {
  const m = map(4, '4', '1>3', '3>4')
  assert.ok(hasCircle([step('1>2'), step('2>1')]))
  assert.equal(addStep(m.steps, ['3'], '1'), m.steps)
  assert.equal(addStep(m.steps, ['1'], '3'), m.steps)
  assert.equal(addStep(m.steps, [], '3'), m.steps)
  assert.equal(addStep(m.steps, ['2'], '4').length, 3)
  assert.deepEqual(canSupport(m, m.steps, '1'), ['2'])
})

test('the free map becomes a map and plain sentences', () => {
  const f = { ...EMPTY_FREE, claim: ' טענה ', reasons: [['א', ' ב  ב '], [''], ['ג']], objection: 'נגד', reply: '' }
  assert.equal(readyFree(EMPTY_FREE), false)
  assert.ok(readyFree(f))
  const m = freeMap(f)
  assert.equal(m.claims.length, 4)
  assert.equal(end(m, [m.claims[0].id]), 'fewer')
  assert.equal(freeText(f), 'הטענה שלי: טענה.\nנימוק 1: א. ב ב.\nנימוק 2: ג.\nההתנגדות החזקה ביותר: נגד.')
})

test('the demo has the four modes', () => {
  assert.deepEqual(maps.map((m) => m.mode), ['build', 'critique', 'check', 'free'])
  assert.equal(end(maps[0], ['3']), 'fewer')
  assert.equal(end(maps[2], ['1']), 'fewer')
  assert.deepEqual(maps[1].objections.map((o: Any) => o.target.k), ['claim', 'step', 'word', 'claim'])
})

// ---------- the converter ----------

const parse = (src: string): { errors: string[]; data: Any } => {
  const errors: string[] = []
  // A small stand-in for the converter's own helpers: paragraphs and lists, and fields by name.
  const blocksFrom = (s: string) => s.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) =>
    x.startsWith('- ') ? { t: 'ul', items: x.split('\n').map((l) => l.slice(2)) } : { t: 'p', text: x })
  const fields = (blocks: Any[], names: string[], lines: string[]) => {
    const pre: Any[] = []
    const out: Any = {}
    let cur: Any = null
    for (const b of blocks) {
      const m = b.t === 'p' ? b.text.match(new RegExp(`^(${names.join('|')}):\\s*([\\s\\S]*)$`)) : null
      if (m) {
        out[m[1]] = { text: m[2], blocks: m[2] ? [{ t: 'p', text: m[2] }] : [] }
        cur = lines.includes(m[1]) ? null : out[m[1]]
      } else (cur ? cur.blocks : pre).push(b)
    }
    return [pre, out]
  }
  const options = (items: string[]) => items.map((x, i) => ({ id: `o${i}`, label: x.slice(0, 2), text: x.slice(4) }))
  const data = parseArgument(src, 'test', { blocksFrom, fields, options, fail: (_: string, m: string) => void errors.push(m) })
  return { errors, data }
}
const src = (lines: string, mode = 'בנייה', after = 'הסבר: כך.') => `שאלה כלשהי\n\nמצב: ${mode}\n${lines}\n\n${after}`
const LINKED = '1: א\n2: ב\n3: ג\nמסקנה: 3\nתמיכה: 1 + 2 > מסקנה'

test('converter: a good map passes', () => {
  assert.deepEqual(parse(src(LINKED)).errors, [])
  assert.deepEqual(parse(src(`1: א\n2: ב\n3: ג\nמסקנה: 3\nתמיכה: 1 > מסקנה\nתמיכה: 2 > מסקנה\nגם נכון: 1 + 2 > מסקנה\nחיזוי: 1`)).errors, [])
})

test('converter: what stops the build', () => {
  const bad: [string, RegExp][] = [
    [src('1: א\n2: ב\n3: ג\nמסקנה: 3\nתמיכה: 1 > 2\nתמיכה: 2 > 1\nתמיכה: 1 > מסקנה'), /circle/],
    [src('1: א\n2: ב\n3: ג\nמסקנה: 3\nתמיכה: 1 > מסקנה'), /supports nothing/],
    [src(`${LINKED}\nמסקנה: 1`), /exactly one/],
    [src('1: א\n2: ב\n3: ג\n4: ד\nמסקנה: 3\nתמיכה: 1 > מסקנה\nתמיכה: 2 > 4'), /two ends/],
    [src(`${LINKED}\nחיזוי: 1`), /only one possible outcome/],
    [src(LINKED, 'בנייה', ''), /missing "הסבר:"/],
    [src(`${Array.from({ length: 9 }, (_, i) => `${i + 1}: א`).join('\n')}\nמסקנה: 9\nתמיכה: 1+2+3+4+5+6+7+8 > מסקנה`), /at most 8/],
    [src('1: א\nמסקנה: ב\nתמיכה: 1 > מסקנה'), /number the conclusion/],
    [src(`${LINKED}\nהתנגדות: נגד\nמענה: כן`, 'ביקורת'), /has no "תוקפת:"/],
    [src(`${LINKED}\nהתנגדות: נגד\nתוקפת: מילה חופש\nמענה: כן`, 'ביקורת'), /should look like/],
    [src(`${LINKED}\nהתנגדות: נגד\nתוקפת: מילה חופש | 2\nמענה: כן`, 'ביקורת'), /should name the step/],
    [src(LINKED, 'ביקורת'), /needs "חיזוי:" or "התנגדות:"/],
    [src(`${LINKED}\nהתנגדות: נגד\nתוקפת: 1 > מסקנה\nמענה: כן`, 'ביקורת'), /not one of/],
    [src('', 'חופשית'), /needs "תשובת מופת:"/],
    [src(LINKED, 'אחר'), /"מצב:" should be/],
  ]
  for (const [s, want] of bad) assert.ok(parse(s).errors.some((e) => want.test(e)), `${want} for:\n${s}\ngot ${parse(s).errors.join(' | ')}`)
})
