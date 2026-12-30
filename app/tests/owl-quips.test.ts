import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OWL_LINES } from '../src/ui/owl-lines.ts'
import { afterAnswer, NEW_RUN, OWL_QUIPS, pickQuip, roundQuip, type Quip } from '../src/ui/owl-quips.ts'

/** The same numbers in every run of the test. */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

test('the lines are short, different from each other and from those of the home, and typed as Hebrew is typed here', () => {
  const all = Object.values(OWL_QUIPS).flat()
  assert.equal(new Set([...all, ...Object.values(OWL_LINES).flat()]).size, all.length + Object.values(OWL_LINES).flat().length)
  for (const line of all) {
    assert.ok(line.length <= 90, line)
    assert.ok(!/[–—־"]/.test(line), line)
    assert.ok(/[.?!]$/.test(line), line)
  }
})

test('after an answer the owl speaks about once in four, never twice in a row, and is never silent for long', () => {
  for (const rate of [0.5, 0.75, 0.95]) {
    const random = seeded(7)
    let run = NEW_RUN
    let said = 0
    let silent = 0
    let before = false
    for (let i = 0; i < 4000; i++) {
      const next = afterAnswer(run, random() < rate, i % 3 === 0, random)
      run = next.run
      assert.ok(!(before && next.quip), 'two in a row')
      before = !!next.quip
      silent = next.quip ? 0 : silent + 1
      assert.ok(silent <= 6)
      if (next.quip) said++
    }
    assert.ok(said / 4000 > 0.18 && said / 4000 < 0.32, `${rate}: ${said / 4000}`)
  }
})

test('the line fits what happened', () => {
  const quips = (answers: boolean[], hard = false) => {
    let run = NEW_RUN
    let quip: Quip | null = null
    for (const ok of answers) ({ run, quip } = afterAnswer({ ...run, silent: 1 }, ok, hard, () => 0))
    return quip
  }
  assert.equal(quips([true]), 'right')
  assert.equal(quips([true], true), 'hard')
  assert.equal(quips([true, true, true]), 'three')
  assert.equal(quips(Array(5).fill(true)), 'five')
  assert.equal(quips(Array(10).fill(true)), 'ten')
  assert.equal(quips([false]), 'wrong')
  assert.equal(quips([false, false]), 'wrongs')
  assert.equal(quips([true, true, false, true]), 'back')
  assert.deepEqual([10, 8, 6, 5].map((n) => roundQuip(n, 10)), ['perfect', 'good', 'fair', 'low'])
})

test('a line that was just said does not come back', () => {
  for (const kind of Object.keys(OWL_QUIPS) as Quip[]) {
    const [first, ...rest] = OWL_QUIPS[kind]
    assert.ok(rest.includes(pickQuip(kind, [first], () => 0)), kind)
  }
})
