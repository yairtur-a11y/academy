import { useCallback, useEffect, useRef, useState } from 'react'
import { getLesson, timeline } from '../content'
import { useProgress } from '../storage/progress'
import { Inline } from '../ui/Text'
import { branchesMet, linksOf, rows, type Person } from './timeline-core.ts'
import { BackBar, Sheet, go } from '../ui/ui'

// The course timeline: a vertical list by period that grows with the lessons. A tap opens a person's card,
// and a tie on the card leads to the other person. Ties are written in words, with no arrows to follow on a phone.

export function TimelinePage() {
  const p = useProgress()
  const [branch, setBranch] = useState<string | null>(null)
  /** The people opened one from the other; the last is on the screen. */
  const [trail, setTrail] = useState<string[]>([])
  // Stable, so the sheet returns the focus to the name that opened it.
  const close = useCallback(() => setTrail([]), [])
  if (!timeline) return null
  const list = rows(timeline, p.completed, branch)
  const branches = branchesMet(timeline, p.completed)
  const met = timeline.people.filter((x) => x.lessons.some((id) => p.completed.includes(id))).length
  const open = timeline.people.find((x) => x.name === trail.at(-1)) ?? null
  return (
    <main className="page tool">
      <BackBar title="ציר הזמן" />
      <p className="meta">
        {met === 0
          ? 'הציר עוד ריק. דמות מצטרפת אליו כשמסיימים את השיעור הראשון שלה.'
          : `${met} מתוך ${timeline.people.length} דמויות. הקש על שם כדי לפתוח את הכרטיס.`}
      </p>
      {branches.length > 1 && (
        <div className="tl-filter" role="group" aria-label="סינון לפי ענף">
          {[null, ...branches].map((b) => (
            <button key={b ?? ''} className={`chip${branch === b ? ' on' : ''}`} aria-pressed={branch === b} onClick={() => setBranch(b)}>
              {b ?? 'הכול'}
            </button>
          ))}
        </div>
      )}
      {list.map((r) => (
        <section key={r.era} aria-label={r.era}>
          <h2 className="tl-era">{r.era}</h2>
          <ol className="tl-list">
            {r.items.map((it, i) =>
              'person' in it ? (
                <li key={it.person.name}>
                  <button className="tl-person" onClick={() => setTrail([it.person.name])}>
                    <span className="tl-name">{it.person.name}</span>
                    <span className="meta">{it.person.years}</span>
                    {it.person.question && (
                      <span className="tl-question">
                        <Inline text={it.person.question} />
                      </span>
                    )}
                  </button>
                </li>
              ) : (
                <li key={`hidden-${i}`} className="tl-hidden meta">
                  {it.hidden === 1 ? 'עוד דמות אחת תצטרף בהמשך' : `עוד ${it.hidden} דמויות יצטרפו בהמשך`}
                </li>
              ),
            )}
          </ol>
        </section>
      ))}
      <Sheet open={!!open} onClose={close} title={open?.name}>
        {open && <PersonCard key={open.name} person={open} back={trail.at(-2)} onBack={() => setTrail(trail.slice(0, -1))} onGo={(n) => setTrail([...trail, n])} />}
      </Sheet>
    </main>
  )
}

function PersonCard({ person: x, back, onBack, onGo }: { person: Person; back?: string; onBack: () => void; onGo: (name: string) => void }) {
  const { completed } = useProgress()
  // Another person's card starts from its top, also when it was opened from the bottom of the last one.
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sheet = ref.current?.closest<HTMLElement>('.sheet')
    sheet?.scrollTo(0, 0)
    // The button that led here is gone, and the focus with it. On the first card the sheet takes the focus itself.
    if (document.activeElement === document.body) sheet?.focus()
  }, [])
  const { links, hidden } = linksOf(timeline!, x.name, completed)
  return (
    <div className="tl-card" ref={ref}>
      <p className="meta" role="status">
        <span className="sr-only">{x.name}. </span>
        {x.years} · {x.era}
        {x.label && ` · ${x.label}`}
      </p>
      <div className="prose">
        {x.question && (
          <p>
            <strong>השאלה</strong>: <Inline text={x.question} />
          </p>
        )}
        {x.claim && (
          <p>
            <strong>הטענה</strong>: <Inline text={x.claim} />
          </p>
        )}
        {x.note && (
          <p>
            <Inline text={x.note} />
          </p>
        )}
      </div>
      {(links.length > 0 || hidden > 0) && <p className="eyebrow">קשרים</p>}
      {links.length > 0 && (
        <ul className="tl-links">
          {links.map((l, i) => (
            <li key={i}>
              <button className="pick" onClick={() => onGo(l.to)}>
                <span className="pick-text">
                  <strong>{l.text}</strong>
                  {l.about && (
                    <>
                      {': '}
                      <Inline text={l.about} />
                    </>
                  )}
                  {l.contrast && <span className="meta tl-contrast">השוואה של הקורס, ולא השפעה מתועדת</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && <p className="meta">{hidden === 1 ? 'עוד קשר אחד ייפתח בהמשך הקורס.' : `עוד ${hidden} קשרים ייפתחו בהמשך הקורס.`}</p>}
      <p className="eyebrow">שיעורים</p>
      <ul className="tl-links">
        {x.lessons.map((id) => {
          const l = getLesson(id)
          return (
            l && (
              <li key={id}>
                <button className="link tl-lesson" onClick={() => go(`lesson/${id}/0`)}>
                  שיעור {l.number}: {l.title}
                </button>
              </li>
            )
          )
        })}
      </ul>
      {back && (
        <button className="btn" onClick={onBack}>
          חזרה אל {back}
        </button>
      )}
    </div>
  )
}
