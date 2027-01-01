// #/tanakh/find: a word in the whole Tanakh, and in the reader's own commentary when there is one on this device.
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { RowLink, Rows } from '../ui/Rows'
import { BackBar } from '../ui/ui'
import { BOOKS, hebrewNumber } from './books-core.ts'
import { chapterName, entryOf, loadText } from './library'
import { ownBook, ownName } from './own.ts'
import { partsOf } from './own-core.ts'
import { findIn, placeOf, wanted, type Found } from './search-core.ts'
import { bare, withoutTaamim } from './text-core.ts'

type Books = Record<string, string[][]>
const PAGE = 40
/** The last search, for the way back from a chapter. Not kept between visits. */
let last = { typed: '', own: false }

const each = (books: Books, f: (v: string) => string): Books => Object.fromEntries(Object.entries(books).map(([id, b]) => [id, b.map((c) => c.map(f))]))
/** Only what the commentator says, without the words of the Tanakh. */
const saidOnly = (v: string) =>
  partsOf(v)
    .filter((p) => !p.words)
    .map((p) => p.text)
    .join(' ')

export default function FindPage() {
  const [typed, setTyped] = useState(last.typed)
  const [inOwn, setInOwn] = useState(last.own)
  const [name, setName] = useState<string | null>(null)
  const [text, setText] = useState<Books>()
  const [own, setOwn] = useState<Books>()
  const [many, setMany] = useState(PAGE)
  useEffect(() => {
    void ownName().then(setName)
    void Promise.all(BOOKS.map(async (b) => [b.id, await loadText(b.id)] as const)).then((all) => setText(Object.fromEntries(all)))
  }, [])
  const own1 = inOwn && !!name
  useEffect(() => {
    if (own1 && !own) void Promise.all(BOOKS.map(async (b) => [b.id, (await ownBook(b.id)) ?? []] as const)).then((all) => setOwn(Object.fromEntries(all)))
  }, [own1, own])
  const source = own1 ? own : text
  const letters = useMemo(() => source && each(source, (v) => bare(own1 ? saidOnly(v) : v)), [source, own1])

  const later = useDeferredValue(typed)
  const q = wanted(later)
  const place = placeOf(later, (b) => entryOf(b).chapters)
  const hits = useMemo(() => {
    if (!letters || q.length < 2) return null
    const all = BOOKS.map((b) => findIn(b.id, letters[b.id] ?? [], q))
    return { exact: all.flatMap((x) => x.exact), loose: all.flatMap((x) => x.loose) }
  }, [letters, q])
  const list = hits ? [...hits.exact, ...hits.loose] : []
  const change = (t: string, o: boolean) => {
    last = { typed: t, own: o }
    setTyped(t)
    setInOwn(o)
    setMany(PAGE)
  }
  const say = ({ book, chapter, verse }: Found) => {
    const v = source?.[book]?.[chapter - 1]?.[verse - 1] ?? ''
    return own1 ? around(saidOnly(v), q) : withoutTaamim(v)
  }
  return (
    <main className="page tool search-page">
      <BackBar title="חיפוש בתנ״ך" up="tanakh" />
      <label className="sr-only" htmlFor="tn-find">
        חיפוש בתנ״ך
      </label>
      <input
        id="tn-find"
        className="search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoFocus={!typed}
        placeholder="מילים, או מקום: שמות כ, ח"
        value={typed}
        onChange={(e) => change(e.target.value, inOwn)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      {name && (
        <div className="segmented" role="group" aria-label="איפה לחפש">
          {[false, true].map((o) => (
            <button key={String(o)} aria-pressed={inOwn === o} onClick={() => change(typed, o)}>
              {o ? `ב${name}` : 'בפסוקים'}
            </button>
          ))}
        </div>
      )}
      {place && (
        <div className="map-unit">
          <Rows>
            <RowLink to={`#/tanakh/${place.book}/${place.chapter}/${place.verse}`} icon="book" title={chapterName(place.book, place.chapter)} sub={`פסוק ${hebrewNumber(place.verse)}`} go="לפתוח" main />
          </Rows>
        </div>
      )}
      {q.length < 2 ? (
        <p className="meta">מחפשים בלי ניקוד, בכתיב של התנ״ך: ״אלהים״ ולא ״אלוהים״.</p>
      ) : !hits ? (
        <p className="empty">טוען…</p>
      ) : (
        <>
          <p className="meta" role="status">
            {list.length === 0
              ? 'לא נמצאו פסוקים. אפשר לנסות מילה אחת, או כתיב חסר.'
              : `${hits.exact.length === 1 ? 'פסוק אחד' : `${hits.exact.length} פסוקים`}${hits.loose.length ? `, ועוד ${hits.loose.length} שהמילים מפוזרות בהם` : ''}.`}
          </p>
          <div className="map-unit">
            <Rows>
              {list.slice(0, many).map((f) => (
                <RowLink
                  key={`${f.book} ${f.chapter} ${f.verse}`}
                  to={`#/tanakh/${f.book}/${f.chapter}/${f.verse}`}
                  title={`${chapterName(f.book, f.chapter)}, ${hebrewNumber(f.verse)}`}
                  sub={say(f)}
                />
              ))}
            </Rows>
          </div>
          {list.length > many && (
            <button className="btn block" onClick={() => setMany(many + PAGE * 2)}>
              עוד פסוקים
            </button>
          )}
        </>
      )}
    </main>
  )
}

/** A long explanation: only what is near the first word that was found. */
function around(s: string, q: string) {
  const i = s.replace(/[֑-ׇ]/g, '').indexOf(q.split(' ')[0])
  const from = i > 60 ? s.indexOf(' ', i - 50) : 0
  return `${from > 0 ? '…' : ''}${s.slice(from, from + 170)}${s.length > from + 170 ? '…' : ''}`
}
