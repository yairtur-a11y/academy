// A whole commentary that the reader brings from a file and keeps on this device only, such as Steinsaltz.
// It is under copyright, so it is never part of the app, the site or the repository. Pure: no browser here.

/** books[id][chapter - 1][verse - 1]: the verse with its explanation, and the words of the Tanakh between <b> and </b>. */
export type OwnPack = { format: 'academy-tanakh-commentary'; name: string; books: Record<string, string[][]> }

/** Reads the file. `chapters`: how many chapters each book has. Throws when it is not such a file. */
export function readPack(file: string, chapters: Record<string, number>): OwnPack {
  const pack = JSON.parse(file) as OwnPack
  if (pack?.format !== 'academy-tanakh-commentary' || typeof pack.name !== 'string' || !pack.books) throw new Error('not a commentary file')
  const ids = Object.keys(pack.books)
  if (!ids.length) throw new Error('no books')
  for (const id of ids) {
    const book = pack.books[id]
    if (!Array.isArray(book) || book.length !== chapters[id]) throw new Error(`the chapters of ${id} do not fit`)
    if (!book.every((c) => Array.isArray(c) && c.every((v) => typeof v === 'string'))) throw new Error(`${id} is damaged`)
  }
  return pack
}

/** "<b>words</b> explanation" → parts, in order. Any other tag is dropped, and nothing is read as HTML. */
export function partsOf(said: string): { words: boolean; text: string }[] {
  const out: { words: boolean; text: string }[] = []
  let words = false
  for (const s of said.split(/(<[^>]*>)/)) {
    if (s === '<b>') words = true
    else if (s === '</b>') words = false
    else if (s && !/^<[^>]*>$/.test(s)) out.push({ words, text: s })
  }
  return out
}
