import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { idleMove, moveFor } from '../src/ui/owl-moves.ts'
import { OWL_QUIPS, type Quip } from '../src/ui/owl-quips.ts'

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const css = read('styles/owl.css')
const kinds = Object.keys(OWL_QUIPS) as Quip[]
const steps = Array.from({ length: 40 }, (_, i) => i / 40)

test('every movement that can be chosen has a style, and the owl does not repeat itself when it has a choice', () => {
  const moves = new Set([...steps.map((x) => idleMove(() => x)), ...kinds.flatMap((kind) => steps.map((x) => moveFor(kind, undefined, () => x)))])
  assert.ok(moves.size >= 17)
  for (const move of moves) assert.ok(css.includes(`.do-${move} `), move)
  for (const x of steps) assert.notEqual(moveFor('poke', 'wink', () => x), 'wink')
  assert.equal(moveFor('five', 'flip'), 'flip')
})

test('every drawing of the owl has the parts that move', () => {
  for (const file of readdirSync(new URL('../src/assets/owl/', import.meta.url))) {
    const svg = read(`assets/owl/${file}`)
    for (const part of ['o-wing-l', 'o-wing-r', 'o-face', 'o-eye-l', 'o-eye-r', 'o-pupil', 'o-brow']) assert.ok(svg.includes(`"${part}"`), `${file}: ${part}`)
  }
  assert.ok(read('assets/owl/graduate.svg').includes('"o-cap"'))
})
