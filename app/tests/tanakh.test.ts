// The Tanakh: the text, the commentary woven into it, and the references, as scripts/tanakh.mjs checks them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildTanakh, parseChapter, parseRef, readText, weave } from '../scripts/tanakh.mjs'
import { BOOKS, hebrewNumber, numberOf } from '../src/tanakh/books-core.ts'
import { findIn, placeOf, wanted } from '../src/tanakh/search-core.ts'
import { partsOf, readPack } from '../src/tanakh/own-core.ts'
import { bare, withoutTaamim, wordsOf } from '../src/tanakh/text-core.ts'

const text = readText(assert.fail)
const genesis = text.genesis
const problems = (run: (fail: (m: string) => void) => void) => {
  const all: string[] = []
  run((m) => void all.push(m))
  return all.join('\n')
}
const world = { text, places: { core: [{ h: 'ירושלים' }], wide: [] }, rivers: { core: ['ירדן'], wide: [] } }
const chapterOf = (md: string) => problems((fail) => parseChapter(md, { book: 'obadiah', chapter: 1, ...world }, fail))

test('the whole Tanakh is here, with the letters that were brought in', () => {
  assert.equal(Object.keys(text).length, 39)
  assert.equal(Object.values(text).flat(2).length > 23000, true)
  assert.equal(genesis.length, 50)
  assert.equal(bare(genesis[0][0]), 'בראשית ברא אלהים את השמים ואת הארץ')
})

test('the words on the screen are the words of the text, in every verse', () => {
  for (const [id, chapters] of Object.entries(text) as [string, string[][]][])
    for (const [c, verses] of chapters.entries())
      for (const [v, verse] of verses.entries()) {
        // A few words are written and not read at all (ketiv without qere): they have no vowels, and stay in their place.
        const back = wordsOf(verse).map((w) => (w.written ?? '') + w.text).join('')
        assert.equal(bare(back).length > 0, true, `${id} ${c + 1}:${v + 1}`)
        if (!verse.includes('[')) assert.equal(back.replace(/\s/g, ''), verse.replace(/\s/g, ''), `${id} ${c + 1}:${v + 1}`)
      }
})

test('without the cantillation marks the vowels stay', () => {
  assert.equal(withoutTaamim('בְּרֵאשִׁ֖ית'), 'בְּרֵאשִׁית')
})

test('numbers of chapters and verses go both ways', () => {
  assert.deepEqual([1, 15, 16, 31, 119, 150].map(hebrewNumber), ['א׳', 'ט״ו', 'ט״ז', 'ל״א', 'קי״ט', 'ק״נ'])
  for (let n = 1; n <= 176; n++) assert.equal(numberOf(hebrewNumber(n)), n)
})

test('an explanation is woven after the words it follows', () => {
  const words = wordsOf(genesis[0][0])
  assert.deepEqual(weave('[בראשית] בהתחלה, [] הכול.', words, assert.fail), [[1, 'בהתחלה,'], [words.length, 'הכול.']])
  const bad = (line: string) => problems((fail) => weave(line, words, fail))
  assert.match(bad('[הארץ השמים] לא.'), /not in the verse/)
  assert.match(bad('[בראשית] בהתחלה.'), /end of the verse is missing/)
  assert.match(bad('[]'), /no explanation/)
  assert.match(bad('בהתחלה [] הכול.'), /opens with/)
})

test('a reference must be a real place', () => {
  assert.deepEqual(parseRef('שמות ל״ט, ג׳', 'genesis', text), { book: 'exodus', chapter: 39, from: 3, to: 3 })
  assert.deepEqual(parseRef('ב׳, ז׳-ט׳', 'genesis', text), { book: 'genesis', chapter: 2, from: 7, to: 9 })
  assert.equal(parseRef('נ״א, א׳', 'genesis', text), null)
  assert.equal(parseRef('א׳, ל״ב', 'genesis', text), null)
})

