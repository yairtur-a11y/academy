import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OWL_LINES, pickLine, type When } from '../src/ui/owl-lines.ts'

const all = Object.values(OWL_LINES).flat()

test('the lines of the owl are short, different from each other, and typed with the plain hyphen and Hebrew quotes', () => {
  assert.equal(new Set(all).size, all.length)
  for (const line of all) {
    assert.ok(line.length <= 90, line)
    assert.ok(!/[–—־"]/.test(line), line)
    assert.ok(/[.?!]$/.test(line), line)
  }
})

test('a line does not come back while it is remembered, whatever fits now', () => {
  const now: When[] = ['any', 'evening', 'many', 'feedback']
  const said: string[] = []
  for (let i = 0; i < 200; i++) {
    const recent = said.slice(-40)
    const line = pickLine(now, recent)
    assert.ok(!recent.includes(line), line)
    said.push(line)
  }
})
