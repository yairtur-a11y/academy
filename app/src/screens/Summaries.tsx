import { useState } from 'react'
import { getLesson, lessonSummary, units, type Lesson } from '../content'
import { setSummary, useProgress, currentCourseId } from '../storage/progress'
import { Inline } from '../ui/Text'
import { Empty } from '../ui/Owl'
import { RowFold, Rows } from '../ui/Rows'
import { answersReachReview, recordOpenAnswer } from '../teacher/review-channel'
import { recallItem } from '../teacher/review-channel-core.ts'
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
      <h2>מה הרעיון המרכזי של השיעור?</h2>
      <p className="meta">משפט או שניים, בלי להציץ</p>
      <textarea className="writing" dir="auto" rows={3} maxLength={4000} value={text} aria-label="הסיכום שלך" onChange={(e) => setText(e.target.value)} />
      {!answersReachReview() && <p className="meta">הסיכום יישמר, אבל לא יישלח לבדיקה.</p>}
      <div className="recall-actions">
        <button className="btn primary" disabled={!text.trim()} onClick={submit}>
          להציג את עיקרי השיעור
        </button>
        <button className="link" onClick={() => setSkipped(true)}>
          לדלג
        </button>
      </div>
    </div>
  )
}

/** #/<course>/summaries - a card per unit, with the lessons learned in it. Each opens on its key points. */
export function SummariesPage() {
  const p = useProgress()
  const learned = units.map((u) => ({ u, ids: u.lessonIds.filter((id) => p.completed.includes(id)) })).filter((x) => x.ids.length > 0)
  return (
    <main className="page tool">
      <BackBar title="סיכומים" />
      {learned.length === 0 && <Empty mood="reading">כאן יופיעו סיכומים של שיעורים שהשלמת.</Empty>}
      {learned.map(({ u, ids }) => (
        <section key={u.id} aria-labelledby={`sum-${u.id}`}>
          <h2 id={`sum-${u.id}`} className="group-h">
            {u.number === 0 ? 'מבוא' : `יחידה ${u.number}: ${u.title}`}
          </h2>
          <div className="map-unit">
            <Rows>
              {ids.map((id) => {
                const l = getLesson(id)!
                const mine = p.summaries[id]?.trim()
                return (
                  <RowFold key={id} mark={l.number} title={l.title}>
                    <ul className="summary-list">
                      {lessonSummary(l).map((s, i) => (
                        <li key={i}>
                          <Inline text={s} />
                        </li>
                      ))}
                    </ul>
                    {mine && (
                      <div className="my-summary">
                        <strong>הסיכום שלך</strong>
                        <p className="note-text">{mine}</p>
                      </div>
                    )}
                    <a className="btn small go" href={href(`lesson/${id}/0`)}>
                      לשיעור <span aria-hidden="true">←</span>
                    </a>
                  </RowFold>
                )
              })}
            </Rows>
          </div>
        </section>
      ))}
    </main>
  )
}
