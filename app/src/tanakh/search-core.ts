// Looking for words in the whole Tanakh. Pure: the screen brings the books.
import { BOOKS, numberOf } from './books-core.ts'
import { bare } from './text-core.ts'

export type Found = { book: string; chapter: number; verse: number }

/** What is looked for, as letters only: no vowels, no marks. */
export const wanted = (typed: string) => bare(typed.replace(/[-"'״׳]/g, (c) => (c === '-' ? ' ' : '')))

/** The verses of one book that hold the words: as they were typed, one after the other, and those that hold all of them in another order. */
export function findIn(book: string, letters: string[][], q: string): { exact: Found[]; loose: Found[] } {
  const words = q.split(' ')
  const out = { exact: [] as Found[], loose: [] as Found[] }
  letters.forEach((verses, c) =>
    verses.forEach((v, i) => {
      const at = { book, chapter: c + 1, verse: i + 1 }
      if (v.includes(q)) out.exact.push(at)
      else if (words.length > 1 && words.every((w) => v.includes(w))) out.loose.push(at)
    }),
  )
  return out
}

/** "בראשית", "שמות כ", "ישעיהו ב, ד", "שמואל א יז": the place itself. `chapters`: how many each book has. */
export function placeOf(typed: string, chapters: (book: string) => number): Found | null {
  const plain = (s: string) => s.replace(/["'״׳]/g, '').replace(/[,:\s]+/g, ' ').trim()
  const said = plain(typed)
  const book = BOOKS.filter((b) => said === plain(b.name) || said.startsWith(plain(b.name) + ' ')).sort((a, b) => b.name.length - a.name.length)[0]
  if (!book) return null
  const parts = said.slice(plain(book.name).length).trim().split(' ').filter(Boolean)
  if (parts.length > 2) return null
  // The number as the app writes it: כ → כ׳, יז → י״ז.
  const [chapter = 1, verse = 1] = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : numberOf(p.length === 1 ? `${p}׳` : `${p.slice(0, -1)}״${p.slice(-1)}`)))
  return chapter >= 1 && chapter <= chapters(book.id) && verse >= 1 ? { book: book.id, chapter, verse } : null
}
