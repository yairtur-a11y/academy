// The search over all the courses: Hebrew forms, ranking, addresses, and an index that gives no answers away.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { searchCourse } from '../scripts/search-index.mjs'
import { decode, hitPath, parseFind, parseQuery, ranges, search, snippetOf, type SearchCourse } from '../src/screens/search-core.ts'

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/content/${f}`, import.meta.url), 'utf8'))
const index: SearchCourse[] = read('search.json')
const catalog: { id: string; status: string }[] = read('catalog.json')

const marked = (typed: string, text: string) => {
  const q = parseQuery(typed)
  return q ? ranges(q, text).map(([a, b]) => text.slice(a, b)) : []
}

test('a word is found with letters attached before it, but not inside another word', () => {
  assert.deepEqual(marked('שיפוי', 'השיפוי, ולשיפוי ושיפוי'), ['שיפוי', 'שיפוי', 'שיפוי'])
  assert.deepEqual(marked('הון', 'ביטחון וההון'), ['הון'])
  assert.deepEqual(marked('art', 'party art'), ['art'])
})

test('singular and plural find each other', () => {
  for (const [typed, text] of [
    ['אופציה', 'האופציות'],
    ['אופציות', 'אופציה'],
    ['סעיף', 'סעיפים'],
    ['סעיפים', 'סעיף'],
    ['חוזה', 'חוזים'],
    ['חוזים', 'חוזה'],
    ['הלוואה', 'הלוואות'],
    ['הדילול', 'דילול'],
  ])
    assert.equal(marked(typed, text).length, 1, `${typed} → ${text}`)
  assert.deepEqual(marked('חוזים', 'חוזר'), [])
})

test('both kinds of gershayim, capitals and special characters', () => {
  assert.equal(marked('מע"מ', 'מע״מ').length, 1)
  assert.equal(marked("ז'", 'ז׳').length, 0, 'one letter is not enough')
  assert.deepEqual(marked('EBITDA', 'ebitda'), ['ebitda'])
  assert.doesNotThrow(() => marked('a+b (c) [d] \\ *', 'a+b'))
  assert.equal(parseQuery(' '), null)
  assert.equal(parseQuery('א'), null)
})

const lesson = (id: string, n: number, title: string, text: string) => ({ id, n, title, sub: '', places: [[0, -1, '', text]] as [number, number, string, string][] })
const small: SearchCourse[] = [
  { id: 'a', terms: [], lessons: [lesson('a1', 1, 'פתיחה', 'מוניטין מוזכר כאן'), lesson('a2', 2, 'מוניטין', 'הסבר על מוניטין')] },
  { id: 'b', terms: [{ term: 'מוניטין', en: 'goodwill', text: '' }], lessons: [lesson('b1', 1, 'רכישה', 'מחיר ומוניטין')] },
]

test('a title comes before a mention, the course at hand comes first, and every word is needed', () => {
  const q = parseQuery('מוניטין')!
  const hits = search(small, q, 'b')
  assert.deepEqual(hits.map((c) => c.id), ['b', 'a'])
  assert.deepEqual(hits[1].lessons.map((h) => h.lesson.id), ['a2', 'a1'])
  assert.equal(hits[0].terms.length, 1)
  assert.equal(search(small, parseQuery('goodwill')!, null)[0].terms.length, 1)
  assert.deepEqual(search(small, parseQuery('מחיר מוניטין')!, null).map((c) => c.id), ['b'])
})

test('a snippet is short, and holds the word', () => {
  const s = snippetOf(parseQuery('מוניטין')!, `שורה ראשונה\n${'מילה '.repeat(60)}מוניטין${' מילה'.repeat(60)}`)
  assert.ok(s.length < 190 && s.includes('מוניטין') && s.startsWith('…') && s.endsWith('…'))
})

test('the address of a hit leads back to its section and words', () => {
  const h = search(small, parseQuery('מוניטין')!, null)[0].lessons[0]
  const path = hitPath(h, 'מה/זה 100% ')
  assert.deepEqual(parseFind(path.split('/').slice(3)), { sec: -1, text: 'מה/זה 100%' })
  assert.equal(parseFind([]), undefined)
  assert.equal(decode('%'), '')
})

test('hidden answers, questions and tools stay out of the index', () => {
  const p = (text: string) => ({ t: 'p', text })
  const out = JSON.stringify(
    searchCourse({
      id: 'x',
      glossary: [],
      lessons: [
        {
          id: 'l', number: 1, title: 'ש', subtitle: '', opening: [p('גלוי')], recall: { prompt: [], answer: [p('סוד1')] },
          explain: [{ heading: 'כ', blocks: [{ t: 'details', summary: 'הצג תשובה', blocks: [p('סוד2')] }, { t: 'details', summary: 'להעמקה: עוד', blocks: [p('גלוי2')] }, { t: 'tool', data: 'סוד3' }] }],
          enrichments: [], example: null, questions: [{ prompt: [p('סוד4')] }], reviewQuestions: [], caseText: [p('סוד5')],
        },
      ],
    }),
  )
  assert.ok(out.includes('גלוי2') && !out.includes('סוד'))
})

test('every published course is in the index, and each place is a real screen and section', () => {
  assert.deepEqual(index.map((c) => c.id), catalog.filter((c) => c.status === 'published').map((c) => c.id))
  for (const c of index) {
    const full = read(`courses/${c.id}.json`)
    assert.equal(c.lessons.length, full.lessons.length)
    c.lessons.forEach((l, i) => {
      const x = full.lessons[i]
      const kinds = [x.opening.length || x.recall ? 'opening' : '', x.explain.length ? 'explain' : '', x.example ? 'example' : ''].filter(Boolean)
      assert.ok(l.places.length, `${c.id} ${l.id}: nothing to find`)
      for (const [step, sec, heading] of l.places) {
        assert.ok(kinds[step], `${l.id}: screen ${step}`)
        if (sec >= 0) assert.ok(kinds[step] === 'explain' && x.explain[sec].heading.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim() === heading)
      }
    })
  }
})

test('a common word in all the courses is found quickly', () => {
  const t = performance.now()
  assert.ok(search(index, parseQuery('חברה')!, null).length > 1)
  assert.ok(performance.now() - t < 1500)
})
