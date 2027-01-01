// What an expansion is made of: paragraphs with links to other verses, tables, pictures, family trees and sources.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Sheet } from '../ui/ui'
import { BOOKS, hebrewNumber, numberOf } from './books-core.ts'
import { chapterName, loadText, type Block, type Fold, type Kin } from './library'
import { withoutTaamim, wordsOf } from './text-core.ts'

/** The words of a verse. What is written in the scroll in another way stands before the word, in small letters. */
export const Words = ({ verse, from = 0, to, taamim }: { verse: string; from?: number; to?: number; taamim?: boolean }) =>
  wordsOf(verse)
    .slice(from, to)
    .map((w, i) => {
      const text = taamim ? w.text : withoutTaamim(w.text)
      return (
        <span key={i}>
          {w.written && <span className="tn-written">({w.written}) </span>}
          {text}
          {text.endsWith('־') ? '' : ' '}
        </span>
      )
    })

type Ref = { book: string; chapter: number; from?: number; to?: number }

/** The build checked every reference (scripts/tanakh.mjs, parseRef), so here it is only read. */
function readRef(said: string, home: string): Ref {
  const book = BOOKS.filter((b) => said.startsWith(b.name + ' ')).sort((a, b) => b.name.length - a.name.length)[0]
  const [c, v] = (book ? said.slice(book.name.length + 1) : said).split(/,\s*/)
  const [from, to] = (v ?? '').split('-').map(numberOf)
  return { book: book?.id ?? home, chapter: numberOf(c), ...(v ? { from, to: to ?? from } : {}) }
}

/** A reference to other verses: a tap shows them over the page. */
function RefButton({ said, home }: { said: string; home: string }) {
  const [open, setOpen] = useState(false)
  const [verses, setVerses] = useState<string[]>([])
  const { book, chapter, from = 1, to = Infinity } = readRef(said, home)
  useEffect(() => {
    if (open) void loadText(book).then((t) => setVerses(t[chapter - 1]))
  }, [open, book, chapter])
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button className="term" onClick={() => setOpen(true)}>
        {said}
      </button>
      <Sheet open={open} onClose={close} title={chapterName(book, chapter)}>
        {verses.slice(from - 1, to).map((v, i) => (
          <p key={i} className="tn-verse">
            <span className="tn-num">{hebrewNumber(from + i)}</span>
            <span className="tn-words">
              <Words verse={v} />
            </span>
          </p>
        ))}
        <div className="sheet-actions">
          <a className="btn" href={`#/tanakh/${book}/${chapter}/${from}`} onClick={close}>
            לפתוח את הפרק
          </a>
        </div>
      </Sheet>
    </>
  )
}

/** Text with **bold** and {references}. */
const Say = ({ text, home }: { text: string; home: string }) =>
  // A range of years stays on one line: broken in two, it reads backwards.
  text.replace(/(\d)-(?=\d)/g, '$1\u2060-\u2060').split(/(\*\*[^*]+\*\*|\{[^}]+\})/).map((s, i): ReactNode => (s.startsWith('**') ? <strong key={i}>{s.slice(2, -2)}</strong> : s.startsWith('{') ? <RefButton key={i} said={s.slice(1, -1)} home={home} /> : s))

/** The world as the writers of Genesis 1 saw it. */
const World = () => (
  <svg viewBox="0 0 400 300" role="img" aria-label="ציור העולם: מים מעל הרקיע, מתחתיו השמיים, הארץ והימים, ולמטה התהום">
    <rect className="tn-sea" width="400" height="300" />
    <path className="tn-sky" d="M40 210A160 160 0 0 1 360 210Z" />
    <path className="tn-dome" d="M40 210A160 160 0 0 1 360 210" />
    <path className="tn-land" d="M95 210Q130 172 170 196Q205 160 240 192Q275 178 305 210L292 236H108Z" />
    <circle className="tn-sun" cx="265" cy="112" r="15" />
    <circle className="tn-moon" cx="140" cy="118" r="10" />
    <text x="200" y="28">המים שמעל הרקיע</text>
    <text x="200" y="84">הרקיע</text>
    <text x="200" y="224">הארץ</text>
    <text x="200" y="276">המים שמתחת, והתהום</text>
  </svg>
)

const Tree = ({ kin, home }: { kin: Kin[]; home: string }) => (
  <ul>
    {kin.map((k) => (
      <li key={k.name}>
        <span>
          <Say text={k.name} home={home} />
        </span>
        {k.kids.length > 0 && <Tree kin={k.kids} home={home} />}
      </li>
    ))}
  </ul>
)

export function BlockView({ b, home }: { b: Block; home: string }) {
  if (b.t === 'p')
    return (
      <p>
        <Say text={b.text} home={home} />
      </p>
    )
  if (b.t === 'list')
    return (
      <ul className="summary-list">
        {b.items.map((x) => (
          <li key={x}>
            <Say text={x} home={home} />
          </li>
        ))}
      </ul>
    )
  return (
    <figure className="tn-figure">
      {b.t === 'picture' ? (
        <World />
      ) : b.t === 'tree' ? (
        <div className="tn-tree">
          <Tree kin={b.tree} home={home} />
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {b.head.map((c, i) => (
                  <th key={i} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>
                      <Say text={c} home={home} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <figcaption>{b.title}</figcaption>
    </figure>
  )
}

export const FoldBody = ({ fold, home }: { fold: Fold; home: string }) => (
  <>
    {fold.blocks.map((b, i) => (
      <BlockView key={i} b={b} home={home} />
    ))}
    {fold.sources && (
      <details className="tn-sources">
        <summary>מקורות</summary>
        <ul>
          {fold.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.name}
              </a>
            </li>
          ))}
        </ul>
      </details>
    )}
  </>
)
