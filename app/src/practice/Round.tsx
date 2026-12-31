// A round of questions, one on the screen at a time, and the screen that ends it. The daily practice, the free practice, the
// reinforcement lesson and the practice after an exam all use it, so they look and work the same (the owner, 29.12.2026).
import { useEffect, useState, type ReactNode } from 'react'
import type { Lesson } from '../content'
import { QuestionFold } from '../lesson/QuestionFold'
import { autoSendLog, logUnclear } from '../storage/log'
import { syncProgress } from '../storage/sync'
import type { LiveMood } from '../ui/LiveOwl'
import { ActingOwl, OwlSays } from '../ui/Owl'
import { roundQuip } from '../ui/owl-quips.ts'
import { Chevron, Rows } from '../ui/Rows'
import { BackBar, goApp, href, useAnswering } from '../ui/ui'
import { questionCode } from './review-select.ts'

export type RoundStep = {
  key: string
  /** Above the question: which one it is, and from where. */
  where: string
  /** The id of the question. Its code (questionCode) is small at the bottom of the screen and in the list at the end. */
  question?: string
  body: ReactNode
  /** Undefined until it is answered. A step with nothing to answer (`reading`) never holds the learner back. */
  ok?: boolean
  reading?: boolean
  /** In the list at the end: what was asked, its topic, and the lesson that teaches it. */
  asked: ReactNode
  topic?: string
  lesson?: Lesson
}

/** Where the learner is in a round of `n` steps. `last` is the furthest one reached: going back is always possible. */
export function useRound(n: number) {
  const [i, setI] = useState(0)
  const [last, setLast] = useState(0)
  const finished = i >= n
  useAnswering(!finished)
  useEffect(() => {
    scrollTo(0, 0)
  }, [i])
  useEffect(() => {
    if (!finished || !n) return
    void autoSendLog()
    void syncProgress()
  }, [finished, n])
  const show = (to: number) => {
    setI(to)
    setLast(Math.max(last, to))
  }
  return { i, last, show, finished }
}

export type RoundEnd = { title: string; about: string; left?: string; rows?: ReactNode; note?: ReactNode; actions: ReactNode }

export function Round({ bar, at, steps, intro, leave, end }: {
  bar: string
  at: ReturnType<typeof useRound>
  steps: RoundStep[]
  intro?: ReactNode
  leave?: { name: string; go: () => void }
  end: RoundEnd
}) {
  const { i, last, show, finished } = at
  const [all, setAll] = useState(false)
  const [unclear, setUnclear] = useState<string[]>([])
  const asked = steps.filter((s) => !s.reading)
  const right = asked.filter((s) => s.ok).length
  const missed = asked.length - right
  const mood: LiveMood = right / asked.length < 0.6 ? 'encourage' : missed ? 'review' : 'celebrate'
  const step = steps[i]
  // One tree for the questions and for the end: what was answered stays drawn, and turns into the list at the end.
  return (
    <div className={finished ? undefined : 'lesson-shell round-shell'}>
      {!finished && <BackBar title={bar} />}
      <main className={`page ${finished ? 'round-end' : 'lesson'}`}>
        {finished && <BackBar title={bar} />}
        {finished ? (
          <>
            <header className="done-head">
              <ActingOwl mood={mood} kind={asked.length ? roundQuip(right, asked.length) : 'lesson'} size={86} />
              <div>
                <h1>{end.title}</h1>
                <p className="meta">{end.about}</p>
              </div>
            </header>
            {asked.length > 0 && <OwlSays kind={roundQuip(right, asked.length)} />}
            <div className="map-unit" role="status">
              <Rows>
                <li className="map-lesson">
                  <span className="map-text">
                    <span className="map-title">תשובות נכונות</span>
                    {end.left && <span className="meta">{end.left}</span>}
                  </span>
                  <span className={`score-num${right >= Math.ceil(asked.length * 0.8) ? ' good' : ''}`}>
                    {right}/{asked.length}
                  </span>
                </li>
                {end.rows}
              </Rows>
            </div>
            {missed > 0 && <h2 className="group-h">לחזור על הטעויות</h2>}
          </>
        ) : (
          <>
            {i === 0 && intro}
            <div className="q-progress">
              <p>{step.where}</p>
              <ol className="dots" aria-hidden="true">
                {asked.map((s) => (
                  <li key={s.key} className={`${s.ok === undefined ? '' : s.ok ? 'right' : 'wrong'}${s === step ? ' current' : ''}`} />
                ))}
              </ol>
            </div>
          </>
        )}
        <div className={finished ? 'map-unit' : undefined}>
          <ul className={finished ? 'map-lessons' : 'round-now'}>
            {steps.slice(0, last + 1).map((s, k) => (
              <QuestionFold
                key={s.key}
                title={s.asked}
                sub={[s.topic, s.question ? questionCode(s.question) : s.lesson && `שיעור ${s.lesson.number}`].filter(Boolean).join(' · ')}
                state={s.ok ? 'right' : 'wrong'}
                now={!finished && k === i}
                hidden={finished ? s.reading || (s.ok && !all) : k !== i}
              >
                {s.body}
                {finished && s.lesson && (
                  <a className="btn small go" href={href(`lesson/${s.lesson.id}/0`)}>
                    לשיעור {s.lesson.number}
                  </a>
                )}
              </QuestionFold>
            ))}
            {finished && right > 0 && (
              <li>
                <button className="map-lesson round-all" aria-expanded={all} onClick={() => setAll(!all)}>
                  <span className="map-text map-title">{all ? (missed ? 'רק הטעויות' : 'להסתיר את השאלות') : asked.length === 1 ? 'לשאלה ולהסבר' : `לכל ${asked.length} השאלות`}</span>
                  <Chevron />
                </button>
              </li>
            )}
          </ul>
        </div>
        {finished && end.note && <p className="meta">{end.note}</p>}
        {finished && <div className="round-actions">{end.actions}</div>}
      </main>
      {!finished && step.question && (
        <div className="q-foot">
          {/* One tap, and the learner goes on: the questions marked here are reworded together (the owner, 31.12.2026). */}
          <button
            className="btn small"
            disabled={unclear.includes(step.question)}
            onClick={() => {
              logUnclear(step.question!)
              setUnclear([...unclear, step.question!])
            }}
          >
            {unclear.includes(step.question) ? 'סומן כלא ברור' : 'לא ברור'}
          </button>
          <span className="meta q-code">{questionCode(step.question)}</span>
        </div>
      )}
      {/* at-questions: on a computer the plain bar is hidden, since a lesson has its buttons at the top; here it is the only way on. */}
      {!finished && (
        <footer className="step-nav at-questions">
          <button className="btn" disabled={i === 0} onClick={() => show(i - 1)}>
            <span aria-hidden="true">→</span> הקודם
          </button>
          <button className="btn" onClick={leave?.go ?? (() => goApp(''))}>
            {leave?.name ?? 'לבית'}
          </button>
          <button className="btn primary" disabled={!step.reading && step.ok === undefined} onClick={() => show(i + 1)}>
            {i + 1 === steps.length ? 'סיום' : step.reading ? 'לתרגול' : 'הבא'} <span aria-hidden="true">←</span>
          </button>
        </footer>
      )}
    </div>
  )
}
