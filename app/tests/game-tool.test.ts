// The "game" tool: the rules of the opponents, and the converter's checks of what an author claims.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseGame } from '../scripts/game-tool.mjs'
import {
  MAX_ROUNDS, averageOf, bestOffers, bestPack, chain, deck, pileTree, playTable, playTalk, playTree, priceFrom, roundsOf, stablePairs, totals, tryPlan, worth,
  type MoveTree, type Offer, type Rival, type Table,
} from '../src/tools/game-core.ts'

type Any = any // the demo course is plain JSON
const demo = JSON.parse(readFileSync(new URL('../src/content/courses/tools-demo.json', import.meta.url), 'utf8'))
const games = (n: number): Any[] =>
  demo.lessons.find((l: Any) => l.number === n).explain.flatMap((s: Any) => s.blocks).filter((b: Any) => b.t === 'tool').map((b: Any) => b.data)

const DILEMMA: Table['pay'] = [[[50, 50], [20, 60]], [[60, 20], [30, 30]]]
const table = (rival: Rival, extra: Partial<Table> = {}): Table => ({
  mine: ['a', 'b'], theirs: ['a', 'b'], pay: DILEMMA, rounds: 10, more: null, rivals: [rival], slip: null, ...extra,
})

test('deck: keeps the weights, and the same seed gives the same order', () => {
  const cards = deck([75, 25], 8, 5)
  assert.equal(cards.filter((c) => c === 0).length, 6)
  assert.deepEqual(cards, deck([75, 25], 8, 5))
  assert.equal(deck([50, 50], 7, 1).length, 7)
})

test('table: a copying opponent repeats the last move, and a grudge lasts', () => {
  const copy: Rival = { k: 'copy', first: 0 }
  assert.deepEqual(playTable(table(copy), copy, 1, [1, 0, 0]).map((r) => r.them), [0, 1, 0])
  const grudge: Rival = { k: 'grudge', good: 0 }
  assert.deepEqual(playTable(table(grudge), grudge, 1, [0, 1, 0, 0]).map((r) => r.them), [0, 0, 1, 1])
})

test('table: one deliberate slip, and three ways to answer it', () => {
  const copy: Rival = { k: 'copy', first: 0 }
  const d = table(copy, { slip: 3 })
  assert.equal(tryPlan(d, copy, 1, { k: 'copy', good: 0 })[0], 420)
  assert.equal(tryPlan(d, copy, 1, { k: 'forgive', good: 0 })[0], 470)
  assert.equal(tryPlan(d, copy, 1, { k: 'grudge', good: 0 })[0], 360)
})

test('table: best replies walk to the stable pair', () => {
  const pay: Table['pay'] = [[[4, 4], [6, 2], [7, 3]], [[2, 6], [5, 5], [9, 3]], [[3, 7], [3, 9], [8, 8]]]
  assert.deepEqual(stablePairs(pay), [{ me: 0, them: 0 }])
  assert.deepEqual(chain({ pay }, 2).map((x) => x.move), [2, 1, 0, 0])
})

test('table: a habit is used against the learner', () => {
  const guard: Table['pay'] = [[[0, 0], [-20, 20]], [[-20, 20], [0, 0]]]
  const habits: Rival = { k: 'habits' }
  const d = table(habits, { pay: guard })
  const rounds = playTable(d, habits, 3, [0, 0, 0, 0])
  assert.deepEqual(rounds.slice(1).map((r) => r.them), [1, 1, 1])
  assert.ok(totals(d, rounds)[0] <= -60)
})

test('table: an open end is drawn once per game and is capped', () => {
  const lengths = Array.from({ length: 3000 }, (_, i) => roundsOf({ rounds: 1, more: 80 }, i * 7919))
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length
  assert.ok(mean > 4.6 && mean < 5.3, String(mean))
  assert.ok(Math.max(...lengths) <= MAX_ROUNDS)
})

test('moves: the threat is empty without another supplier, and real with one', () => {
  const [threat] = games(8)
  const { steps, pay } = playTree(threat.tree, 1, 0, [1])
  assert.equal(steps[1].move.label, 'לחדש את ההסכם')
  assert.deepEqual(pay, [50, 30])
  const other: MoveTree = structuredClone(threat.tree)
  other.nodes[1].moves[1].pay = [0, 45]
  assert.deepEqual(playTree(other, 1, 0, [1]).pay, [0, 45])
})

