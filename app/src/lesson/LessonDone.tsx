import { ReinforceOffer } from '../practice/Reinforce'
import { useEffect, useState, type ReactNode } from 'react'
import { RecallSummary, SummaryCard } from '../screens/Summaries'
import { ActingOwl, OwlSays } from '../ui/Owl'
import { RowLink, Rows } from '../ui/Rows'
import { getUnit, isLastInUnit, lessonScreens, nextLessonId, getLesson, type Lesson } from '../content'
import { practiceState, setCompleted, useProgress } from '../storage/progress'
import { Inline } from '../ui/Text'
import { practicePoints } from './table-marks.ts'
import { autoSendLog, type SendState } from '../storage/log'
import { sendForReview } from '../teacher/review-channel'
import { syncProgress } from '../storage/sync'
import { AskTeacher } from '../teacher/Teacher'
import { go, goApp, href } from '../ui/ui'

/**
 * The practice score on the lesson's last screen: a question right on the first try is a point, and a table that was
 * at least half right is half a point (practicePoints).
 * Also how many were right on the second try or missed, and the skills worth going over again.
 */
function PracticeScore({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const total = lesson.questions.length
  if (!total) return null
  let points = 0
  let halves = 0
  let first = 0
  let second = 0
  let missed = 0
  const weak: string[] = []
  for (const q of lesson.questions) {
    const tries = p.tries[q.id] ?? []
    const s = practiceState(tries, q.answerId)
    if (!s.done) continue
    const got = practicePoints(q, tries)
    points += got
    if (got === 0.5) halves++
    if (s.solved && tries.length === 1) first++
    else {
      if (s.solved) second++
      else missed++
      if (q.skill && !weak.includes(q.skill)) weak.push(q.skill)
    }
  }
  const open = total - first - second - missed
  const tries = [first && `${first} נכונות בניסיון הראשון`, second && `${second} בשני`, missed && `${missed} לא נפתרו`, open && `${open} לא נענו`].filter(Boolean)
  return (
    <>
      <Score name="ציון התרגול" points={points} total={total} sub={tries.join(', ')}>
        {halves > 0 && <span className="meta">{halves === 1 ? 'חצי נקודה על טבלה שנפתרה חלקית בניסיון הראשון.' : `חצי נקודה על כל אחת מ-${halves} טבלאות שנפתרו חלקית בניסיון הראשון.`}</span>}
      </Score>
      {weak.length > 0 && (
        <li className="map-lesson">
          <span className="map-text">
            <span className="map-title">כדאי לחזור על</span>
            <span className="meta">
              <Inline text={weak.join(' · ')} />
            </span>
          </span>
        </li>
      )}
    </>
  )
}

const Score = ({ name, points, total, sub, children }: { name: string; points: number; total: number; sub?: string; children?: ReactNode }) => (
  <li className="map-lesson" role="status">
    <span className="map-text">
      <span className="map-title">{name}</span>
      {sub && <span className="meta">{sub}</span>}
      {children}
    </span>
    <span className={`score-num${points >= Math.ceil(total * 0.8) ? ' good' : ''}`}>
      {points}/{total}
    </span>
  </li>
)

/** At the end of a lesson the answer log goes to Claude by itself (when a send key is saved). */
function AutoSend() {
  const [state, setState] = useState<SendState | null>(null)
  useEffect(() => {
    let live = true
    autoSendLog().then((r) => live && setState(r))
    void syncProgress() // the finished lesson reaches the other device too
    void sendForReview(true) // package ח: the memory and open answers, for the weekly review
    return () => {
      live = false
    }
  }, [])
  if (state === 'sent') return <p className="meta">היומן נשלח ל-Claude.</p>
  if (state === 'denied')
    return (
      <div role="status">
        <p className="meta">היומן לא נשלח, כי מפתח השליחה כבר לא מתקבל.</p>
        <a className="btn small go" href="#/settings/advanced">
          להחלפת המפתח בהגדרות
        </a>
      </div>
    )
  if (state === 'failed') return <p className="meta">היומן לא נשלח הפעם. הוא יישלח בסוף השיעור הבא.</p>
  return null
}

export function Done({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const nextId = nextLessonId(lesson.id)
  const next = nextId ? getLesson(nextId) : null
  const unit = getUnit(lesson.unitId)
  const unitEnd = isLastInUnit(lesson) && unit && unit.number > 0
  const q = p.quiz[lesson.id]
  const learned = p.completed.includes(lesson.id)
  const unitDone = unit ? unit.lessonIds.filter((id) => p.completed.includes(id)).length : 0
  // The answers stay open to look at after the lesson is over.
  const screens = lessonScreens(lesson)
  const quizAt = p.submitted[lesson.id] ? screens.findIndex((s) => s.kind === 'submit') : -1
  const taskAt = lesson.mode === 'check' && !p.submitted[lesson.id] ? -1 : screens.findIndex((s) => s.kind === 'transfer')

  const hasScore = !!q || (lesson.mode === 'practice' && lesson.questions.length > 0) || taskAt >= 0

  const low = !!q && q.last / q.total < 0.8
  const kind = low ? 'lowTest' : unitEnd ? 'unit' : 'lesson'
  return (
    <section className="done" aria-live="polite">
      <header className="done-head">
        <ActingOwl mood={low ? 'encourage' : unitEnd ? 'graduate' : 'celebrate'} kind={kind} size={86} />
        <div>
          <h1>{unitEnd ? `סיימת את יחידה ${unit!.number}` : 'השיעור הושלם'}</h1>
          <p className="meta">
            שיעור {lesson.number}: {lesson.title}
          </p>
        </div>
      </header>
      <OwlSays kind={kind} />
      {hasScore && (
        <div className="map-unit">
          <Rows>
            {q && <Score name="ציון המבדק" points={q.last} total={q.total} sub={q.attempts > 1 ? `מיטבי ${q.best}/${q.total}` : undefined} />}
            {lesson.mode === 'practice' && <PracticeScore lesson={lesson} />}
            {quizAt >= 0 && <RowLink to={href(`lesson/${lesson.id}/${quizAt}`)} title="לשאלות המבדק ולתשובות" />}
            {taskAt >= 0 && <RowLink to={href(`lesson/${lesson.id}/${taskAt}`)} title="למשימת היישום ולפתרון" />}
          </Rows>
        </div>
      )}
      <AutoSend />
      {/* A test is already recall, so only a practice lesson asks for a summary. */}
      {lesson.mode === 'practice' ? <RecallSummary key={lesson.id} lesson={lesson} /> : <SummaryCard lesson={lesson} />}
      {unitEnd && (
        <div className="card unit-summary">
          <p className="eyebrow">{unit!.title}</p>
          <p>
            {unitDone} מתוך {unit!.lessonIds.length} שיעורים ביחידה הושלמו.
          </p>
          <p>
            <strong>מה תרגלת ביחידה</strong>: <Inline text={unit!.finalTask} />
          </p>
        </div>
      )}
      {unitEnd && <ReinforceOffer unit={unit!} />}
      {next && (
        <section className="card" aria-labelledby="done-next">
          <p className="eyebrow" id="done-next">השיעור הבא</p>
          <h2>
            שיעור {next.number}: {next.title}
          </h2>
          <button className="btn primary block" onClick={() => go(`lesson/${next.id}/0`)}>
            להתחיל
          </button>
        </section>
      )}
      <div className="done-ways">
        <button className="btn" onClick={() => go('syllabus')}>
          מפת הקורס
        </button>
        <AskTeacher lesson={lesson} screen={null} />
        <button className="btn" onClick={() => goApp('')}>
          לבית
        </button>
      </div>
      <button className="link center" onClick={() => setCompleted(lesson.id, !learned)}>
        {learned ? 'ביטול הסימון ״נלמד״' : 'סמן שוב כנלמד'}
      </button>
    </section>
  )
}
