// Makes the one file with Steinsaltz that the reader loads in the app, from the local copies that were downloaded.
// The text is under copyright: the output goes to a folder outside the repository, and this script refuses one inside it.
//   node scripts/own-commentary.mjs <folder with Steinsaltz_*.json> <output.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve, relative, isAbsolute } from 'node:path'
import { BOOKS } from '../src/tanakh/books-core.ts'
import { readPack } from '../src/tanakh/own-core.ts'

const [from, to] = process.argv.slice(2)
const repo = resolve(import.meta.dirname, '../..')
const inside = relative(repo, resolve(to))
if (!inside.startsWith('..') && !isAbsolute(inside)) throw new Error('the output must be outside the repository')
const books = {}
const empty = []
for (const { id, english } of BOOKS) {
  const text = JSON.parse(readFileSync(join(repo, 'tanakh/text', `${id}.json`), 'utf8'))
  const said = JSON.parse(readFileSync(join(from, `Steinsaltz_${english}.json`), 'utf8')).versions[0].text
  if (said.length !== text.length) throw new Error(`${id}: ${said.length} chapters and not ${text.length}`)
  books[id] = text.map((verses, c) => {
    if (said[c].length > verses.length) throw new Error(`${id} ${c + 1}: too many verses`)
    return verses.map((_, v) => {
      const s = (said[c][v] ?? '').replace(/<br\s*\/?>/g, ' ').trim()
      if (!s) empty.push(`${id} ${c + 1}:${v + 1}`)
      return s
    })
  })
}
const file = JSON.stringify({ format: 'academy-tanakh-commentary', name: 'שטיינזלץ', books })
readPack(file, Object.fromEntries(Object.entries(books).map(([id, b]) => [id, b.length])))
writeFileSync(to, file)
console.log(`${Object.keys(books).length} books, ${Object.values(books).flat(2).length} verses, without an explanation: ${empty.join(', ') || 'none'}, ${(Buffer.byteLength(file) / 1e6).toFixed(1)} MB`)