test('a chapter with a mistake does not pass', () => {
  const head = '# עובדיה א׳\nעומק: רגיל\n'
  const verses = text.obadiah[0].map((_: string, i: number) => `${i + 1}. [] הסבר.`)
  const whole = `${head}## 1-${verses.length}\n${verses.join('\n')}\n`
  assert.equal(chapterOf(whole), '')
  assert.match(chapterOf(`${head}## 1-20\n${verses.slice(0, 20).join('\n')}\n`), /verse 21 has no commentary/)
  assert.match(chapterOf(`${whole}### הרחבה\nראו {שמות נ׳, א׳}.\n`), /no such place/)
  assert.match(chapterOf(`${whole}### הרחבה\nטקסט.\nמקורות: [שם](http://example.com)\n`), /address of the source/)
  const map = (line: string) => `${whole}## מפה\nאזור: הארץ\nגבולות: 34 36 31 33\n${line}\n`
  assert.equal(chapterOf(map('מקום: ירושלים | העיר.')), '')
  assert.match(chapterOf(map('מקום: אטלנטיס | אי.')), /not on the map/)
  assert.match(chapterOf(map('נהר: ירדן | #112233 | ירדן | 35.5 32')), /a legend/)
})

test('everything that is written passes', () => {
  const index = buildTanakh(assert.fail)
  assert.equal(Object.keys(index).length, BOOKS.length)
  for (const n of [1, 2, 3, 4]) assert.ok(index.genesis.written.includes(n))
  assert.ok(index.genesis.intro)
})

test('a chapter may have only what stands around the verses', () => {
  const md = (sections: string) => `# עובדיה א׳\n\nעומק: רגיל\nפסוקים: בלי פירוש\n\n${sections}`
  assert.equal(chapterOf(md('## 1-9\n\n### כותרת\n\nטקסט.\n\n## 10-21')), '')
  assert.match(chapterOf(md('## 1-9')), /cover verses 1-9/)
  assert.match(chapterOf(md('## 1-9\n\n## 11-21')), /does not follow/)
  assert.match(chapterOf(md('## 1-21\n\n1. [] הסבר.')), /no commentary on verses/)
})

test('a commentary from a file: only a whole and fitting one is taken', () => {
  const file = (p: object) => JSON.stringify({ format: 'academy-tanakh-commentary', name: 'פירוש', books: { obadiah: [['<b>חזון</b> מראה']] }, ...p })
  assert.equal(readPack(file({}), { obadiah: 1 }).name, 'פירוש')
  assert.throws(() => readPack(file({ format: 'x' }), { obadiah: 1 }))
  assert.throws(() => readPack(file({ books: {} }), { obadiah: 1 }))
  assert.throws(() => readPack(file({}), { obadiah: 2 }), /do not fit/)
  assert.throws(() => readPack(file({ books: { obadiah: [[1]] } }), { obadiah: 1 }), /damaged/)
})

test('the words of the Tanakh and the explanation are told apart, and nothing else is a tag', () => {
  assert.deepEqual(partsOf('<b>א</b> ב<i>ג</i>, <b>ד</b>'), [{ words: true, text: 'א' }, { words: false, text: ' ב' }, { words: false, text: 'ג' }, { words: false, text: ', ' }, { words: true, text: 'ד' }])
})

test('search: words as they stand, and words that are scattered', () => {
  const letters = [[bare('בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים'), bare('אֱלֹהִים אֲשֶׁר בָּרָא')]]
  const found = findIn('genesis', letters, wanted('ברא אלהים'))
  assert.deepEqual(found, { exact: [{ book: 'genesis', chapter: 1, verse: 1 }], loose: [{ book: 'genesis', chapter: 1, verse: 2 }] })
  assert.equal(wanted('בֵּית־אֵל'), 'בית אל')
})

test('search: a place that was typed', () => {
  const at = (s: string) => placeOf(s, () => 50)
  assert.deepEqual(at('שמות כ, ח'), { book: 'exodus', chapter: 20, verse: 8 })
  assert.deepEqual(at('שמואל א י״ז'), { book: '1-samuel', chapter: 17, verse: 1 })
  assert.deepEqual(at('ישעיהו 2 4'), { book: 'isaiah', chapter: 2, verse: 4 })
  assert.equal(at('שמות האנשים'), null)
  assert.equal(at('אור'), null)
})
