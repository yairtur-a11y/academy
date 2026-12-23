// The right option must not be recognizable by its length: the build's rule, and the spread over the built courses.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { standsOut } from '../scripts/option-length.mjs'

const opts = (...n: number[]) => n.map((x, i) => ({ id: 'abc'[i], text: 'x'.repeat(x) }))

test('a right option more than a fifth longer than all the others stands out', () => {
  assert.equal(standsOut(opts(80, 50, 60), 'a'), true)
  assert.equal(standsOut(opts(80, 50, 70), 'a'), false) // another option is nearly as long
  assert.equal(standsOut(opts(80, 50, 60), 'b'), false) // the long one is wrong
  assert.equal(standsOut(opts(14, 8, 8), 'a'), false) // short options: a few letters say nothing
})

test('bold marks are not counted', () => {
  assert.equal(standsOut([{ id: 'a', text: `**${'x'.repeat(58)}**` }, { id: 'b', text: 'x'.repeat(50) }], 'a'), false)
})

test('in every course the right option is the longest in at most half of the questions', () => {
  const catalog = JSON.parse(readFileSync(new URL('../src/content/catalog.json', import.meta.url), 'utf8'))
  const list: { id: string; status?: string }[] = Array.isArray(catalog) ? catalog : catalog.courses
  for (const { id } of list) {
    if (id === 'tools-demo') continue // a dozen examples, too few to count
    const course = JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
    let all = 0
    let longest = 0
    const walk = (o: unknown): void => {
      if (Array.isArray(o)) return o.forEach(walk)
      if (!o || typeof o !== 'object') return
      const q = o as { type?: string; answerId?: string; options?: { id: string; text: string }[] }
      if (q.type === 'choice' && q.options && q.options.length > 1) {
        const len = (t: string) => t.replace(/\*\*/g, '').length
        const right = q.options.find((x) => x.id === q.answerId)
        all++
        if (right && q.options.every((x) => x === right || len(x.text) < len(right.text))) longest++
      }
      Object.values(o).forEach(walk)
    }
    walk(course)
    assert.ok(longest <= all / 2, `${id}: the right option is the longest in ${longest} of ${all}`)
  }
})
