// The course timeline: what the learner sees as lessons are done, ties from both sides, and the converter's checks.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseTimeline } from '../scripts/timeline.mjs'
import { branchesMet, join, linksOf, rows, startYear } from '../src/screens/timeline-core.ts'

const lessons = [1, 2, 3].map((n) => ({ id: `l${n}`, number: n }))
const GOOD = `# ציר

## עתיקה

### א · 400-300 לפנה״ס · שיעור 1
**ענף** · אתיקה
**שאלה** · מה?

### ב · 380 לפנה״ס בערך · שיעורים 2, 3
**ענף** · הכרה, אתיקה
**שאלה** · איך?
**קשר** · למד אצל | א
**קשר** · חולק על | א | הכול

## חדשה

### ג · המאה ה-11 · שיעור 3
**הערה** · נזיר.
**קשר** · ניגוד ל | ב
`
const good = parseTimeline(GOOD, lessons)
const t = good.timeline
const bad = (from: string, to: string) => parseTimeline(GOOD.replace(from, to), lessons).errors.join(' | ')

test('a good file passes', () => {
  assert.deepEqual(good.errors, [])
  assert.deepEqual(t.eras, ['עתיקה', 'חדשה'])
  assert.deepEqual(t.people[1].lessons, ['l2', 'l3'])
})

test('a person appears after the first lesson, and the others are only counted', () => {
  assert.deepEqual(rows(t, [], null), [{ era: 'עתיקה', items: [{ hidden: 2 }] }, { era: 'חדשה', items: [{ hidden: 1 }] }])
  const one = rows(t, ['l1'], null)
  assert.equal((one[0].items[0] as { person: { name: string } }).person.name, 'א')
  assert.deepEqual(one[0].items[1], { hidden: 1 })
  assert.ok(!JSON.stringify(one.map((r) => r.items.filter((x) => 'hidden' in x))).includes('ב'))
})

test('the filter shows one branch, without the places still hidden', () => {
  assert.deepEqual(branchesMet(t, ['l1']), ['אתיקה'])
  assert.deepEqual(branchesMet(t, ['l1', 'l2']), ['אתיקה', 'הכרה'])
  assert.equal(rows(t, ['l1', 'l2'], 'הכרה').flatMap((r) => r.items).length, 1)
})

test('ties read from both sides, and never name someone not met yet', () => {
  assert.deepEqual(linksOf(t, 'א', ['l1']), { links: [], hidden: 2 })
  assert.deepEqual(linksOf(t, 'א', ['l1', 'l2']).links.map((l) => l.text), ['ב למד אצל א', 'ב חולק על א'])
  assert.deepEqual(linksOf(t, 'ב', ['l3', 'l1']).links.map((l) => l.text), ['למד אצל א', 'חולק על א', 'ניגוד לג'])
  assert.equal(join('הושפע מ', 'לוק'), 'הושפע מלוק')
})

test('years before the common era come first', () => {
  assert.equal(startYear('469-399 לפנה״ס בערך'), -469)
  assert.equal(startYear('נולד 1937'), 1937)
  assert.equal(startYear('המאה ה-11'), 1000)
  assert.equal(startYear('המאה ה-5 לפנה״ס'), -500)
  assert.equal(startYear('לא ידוע'), null)
})

test('converter: what stops the build', () => {
  assert.match(bad('למד אצל | א', 'למד אצל | ד'), /not in the file/)
  assert.match(bad('למד אצל | א', 'מכיר את | א'), /should look like/)
  assert.match(bad('שיעור 1', 'שיעור 9'), /missing lesson 9/)
  assert.match(bad('### ב ·', '### א ·'), /written twice/)
  assert.match(bad('380 לפנה״ס', '480 לפנה״ס'), /born later/)
  assert.match(bad('**הערה** · נזיר.', ''), /needs "שאלה" or "הערה"/)
  assert.match(bad('**הערה** ·', '**אחר** ·'), /not one of the fields/)
  assert.match(bad('· שיעור 1', ''), /should look like/)
  assert.match(bad('ניגוד ל | ב', 'ניגוד ל | ג'), /tied to itself/)
  assert.match(bad('## חדשה', '## ריקה\n\n## חדשה'), /has no people/)
})

test('only a course with the file gets a timeline', () => {
  const read = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
  assert.equal(read('tools-demo').timeline.people.length, 8)
  assert.equal('timeline' in read('logic'), false)
})
