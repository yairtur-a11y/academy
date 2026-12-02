import { useMemo, useRef, useState } from 'react'
import { findQuestion, getLesson, getTerm, glossary, lessonSummary, units, type Lesson } from './content'
import { dueQuestionIds, nextReviewDate, reviewAnswer, setNote, useProgress } from './progress'
import { Blocks, Inline } from './Text'
import { ReviewTable } from './TruthTable'
import { BackBar, Sheet, go, href, openTerm, useOpenTerm } from './ui'

const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })
}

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

export function GlossaryPage() {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const list = glossary.filter(
    (g) => !needle || g.term.includes(needle) || g.en.toLowerCase().includes(needle),
  )
  return (
    <main className="page tool">
      <BackBar title="מילון מונחים" />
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
              <a className="meta g-link" href={href(`lesson/${g.lessonId}/0`)}>
                שיעור {g.lesson}: {getLesson(g.lessonId)?.title}
              </a>
            </dd>
          </div>
        ))}
      </dl>
    </main>
  )
}

// ---------- summaries ----------

export function SummaryCard({ lesson, title = 'עיקרי השיעור' }: { lesson: Lesson; title?: string }) {
  const points = lessonSummary(lesson)
  if (!points.length) return null
  return (
    <div className="card summary">
      <p className="eyebrow">{title}</p>
      <ul>
        {points.map((s, i) => (
          <li key={i}>
            <Inline text={s} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SummariesPage() {
  const p = useProgress()
  const [all, setAll] = useState(false)
  return (
    <main className="page tool">
      <BackBar title="סיכומים" />
      <div className="segmented" role="group" aria-label="אילו שיעורים להציג">
        <button aria-pressed={!all} onClick={() => setAll(false)}>
          שיעורים שהשלמתי
        </button>
        <button aria-pressed={all} onClick={() => setAll(true)}>
          כל השיעורים
        </button>
      </div>
      {units.map((u) => {
        const ids = u.lessonIds.filter((id) => all || p.completed.includes(id))
        if (!ids.length) return null
        return (
          <section key={u.id} className="unit">
            <h2 className="unit-title">
              <span className="unit-num">{u.number === 0 ? 'מבוא' : `יחידה ${u.number}`}</span>
              {u.number === 0 ? '' : u.title}
            </h2>
            {ids.map((id) => {
              const l = getLesson(id)!
              return (
                <details key={id} className="disclosure">
                  <summary>
                    שיעור {l.number}: {l.title}
                  </summary>
                  <div className="disclosure-body">
                    <ul className="summary-list">
                      {lessonSummary(l).map((s, i) => (
                        <li key={i}>
                          <Inline text={s} />
                        </li>
                      ))}
                    </ul>
                    <a className="meta" href={href(`lesson/${id}/0`)}>
                      לשיעור ←
                    </a>
                  </div>
                </details>
              )
            })}
          </section>
        )
      })}
      {!all && p.completed.length === 0 && <p className="empty">כאן יופיעו סיכומים של שיעורים שהשלמת.</p>}
    </main>
  )
}

// ---------- notes ----------

export function NoteSheet({ lesson, open, onClose }: { lesson: Lesson; open: boolean; onClose: () => void }) {
  const p = useProgress()
  return (
    <Sheet open={open} onClose={onClose} title={`הערה · שיעור ${lesson.number}`}>
      <label className="sr-only" htmlFor="note">
        הערה אישית לשיעור
      </label>
      <textarea
        id="note"
        className="writing"
        dir="rtl"
        rows={7}
        value={p.notes[lesson.id] ?? ''}
        placeholder="מה חשוב לזכור, מה לא ברור, שאלה לבדוק..."
        onChange={(e) => setNote(lesson.id, e.target.value)}
      />
      <p className="meta">נשמר במכשיר תוך כדי כתיבה. כל ההערות מופיעות גם במסך ״הערות״.</p>
    </Sheet>
  )
}

export function NotesPage() {
  const p = useProgress()
  const withNotes = Object.entries(p.notes).filter(([id, t]) => t.trim() && getLesson(id))
  withNotes.sort((a, b) => getLesson(a[0])!.number - getLesson(b[0])!.number)
  return (
    <main className="page tool">
      <BackBar title="ההערות שלי" />
      {withNotes.length === 0 ? (
        <p className="empty">
          עדיין אין הערות. בתוך שיעור, לחץ על <span aria-hidden="true">✎</span> בראש המסך כדי לכתוב הערה.
        </p>
      ) : (
        withNotes.map(([id, text]) => {
          const l = getLesson(id)!
          return (
            <article key={id} className="card note">
              <a className="eyebrow" href={href(`lesson/${id}/0`)}>
                שיעור {l.number}: {l.title}
              </a>
              <p className="note-text">{text}</p>
            </article>
          )
        })
      )}
    </main>
  )
}

// ---------- spaced review ----------

/** Fallback when the setting is missing (older saved progress). */
const SESSION_SIZE = 10

export function ReviewPage() {
  const p = useProgress()
  // The session's questions are fixed when it starts, so answering doesn't reshuffle the queue.
  const [queue] = useState(() =>
    dueQuestionIds(p)
      .filter((id) => findQuestion(id))
      .slice(0, p.reviewSize ?? SESSION_SIZE),
  )
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [right, setRight] = useState(0)
  const topRef = useRef<HTMLDivElement>(null)

  const total = Object.keys(p.srs).length
  if (!queue.length) {
    const next = nextReviewDate(p)
    return (
      <main className="page tool">
        <BackBar title="חזרה מרווחת" />
        <div className="card review-empty">
          {total === 0 ? (
            <p>
              שאלות שענית עליהן בתרגול ובמבדקים נכנסות לכאן, וחוזרות במרווחים שהולכים וגדלים: אחרי יום, שלושה ימים,
              שבוע ועוד. שאלה שטעית בה חוזרת מהר יותר.
            </p>
          ) : (
            <p>אין שאלות לחזרה היום.{next ? ` החזרה הבאה: ${formatDate(next)}.` : ''}</p>
          )}
        </div>
        <ReviewStats />
      </main>
    )
  }

  if (i >= queue.length) {
    return (
      <main className="page tool">
        <BackBar title="חזרה מרווחת" />
        <div className="done">
          <p className="done-mark" aria-hidden="true">
            ✓
          </p>
          <h1>סיימת את החזרה להיום</h1>
          <p className="lede">
            {right} מתוך {queue.length} נכונות
          </p>
          <p className="meta">שאלות שטעית בהן יחזרו מחר. השאר יחזרו בעוד כמה ימים.</p>
          <div className="done-actions">
            <button className="btn primary block" onClick={() => go('')}>
              לבית
            </button>
          </div>
        </div>
      </main>
    )
  }

  const qid = queue[i]
  const { lesson, question: q } = findQuestion(qid)!
  const chosen = picked[qid]
  const answered = !!chosen
  const correct = chosen === q.answerId
  // Quiz questions refer to the lesson's case, practice questions sometimes to its example.
  const context = lesson.mode === 'check' ? lesson.caseText : lesson.example?.blocks ?? []

  return (
    <div className="lesson-shell">
      <BackBar title="חזרה מרווחת" />
      <main className="page lesson" ref={topRef}>
        <div className="q-progress">
          <p className="eyebrow">
            שאלה {i + 1} מתוך {queue.length} · שיעור {lesson.number}
          </p>
          <ol className="dots" aria-hidden="true">
            {queue.map((id, k) => (
              <li
                key={id}
                className={`${k < i ? (picked[id] === findQuestion(id)?.question.answerId ? 'right' : 'wrong') : ''}${k === i ? ' current' : ''}`}
              />
            ))}
          </ol>
        </div>
        <p className="meta">{lesson.title}</p>
        {context.length > 0 && (
          <details className="disclosure">
            <summary>{lesson.mode === 'check' ? 'המקרה מהמבדק' : 'הדוגמה מהשיעור'}</summary>
            <div className="disclosure-body prose">
              <Blocks blocks={context} />
            </div>
          </details>
        )}
        {q.type === 'truthTable' ? (
          <ReviewTable
            key={qid}
            q={q}
            onAnswer={(ok) => {
              setPicked((x) => ({ ...x, [qid]: ok ? q.answerId : 'x' }))
              if (ok) setRight((r) => r + 1)
              reviewAnswer(qid, ok)
            }}
          />
        ) : (
        <fieldset className="card question">
          <legend className="sr-only">שאלת חזרה</legend>
          <div className="prose q-prompt">
            <Blocks blocks={q.prompt} />
          </div>
          <div className="options" role="radiogroup" aria-label="תשובות">
            {q.options.map((o) => {
              const isAnswer = o.id === q.answerId
              const state = answered ? (isAnswer ? 'right' : chosen === o.id ? 'wrong' : 'other') : ''
              return (
                <div key={o.id} className={`option ${state}`}>
                  <button
                    role="radio"
                    aria-checked={chosen === o.id}
                    aria-label={`${o.label} ${o.text.replace(/\*\*/g, '')}`}
                    disabled={answered}
                    className="option-btn"
                    onClick={() => {
                      setPicked((x) => ({ ...x, [qid]: o.id }))
                      const ok = o.id === q.answerId
                      if (ok) setRight((r) => r + 1)
                      reviewAnswer(qid, ok)
                    }}
                  >
                    <span className="opt-label" aria-hidden="true">
                      {o.label}
                    </span>
                    <span className="opt-text">
                      <Inline text={o.text} />
                    </span>
                    {state === 'right' && <span className="opt-mark">{chosen === o.id ? 'נכון' : 'התשובה הנכונה'}</span>}
                    {state === 'wrong' && <span className="opt-mark">לא נכון</span>}
                  </button>
                  {answered && (isAnswer || chosen === o.id) && (
                    <p className="opt-feedback">
                      <Inline text={q.feedback[o.id]} />
                    </p>
                  )}
                </div>
              )
            })}
          </div>
          {answered && (
            <div className={`verdict ${correct ? 'right' : 'wrong'}`} aria-live="polite">
              <p className="verdict-line">{correct ? 'נכון! השאלה תחזור בעוד כמה ימים.' : 'השאלה תחזור מחר.'}</p>
              {q.principle && (
                <p className="principle">
                  <Inline text={q.principle} />
                </p>
              )}
            </div>
          )}
        </fieldset>
        )}
      </main>
      <footer className="step-nav">
        <button className="btn" onClick={() => go('')}>
          הפסקה
        </button>
        <button
          className="btn primary"
          disabled={!answered}
          onClick={() => {
            setI(i + 1)
            scrollTo(0, 0)
          }}
        >
          {i + 1 < queue.length ? 'הבא' : 'סיום'} <span aria-hidden="true">←</span>
        </button>
      </footer>
    </div>
  )
}

function ReviewStats() {
  const p = useProgress()
  const boxes = useMemo(() => {
    const b = [0, 0, 0, 0, 0]
    Object.values(p.srs).forEach((s) => b[Math.min(s.box, 4)]++)
    return b
  }, [p.srs])
  const total = boxes.reduce((a, b) => a + b, 0)
  if (!total) return null
  const labels = ['חדשות', 'בתרגול', 'מתבססות', 'יציבות', 'שולטות']
  return (
    <section className="card" aria-label="מצב השאלות בחזרה">
      <p className="eyebrow">{total} שאלות בחזרה</p>
      <ul className="box-stats">
        {boxes.map((n, i) => (
          <li key={i}>
            <span className="box-n">{n}</span>
            <span className="meta">{labels[i]}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
