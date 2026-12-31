// The chapters of an explanation: what the marks in the lesson become, and what the build refuses.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chapterCards, takeChapters } from '../scripts/chapters.mjs'

type B = { t: string; [k: string]: unknown }
const p = (text: string): B => ({ t: 'p', text })
const ul = (...items: string[]): B => ({ t: 'ul', items })
const answer: B = { t: 'details', summary: 'הצג תשובה', blocks: [p('כי כן.')] }
const table: B = { t: 'table', head: ['א'], rows: [['ב']] }
const lesson = (...sections: B[][]) => ({ explain: sections.map((blocks, i) => ({ heading: `קטע ${i + 1}`, blocks })) })

test('sections without a mark join the chapter before them, and the marks leave the text', () => {
  const l = lesson(
    [p('**פרק** · ראשון'), p('הסבר.'), p('**לזכור** · משפט.'), table],
    [p('**פרק** · שני'), p('הסבר.')],
    [p('המשך.'), p('**לזכור** · עוד משפט.')],
  )
  const { chapters, errors } = takeChapters(l)
  assert.deepEqual(errors, [])
  assert.deepEqual(chapters, [
    { name: 'ראשון', sections: [0] },
    { name: 'שני', sections: [1, 2] },
  ])
  assert.deepEqual(l.explain[0].blocks, [p('הסבר.'), { t: 'keep', text: 'משפט.', table }])
  assert.deepEqual(chapterCards(l, chapters)[1], [
    { s: 1, from: 0, to: 1 },
    { s: 2, from: 0, to: 2 },
  ])
})

test('a table that grows from chapter to chapter says how many rows are filled, and a table that stands alone does not', () => {
  const grown = (...rows: string[][]): B => ({ t: 'table', head: ['כלל', 'מתקיים'], rows })
  const l = lesson(
    [p('**פרק** · ראשון'), p('**לזכור** · משפט.'), grown(['אם', 'מבטיח'], ['רק אם', ''])],
    [p('**פרק** · שני'), p('**לזכור** · משפט.'), grown(['אם', 'מבטיח'], ['רק אם', 'שותק'])],
    [p('**פרק** · שלישי'), p('**לזכור** · משפט.'), { t: 'table', head: ['סימן', 'קוראים'], rows: [['P', 'טענה']] }],
  )
  assert.deepEqual(takeChapters(l).errors, [])
  assert.deepEqual(l.explain.map((s) => s.blocks.at(-1)?.filled), [1, 2, undefined])
})

test('a quick choice becomes buttons, and a regular list stays a list', () => {
  const l = lesson([p('**נסה עכשיו.** מה נכון?'), ul('[ ] ידוע', '[x] לא ידוע'), answer, ul('פריט')])
  assert.deepEqual(takeChapters(l).errors, [])
  assert.deepEqual(l.explain[0].blocks[1], { t: 'pick', options: ['ידוע', 'לא ידוע'], answer: 1 })
  assert.deepEqual(l.explain[0].blocks[3], ul('פריט'))
})

test('the build refuses marks that the screen could not show properly', () => {
  const bad = (...sections: B[][]) => takeChapters(lesson(...sections)).errors.length > 0
  const end = p('**לזכור** · משפט.')
  assert.ok(bad([p('הסבר.')], [p('**פרק** · שני'), end], [p('**פרק** · שלישי'), end]), 'the first section is outside every chapter')
  assert.ok(bad([p('**פרק** · א'), p('הסבר.')], [p('**פרק** · ב'), end]), 'a chapter without what to remember')
  assert.ok(bad([p('**פרק** · א'), end]), 'one chapter only')
  assert.ok(bad([p('הסבר.'), end]), 'what to remember, without chapters')
  assert.ok(bad([p('**נסה עכשיו.** מה?'), ul('[x] א', '[x] ב'), answer]), 'two right answers')
  assert.ok(bad([p('**נסה עכשיו.** מה?'), ul('[x] א', '[ ] ב')]), 'no explanation after the choice')
  assert.ok(bad([p('הסבר.'), ul('[x] א', '[ ] ב')]), 'a choice outside "נסה עכשיו"')
})
