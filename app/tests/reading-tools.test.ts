// The "read" and "effect" tools: the converter's checks, on the demo course, and the rules of the answers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseEffect } from '../scripts/reading-tools.mjs'
import { asksMissing, directionOf, judgeRead, readyToCheck, toggleRow, valueBefore } from '../src/tools/tools-core.ts'

const demo = JSON.parse(readFileSync(new URL('../src/content/courses/tools-demo.json', import.meta.url), 'utf8'))
const tools = demo.lessons
  .find((l: { number: number }) => l.number === 6)
  .explain.flatMap((s: { blocks: { t: string }[] }) => s.blocks)
  .filter((b: { t: string }) => b.t === 'tool')

test('read: rows are found by name, and the missing document is kept', () => {
  const [guided, check] = tools.map((t: { data: unknown }) => t.data)
  assert.equal(guided.level, 'guided')
  assert.deepEqual(guided.questions[0].key, ['0:2', '1:0'])
  assert.deepEqual(guided.questions[0].also, ['0:1'])
  assert.equal(guided.questions[1].missing, 'חוזה השכירות')
  assert.equal(check.level, 'check')
  assert.equal(check.writing.criteria.length, 2)
})

test('read: an answer is right with its evidence, weak without it, and wrong otherwise', () => {
  const q = { accept: ['מעורב', 'מדאיג'], key: ['0:2'], also: ['0:1'], missing: null }
  assert.equal(judgeRead(q, { a: 'מדאיג', rows: ['0:0', '0:2'] }), 'right')
  assert.equal(judgeRead(q, { a: 'מעורב', rows: ['0:1'] }), 'weak')
  assert.equal(judgeRead(q, { a: 'טוב', rows: ['0:2'] }), 'wrong')
  assert.equal(judgeRead(q, { rows: [] }), 'wrong')
  const m = { accept: ['לא ידוע'], key: [], also: [], missing: 'מאזן' }
  assert.equal(judgeRead(m, { a: 'לא ידוע', rows: [], miss: 'מאזן' }), 'right')
  assert.equal(judgeRead(m, { a: 'לא ידוע', rows: [], miss: 'תזרים' }), 'weak')
})

test('read: two rows at most, and a missing document is asked for only with the last answer', () => {
  assert.deepEqual(toggleRow(['a', 'b'], 'c'), ['b', 'c'])
  assert.deepEqual(toggleRow(['a', 'b'], 'a'), ['b'])
  const answers = ['טוב', 'לא ידוע']
  assert.equal(asksMissing('לא ידוע', answers, ['מאזן']), true)
  assert.equal(asksMissing('לא ידוע', answers, []), false)
  assert.equal(readyToCheck({ a: 'לא ידוע', rows: [] }, answers, ['מאזן']), false)
  assert.equal(readyToCheck({ a: 'טוב', rows: ['0:1'] }, answers, ['מאזן']), true)
})

test('effect: each event starts where the last one ended', () => {
  const d = tools[2].data
  assert.equal(valueBefore(100, 'cash', d.events, 1), 150)
  assert.equal(directionOf(d.events[1].change.cash), 'down')
  assert.equal(directionOf(undefined), 'same')
})

test('effect: the build stops when the balance does not hold', () => {
  const problems: string[] = []
  const block = (change: string) => ({
    blocksFrom: () => [],
    splitAt: () => [[], [{ heading: 'אירוע 1: מכירה', blocks: [] }]],
    fields: () => [[], { 'שינוי': { text: change }, 'הסבר': { blocks: [{ t: 'p', text: 'x' }] } }],
    fail: (_: string, m: string) => problems.push(m),
  })
  const src = 'שורה: cash | מזומן | נכס | 100\nשורה: equity | הון | הון | 100'
  parseEffect(src, 'test', block('cash +10, equity +10'))
  assert.deepEqual(problems, [])
  parseEffect(src, 'test', block('cash +10'))
  assert.match(problems.join(), /assets are 110, but debts and equity are 100/)
})
