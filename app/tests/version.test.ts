import assert from 'node:assert/strict'
import { test } from 'node:test'
import { builtLabel, compareVersions, parseVersion, versionName } from '../src/ui/version-core.ts'

const v = (number: number) => ({ number, builtAt: '2026-12-23T13:29:00.000Z' })

test('version.json is read only when it holds a real version', () => {
  assert.deepEqual(parseVersion(v(281)), v(281))
  for (const bad of [null, '<!doctype html>', {}, { number: '281', builtAt: v(1).builtAt }, { number: 0, builtAt: v(1).builtAt }, { number: 5, builtAt: 'x' }])
    assert.equal(parseVersion(bad), null)
})

test('the app says it is old only when a higher number is published', () => {
  assert.equal(compareVersions(v(281), v(282)), 'old')
  assert.equal(compareVersions(v(281), v(281)), 'latest')
  assert.equal(compareVersions(v(282), v(281)), 'latest')
  assert.equal(compareVersions(v(281), null), 'unknown')
})

test('the number is shown in three parts', () => {
  assert.deepEqual([281, 290, 300, 1000].map((n) => versionName(v(n))), ['2.8.1', '2.9.0', '3.0.0', '10.0.0'])
})

test('the build time is shown in Israel time', () => {
  assert.match(builtLabel(v(1)), /23\.12\.2026.*15:29/)
})
