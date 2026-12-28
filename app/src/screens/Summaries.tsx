import { useState } from 'react'
import { getLesson, lessonSummary, units, type Lesson } from '../content'
import { setSummary, useProgress, currentCourseId } from '../storage/progress'
import { Inline } from '../ui/Text'
import { Owl, owlLine } from '../ui/Owl'
import { answersReachReview, recordOpenAnswer } from '../teacher/review-channel'
import { RECALL_PROMPT, recallItem } from '../teacher/review-channel-core.ts'
import { CardFeedback } from '../teacher/Feedback'
import { BackBar, href } from '../ui/ui'

// ---------- summaries ----------

/** The lesson's key points as bullets: shown at the end of a lesson and on the summaries page. */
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

/**
 * End of a practice lesson: the main idea in a sentence or two from memory, and only then the key points.
 * Writing before seeing them is the point, so they stay hidden until the learner wrote or skipped. What was
 * written is kept with the progress, and goes to the weekly review like every open answer.
 */
export function RecallSummary({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const course = currentCourseId()
  const kept = p.summaries[lesson.id]?.trim() ?? ''
  const [text, setText] = useState('')
  const [skipped, setSkipped] = useState(false)
  if (!lessonSummary(lesson).length) return null
  if (skipped) return <SummaryCard lesson={lesson} />
  if (kept)
    return (
      <>
        <div className="card recall-summary">
          <p className="eyebrow">הסיכום שלך</p>
          <p className="note-text">{kept}</p>
          <CardFeedback course={course} item={recallItem(lesson.id)} />
        </div>
        <SummaryCard lesson={lesson} />
      </>
    )
  const submit = () => {
    const written = text.trim()
    if (!written) return
    setSummary(lesson.id, written)
    if (course) recordOpenAnswer({ course, source: 'summary', item: recallItem(lesson.id), lesson: lesson.id, text: written })
  }
  return (
    <div className="card recall-summary">
      <p className="eyebrow">סיכום מהזיכרון</p>
      <p>{RECALL_PROMPT}</p>
      <textarea className="writing" dir="auto" rows={3} maxLength={4000} value={text} aria-label="הסיכום שלך" onChange={(e) => setText(e.target.value)} />
      <p className="meta">
        {answersReachReview()
          ? 'אחרי שתכתוב יוצגו עיקרי השיעור. הסיכום יישלח גם לבדיקה, ותקבל עליו משוב.'
          : 'אחרי שתכתוב יוצגו עיקרי השיעור. הסיכום יישמר, אבל לא יישלח לבדיקה.'}
      </p>
      <div className="recall-actions">
        <button className="btn primary" disabled={!text.trim()} onClick={submit}>
          כתבתי, הצג את עיקרי השיעור
        </button>
        <button className="link" onClick={() => setSkipped(true)}>
          דלג והצג
        </button>
      </div>
    </div>
  )
}

export function SummariesPage() {
  const p = useProgress()
  const [all, setAll] = useState(false)
  return (
    <main className="page tool">
      <BackBar title="סיכומים" />
      <Owl mood="reading" size={80} line={owlLine('Quick recap.', 'סיכום קצר.')} />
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
                    <a className="btn small go" href={href(`lesson/${id}/0`)}>
                      לשיעור <span aria-hidden="true">←</span>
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
