import { useCallback, useEffect, useRef, useState } from 'react'
import { NoteSheet } from '../screens/Notes'
import { Owl, owlLine } from '../ui/Owl'
import { STEP_LABEL, courseMeta, getUnit, lessonScreens, lessonSteps, isAnswered, screenStep, type Lesson } from '../content'
import { completeLesson, practiceState, setActive, useProgress } from '../storage/progress'
import { Inline } from '../ui/Text'
import { Onward } from './SocraticCard'
import { Interlude } from './InterludeCard'
import { interludeAt, type Offered } from '../memory/interlude'
import { captureReadPos, readPos, restoreReadPos, useSaveReadPos } from './Book'
import { showFound } from '../screens/Search'
import type { Find } from '../screens/search-core'
import { AskTeacher } from '../teacher/Teacher'
import { LevelBadge, OPEN_NOTE, go } from '../ui/ui'
import { onwardFrom, useAutoHideNav, ReadProgress, LessonTop } from './LessonFrame'
import { ScreenBody } from './LessonScreen'
import { Done } from './LessonDone'
import { BookNav } from './BookLesson'

export function LessonView({ lesson, step, find }: { lesson: Lesson; step: number | 'done'; find?: Find }) {
  const p = useProgress()
  const screens = lessonScreens(lesson)
  const steps = lessonSteps(lesson)
  const mainRef = useRef<HTMLElement>(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const closeNote = useCallback(() => setNoteOpen(false), [])
  useEffect(() => {
    const open = () => setNoteOpen(true)
    addEventListener(OPEN_NOTE, open)
    return () => removeEventListener(OPEN_NOTE, open)
  }, [])
  const hasNote = !!p.notes[lesson.id]?.trim()
  const unit = getUnit(lesson.unitId)
  const look = p.bookLook
  const posKey = `${courseMeta.id}:${lesson.id}`

  // The first time the lesson opens here (from the list, after reopening the app, or after switching from cards),
  // it goes back to the saved place when that place is on this screen; any later screen starts at its top.
  const first = useRef(true)
  useEffect(() => {
    // Opened from the search: a look at one place. "Continue" and the saved place stay as they were until
    // the reader moves to another part of the lesson.
    if (find) {
      first.current = false
      showFound(find)
      return mainRef.current?.focus({ preventScroll: true })
    }
    if (step !== 'done') setActive(lesson.id, step)
    const saved = first.current ? readPos(posKey) : null
    first.current = false
    if (saved && saved.step === step) restoreReadPos(saved, false)
    else {
      scrollTo(0, 0)
      if (step !== 'done') captureReadPos(posKey, step, 0, false)
    }
    mainRef.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, step, !!find])
  useSaveReadPos(posKey, step === 'done' || find ? null : step, 0, false)

  const [navHidden, setNavHidden] = useAutoHideNav(`${lesson.id}/${step}`)

  const quizLocked = lesson.mode === 'check' && !p.submitted[lesson.id]
  const screen = step === 'done' ? null : screens[step]
  const isLast = step !== 'done' && step === screens.length - 1
  const goTo = (i: number) => go(`lesson/${lesson.id}/${i}`)

  // Entering the questions (from the screen before them, or the stepper chip) resumes at the first
  // question not yet answered, so a learner who went back to re-read the case doesn't start over.
  const firstQuestion = screens.findIndex((x) => x.kind === 'practice')
  const resumeAt = () => {
    const open = lesson.questions.findIndex((q) =>
      lesson.mode === 'check' ? !isAnswered(q, p.choices[q.id]) : !practiceState(p.tries[q.id] ?? [], q.answerId).done,
    )
    if (open >= 0) return screens.findIndex((x) => x.kind === 'practice' && x.q === open)
    const submit = screens.findIndex((x) => x.kind === 'submit')
    return submit >= 0 ? submit : firstQuestion
  }
  // Package ד: moving on from the worked example to the practice may show a short interlude first, in place of
  // the next screen (same address, same screen numbers). It ends by going where the next button was going.
  const [inter, setInter] = useState<{ o: Offered; to: number; at: number | 'done' } | null>(null)
  const showing = inter && inter.at === step ? inter : null
  const asking = useRef(false)
  const goNext = () => {
    if (step === 'done' || step + 1 !== firstQuestion) return goTo((step as number) + 1)
    const to = resumeAt()
    if (screens[step].kind !== 'example' || asking.current) return asking.current ? undefined : goTo(to)
    asking.current = true
    void interludeAt(lesson, p).then((o) => {
      asking.current = false
      if (o) setInter({ o, to, at: step })
      else goTo(to)
    })
  }

  // Practice: move on only after the question is settled (right, or missed twice).
  // Quiz: the application task opens after the quiz is submitted.
  let blockNext: string | null = null
  if (screen?.kind === 'practice' && lesson.mode === 'practice') {
    const q = lesson.questions[screen.q]
    if (!practiceState(p.tries[q.id] ?? [], q.answerId).done) blockNext = 'בחר תשובה כדי להמשיך'
  }
  if (screen?.kind === 'submit' && quizLocked)
    blockNext = lesson.transfer ? 'משימת היישום נפתחת אחרי הגשת המבדק' : 'הגש את המבדק כדי לסיים'

  const finish = () => {
    completeLesson(lesson.id)
    go(`lesson/${lesson.id}/done`)
  }

  // Previous and next: at the bottom on a phone; on a computer in the tabs bar, beside the tabs.
  const prevButton = (
    <button className="btn" disabled={step === 0} onClick={() => goTo((step as number) - 1)}>
      <span aria-hidden="true">→</span> הקודם
    </button>
  )
  const nextButton = isLast ? (
    <button className="btn primary" disabled={!!blockNext} onClick={finish} aria-describedby={blockNext ? 'next-hint' : undefined}>
      סיום השיעור <span aria-hidden="true">✓</span>
    </button>
  ) : (
    <button className="btn primary" disabled={!!blockNext} onClick={goNext} aria-describedby={blockNext ? 'next-hint' : undefined}>
      הבא <span aria-hidden="true">←</span>
    </button>
  )

  return (
    <div className={look ? 'book-shell' : `lesson-shell${lesson.subtitle ? ' has-sub' : ''}`}>
      <LessonTop lesson={lesson} look={look} hasNote={hasNote} onNote={() => setNoteOpen(true)} />
      <NoteSheet lesson={lesson} open={noteOpen} onClose={closeNote} />

      {screen && (
        // On a computer the dock is a full-width, opaque strip that carries the floating card: see .stepper-dock.
        <div className={`stepper-dock${look ? ' book-dock' : ''}${navHidden && !look ? ' nav-hidden' : ''}`}>
          <nav
            className={`stepper${look ? ' book-stepper' : ''}${navHidden && !look ? ' nav-hidden' : ''}`}
            aria-label="שלבי השיעור"
            onFocus={() => setNavHidden(false)}
          >
            <div className="step-side">{prevButton}</div>
            <ol>
              {steps.map((s, i) => {
                const current = steps.indexOf(screenStep(screen))
                const first = screens.findIndex((x) => screenStep(x) === s)
                const locked = s === 'transfer' && quizLocked
                return (
                  <li key={s}>
                    <button
                      className={`step-chip${i === current ? ' current' : ''}${i < current ? ' past' : ''}`}
                      aria-current={i === current ? 'step' : undefined}
                      disabled={locked}
                      onClick={() => goTo(s === 'practice' && steps[current] !== 'practice' ? resumeAt() : first)}
                    >
                      {STEP_LABEL[s]}
                    </button>
                  </li>
                )
              })}
            </ol>
            <div className="step-side">{nextButton}</div>
            {blockNext && <p className="nav-hint step-side-hint">{blockNext}</p>}
            {screen.kind !== 'practice' && screen.kind !== 'submit' && <ReadProgress key={screen.kind} />}
          </nav>
        </div>
      )}
      {/* computer: while the tab bar is hidden, the reading line stays under the fixed top bar */}
      {screen && navHidden && screen.kind !== 'practice' && screen.kind !== 'submit' && (
        <ReadProgress key={`desk-${screen.kind}`} desk />
      )}

      <main className="page lesson" ref={mainRef} tabIndex={-1}>
        {!screen ? (
          <Done lesson={lesson} />
        ) : (
          <>
            {step === 0 && (
              <header className="lesson-head">
                {lesson.mode === 'check' ? (
                  <Owl mood="thinking" size={96} line={owlLine('Your turn!', 'עכשיו תורך!')} />
                ) : (
                  <Owl mood="reading" size={96} line={owlLine("Let's look closely.", 'נקרא יחד.')} />
                )}
                <h1>{lesson.title}</h1>
                {lesson.subtitle && (
                  <p className="lesson-sub" dir="ltr" lang="en">
                    {lesson.subtitle}
                  </p>
                )}
                <p className="meta row-meta">
                  <span>כ-{lesson.minutes} דקות</span>
                  <span>{unit?.number ? `יחידה ${unit.number}: ${unit.title}` : 'מבוא'}</span>
                  <LevelBadge level={lesson.level} />
                </p>
                <div className="objective">
                  <p>
                    <strong>מטרת השיעור</strong> · <Inline text={lesson.objective} />
                  </p>
                  {lesson.objectiveList?.length ? (
                    <ol>
                      {lesson.objectiveList.map((it, i) => (
                        <li key={i}>
                          <Inline text={it} />
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </div>
              </header>
            )}
            {showing ? (
              <Interlude
                offered={showing.o}
                onDone={() => {
                  setInter(null)
                  goTo(showing.to)
                }}
              />
            ) : (
              <Onward.Provider value={onwardFrom(screens, step as number, blockNext, isLast ? finish : goNext)}>
                <ScreenBody lesson={lesson} screen={screen} goTo={goTo} screens={screens} />
              </Onward.Provider>
            )}
            {!showing && <AskTeacher key={String(step)} lesson={lesson} screen={screen} />}
          </>
        )}
      </main>

      {screen && look && !showing && (
        <BookNav
          count={`${(step as number) + 1} מתוך ${screens.length}`}
          label={STEP_LABEL[screenStep(screen)]}
          atStart={step === 0}
          isLast={isLast}
          blockNext={blockNext}
          onPrev={() => goTo((step as number) - 1)}
          onNext={isLast ? finish : goNext}
        />
      )}
      {screen && !look && !showing && (
        <footer className={`step-nav${screen.kind === 'practice' || screen.kind === 'submit' ? ' at-questions' : ''}`}>
          {prevButton}
          {nextButton}
          {blockNext && (
            <p id="next-hint" className="nav-hint">
              {blockNext}
            </p>
          )}
        </footer>
      )}
    </div>
  )
}
