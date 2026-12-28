// What the answer log keeps on the device and what it sends (src/storage/log-core.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trimLog, unsent } from '../src/storage/log-core.ts'

const e = (t: string) => ({ t })
const day = (n: number) => new Date(Date.parse('2027-01-01T10:00:00.000Z') + n * 86_400_000).toISOString()

test('only the answers after the last one sent go out, also when the clock moved back', () => {
  const all = [e(day(0)), e(day(1)), e(day(2)), e(day(1.5))]
  assert.deepEqual(unsent(all, ''), all)
  assert.deepEqual(unsent(all, day(2)), [e(day(1.5))])
  assert.deepEqual(unsent(all, day(1.5)), [])
  assert.deepEqual(unsent([e(day(3)), e(day(5))], day(4)), [e(day(5))], 'the marked answer is gone: the time decides')
})

test('an old answer leaves the device only after it was sent', () => {
  const all = [e(day(0)), e(day(1)), e(day(2))]
  assert.deepEqual(trimLog(all, '', day(400)), all, 'nothing was sent: everything stays')
  assert.deepEqual(trimLog(all, day(1), day(400)), [e(day(1)), e(day(2))], 'the last one sent stays as the mark')
  assert.deepEqual(trimLog(all, day(2), day(3)), all, 'sent lately: still here')
})

test('over the limit, sent answers go first and the newest stay', () => {
  const all = Array.from({ length: 10 }, (_, i) => e(day(i)))
  assert.deepEqual(trimLog(all, day(4), day(10), 60, 7), all.slice(3))
  assert.deepEqual(trimLog(all, day(4), day(10), 60, 3), all.slice(7))
  assert.deepEqual(trimLog(all, '', day(10), 60, 4), all.slice(6))
})
