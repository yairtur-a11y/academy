// Package ח: what comes back from the reviews. The feedback screen (#/feedback): a list of the feedback on open
// answers and the last report, each opened, and so marked as read, on its own. And the
// same feedback inside the card, under the model answer of the step it is about.
import { paragraphs } from './paragraphs.ts'
import { useEffect, useState } from 'react'
import { findCourse } from './content'
import { Inline, ltr } from './Text'
import { BackBar } from './ui'
import { answerById, feedbackFor, markOpened, unreadCount, useReviewInbox } from './review-channel'
import { newestFirst, nextUnread, type FeedbackEntry, type Verdict } from './review-channel-core.ts'

const VERDICT: Record<Verdict, string> = {
  good: 'תשובה טובה',
  partial: 'בכיוון הנכון, וחסר בה משהו',
  revisit: 'כדאי לחזור לזה',
}

function Paras({ text }: { text: string }) {
  return (
    <>
      {paragraphs(text).map((t, i) => (
        <p key={i} {...ltr(t)}>
          <Inline text={t} />
        </p>
      ))}
    </>
  )
}

/** What came last: the week's review, or the check of an exam (weekly-run.mjs finish-exam). */
const kindOf = (r: { id: string; deep: boolean }) => (r.id.startsWith('exam-') ? 'בדיקת המבחן' : r.deep ? 'סקירה מעמיקה' : 'סקירה שבועית')

function dateOf(iso: string) {
  const d = new Date(iso)
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}

/** #/feedback - a list; #/feedback/<answer id> and #/feedback/report - one of them, which is then read. */
export function FeedbackPage({ open }: { open?: string }) {
  const inbox = useReviewInbox()
  const [onlyNew, setOnlyNew] = useState(() => unreadCount(inbox) > 0)
  const [course, setCourse] = useState('')
  const one = open && open !== 'report' ? inbox.feedback[open] : undefined
  const shown = open === 'report' ? !!inbox.latest : !!one
  useEffect(() => {
    if (!open || !shown) return
    markOpened(open)
    scrollTo(0, 0) // the next feedback starts at its top, not where the last one was left
  }, [open, shown])

  if (open && shown) {
    const next = nextUnread(inbox, open)
    return (
      <main className="page tool feedback-page">
        <BackBar title={one ? 'משוב' : 'סקירה'} top />
        <a className="btn small go" href="#/feedback">
          <span aria-hidden="true">→</span> לכל המשובים
        </a>
        {one ? <FeedbackItem f={one} /> : <Report />}
        {next ? (
          <a className="btn primary block" href={`#/feedback/${encodeURIComponent(next)}`}>
            למשוב הבא <span aria-hidden="true">←</span>
          </a>
        ) : (
          <p className="meta">קראת את כל המשובים.</p>
        )}
      </main>
    )
  }

  const all = Object.values(inbox.feedback).sort(newestFirst)
  const courses = [...new Set(all.map((f) => f.course))]
  const list = all.filter((f) => (!onlyNew || !f.read) && (!course || f.course === course))
  const report = inbox.latest && (!onlyNew || !inbox.latest.read) && !course ? inbox.latest : null
  const n = unreadCount(inbox)
  return (
    <main className="page tool feedback-page">
      <BackBar title="משובים" top />
      {!inbox.latest && !all.length ? (
        <p className="meta">עוד אין משובים. אחרי שתכתוב תשובה בשיעור, המשוב עליה יגיע לכאן לבד.</p>
      ) : (
        <>
          <div className="segmented" role="group" aria-label="אילו משובים להציג">
            <button aria-pressed={onlyNew} onClick={() => setOnlyNew(true)}>
              לא נקראו{n ? ` (${n})` : ''}
            </button>
            <button aria-pressed={!onlyNew} onClick={() => setOnlyNew(false)}>
              הכול
            </button>
          </div>
          {courses.length > 1 && (
            <label className="feedback-course">
              קורס{' '}
              <select value={course} onChange={(e) => setCourse(e.target.value)}>
                <option value="">כל הקורסים</option>
                {courses.map((id) => (
                  <option key={id} value={id}>
                    {findCourse(id)?.title ?? id}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!report && !list.length && <p className="meta">{n ? 'אין כאן משובים שעוד לא קראת.' : 'קראת את הכול.'}</p>}
          <ul className="row-list">
            {report && (
              <li>
                <a href="#/feedback/report">
                  <span className="row-main">
                    <span className="meta">{dateOf(report.created)}</span>
                    <span className="row-title">{kindOf(report)}</span>
                    <span className="meta">דוח קצר לכל קורס</span>
                  </span>
                  {!report.read && <span className="count">חדש</span>}
                </a>
              </li>
            )}
            {list.map((f) => (
              <li key={f.answer}>
                <a href={`#/feedback/${encodeURIComponent(f.answer)}`}>
                  <span className="row-main">
                    <span className="meta">
                      {findCourse(f.course)?.title ?? f.course} · {dateOf(f.received)}
                    </span>
                    <span className="row-title feedback-q">
                      <Inline text={f.prompt.replace(/\s+/g, ' ')} />
                    </span>
                    <span className="meta">{VERDICT[f.verdict]}</span>
                  </span>
                  {!f.read && <span className="count">חדש</span>}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}

function Report() {
  const { latest } = useReviewInbox()
  if (!latest) return null
  return (
    <section aria-labelledby="fb-report">
      <h2 id="fb-report" className="settings-h">
        {kindOf(latest)}, {dateOf(latest.created)}
      </h2>
      {latest.report.map((r) => (
        <div key={r.course} className="card review-report">
          <h3 className="settings-h3">{findCourse(r.course)?.title ?? r.course}</h3>
          {r.lines.map((l, i) => (
            <p key={i}>
              <Inline text={l} />
            </p>
          ))}
        </div>
      ))}
    </section>
  )
}

export function FeedbackItem({ f }: { f: FeedbackEntry }) {
  const mine = answerById(f.answer)
  const course = findCourse(f.course)
  return (
    <article className="card feedback-item">
      <div className="feedback-head">
        <span className="meta">{course?.title ?? f.course}</span>
        {f.lesson && (
          <a className="btn small go" href={`#/${f.course}/lesson/${f.lesson}`}>
            לשיעור <span aria-hidden="true">←</span>
          </a>
        )}
      </div>
      <div className="prose">
        <Paras text={f.prompt} />
      </div>
      {/* Open, not folded: days later the learner no longer remembers what they wrote. */}
      {mine && (
        <div className="my-answer">
          <p className="verdict-line">מה שכתבת</p>
          <Paras text={mine.text} />
        </div>
      )}
      <FeedbackBody f={f} />
      {!!f.skills?.length && f.verdict !== 'good' && <p className="meta">לחיזוק: {f.skills.join(', ')}</p>}
    </article>
  )
}

function FeedbackBody({ f }: { f: FeedbackEntry }) {
  return (
    <div className={`review-feedback ${f.verdict}`}>
      <p className="verdict-line">{VERDICT[f.verdict]}</p>
      <Paras text={f.text} />
    </div>
  )
}

/** Inside a card, under the model answer: the review's feedback on what the learner wrote there, if any. */
export function CardFeedback({ course, item }: { course: string | null; item: string }) {
  const inbox = useReviewInbox()
  const f = course ? feedbackFor(inbox, course, item) : null
  if (!f) return null
  return (
    <div className="card-feedback">
      <p className="interlude-check">משוב על מה שכתבת:</p>
      <FeedbackBody f={f} />
    </div>
  )
}
