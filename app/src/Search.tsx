import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { catalog, findCourse } from './content'
import { decode, hitPath, parseQuery, ranges, search, strength, type CourseHits, type Find, type Query, type SearchCourse } from './search-core'
import { HomeButton, SettingsButton } from './ui'
import { Owl, owlLine } from './Owl'

// One chunk of its own: downloaded with the app for offline use, and read only when the search opens.
const files = import.meta.glob<{ default: SearchCourse[] }>('./content/search.json')
let loaded: SearchCourse[] | null = null
const loadIndex = async () => (loaded ??= (await files['./content/search.json']()).default.filter((c) => findCourse(c.id)))

/** The way into the search, on the academy home and in every course. It looks like the field it opens. */
export const SearchLink = ({ course }: { course?: string }) => (
  <a className="search search-link" href={`#/search${course ? `/${course}` : ''}`}>
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </svg>
    חיפוש בכל הקורסים
  </a>
)

function Marked({ q, text }: { q: Query; text: string }) {
  let at = 0
  const out = ranges(q, text).flatMap(([from, to]) => {
    const part = [text.slice(at, from), <mark key={from}>{text.slice(from, to)}</mark>]
    at = to
    return part
  })
  return (
    <>
      {out}
      {text.slice(at)}
    </>
  )
}

/** #/search[/<course>[/<words>]] - the course it was opened from comes first. The words stay in the address, so
 *  coming back from a lesson shows the same results. */
export function SearchPage({ from, typed }: { from?: string; typed?: string }) {
  const course = findCourse(from)?.id ?? null
  const [text, setText] = useState(() => decode(typed))
  const [index, setIndex] = useState(loaded)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    loadIndex().then(setIndex, () => setFailed(true))
  }, [])
  const later = useDeferredValue(text)
  const q = useMemo(() => parseQuery(later), [later])
  const hits = useMemo(() => (index && q ? search(index, q, course) : []), [index, q, course])
  const change = (value: string) => {
    setText(value)
    history.replaceState(null, '', `#/search/${course ?? 'all'}${value.trim() ? `/${encodeURIComponent(value.trim())}` : ''}`)
  }
  const total = hits.reduce((n, c) => n + c.lessons.length, 0)

  return (
    <main className="page tool search-page">
      <header className="topbar">
        <HomeButton top={!course} />
        <h1>חיפוש</h1>
        <SettingsButton />
      </header>
      <label className="sr-only" htmlFor="allsearch">
        חיפוש בכל הקורסים
      </label>
      <input
        id="allsearch"
        className="search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoFocus={!typed}
        placeholder="מילה או כמה מילים"
        value={text}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      {failed ? (
        <p className="empty">החיפוש לא נטען. כדאי לסגור את האפליקציה ולפתוח אותה שוב.</p>
      ) : !q ? (
        <>
          <Owl mood="curious" size={80} line={owlLine('What are you looking for?', 'מה מחפשים?')} />
          <p className="meta">החיפוש עובר על ההסברים ועל המילון בכל הקורסים. שאלות, תשובות ומבחנים לא מופיעים בו.</p>
        </>
      ) : !index ? (
        <p className="empty">טוען…</p>
      ) : (
        <>
          <p className="meta" role="status">
            {hits.length === 0 ? 'לא נמצאו תוצאות. אפשר לנסות מילה אחרת או פחות מילים.' : total === 1 ? 'נמצא שיעור אחד' : `נמצאו ${total} שיעורים`}
          </p>
          {hits.map((c) => (
            <CourseResults key={`${c.id} ${later}`} hits={c} q={q} typed={later} />
          ))}
        </>
      )}
    </main>
  )
}

const SHOWN = 4

function CourseResults({ hits, q, typed }: { hits: CourseHits; q: Query; typed: string }) {
  const [all, setAll] = useState(false)
  const lessons = all ? hits.lessons : hits.lessons.slice(0, SHOWN)
  const more = hits.lessons.length - lessons.length
  return (
    <section className="hits" aria-label={catalog.find((c) => c.id === hits.id)?.title}>
      <h2>
        {catalog.find((c) => c.id === hits.id)?.title} <span className="meta">{hits.lessons.length || ''}</span>
      </h2>
      <ul className="lesson-list">
        {hits.terms.slice(0, all ? undefined : 2).map((t) => (
          <li key={t.term}>
            <a className="hit" href={`#/${hits.id}/glossary/${encodeURIComponent(t.term)}`}>
              <span className="meta">מילון</span>
              <span className="row-title">
                <Marked q={q} text={t.term} />{' '}
                <bdi dir="ltr" className="en">
                  <Marked q={q} text={t.en} />
                </bdi>
              </span>
            </a>
          </li>
        ))}
        {lessons.map((h) => (
          <li key={h.lesson.id}>
            <a className="hit" href={`#/${hits.id}/${hitPath(h, typed)}`}>
              <span className="meta">שיעור {h.lesson.n}</span>
              <span className="row-title">
                <Marked q={q} text={h.lesson.title} />
              </span>
              {h.snippet && (
                <span className="hit-text">
                  <Marked q={q} text={h.snippet} />
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <button className="btn block" onClick={() => setAll(true)}>
          עוד {more === 1 ? 'שיעור אחד' : `${more} שיעורים`}
        </button>
      )}
    </section>
  )
}

/** Scrolls an open lesson to the words that were searched and marks their paragraph for a moment. */
export function showFound(find: Find) {
  const go = () => {
    const main = document.querySelector('main.lesson')
    const q = parseQuery(find.text)
    if (!main || !q) return scrollTo(0, 0)
    const scope = (find.sec >= 0 && main.querySelector(`[data-sec="${find.sec}"]`)) || main
    let best: HTMLElement | null = null
    let top = 0
    for (const el of scope.querySelectorAll<HTMLElement>('p, li, td, th, h2, h3, h4, summary, .clause')) {
      // A folded answer stays folded: the index leaves it out, and so does this.
      const fold = el.closest('details')
      if (fold && !fold.matches('.enrichment') && !/^\s*להעמקה/.test(fold.querySelector('summary')?.textContent ?? '')) continue
      const s = strength(q, el.textContent ?? '')
      if (s > top) [best, top] = [el, s]
    }
    if (!best) return scrollTo(0, 0)
    const fold = best.closest('details')
    if (fold) fold.open = true
    const el = best
    scrollTo(0, Math.max(0, scrollY + el.getBoundingClientRect().top - innerHeight / 3))
    el.classList.add('found')
    setTimeout(() => el.classList.remove('found'), 4000)
  }
  requestAnimationFrame(() => requestAnimationFrame(go))
}
