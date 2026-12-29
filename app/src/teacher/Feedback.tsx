// Package ח: what comes back from the reviews. The feedback screen (#/feedback): a list of the feedback on open
// answers and the last report, each opened, and so marked as read, on its own. And the
// same feedback inside the card, under the model answer of the step it is about.
import { paragraphs } from '../ui/paragraphs.ts'
import { useEffect, useState } from 'react'
import { findCourse } from '../content'
import { Inline, ltr, OptionWhy } from '../ui/Text'
import { QuestionsLink } from './Teacher'
import { Empty } from '../ui/Owl'
import { BackBar, BackLink } from '../ui/ui'
import { answerExplain, answerTo, checkForReview, feedbackFor, markOpened, unreadCount, useReviewInbox } from './review-channel'
import { explainList, newestFirst, nextUnread, type ExplainEntry, type FeedbackEntry, type Verdict } from './review-channel-core.ts'

const VERDICT: Record<Verdict, string> = {
  good: 'תשובה טובה',
  partial: 'בכיוון הנכון, וחסר בה משהו',
  revisit: 'כדאי לחזור לזה',
}

export function Paras({ text }: { text: string }) {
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

/** #/feedback - a list; #/feedback/<id of an answer or an explanation> and #/feedback/report - one of them, which is then read. */
export function FeedbackPage({ open }: { open?: string }) {
  const inbox = useReviewInbox()
  const [onlyNew, setOnlyNew] = useState(() => unreadCount(inbox) > 0)
  const [course, setCourse] = useState('')
  const one = open && open !== 'report' ? inbox.feedback[open] : undefined
  const explained = open ? inbox.explain[open] : undefined
  const shown = open === 'report' ? !!inbox.latest : !!one || !!explained
  // Whoever opens this screen wants the newest: it does not wait for the next regular check.
  useEffect(() => void checkForReview(true), [])
  useEffect(() => {
    if (!open || !shown) return
    markOpened(open)
    scrollTo(0, 0) // the next feedback starts at its top, not where the last one was left
  }, [open, shown])

  if (open && shown) {
    const next = nextUnread(inbox, open)
    return (
      <main className="page tool feedback-page">
        <BackBar title={explained ? 'הסבר אישי' : one ? 'משוב' : 'סקירה'} top />
        <BackLink to="feedback">לכל המשובים</BackLink>
        {explained ? <Explanation key={explained.id} x={explained} /> : one ? <FeedbackItem f={one} /> : <Report />}
        {next ? (
          <a className="btn primary block" href={`#/feedback/${encodeURIComponent(next)}`}>
            למשוב הבא <span aria-hidden="true">←</span>
          </a>
        ) : (
          <>
            <p className="meta">קראת את כל המשובים.</p>
            <a className="btn primary block" href="#/">
              לבית
            </a>
          </>
        )}
      </main>
    )
  }

  const all = Object.values(inbox.feedback).sort(newestFirst)
  const explains = explainList(inbox)
  const courses = [...new Set([...explains, ...all].map((f) => f.course))]
  const wanted = (f: { read: boolean; course: string }) => (!onlyNew || !f.read) && (!course || f.course === course)
  const list = all.filter(wanted)
  const personal = explains.filter(wanted)
  const report = inbox.latest && (!onlyNew || !inbox.latest.read) && !course ? inbox.latest : null
  const n = unreadCount(inbox)
  return (
    <main className="page tool feedback-page">
      <BackBar title="משובים" top />
      <QuestionsLink />
      {!inbox.latest && !all.length && !explains.length ? (
        <Empty>עוד אין משובים. אחרי שתכתוב תשובה בשיעור, המשוב עליה יגיע לכאן לבד.</Empty>
      ) : (
        <>
          <div className="segmented" role="group" aria-label="אילו משובים להציג">
            <button aria-pressed={onlyNew} onClick={() => setOnlyNew(true)}>
              חדשים{n ? ` (${n})` : ''}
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
          {!report && !list.length && !personal.length && <Empty mood="celebrate">{n ? 'אין כאן משובים חדשים.' : 'קראת את הכול.'}</Empty>}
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
            {personal.map((x) => (
              <li key={x.id}>
                <a href={`#/feedback/${encodeURIComponent(x.id)}`}>
                  <span className="row-main">
                    <span className="meta">
                      {findCourse(x.course)?.title ?? x.course} · {dateOf(x.received)}
                    </span>
                    <span className="row-title">
                      <Inline text={x.skill} />
                    </span>
                    <span className="meta">הסבר אישי</span>
                  </span>
                  {!x.read && <span className="count">חדש</span>}
                </a>
              </li>
            ))}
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

const LABELS = ['א׳', 'ב׳', 'ג׳', 'ד׳']

/** A personal explanation: what the mistakes share, where it gets confused, another way to think of it, and a question. */
function Explanation({ x }: { x: ExplainEntry }) {
  const { question: q, picked } = x
  const done = picked !== undefined
  return (
    <article className="explanation">
      <div className="feedback-head">
        <span className="meta">{findCourse(x.course)?.title ?? x.course}</span>
        {x.lesson && (
          <a className="btn small go" href={`#/${x.course}/lesson/${x.lesson}`}>
            לשיעור <span aria-hidden="true">←</span>
          </a>
        )}
      </div>
      <h1>
        <Inline text={x.skill} />
      </h1>
      {[
        ['מה ראיתי בתשובות שלך', x.pattern],
        ['איפה זה מתבלבל', x.mixup],
        ['דרך אחרת לחשוב על זה', x.angle],
      ].map(([title, body]) => (
        <section key={title} className="card prose">
          <h2>{title}</h2>
          <Paras text={body} />
        </section>
      ))}
      <section className="card question" aria-labelledby="explain-q">
        <h2 id="explain-q">נסה עכשיו</h2>
        <div className="prose q-prompt">
          <Paras text={q.prompt} />
        </div>
        <div className="options" role="radiogroup" aria-label="תשובות">
          {q.options.map((o, i) => (
            <div key={i} className={`option ${done ? (i === q.right ? 'right' : i === picked ? 'wrong' : 'other') : ''}`}>
              <button role="radio" aria-checked={i === picked} className="option-btn" disabled={done} onClick={() => answerExplain(x.id, i)}>
                <span className="opt-label" aria-hidden="true">
                  {LABELS[i]}
                </span>
                <span className="opt-text" {...ltr(o.text)}>
                  <Inline text={o.text} />
                </span>
                {i === picked && <span className="opt-mark">הבחירה שלך</span>}
                {done && i === q.right && <span className="sr-only">התשובה הנכונה</span>}
              </button>
            </div>
          ))}
        </div>
        <div aria-live="polite">
          {done && (
            <div className={`verdict ${picked === q.right ? 'right' : 'wrong'}`}>
              <p className="verdict-line">{picked === q.right ? 'נכון.' : 'לא מדויק.'}</p>
              <OptionWhy items={q.options.map((o, i) => ({ label: LABELS[i], text: o.why, correct: i === q.right }))} />
            </div>
          )}
        </div>
      </section>
    </article>
  )
}

export function FeedbackItem({ f }: { f: FeedbackEntry }) {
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
      {/* Always the three parts, open and in this order: days later the learner no longer remembers the question or
          what they wrote. */}
      <h2 className="feedback-part">השאלה</h2>
      <div className="prose">
        <Paras text={f.prompt} />
      </div>
      <h2 className="feedback-part">התשובה שלך</h2>
      <MyAnswer f={f} />
      <h2 className="feedback-part">המשוב</h2>
      <FeedbackBody f={f} />
      {!!f.skills?.length && f.verdict !== 'good' && <p className="meta">לחיזוק: {f.skills.join(', ')}</p>}
    </article>
  )
}

function MyAnswer({ f }: { f: FeedbackEntry }) {
  const mine = answerTo(f)
  return <div className="my-answer">{mine ? <Paras text={mine} /> : <p>התשובה שכתבת לא נמצאת במכשיר הזה.</p>}</div>
}

function FeedbackBody({ f }: { f: FeedbackEntry }) {
  return (
    <div className={`review-feedback ${f.verdict}`}>
      <p className="verdict-line">{VERDICT[f.verdict]}</p>
      <Paras text={f.text} />
    </div>
  )
}

/**
 * Inside a card, under the model answer: the review's feedback on what the learner wrote there, if any. The card shows
 * the question; `unseen` when it does not show what was written (it was written on another device), so it is shown here.
 */
export function CardFeedback({ course, item, unseen }: { course: string | null; item: string; unseen?: boolean }) {
  const inbox = useReviewInbox()
  const f = course ? feedbackFor(inbox, course, item) : null
  if (!f) return null
  return (
    <div className="card-feedback">
      {unseen && (
        <>
          <p className="interlude-check">מה שכתבת:</p>
          <MyAnswer f={f} />
        </>
      )}
      <p className="interlude-check">משוב על מה שכתבת:</p>
      <FeedbackBody f={f} />
    </div>
  )
}
