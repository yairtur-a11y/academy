import { ReinforceOffer } from '../practice/Reinforce'
import { useEffect, useState } from 'react'
import { RecallSummary, SummaryCard } from '../screens/Summaries'
import { Owl, owlLine } from '../ui/Owl'
import { getUnit, isLastInUnit, lessonScreens, nextLessonId, getLesson, type Lesson } from '../content'
import { practiceState, setCompleted, useProgress } from '../storage/progress'
import { Inline } from '../ui/Text'
import { practicePoints } from './table-marks.ts'
import { autoSendLog, type SendState } from '../storage/log'
import { sendForReview } from '../teacher/review-channel'
import { syncProgress } from '../storage/sync'
import { AskTeacher } from '../teacher/Teacher'
import { go, goApp } from '../ui/ui'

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
  const good = points >= Math.ceil(total * 0.8)
  return (
    <div className={`card score ${good ? 'good' : 'warn'}`} role="status">
      <p className="eyebrow">ציון התרגול</p>
      <p className="score-num">
        {points}/{total}
      </p>
      <p className="meta">
        נכון בניסיון הראשון: {first}
        {second ? ` · בניסיון השני: ${second}` : ''}
        {missed ? ` · לא נפתרו: ${missed}` : ''}
        {open ? ` · לא נענו: ${open}` : ''}
      </p>
      {halves > 0 && <p className="meta">{halves === 1 ? 'חצי נקודה על טבלה שנפתרה חלקית בניסיון הראשון.' : `חצי נקודה על כל אחת מ-${halves} טבלאות שנפתרו חלקית בניסיון הראשון.`}</p>}
      {weak.length > 0 && (
        <p>
          <strong>כדאי לחזור על</strong>: <Inline text={weak.join(' · ')} />
        </p>
      )}
    </div>
  )
}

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
  const unitDone = unit ? unit.lessonIds.filter((id) => p.completed.includes(id)).length : 0
  // The answers stay open to look at after the lesson is over.
  const screens = lessonScreens(lesson)
  const quizAt = p.submitted[lesson.id] ? screens.findIndex((s) => s.kind === 'submit') : -1
  const taskAt = lesson.mode === 'check' && !p.submitted[lesson.id] ? -1 : screens.findIndex((s) => s.kind === 'transfer')

  return (
    <section className="done" aria-live="polite">
      {unitEnd ? (
        <Owl mood="graduate" size={140} line={owlLine('Unit complete!', 'היחידה הושלמה!')} />
      ) : q && q.last / q.total < 0.8 ? (
        <Owl mood="encourage" size={140} line={owlLine('Almost there!', 'כמעט!')} />
      ) : (
        <Owl mood="celebrate" size={140} line={owlLine('Well done!', 'כל הכבוד!')} />
      )}
      <h1>{unitEnd ? `סיימת את יחידה ${unit!.number}` : 'השיעור הושלם'}</h1>
      <p className="lede">{lesson.title}</p>
      {q && (
        <p className="meta">
          ציון המבדק {q.last}/{q.total}
          {q.attempts > 1 ? ` · מיטבי ${q.best}/${q.total}` : ''}
        </p>
      )}
      {lesson.mode === 'practice' && <PracticeScore lesson={lesson} />}
      {(quizAt >= 0 || taskAt >= 0) && (
        <nav className="look-again" aria-label="צפייה חוזרת">
          {quizAt >= 0 && (
            <button className="btn block" onClick={() => go(`lesson/${lesson.id}/${quizAt}`)}>
              לשאלות המבדק ולתשובות
            </button>
          )}
          {taskAt >= 0 && (
            <button className="btn block" onClick={() => go(`lesson/${lesson.id}/${taskAt}`)}>
              למשימת היישום ולפתרון
            </button>
          )}
        </nav>
      )}
      <AutoSend />
      <AskTeacher lesson={lesson} screen={null} />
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
      <div className="done-actions">
        {next && (
          <button className="btn primary block" onClick={() => go(`lesson/${next.id}/0`)}>
            לשיעור {next.number}: {next.title}
          </button>
        )}
        <button className="btn block" onClick={() => go('syllabus')}>
          למפת הקורס
        </button>
        <button className="btn block" onClick={() => goApp('')}>
          לבית
        </button>
        {p.completed.includes(lesson.id) ? (
          <button className="link center" onClick={() => setCompleted(lesson.id, false)}>
            ביטול הסימון ״נלמד״
          </button>
        ) : (
          <button className="link center" onClick={() => setCompleted(lesson.id, true)}>
            סמן שוב כנלמד
          </button>
        )}
      </div>
    </section>
  )
}
