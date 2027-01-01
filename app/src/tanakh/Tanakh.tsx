// The Tanakh: #/tanakh (the books) · /<book> (its chapters) · /<book>/intro · /<book>/<chapter>[/<verse>].
// A chapter opens as text only. A tap on a verse opens its explanation inside it, and "פירוש" opens everything.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { RowLink, Rows } from '../ui/Rows'
import { BackBar, BackLink, Sheet } from '../ui/ui'
import { BOOKS, hebrewNumber } from './books-core.ts'
import { beside, bookOf, chapterName, entryOf, keep, kept, loadCommentary, loadIntro, loadPage, loadText, PAGES, type Block, type Commentary, type Fold } from './library'
import FindPage from './FindPage'
import { BlockView, FoldBody, Words } from './Parts'
import { bringOwn, ownBook, ownName, removeOwn } from './own.ts'
import { partsOf } from './own-core.ts'
import '../styles/tanakh.css'

// The map and the timeline are heavy, and most chapters are read without them: each is loaded when it is opened.
const MapView = lazy(() => import('./MapView'))
const TimeAxis = lazy(() => import('./TimeAxis'))

export default function TanakhPage({ route }: { route: string[] }) {
  const [id, part, verse] = route
  const book = bookOf(id)
  const chapter = Number(part)
  const page = PAGES.find((p) => p.id === part)
  if (id === 'find') return <FindPage />
  if (id === 'page' && page) return <ReadPage key={page.id} title={page.title} up="tanakh" back="לכל הספרים" home="" load={() => loadPage(page.id)} />
  if (!book) return <BooksPage />
  if (part === 'intro' && entryOf(id).intro) return <ReadPage key={id} title={`הקדמה ל${book.name}`} up={`tanakh/${id}`} back="לפרקים" home={id} load={() => loadIntro(id)} next />
  if (Number.isInteger(chapter) && chapter >= 1 && chapter <= entryOf(id).chapters) return <ChapterPage key={`${id}/${part}`} id={id} chapter={chapter} verse={Number(verse) || 0} />
  return <BookPage id={id} />
}

