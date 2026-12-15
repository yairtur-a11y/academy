import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  courseMeta,
  findQuestion,
  findSection,
  getLesson,
  getTerm,
  glossary,
  lessonSummary,
  sameSkill,
  units,
  type Lesson,
  type Question,
} from './content'
import { dueQuestionIds, nextReviewDate, reviewAnswer, setNote, setSummary, toggleSaved, useProgress } from './progress'
import { Blocks, Inline, OptionWhy, Principle, ltr } from './Text'
import { Owl, owlLine } from './Owl'
import { ReviewTable } from './TruthTable'
import { logChoice } from './log'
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
          <AppearsIn ids={g.appearsIn} onGo={() => openTerm(null)} />
          <SaveForReview itemKey={`term:${g.term}`} label="המושג" />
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
      <Owl mood="reading" size={80} line={owlLine(courseMeta.id, 'Look it up.', 'מחפשים מונח?')} />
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
    <p className="meta appears-in">
      מופיע גם ב:{' '}
      {list.map((l, i) => (
        <span key={l.id}>
          {i > 0 && ', '}
          <a href={href(`lesson/${l.id}/0`)} onClick={onGo} title={l.title}>
            שיעור {l.number}
          </a>
        </span>
      ))}
    </p>
  )
}

// ---------- save for review ----------

/** "שמור לחזרה": adds a question, concept or section to the spaced-review queue. */
export function SaveForReview({ itemKey, label, compact }: { itemKey: string; label: string; compact?: boolean }) {
  const p = useProgress()
  const saved = p.saved.includes(itemKey)
  const text = saved ? 'נשמר לחזרה' : 'שמור לחזרה'
  return (
    <button
      className={`save-review${saved ? ' on' : ''}${compact ? ' compact' : ''}`}
      aria-pressed={saved}
      aria-label={`${saved ? 'הסר מהחזרה' : 'שמור לחזרה'}: ${label}`}
      title={text}
      onClick={() => toggleSaved(itemKey)}
    >
      <span aria-hidden="true">{saved ? '★' : '☆'}</span>
      {!compact && <span>{text}</span>}
    </button>
  )
}

// ---------- summaries ----------

/**
 * End of lesson: write the main idea from memory first, then compare with the key points.
 * Writing before seeing them is the point, so the points stay hidden until asked for.
 */
