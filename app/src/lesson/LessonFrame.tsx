import { useEffect, useState } from 'react'
import { STEP_LABEL, getUnit, isAnswered, screenStep, type Lesson, type Screen } from '../content'
import { practiceState, useProgress } from '../storage/progress'
import { art } from '../ui/Owl'
import { RowFold, Rows } from '../ui/Rows'
import { Inline } from '../ui/Text'
import { HomeButton, LEVELS, NoteButton, SettingsButton, SyllabusButton } from '../ui/ui'

/** Why the next button waits at a question. The question and its answers say it already, so it is not written under the button. */
export const NOT_ANSWERED = 'עוד לא נענתה'

/** What the last button of a follow-up card says and does: on to the next question, the next part, or the end. */
export function onwardFrom(screens: Screen[], step: number, blocked: string | null, move: () => void) {
  if (blocked) return null
  const after = screens[step + 1]
  const label = !after ? 'סיום השיעור' : after.kind === 'practice' ? 'להמשיך לשאלה הבאה' : `להמשיך לחלק הבא: ${STEP_LABEL[screenStep(after)]}`
  return { label, go: move }
}

/** On a computer, the lesson's tab bar slides away while you scroll down and comes back when you scroll up,
 *  move the mouse to the top edge, focus it with the keyboard, or open another part of the lesson.
 *  On a phone or tablet (no hover, or narrow) it never hides. */
const DESKTOP = '(min-width: 900px) and (hover: hover)'
export function useAutoHideNav(screenKey: string) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => setHidden(false), [screenKey]) // a new part of the lesson starts with the bar shown
  useEffect(() => {
    const mq = matchMedia(DESKTOP)
    let lastY = scrollY
    let travel = 0 // scroll distance in the current direction since the last change
    const TOP = 80 // near the top of the page the bar always shows
    const HIDE_AFTER = 24 // px of downward scroll before hiding
    const SHOW_AFTER = 6 // px of upward scroll before showing
    const onScroll = () => {
      if (!mq.matches) return
      const y = scrollY
      const d = y - lastY
      lastY = y
      if (y < TOP) { travel = 0; setHidden(false); return }
      travel = Math.sign(d) === Math.sign(travel) ? travel + d : d
      if (travel > HIDE_AFTER) setHidden(true)
      else if (travel < -SHOW_AFTER) setHidden(false)
    }
    const onMove = (e: MouseEvent) => {
      if (!mq.matches) return
      const deskH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk-h')) || 72
      if (e.clientY < deskH + 16) setHidden(false)
    }
    const onMq = () => { if (!mq.matches) setHidden(false) }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('mousemove', onMove, { passive: true })
    mq.addEventListener('change', onMq)
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('mousemove', onMove)
      mq.removeEventListener('change', onMq)
    }
  }, [])
  return [hidden, setHidden] as const
}

/** A thin bar under the lesson tabs that fills as you scroll down a reading screen. Hidden when the screen fits. */
export function ReadProgress({ desk = false }: { desk?: boolean }) {
  const [pct, setPct] = useState<number | null>(null)
  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setPct(max > 40 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : null)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const ro = new ResizeObserver(update) // opening an enrichment block changes the length
    ro.observe(document.body)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      ro.disconnect()
    }
  }, [])
  if (pct === null) return null
  return (
    <div className={`read-progress${desk ? ' desk' : ''}`} aria-hidden="true">
      <span style={{ inlineSize: `${pct}%` }} />
    </div>
  )
}

/**
 * Which question it is, and a row of short bars, one per question: answered ones are filled. A bar opens its question.
 * Practice opens questions up to the first one not settled yet, like the next button; a quiz opens them all.
 */
export function QuestionProgress({
  lesson,
  current,
  screens,
  goTo,
}: {
  lesson: Lesson
  current: number
  screens: Screen[]
  goTo: (i: number) => void
}) {
  const p = useProgress()
  const firstOpen =
    lesson.mode === 'check' ? -1 : lesson.questions.findIndex((q) => !practiceState(p.tries[q.id] ?? [], q.answerId).done)
  const reach = firstOpen < 0 ? lesson.questions.length - 1 : firstOpen
  return (
    <div className="q-progress">
      <p>
        שאלה {current + 1} מתוך {lesson.questions.length}
      </p>
      <ol className="dots">
        {lesson.questions.map((q, i) => {
          let cls = ''
          let state = ''
          if (lesson.mode === 'check') {
            cls = isAnswered(q, p.choices[q.id]) ? 'filled' : ''
            state = cls ? 'נענתה' : 'עוד לא נענתה'
          } else {
            const s = practiceState(p.tries[q.id] ?? [], q.answerId)
            cls = s.solved ? 'right' : s.failed ? 'wrong' : ''
            state = s.solved ? 'תשובה נכונה' : s.failed ? 'תשובה שגויה' : 'עוד לא נענתה'
          }
          return (
            <li key={q.id} className={`${cls}${i === current ? ' current' : ''}`}>
              <button
                type="button"
                disabled={i > reach}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`שאלה ${i + 1}, ${state}`}
                onClick={() => i !== current && goTo(screens.findIndex((x) => x.kind === 'practice' && x.q === i))}
              />
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** The top of a lesson's first screen: its name, how long it takes, and what it teaches, folded, so the lesson itself starts at once. */
export function LessonHead({ lesson }: { lesson: Lesson }) {
  const aims = lesson.objectiveList ?? []
  return (
    <header className="lesson-head">
      <div className="lesson-name">
        <img src={lesson.mode === 'check' ? art.thinking : art.reading} alt="" width={68} height={68} />
        <div>
          <h1>{lesson.title}</h1>
          {lesson.subtitle && (
            <p className="lesson-sub" dir="ltr" lang="en">
              {lesson.subtitle}
            </p>
          )}
          <p className="meta">
            כ-{lesson.minutes} דקות · <span className="sr-only">רמת קושי: </span>
            {LEVELS[lesson.level]}
          </p>
        </div>
      </div>
      <div className="map-unit">
        <Rows>
          <RowFold title={lesson.mode === 'check' ? 'מה המבדק בודק' : 'מה תדע בסוף השיעור'} sub={aims.length > 1 ? `${aims.length} מטרות` : undefined}>
            <div className="prose objective">
              <p>
                <Inline text={lesson.objective} />
              </p>
              {aims.length > 0 && (
                <ol>
                  {aims.map((it, i) => (
                    <li key={i}>
                      <Inline text={it} />
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </RowFold>
        </Rows>
      </div>
    </header>
  )
}

/** The lesson's top bar (on a computer the fixed bar, DeskBar.tsx, takes its place). */
export function LessonTop({ lesson, hasNote, onNote }: { lesson: Lesson; hasNote: boolean; onNote: () => void }) {
  const unit = getUnit(lesson.unitId)
  return (
    <header className="topbar lesson-top">
      <div className="top-actions">
        <HomeButton />
        <SyllabusButton />
      </div>
      <div className="top-title" title={lesson.title}>
        <span className="top-kicker">
          {unit?.number ? `יחידה ${unit.number} · ` : ''}
          שיעור {lesson.number}
          {lesson.mode === 'check' ? ' · מבדק' : ''}
        </span>
        <span className="top-name">{lesson.title}</span>
        {lesson.subtitle && (
          <span className="top-sub" dir="ltr" lang="en">
            {lesson.subtitle}
          </span>
        )}
      </div>
      <div className="top-actions">
        <NoteButton hasNote={hasNote} onClick={onNote} />
        <SettingsButton />
      </div>
    </header>
  )
}
