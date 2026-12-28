import { useState } from 'react'
import { getLesson, getTerm, glossary, type Lesson } from '../content'
import { Blocks } from '../ui/Text'
import { Owl, owlLine } from '../ui/Owl'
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
          <bdi dir="ltr" className="en">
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
      <BackBar title="מילון מונחים" />
      <Owl mood="reading" size={80} line={owlLine('Look it up.', 'מחפשים מונח?')} />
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
      <dl className="glossary">
        {list.map((g) => (
          <div key={g.term} className="g-entry">
            <dt>
              <span className="g-term">{g.term}</span>{' '}
              <bdi dir="ltr" className="en">
                {g.en}
              </bdi>
            </dt>
            <dd>
              <div className="prose">
                <Blocks blocks={g.blocks} />
              </div>
              <a className="btn small go" href={href(`lesson/${g.lessonId}/0`)}>
                שיעור {g.lesson}: {getLesson(g.lessonId)?.title}
              </a>
              <AppearsIn ids={g.appearsIn} />
            </dd>
          </div>
        ))}
      </dl>
    </main>
  )
}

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
