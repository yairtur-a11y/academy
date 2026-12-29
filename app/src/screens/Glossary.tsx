import { useState } from 'react'
import { getLesson, getTerm, glossary, type Lesson, type GlossaryEntry } from '../content'
import { Blocks } from '../ui/Text'
import { Chevron, Rows } from '../ui/Rows'
import { BackBar, Sheet, go, href, openTerm, useOpenTerm } from '../ui/ui'

// ---------- glossary ----------

export function TermSheet() {
  const term = useOpenTerm()
  const g = term ? getTerm(term) : null
  return (
    <Sheet
      open={!!g}
      onClose={() => openTerm(null)}
      title={
        <>
          {g?.term}{' '}
          <bdi dir="auto" className="en">
            {g?.en}
          </bdi>
        </>
      }
    >
      {g && (
        <>
          <div className="prose">
            <Blocks blocks={g.blocks} />
          </div>
          <AppearsIn ids={g.appearsIn} onGo={() => openTerm(null)} />
          <div className="sheet-actions">
            <button
              className="btn"
              onClick={() => {
                openTerm(null)
                go(`lesson/${g.lessonId}/0`)
              }}
            >
              לשיעור {g.lesson}
            </button>
            <button
              className="btn"
              onClick={() => {
                openTerm(null)
                go('glossary')
              }}
            >
              למילון המלא
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}

/** `term`: opened from the search on one entry. */
export function GlossaryPage({ term }: { term?: string }) {
  const [q, setQ] = useState(term ?? '')
  const needle = q.trim().toLowerCase()
  const list = glossary.filter(
    (g) => !needle || g.term.includes(needle) || g.en.toLowerCase().includes(needle),
  )
  return (
    <main className="page tool">
      <BackBar title="מילון" />
      <label className="sr-only" htmlFor="gsearch">
        חיפוש מונח
      </label>
      <input
        id="gsearch"
        className="search"
        type="search"
        placeholder="חיפוש בעברית או באנגלית"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <p className="meta">
        {list.length} מונחים{needle ? ' נמצאו' : ''}
      </p>
      {/* A search shows its results together; the whole glossary is in cards, one for each letter. */}
      {(needle ? [{ letter: '', terms: list }] : byLetter(list)).map(({ letter, terms }) => (
        <section key={letter} aria-label={letter || 'תוצאות'}>
          {letter && <h2 className="group-h">{letter}</h2>}
          {terms.length > 0 && (
            <div className="map-unit">
              <Rows>
                {terms.map((g) => (
                  <Entry key={g.term} g={g} open={g.term === term || list.length === 1} />
                ))}
              </Rows>
            </div>
          )}
        </section>
      ))}
    </main>
  )
}

/** The terms under their first letter, and the English ones together at the end. */
function byLetter(list: GlossaryEntry[]) {
  const groups: { letter: string; terms: GlossaryEntry[] }[] = []
  for (const g of list) {
    const first = g.term.match(/[א-ת]|[a-z]/i)?.[0] ?? ''
    const letter = /[א-ת]/.test(first) ? first : 'A-Z'
    const group = groups.find((x) => x.letter === letter)
    if (group) group.terms.push(g)
    else groups.push({ letter, terms: [g] })
  }
  return groups
}

/** One term: its name, and a tap opens what it means and where it is taught. */
const Entry = ({ g, open }: { g: GlossaryEntry; open: boolean }) => (
  <li>
    <details className="row-open" open={open}>
      <summary className="map-lesson">
        <span className="map-text">
          <span className="map-title">{g.term}</span>
          {g.en && (
            <span className="meta">
              <bdi dir="auto">{g.en}</bdi>
            </span>
          )}
        </span>
        <Chevron />
      </summary>
      <div className="row-open-body">
        <div className="prose">
          <Blocks blocks={g.blocks} />
        </div>
        <a className="btn small go" href={href(`lesson/${g.lessonId}/0`)}>
          שיעור {g.lesson}: {getLesson(g.lessonId)?.title}
        </a>
        <AppearsIn ids={g.appearsIn} />
      </div>
    </details>
  </li>
)

/** Other lessons a term appears in, as links. */
function AppearsIn({ ids, onGo }: { ids: string[]; onGo?: () => void }) {
  const list = ids.map((id) => getLesson(id)).filter((l): l is Lesson => !!l)
  if (!list.length) return null
  return (
    <div className="appears-in">
      <span className="meta">מופיע גם ב:</span>
      {list.map((l) => (
        <a key={l.id} className="btn small go" href={href(`lesson/${l.id}/0`)} onClick={onGo} title={l.title}>
          שיעור {l.number}
        </a>
      ))}
    </div>
  )
}