test('moves: a pile of seven is won by taking one, and a pile of three is lost', () => {
  const seven: MoveTree = { nodes: pileTree(7, [1, 2]), computed: true }
  assert.deepEqual(seven.nodes[0].moves.map((m) => worth(seven, m)[0]), [1, 0])
  const three: MoveTree = { nodes: pileTree(3, [1, 2]), computed: true }
  assert.deepEqual(three.nodes[0].moves.map((m) => worth(three, m)[0]), [0, 0])
})

test('moves: playing again meets both hidden cases', () => {
  const d = games(8)[2]
  const seen = new Set(Array.from({ length: 10 }, (_, i) => playTree(d.tree, 42, i, []).at!.id))
  assert.deepEqual([...seen].sort(), ['buy', 'plain'])
})

test('offer: the averages of one offer against every hidden value', () => {
  const d: Offer = games(8)[4].offer
  const a = averageOf(d, 60)
  assert.equal(a.yes, 6)
  assert.equal(a.whenYes![0], -15)
  assert.equal(a.all[0], -9)
})

test('offer: chances of acceptance', () => {
  const d: Offer = games(8)[5].offer
  assert.equal(+averageOf(d, 40).all[0].toFixed(1), 55.8)
  assert.deepEqual(bestOffers(d).offers, [40])
})

test('offer: an opponent that gives way like the learner', () => {
  const d: Offer = games(8)[6].offer
  assert.deepEqual([30, 40, 50, 60, 70].map((x) => priceFrom(d, x)), [null, 75, 80, 85, 90])
  assert.deepEqual(playTalk(d, [40, 50, 60, 70, 80]).end, { end: 'deal', price: 75 })
  assert.deepEqual(playTalk(d, [30]).end, { end: 'walked' })
  assert.deepEqual(playTalk(d, [50, 'accept']).end, { end: 'deal', price: 110 })
  // Going back on an offer does not push the other side back up.
  assert.equal(playTalk(d, [50, 60, 40]).standing, 100)
  // Going back and then up to the same offer again is not a new concession.
  assert.equal(playTalk(d, [50, 60, 40, 60]).standing, 100)
  assert.equal(playTalk(d, [50, 60, 40, 70]).standing, 90)
})

test('offer: trading issues beats splitting each one', () => {
  assert.deepEqual(bestPack(games(8)[7].pack), { levels: [0, 2], pay: [10, 10] })
})

test('the build stops on a wrong claim, and names the right value', () => {
  const run = (src: string) => {
    const problems: string[] = []
    const rows = (s: string) => s.split('\n').filter((l) => l.startsWith('|') && !l.includes('---')).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))
    parseGame(src, 'test', {
      blocksFrom: (s: string) => (rows(s).length ? [{ t: 'table', head: rows(s)[0], rows: rows(s).slice(1) }] : []),
      fields: (blocks: unknown[]) => [blocks, { 'הסבר': { text: '', blocks: [{ t: 'p', text: 'x' }] }, 'הכלל': { text: '', blocks: [{ t: 'p', text: 'x' }] } }],
      fail: (_: string, m: string) => problems.push(m),
      compile: () => ({ n: 1 }),
      options: () => [],
    })
    return problems
  }
  const dilemma = '| | בלי | עם |\n| --- | --- | --- |\n| בלי | 50, 50 | 20, 60 |\n| עם | 60, 20 | 30, 30 |'
  const head = 'צורה: טבלה\nיריב: מחושב\n'
  assert.deepEqual(run(`${head}יציב: עם, עם\n${dilemma}`), [])
  assert.match(run(`${head}יציב: בלי, בלי\n${dilemma}`)[0], /The stable pairs are: עם, עם/)
  assert.match(run(`${head}עדיף תמיד: בלי\n${dilemma}`)[0], /The right value is: עם/)
  const tree = 'צורה: מהלכים\nצומת: a | אני\nצומת: b | הצד השני\nמהלך: a | ותר | סוף 20, 60\nמהלך: a | סרב | b\nמהלך: b | המשך | סוף 50, 30\nמהלך: b | פרוש | סוף 0, 10\n'
  assert.deepEqual(run(`${tree}צפוי: סרב, המשך`), [])
  assert.match(run(`${tree}צפוי: ותר`)[0], /Playing well leads to: סרב, המשך/)
  assert.match(run(`${tree.replace('0, 10', '0, 30')}`)[0], /equally good/)
  assert.match(run('צורה: הצעה\nהצעה: מחיר | | 0..10 | 5\nמקבל: x\nבהסכמה: x | x\nהכי טוב: 0 = 9')[0], /It should be/)
  assert.match(run(`${head}ניסיונות: 3\n${dilemma}`)[0], /does not belong/)
})