export function RecallSummary({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const text = p.summaries[lesson.id] ?? ''
  const [open, setOpen] = useState(() => !!text.trim())
  if (!lessonSummary(lesson).length) return null
  return (
    <div className="card recall-summary">
      <p className="eyebrow">סיכום מהזיכרון</p>
      <p className="recall-prompt">
        <Inline text={lesson.summaryPrompt || 'מה הרעיון המרכזי של השיעור? כתוב שניים או שלושה משפטים במילים שלך, בלי להציץ.'} />
      </p>
      <textarea
        className="writing"
        dir="rtl"
        rows={4}
        value={text}
        aria-label="הסיכום שלך"
        placeholder="הסיכום שלך נשמר במכשיר"
        onChange={(e) => setSummary(lesson.id, e.target.value)}
      />
      {!open ? (
        <div className="recall-actions">
          <button className="btn primary" onClick={() => setOpen(true)}>
            השווה לעיקרי השיעור
          </button>
          {!text.trim() && (
            <button className="link" onClick={() => setOpen(true)}>
              דלג והצג
            </button>
          )}
        </div>
      ) : (
        <>
          <SummaryCard lesson={lesson} />
          <p className="meta">מה חסר אצלך? אפשר להשלים את הסיכום שלך גם עכשיו.</p>
        </>
      )}
    </div>
  )
}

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
      <Owl mood="reading" size={80} line={owlLine(courseMeta.id, 'Quick recap.', 'סיכום קצר.')} />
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
                    <span className="summary-text">
                      שיעור {l.number}: {l.title}
                    </span>
                  </summary>
                  <div className="disclosure-body">
                    <ul className="summary-list">
                      {lessonSummary(l).map((s, i) => (
                        <li key={i}>
                          <Inline text={s} />
                        </li>
                      ))}
                    </ul>
                    {p.summaries[id]?.trim() && (
                      <div className="my-summary">
                        <p className="eyebrow">הסיכום שלך</p>
                        <p className="note-text">{p.summaries[id]}</p>
                      </div>
                    )}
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
      <Owl mood="curious" size={80} line={owlLine(courseMeta.id, 'Your notes.', 'ההערות שלך.')} />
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

/** One review item: a question (possibly shown as a parallel version), a saved concept, or a saved section. */
type ReviewItem = { key: string; kind: 'q'; show: string } | { key: string; kind: 'term'; term: string } | { key: string; kind: 'sec' }

function reviewItem(key: string, n: number): ReviewItem | null {
  if (key.startsWith('term:')) return getTerm(key.slice(5)) ? { key, kind: 'term', term: key.slice(5) } : null
  if (key.startsWith('sec:')) return findSection(key.slice(4)) ? { key, kind: 'sec' } : null
  if (!findQuestion(key)) return null
  // Questions with the same skill take turns, so review tests the idea and not the memory of one question.
  const versions = sameSkill(key)
  return { key, kind: 'q', show: versions[n % versions.length] }
}

export function ReviewPage() {
  const p = useProgress()
  // The session's items are fixed when it starts, so answering doesn't reshuffle the queue.
  const [queue] = useState(() =>
    dueQuestionIds(p)
      .map((k) => reviewItem(k, p.srs[k]?.n ?? 0))
      .filter((x): x is ReviewItem => !!x)
      .slice(0, p.reviewSize ?? SESSION_SIZE),
  )
  const [i, setI] = useState(0)
  const [results, setResults] = useState<Record<string, boolean>>({})
  const [picked, setPicked] = useState<Record<string, string>>({})
  const topRef = useRef<HTMLDivElement>(null)

  const total = Object.keys(p.srs).length
  if (!queue.length) {
    const next = nextReviewDate(p)
    return (
      <main className="page tool">
        <BackBar title="חזרה מרווחת" />
        <Owl mood="celebrate" size={96} line={owlLine(courseMeta.id, 'All caught up!', 'הכול מעודכן!')} />
        <div className="card review-empty">
          {total === 0 ? (
            <p>
              שאלות שענית עליהן בתרגול ובמבדקים נכנסות לכאן, וחוזרות במרווחים שהולכים וגדלים: אחרי יום, שלושה ימים,
              שבוע ועוד. שאלה שטעית בה חוזרת מהר יותר. אפשר גם להוסיף שאלות, מושגים וקטעי הסבר בכפתור ״שמור לחזרה״.
            </p>
          ) : (
            <p>אין פריטים לחזרה היום.{next ? ` החזרה הבאה: ${formatDate(next)}.` : ''}</p>
          )}
        </div>
        <ReviewStats />
      </main>
    )
  }

  const right = Object.values(results).filter(Boolean).length
  if (i >= queue.length) {
    return (
      <main className="page tool">
        <BackBar title="חזרה מרווחת" />
        <div className="done">
          <Owl mood="review" size={140} line={owlLine(courseMeta.id, 'Nice work!', 'עבודה יפה!')} />
          <h1>סיימת את החזרה להיום</h1>
          <p className="lede">
            {right} מתוך {queue.length} נכונות
          </p>
          <p className="meta">מה שלא ידעת יחזור מחר. השאר יחזור בעוד כמה ימים.</p>
          <div className="done-actions">
            <button className="btn primary block" onClick={() => go('')}>
              לבית
            </button>
          </div>
        </div>
      </main>
    )
  }

  const item = queue[i]
  const answered = item.key in results
  const record = (ok: boolean) => {
    setResults((r) => ({ ...r, [item.key]: ok }))
    reviewAnswer(item.key, ok)
  }

  let body: ReactNode
  let where = ''
  if (item.kind === 'q') {
    const { lesson, question: q } = findQuestion(item.show)!
    where = `שיעור ${lesson.number}`
    // Quiz questions refer to the lesson's case, practice questions sometimes to its example.
    const context = lesson.mode === 'check' ? lesson.caseText : (lesson.example?.blocks ?? [])
    body = (
      <>
        <p className="meta">
          {lesson.title}
          {q.skill ? ` · מיומנות: ${q.skill}` : ''}
        </p>
        {context.length > 0 && (
          <details className="disclosure">
            <summary>{lesson.mode === 'check' ? 'המקרה מהמבדק' : 'הדוגמה מהשיעור'}</summary>
            <div className="disclosure-body prose">
              <Blocks blocks={context} />
            </div>
          </details>
        )}
        {q.type !== 'choice' ? (
          <ReviewTable key={item.key} q={q} onAnswer={record} />
        ) : (
          <ReviewChoice
            key={item.key}
            q={q}
            chosen={picked[item.key]}
            onPick={(id) => {
              setPicked((x) => ({ ...x, [item.key]: id }))
              logChoice(q, 'review', id)
              record(id === q.answerId)
            }}
          />
        )}
      </>
    )
  } else if (item.kind === 'term') {
    const g = getTerm(item.term)!
    where = 'מושג'
    body = (
      <RecallCard
        key={item.key}
        prompt={
          <>
            מה פירוש המונח <strong>{g.term}</strong>{' '}
            <bdi dir="ltr" className="en">
              ({g.en})
            </bdi>
            ?
          </>
        }
        reveal="הצג הגדרה"
        answered={answered}
        onAnswer={record}
      >
        <Blocks blocks={g.blocks} />
      </RecallCard>
    )
  } else {
    const { lesson, section } = findSection(item.key.slice(4))!
    where = `שיעור ${lesson.number}`
    body = (
      <RecallCard
        key={item.key}
        prompt={
          <>
            נסה להיזכר: מה עיקר הקטע <strong>״{section.heading.replace(/\*\*/g, '')}״</strong> מהשיעור ״{lesson.title}״?
          </>
        }
        reveal="הצג את הקטע"
        answered={answered}
        onAnswer={record}
      >
        <Blocks blocks={section.blocks} />
      </RecallCard>
    )
  }

  return (
    <div className="lesson-shell">
      <BackBar title="חזרה מרווחת" />
      <main className="page lesson" ref={topRef}>
        {i === 0 && <Owl mood="review" size={88} line={owlLine(courseMeta.id, 'Remember this one?', 'זוכרים את זה?')} />}
        <div className="q-progress">
          <p className="eyebrow">
            פריט {i + 1} מתוך {queue.length} · {where}
          </p>
          <ol className="dots" aria-hidden="true">
            {queue.map((x, k) => (
              <li
                key={x.key}
                className={`${x.key in results ? (results[x.key] ? 'right' : 'wrong') : ''}${k === i ? ' current' : ''}`}
              />
            ))}
          </ol>
        </div>
        {body}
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

function ReviewChoice({ q, chosen, onPick }: { q: Question; chosen: string | undefined; onPick: (id: string) => void }) {
  const answered = !!chosen
  const correct = chosen === q.answerId
  return (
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
                onClick={() => onPick(o.id)}
              >
                <span className="opt-label" aria-hidden="true">
                  {o.label}
                </span>
                <span className="opt-text" {...ltr(o.text)}>
                  <Inline text={o.text} />
                </span>
                {state === 'right' && <span className="sr-only">{chosen === o.id ? 'נכון' : 'התשובה הנכונה'}</span>}
                {state === 'wrong' && <span className="sr-only">לא נכון</span>}
              </button>
            </div>
          )
        })}
      </div>
      {answered && (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`} aria-live="polite">
          <p className="verdict-line">{correct ? 'נכון! השאלה תחזור בעוד כמה ימים.' : 'לא מדויק. השאלה תחזור מחר.'}</p>
          <OptionWhy
            items={q.options
              .filter((o) => o.id === q.answerId || o.id === chosen)
              .map((o) => ({ label: o.label, text: q.feedback[o.id] ?? '' }))}
          />
          {q.principle && (
            <Principle text={q.principle} />
          )}
        </div>
      )}
    </fieldset>
  )
}

/** Recall, then compare: for saved concepts and sections. The learner grades themself. */
function RecallCard({
  prompt,
  reveal,
  answered,
  onAnswer,
  children,
}: {
  prompt: ReactNode
  reveal: string
  answered: boolean
  onAnswer: (ok: boolean) => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card question recall-card">
      <p className="recall-prompt">{prompt}</p>
      {!open ? (
        <>
          <p className="meta">נסה לענות לעצמך, במילים שלך, ורק אז פתח.</p>
          <button className="btn primary" onClick={() => setOpen(true)}>
            {reveal}
          </button>
        </>
      ) : (
        <>
          <div className="prose recall-body">{children}</div>
          {!answered ? (
            <div className="recall-grade" role="group" aria-label="איך הלך?">
              <button className="btn" onClick={() => onAnswer(false)}>
                לא ידעתי
              </button>
              <button className="btn primary" onClick={() => onAnswer(true)}>
                ידעתי
              </button>
            </div>
          ) : (
            <p className="meta" aria-live="polite">
              נרשם. הפריט יחזור בהתאם.
            </p>
          )}
        </>
      )}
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
      <p className="eyebrow">{total} פריטים בחזרה</p>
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
