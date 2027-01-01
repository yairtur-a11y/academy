// The Tanakh on the device: which books there are, the loading of one book or one chapter, and where the reader stopped.
// Everything here is built by scripts/tanakh.mjs. Each book and each chapter is a file of its own, loaded when it is opened.
import index from '../content/tanakh/index.json'
import pageIndex from '../content/tanakh/pages.json'
import { BOOKS, hebrewNumber } from './books-core.ts'

export type Block =
  | { t: 'p'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'table'; title: string; head: string[]; rows: string[][] }
  | { t: 'picture'; name: string; title: string }
  | { t: 'tree'; title: string; tree: Kin[] }
export type Kin = { name: string; kids: Kin[] }
export type Fold = { title: string; world?: boolean; blocks: Block[]; sources?: { name: string; url: string }[] }
export type MapLine = { river?: string; points?: number[][]; colour: string; label: string; at: number[]; legend: string; dashed?: boolean; still?: 'border' | 'area' }
export type MapLayer = { base: 'core' | 'wide'; box: number[]; marks: Record<string, string>; lines: MapLine[]; note: string }
export type Commentary = {
  depth: number
  background?: Fold
  sections: { from: number; to: number; lead?: string; folds: Fold[] }[]
  /** For each verse: [how many of its words were said, the explanation that follows them]. */
  verses: [number, string][][]
  map?: MapLayer
  time?: { year: number; text: string }
}

/** A page of its own that is not a chapter: the kings, the parallel stories and so on. */
export type PageEntry = { id: string; title: string; sub: string }

/** The chapter before or after this one, also in the book next to it. Null at the two ends of the Tanakh. */
export function beside(id: string, chapter: number, step: 1 | -1): { book: string; chapter: number } | null {
  const to = chapter + step
  if (to >= 1 && to <= entryOf(id).chapters) return { book: id, chapter: to }
  const book = BOOKS[BOOKS.findIndex((b) => b.id === id) + step]?.id
  return book ? { book, chapter: step === 1 ? 1 : entryOf(book).chapters } : null
}

type Entry = { chapters: number; written: number[]; intro: boolean }
export const PAGES = pageIndex as PageEntry[]
export const bookOf = (id?: string) => BOOKS.find((b) => b.id === id)
export const entryOf = (id: string) => (index as Record<string, Entry>)[id]
export const chapterName = (id: string, chapter: number) => `${bookOf(id)?.name} ${hebrewNumber(chapter)}`

const texts = import.meta.glob<string[][]>('../content/tanakh/text/*.json', { import: 'default' })
const chapters = import.meta.glob<Commentary>('../content/tanakh/chapters/*.json', { import: 'default' })
const intros = import.meta.glob<Fold[]>('../content/tanakh/intro/*.json', { import: 'default' })

const pages = import.meta.glob<Fold[]>('../content/tanakh/pages/*.json', { import: 'default' })

export const loadPage = (id: string) => pages[`../content/tanakh/pages/${id}.json`]()
export const loadText = (id: string) => texts[`../content/tanakh/text/${id}.json`]()
export const loadIntro = (id: string) => intros[`../content/tanakh/intro/${id}.json`]()
export const loadCommentary = (id: string, chapter: number): Promise<Commentary | null> =>
  chapters[`../content/tanakh/chapters/${id}-${chapter}.json`]?.() ?? Promise.resolve(null)

// ---------- what is kept on the device, outside the progress of the courses ----------

const KEY = 'academy:tanakh'
type Kept = { at?: { book: string; chapter: number; verse: number }; taamim?: boolean; map?: 'relief' | 'plain' }

export function kept(): Kept {
  try {
    const k: Kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
    // A place that is not in the Tanakh (an old or damaged record) is as if there were none.
    if (k.at && !(k.at.chapter >= 1 && k.at.chapter <= (entryOf(k.at.book)?.chapters ?? 0) && k.at.verse >= 1)) delete k.at
    return k
  } catch {
    return {}
  }
}
export function keep(part: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...kept(), ...part }))
  } catch {
    // Storage full or blocked: reading goes on, and only the place is not kept.
  }
}