function BooksPage() {
  const { at } = kept()
  return (
    <main className="page tool">
      <BackBar title="תנ״ך" top />
      {at && (
        <div className="map-unit">
          <Rows>
            <RowLink to={`#/tanakh/${at.book}/${at.chapter}/${at.verse}`} icon="book" title={chapterName(at.book, at.chapter)} sub={`פסוק ${hebrewNumber(at.verse)}`} go="להמשיך" main />
          </Rows>
        </div>
      )}
      <a className="btn block" href="#/tanakh/find">
        חיפוש בתנ״ך
      </a>
      {(['תורה', 'נביאים', 'כתובים'] as const).map((p) => (
        <section key={p} aria-label={p}>
          <h2 className="group-h">{p}</h2>
          <ul className="tn-books">
            {BOOKS.filter((b) => b.part === p).map((b) => (
              <li key={b.id}>
                <a className="tn-pick" href={`#/tanakh/${b.id}`}>
                  {b.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {PAGES.length > 0 && (
        <section aria-label="דפי עזר">
          <h2 className="group-h">דפי עזר</h2>
          <div className="map-unit">
            <Rows>
              {PAGES.map((p) => (
                <RowLink key={p.id} to={`#/tanakh/page/${p.id}`} icon="lines" title={p.title} sub={p.sub} />
              ))}
            </Rows>
          </div>
        </section>
      )}
      <OwnCommentary />
    </main>
  )
}

/** A whole commentary from a file, kept on this device only. */
function OwnCommentary() {
  const [name, setName] = useState<string | null>()
  const [say, setSay] = useState('')
  useEffect(() => void ownName().then(setName), [])
  const bring = async (file: File) => {
    setSay('טוען את הקובץ…')
    try {
      setName(await bringOwn(file, Object.fromEntries(BOOKS.map((b) => [b.id, entryOf(b.id).chapters]))))
      setSay('הפירוש נשמר במכשיר. לחיצה על פסוק תפתח אותו.')
    } catch {
      setSay('הקובץ לא נטען. צריך לבחור את קובץ הפירוש של התנ״ך.')
    }
  }
  if (name === undefined) return null
  return (
    <section aria-labelledby="tn-own">
      <h2 id="tn-own" className="group-h">
        פירוש מקובץ
      </h2>
      <p className="meta">{name ? `${name} שמור במכשיר הזה, ועובד גם בלי אינטרנט.` : 'אפשר לטעון פירוש שלם מקובץ. הוא נשמר רק במכשיר הזה.'}</p>
      <div className="backup-actions">
        <label className="btn">
          {name ? 'להחליף קובץ' : 'לבחור קובץ'}
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void bring(f)
            }}
          />
        </label>
        {name && (
          <button
            className="btn"
            onClick={() =>
              void removeOwn().then(
                () => (setName(null), setSay('הפירוש הוסר מהמכשיר. הקובץ עצמו לא נמחק.')),
                () => setSay('הפירוש לא הוסר. כדאי לנסות שוב.'),
              )
            }
          >
            להסיר
          </button>
        )}
      </div>
      {say && (
        <p className="meta" role="status">
          {say}
        </p>
      )}
    </section>
  )
}

function BookPage({ id }: { id: string }) {
  const { chapters, intro } = entryOf(id)
  return (
    <main className="page tool">
      <BackBar title={bookOf(id)!.name} up="tanakh" />
      <BackLink to="tanakh">לכל הספרים</BackLink>
      {intro && (
        <div className="map-unit">
          <Rows>
            <RowLink to={`#/tanakh/${id}/intro`} icon="lines" title="הקדמה לספר" />
          </Rows>
        </div>
      )}
      <h2 className="group-h">פרקים</h2>
      <Chapters id={id} count={chapters} />
    </main>
  )
}

const Chapters = ({ id, count, at, onPick }: { id: string; count: number; at?: number; onPick?: () => void }) => (
  <ul className="tn-chapters">
    {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
      <li key={n}>
        <a className="tn-pick" href={`#/tanakh/${id}/${n}`} aria-label={`פרק ${hebrewNumber(n)}`} aria-current={n === at ? 'page' : undefined} onClick={onPick}>
          {hebrewNumber(n)}
        </a>
      </li>
    ))}
  </ul>
)

/** Where the reader is, and the ways from here: the list of chapters, the chapter before, any chapter, the chapter after. */
function Ways({ id, chapter }: { id: string; chapter: number }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const way = (step: 1 | -1, text: string) => {
    const to = beside(id, chapter, step)
    return to ? (
      <a className="btn small" href={`#/tanakh/${to.book}/${to.chapter}`} aria-label={`${text}: ${chapterName(to.book, to.chapter)}`}>
        {text}
      </a>
    ) : (
      <button className="btn small" disabled>
        {text}
      </button>
    )
  }
  return (
    <nav className="tn-ways" aria-label="מעבר בין פרקים">
      <BackLink to={`tanakh/${id}`}>חזרה</BackLink>
      {way(-1, 'הקודם')}
      <button className="btn small" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        פרק {hebrewNumber(chapter)} <span aria-hidden="true">▾</span>
      </button>
      {way(1, 'הבא')}
      <Sheet open={open} onClose={close} title={bookOf(id)!.name}>
        <Chapters id={id} count={entryOf(id).chapters} at={chapter} onPick={close} />
        <div className="sheet-actions">
          <a className="btn" href="#/tanakh" onClick={close}>
            לכל הספרים
          </a>
        </div>
      </Sheet>
    </nav>
  )
}

/** A page that is only read: the introduction to a book, or a page that goes across the books. */
function ReadPage({ title, up, back, home, load, next }: { title: string; up: string; back: string; home: string; load: () => Promise<Fold[]>; next?: boolean }) {
  const [parts, setParts] = useState<Fold[]>([])
  const [from] = useState(() => load)
  useEffect(() => void from().then(setParts), [from])
  return (
    <main className="page tool">
      <BackBar title={title} up={up} />
      <BackLink to={up}>{back}</BackLink>
      {parts.map((f) => (
        <section key={f.title} className="tn-prose">
          <h2>{f.title}</h2>
          <FoldBody fold={f} home={home} />
        </section>
      ))}
      {next && parts.length > 0 && (
        <a className="btn primary block" href={`#/tanakh/${home}/1`}>
          לפרק א׳
        </a>
      )}
    </main>
  )
}

/** A table or a family tree of the chapter, which also opens from the bar. */
type Aid = { id: string; block: Extract<Block, { t: 'table' | 'tree' }> }
const aidsOf = (c: Commentary): Aid[] =>
  c.sections.flatMap((s) => s.folds.flatMap((f, i) => f.blocks.flatMap((b) => (b.t === 'table' || b.t === 'tree' ? [{ id: `f${s.from}-${i}`, block: b }] : []))))

function ChapterPage({ id, chapter, verse }: { id: string; chapter: number; verse: number }) {
  const [verses, setVerses] = useState<string[]>([])
  const [c, setC] = useState<Commentary | null>(null)
  // The reader's own commentary on this chapter. It comes before ours, verse by verse.
  const [own, setOwn] = useState<string[] | undefined>()
  const [taamim, setTaamim] = useState(() => !!kept().taamim)
  // What is open: everything or nothing, and what was tapped since (a verse by its number, an expansion by its id).
  const [all, setAll] = useState(false)
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set())
  const [tool, setTool] = useState<'map' | 'time' | Aid | null>(null)
  const closeTool = useCallback(() => setTool(null), [])
  const isOpen = (key: string) => all !== turned.has(key)
  const turn = (key: string) => setTurned((was) => new Set(was.has(key) ? [...was].filter((k) => k !== key) : [...was, key]))

  useEffect(() => {
    void Promise.all([loadText(id), loadCommentary(id, chapter), ownBook(id)]).then(([text, said, mine]) => {
      setC(said)
      setOwn(mine?.[chapter - 1])
      setVerses(text[chapter - 1])
    })
  }, [id, chapter])

  const ready = verses.length > 0
  useLayoutEffect(() => {
    if (!ready) return
    const el = verse > 1 && document.getElementById(`v${verse}`)
    if (el) el.scrollIntoView()
    else scrollTo(0, 0)
  }, [ready, verse])
  usePlace(id, chapter, ready)

  // Opening everything makes the page much longer: the verse at the top of the screen stays where it was.
  const hold = useRef<{ el: Element; top: number } | null>(null)
  const toggleAll = () => {
    const el = topVerse()
    hold.current = el && scrollY > 0 ? { el, top: el.getBoundingClientRect().top } : null
    setAll(!all)
    setTurned(new Set())
  }
  useLayoutEffect(() => {
    const h = hold.current
    hold.current = null
    if (h) scrollBy({ top: h.el.getBoundingClientRect().top - h.top, behavior: 'instant' })
  }, [all])

  const toFold = (fold: string) => {
    setTool(null)
    if (!isOpen(fold)) turn(fold)
    // After the sheet is gone and the expansion is open.
    setTimeout(() => document.getElementById(fold)?.scrollIntoView(), 50)
  }

  const aids = c ? aidsOf(c) : []
  const last = entryOf(id).chapters
  const sections = c?.sections ?? [{ from: 1, to: verses.length, folds: [], lead: undefined }]
  const openFold = (key: string, f: Fold) => (
    <section key={key} id={key} className={`disclosure tn-fold${f.world ? ' world' : ''}${isOpen(key) ? ' open' : ''}`}>
      <button className="tn-fold-h" aria-expanded={isOpen(key)} onClick={() => turn(key)}>
        {f.title}
      </button>
      {isOpen(key) && (
        <div className="disclosure-body tn-prose">
          <FoldBody fold={f} home={id} />
        </div>
      )}
    </section>
  )

  return (
    <main className="page tool tn-chapter">
      <BackBar title={chapterName(id, chapter)} up={`tanakh/${id}`} />
      <div className="tn-top">
        <Ways id={id} chapter={chapter} />
        <div className="tn-bar" role="group" aria-label="כלים לפרק">
          {(c || own) && (
            <button className="btn small" aria-pressed={all} onClick={toggleAll}>
              פירוש
            </button>
          )}
          <button
            className="btn small"
            aria-pressed={taamim}
            onClick={() => {
              keep({ taamim: !taamim })
              setTaamim(!taamim)
            }}
          >
            טעמים
          </button>
          {c?.map && (
            <button className="btn small" onClick={() => setTool('map')}>
              מפה
            </button>
          )}
          {c?.time && (
            <button className="btn small" onClick={() => setTool('time')}>
              ציר זמן
            </button>
          )}
          {aids.map((a) => (
            <button key={a.block.title} className="btn small" onClick={() => setTool(a)}>
              {a.block.title}
            </button>
          ))}
        </div>
      </div>
      {c?.background && openFold('background', c.background)}
      {sections.map((s) => (
        <section key={s.from} className="tn-section">
          {all && s.lead && <p className="tn-lead">{s.lead}</p>}
          {verses.slice(s.from - 1, s.to).map((v, i) => {
            const n = s.from + i
            return <Verse key={n} n={n} verse={v} said={c?.verses[n - 1]} own={own?.[n - 1]} open={isOpen(`v${n}`)} onTap={() => turn(`v${n}`)} taamim={taamim} />
          })}
          {s.folds.map((f, i) => openFold(`f${s.from}-${i}`, f))}
        </section>
      ))}
      {ready && (
        <nav className="tn-next" aria-label="פרקים">
          {chapter < last ? (
            <a className="btn primary block" href={`#/tanakh/${id}/${chapter + 1}`}>
              לפרק {hebrewNumber(chapter + 1)}
            </a>
          ) : (
            <a className="btn primary block" href="#/tanakh">
              לכל הספרים
            </a>
          )}
          {chapter > 1 && <BackLink to={`tanakh/${id}/${chapter - 1}`}>לפרק {hebrewNumber(chapter - 1)}</BackLink>}
        </nav>
      )}
      <Suspense fallback={null}>
        {tool === 'map' && c?.map && <MapView layer={c.map} onClose={closeTool} />}
        {tool === 'time' && c?.time && <TimeAxis at={c.time} onClose={closeTool} />}
      </Suspense>
      {typeof tool === 'object' && tool && (
        <Sheet open onClose={closeTool} title={tool.block.title}>
          <BlockView b={tool.block} home={id} />
          <div className="sheet-actions">
            <button className="btn" onClick={() => toFold(tool.id)}>
              לקטע בפרק
            </button>
          </div>
        </Sheet>
      )}
    </main>
  )
}

/** One verse. Open, it reads as one sentence: the words of the Tanakh, and the explanation between them. */
function Verse({ n, verse, said, own, open, onTap, taamim }: { n: number; verse: string; said?: [number, string][]; own?: string; open: boolean; onTap: () => void; taamim: boolean }) {
  const number = <span className="tn-num">{hebrewNumber(n)}</span>
  if (!said && !own)
    return (
      <p id={`v${n}`} data-verse={n} className={`tn-verse${taamim ? ' taamim' : ''}`}>
        {number}
        <span className="tn-words">
          <Words verse={verse} taamim={taamim} />
        </span>
      </p>
    )
  return (
    <div
      id={`v${n}`}
      data-verse={n}
      className={`tn-verse tap${taamim ? ' taamim' : ''}${open ? ' open' : ''}`}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      // Marking words to copy them is not a tap.
      onClick={() => getSelection()?.isCollapsed !== false && onTap()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        onTap()
      }}
    >
      {number}
      {open && own ? (
        partsOf(own).map((p, i) => (
          <span key={i} className={p.words ? 'tn-words' : 'tn-said'}>
            {p.text}
          </span>
        ))
      ) : open && said ? (
        said.map(([to, text], i) => (
          <span key={i}>
            <span className="tn-words">
              <Words verse={text ? verse.replace(/׃$/, '') : verse} from={said[i - 1]?.[0] ?? 0} to={to} taamim={taamim} />
            </span>
            <span className={/^[,.:;?!]/.test(text) ? 'tn-said near' : 'tn-said'}>{text} </span>
          </span>
        ))
      ) : (
        <span className="tn-words">
          <Words verse={verse} taamim={taamim} />
        </span>
      )}
    </div>
  )
}

/** The first verse that is not hidden under the bars at the top. */
const topVerse = () => [...document.querySelectorAll('[data-verse]')].find((el) => el.getBoundingClientRect().bottom > 180)

/** Keeps the place in the chapter, for "להמשיך" above the list of books. */
function usePlace(book: string, chapter: number, ready: boolean) {
  useEffect(() => {
    if (!ready) return
    const save = () => keep({ at: { book, chapter, verse: Number((topVerse() as HTMLElement | undefined)?.dataset.verse) || 1 } })
    let timer = setTimeout(save, 300)
    const on = () => {
      clearTimeout(timer)
      timer = setTimeout(save, 300)
    }
    addEventListener('scroll', on, { passive: true })
    return () => {
      clearTimeout(timer)
      removeEventListener('scroll', on)
    }
  }, [book, chapter, ready])
}
