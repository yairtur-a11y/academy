// Package ח: what comes back from the weekly review. A line on the academy home when something new arrived,
// the review screen (#/feedback) with the short report per course and the feedback on each open answer, and the
// same feedback inside the card, under the model answer of the step it is about.
import { paragraphs } from './paragraphs.ts'
import { useEffect } from 'react'
import { findCourse } from './content'
import { Inline, ltr } from './Text'
import { BackBar } from './ui'
import { answerById, feedbackFor, markReviewRead, unreadCount, useReviewInbox } from './review-channel'
import type { FeedbackEntry, Verdict } from './review-channel-core.ts'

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

/** On the academy home: one line, only when the review sent something not yet read. */
export function ReviewNotice() {
  const inbox = useReviewInbox()
  const n = unreadCount(inbox)
  if (!n || !inbox.latest) return null
  return (
    <a className="review-notice" href="#/feedback">
      <span>{inbox.latest.read ? 'יש משוב חדש על תשובות שכתבת' : inbox.latest.id.startsWith('exam-') ? 'בדיקת המבחן מוכנה' : `הסקירה ${inbox.latest.deep ? 'המעמיקה' : 'השבועית'} מוכנה`}</span>
      <span aria-hidden="true">←</span>
    </a>
  )
}

function dateOf(iso: string) {
  const d = new Date(iso)
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}

/** #/feedback */
export function FeedbackPage() {
  const inbox = useReviewInbox()
  const entries = Object.values(inbox.feedback).sort((a, b) => (a.received < b.received ? 1 : a.received > b.received ? -1 : a.answer < b.answer ? -1 : 1))
  // What is on the screen counts as read; the line on the home goes away.
  useEffect(() => {
    if (unreadCount(inbox)) markReviewRead()
  }, [inbox])
  return (
    <main className="page tool feedback-page">
      <BackBar title="הסקירה השבועית" />
      {!inbox.latest ? (
        <p className="meta">עוד לא הגיעה סקירה. היא תגיע לכאן לבד, אחרי הסקירה הבאה.</p>
      ) : (
        <section aria-labelledby="fb-report">
          <h2 id="fb-report" className="settings-h">
            {kindOf(inbox.latest)}, {dateOf(inbox.latest.created)}
          </h2>
          {inbox.latest.report.map((r) => (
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
      )}
      {entries.length > 0 && (
        <section aria-labelledby="fb-answers">
          <h2 id="fb-answers" className="settings-h">
            משוב על תשובות שכתבת
          </h2>
          {entries.map((f) => (
            <FeedbackItem key={f.answer} f={f} />
          ))}
        </section>
      )}
    </main>
  )
}

function FeedbackItem({ f }: { f: FeedbackEntry }) {
  const mine = answerById(f.answer)
  const course = findCourse(f.course)
  return (
    <article className="card feedback-item">
      <p className="meta">
        {course?.title ?? f.course}
        {f.lesson && (
          <>
            {' · '}
            <a href={`#/${f.course}/lesson/${f.lesson}`}>לשיעור</a>
          </>
        )}
      </p>
      <div className="prose">
        <Paras text={f.prompt} />
      </div>
      {mine && (
        <details className="disclosure">
          <summary>מה שכתבת</summary>
          <div className="disclosure-body">
            <Paras text={mine.text} />
          </div>
        </details>
      )}
      <FeedbackBody f={f} />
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
      <p className="interlude-check">משוב מהסקירה השבועית:</p>
      <FeedbackBody f={f} />
    </div>
  )
}
