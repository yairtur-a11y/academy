import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { catalog, findCourse } from '../content'
import { decode, hitPath, parseQuery, ranges, search, strength, type CourseHits, type Find, type Query, type SearchCourse } from './search-core'
import { RowLink, Rows } from '../ui/Rows'
import { HomeButton, SettingsButton } from '../ui/ui'
import { courseOrder } from './Academy'
import { Owl, owlLine } from '../ui/Owl'

// One chunk of its own: downloaded with the app for offline use, and read only when the search opens.
const files = import.meta.glob<{ default: SearchCourse[] }>('../content/search.json')
let loaded: SearchCourse[] | null = null
const loadIndex = async () => (loaded ??= (await Object.values(files)[0]()).default.filter((c) => findCourse(c.id)))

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

/** The course whose results are shown, kept while the app is open: coming back from a lesson shows the same ones. */
let chosen: string | null = null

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
  const [order] = useState(() => [...new Set([...(course ? [course] : []), ...courseOrder()])])
  const hits = useMemo(() => (index && q ? search(index, q, order) : []), [index, q, order])
  const [picked, setPicked] = useState(typed ? chosen : null)
  const pick = (id: string) => setPicked((chosen = id))
  const shown = hits.find((c) => c.id === picked) ?? hits[0]
  const change = (value: string) => {
    setText(value)
    history.replaceState(null, '', `#/search/${course ?? 'all'}${value.trim() ? `/${encodeURIComponent(value.trim())}` : ''}`)
  }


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
          <p className={hits.length ? 'sr-only' : 'meta'} role="status">
            {hits.length ? `נמצאו תוצאות ב${hits.length === 1 ? 'קורס אחד' : `-${hits.length} קורסים`}` : 'לא נמצאו תוצאות. אפשר לנסות מילה אחרת או פחות מילים.'}
          </p>
          {shown && (
            <>
              <div className="hit-courses" role="group" aria-label="באיזה קורס">
                {hits.map((c) => (
                  <button key={c.id} className={`chip${c === shown ? ' on' : ''}`} aria-pressed={c === shown} onClick={() => pick(c.id)}>
                    {catalog.find((x) => x.id === c.id)?.short} <span className="meta">{c.lessons.length + c.terms.length}</span>
                  </button>
                ))}
              </div>
              <CourseResults key={`${shown.id} ${later}`} hits={shown} q={q} typed={later} />
            </>
          )}
        </>
      )}
    </main>
  )
}

const TERMS = 3
const LESSONS = 8

/** The results in one course: the glossary, and then the lessons, the best ones first. */
function CourseResults({ hits, q, typed }: { hits: CourseHits; q: Query; typed: string }) {
  const [all, setAll] = useState(false)
  const terms = all ? hits.terms : hits.terms.slice(0, TERMS)
  const lessons = all ? hits.lessons : hits.lessons.slice(0, LESSONS)
  const more = hits.terms.length + hits.lessons.length - terms.length - lessons.length
  return (
    <div className="hits">
      {terms.length > 0 && (
        <section aria-labelledby="hits-terms">
          <h2 id="hits-terms" className="group-h">
            מילון
          </h2>
          <div className="map-unit">
            <Rows>
              {terms.map((t) => (
                <RowLink
                  key={t.term}
                  to={`#/${hits.id}/glossary/${encodeURIComponent(t.term)}`}
                  title={<Marked q={q} text={t.term} />}
                  sub={
                    <bdi dir="auto">
                      <Marked q={q} text={t.en} />
                    </bdi>
                  }
                />
              ))}
            </Rows>
          </div>
        </section>
      )}
      {lessons.length > 0 && (
        <section aria-labelledby="hits-lessons">
          <h2 id="hits-lessons" className="group-h">
            שיעורים
          </h2>
          <div className="map-unit">
            <Rows>
              {lessons.map((h) => (
                <RowLink
                  key={h.lesson.id}
                  to={`#/${hits.id}/${hitPath(h, typed)}`}
                  mark={h.lesson.n}
                  title={
                    <>
                      <span className="sr-only">שיעור {h.lesson.n}: </span>
                      <Marked q={q} text={h.lesson.title} />
                    </>
                  }
                  sub={
                    h.snippet && (
                      <span className="hit-text">
                        <Marked q={q} text={h.snippet} />
                      </span>
                    )
                  }
                />
              ))}
            </Rows>
          </div>
        </section>
      )}
      {more > 0 && (
        <button className="btn block" onClick={() => setAll(true)}>
          {more === 1 ? 'עוד תוצאה אחת' : `עוד ${more} תוצאות`}
        </button>
      )}
    </div>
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
