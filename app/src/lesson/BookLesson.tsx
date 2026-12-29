import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { NoteSheet } from '../screens/Notes'
import { STEP_LABEL, courseMeta, getUnit, lessonScreens, lessonSteps, isAnswered, screenStep, type Lesson } from '../content'
import { completeLesson, practiceState, setActive, useProgress } from '../storage/progress'
import { Inline } from '../ui/Text'
import { FollowupContext, Onward, type Followup } from './SocraticCard'
import { Interlude } from './InterludeCard'
import { interludeAt, type Offered } from '../memory/interlude'
import { bookPages, captureReadPos, explainParts, readPos, restoreReadPos, usePageTurn, useSaveReadPos } from './Book'
import { showFound } from '../screens/Search'
import type { Find } from '../screens/search-core'
import { AskTeacher } from '../teacher/Teacher'
import { OPEN_NOTE, go } from '../ui/ui'
import { onwardFrom, LessonTop } from './LessonFrame'
import { ScreenBody } from './LessonScreen'
import { Done } from './LessonDone'

/** "כרטיסיות": the same lesson, read one card at a time. The cards come from bookPages:
 *  one topic each, so a turn of the page is a step forward in the subject. Buttons, arrow keys and a
 *  swipe turn pages; the exact place (page and scroll) is kept per lesson on this device. */
export function BookLessonView({ lesson, step, part: asked, find }: { lesson: Lesson; step: number | 'done'; part?: number; find?: Find }) {
  const p = useProgress()
  const screens = lessonScreens(lesson)
  const pages = useMemo(() => bookPages(lesson), [lesson])
  const steps = lessonSteps(lesson)
  const posKey = `${courseMeta.id}:${lesson.id}`
  const [noteOpen, setNoteOpen] = useState(false)
  const closeNote = useCallback(() => setNoteOpen(false), [])
  useEffect(() => {
    const open = () => setNoteOpen(true)
    addEventListener(OPEN_NOTE, open)
    return () => removeEventListener(OPEN_NOTE, open)
  }, [])
  const mainRef = useRef<HTMLElement>(null)
  const hasNote = !!p.notes[lesson.id]?.trim()
  const unit = getUnit(lesson.unitId)

  // Opened from the search: the card that holds the section that was found (enrichment is on the last one).
  const part =
    find && step !== 'done' && screens[step]?.kind === 'explain'
      ? Math.max(0, explainParts(lesson).findIndex((x) => (find.sec >= 0 ? x.pieces.some((pc) => pc.s === find.sec) : x.enrich)))
      : asked

  // Opened without a page (from "continue", the lesson list, or the switch from scrolling): back to where the reader
  // stopped. In the explanation that is the card holding the section the reader was in, in either layout.
  const saved = useMemo(() => readPos(posKey), [posKey])
  const restoring = part === undefined && step !== 'done' && saved?.step === step
  const savedPart = () => {
    if (!saved) return 0
    if (saved.sec !== null && screens[saved.step]?.kind === 'explain') {
      const k = explainParts(lesson).findIndex((x) => x.pieces.some((pc) => pc.s === saved.sec))
      if (k >= 0) return k
    }
    return saved.cards ? saved.part : 0
  }
  const at = step === 'done' ? -1 : pages.findIndex((x) => x.step === step && x.part === (part ?? (restoring ? savedPart() : 0)))
  const index = at >= 0 ? at : pages.findIndex((x) => x.step === step)
  const page = index >= 0 ? pages[index] : null
  const screen = page ? screens[page.step] : null

  const first = useRef(true)
  useEffect(() => {
    if (!page) return
    if (find) {
      first.current = false
      showFound(find)
      return mainRef.current?.focus({ preventScroll: true })
    }
    setActive(lesson.id, page.step)
    if (first.current && restoring && saved) restoreReadPos(saved, true)
    else {
      scrollTo(0, 0)
      captureReadPos(posKey, page.step, page.part, true)
    }
    first.current = false
    mainRef.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, page?.step, page?.part, !!find])
  useSaveReadPos(posKey, page && !find ? page.step : null, page?.part ?? 0, true)

  const goPage = (i: number) => go(`lesson/${lesson.id}/${pages[i].step}.${pages[i].part}`)
  const quizLocked = lesson.mode === 'check' && !p.submitted[lesson.id]
  const firstQuestion = screens.findIndex((x) => x.kind === 'practice')
  const resumeAt = () => {
    const open = lesson.questions.findIndex((q) =>
      lesson.mode === 'check' ? !isAnswered(q, p.choices[q.id]) : !practiceState(p.tries[q.id] ?? [], q.answerId).done,
    )
    if (open >= 0) return screens.findIndex((x) => x.kind === 'practice' && x.q === open)
    const submit = screens.findIndex((x) => x.kind === 'submit')
    return submit >= 0 ? submit : firstQuestion
  }
  let blockNext: string | null = null
  if (screen?.kind === 'practice' && lesson.mode === 'practice') {
    const q = lesson.questions[screen.q]
    if (!practiceState(p.tries[q.id] ?? [], q.answerId).done) blockNext = 'בחר תשובה כדי להמשיך'
  }
  if (screen?.kind === 'submit' && quizLocked)
    blockNext = lesson.transfer ? 'משימת היישום נפתחת אחרי הגשת המבדק' : 'הגש את המבדק כדי לסיים'
  const isLast = index === pages.length - 1
  const finish = () => {
    completeLesson(lesson.id)
    go(`lesson/${lesson.id}/done`)
  }
  // Package ד, as in the regular view: an interlude may come between the worked example and the practice.
  const [inter, setInter] = useState<{ o: Offered; to: number; at: string } | null>(null)
  const here = page ? `${page.step}.${page.part}` : 'done'
  const showing = inter && inter.at === here ? inter : null
  const asking = useRef(false)
  // As in the regular view: follow-up questions bring their own bar.
  const [aside, set] = useState<Followup>('none')
  const followup = useMemo(() => ({ at: aside, set }), [aside])
  const next = () => {
    if (!page || blockNext || showing || asking.current) return
    if (isLast) return finish()
    const n = pages[index + 1]
    // Entering the questions resumes at the first one not yet answered, as in the regular view.
    if (n.step === firstQuestion && n.step !== page.step) {
      const r = resumeAt()
      if (screens[page.step].kind !== 'example') return go(`lesson/${lesson.id}/${r}.0`)
      asking.current = true
      void interludeAt(lesson, p).then((o) => {
        asking.current = false
        if (o) setInter({ o, to: r, at: here })
        else go(`lesson/${lesson.id}/${r}.0`)
      })
      return
    }
    goPage(index + 1)
  }
  const prev = () => {
    if (step === 'done') return goPage(pages.length - 1)
    if (index > 0) goPage(index - 1)
  }
  usePageTurn(next, prev, noteOpen || !!showing || aside !== 'none')

  // The count at the bottom is per tab (פתיחה, הסבר, דוגמה...), so it says how many cards this part has.
  const tabPages = page ? pages.filter((p) => screenStep(screens[p.step]) === screenStep(screens[page.step])) : []
  const tabCount = page ? `${tabPages.indexOf(page) + 1} מתוך ${tabPages.length}` : ''

  return (
    <div className={`lesson-shell cards-shell${lesson.subtitle ? ' has-sub' : ''}`}>
      <LessonTop lesson={lesson} hasNote={hasNote} onNote={() => setNoteOpen(true)} />
      {/* The lesson's tabs, as in the regular view: each opens the first page of its part. */}
      {page && (
        <div className="stepper-dock">
          <nav className="stepper" aria-label="שלבי השיעור">
            <ol>
              {steps.map((s, i) => {
                const current = steps.indexOf(screenStep(screens[page.step]))
                const first = screens.findIndex((x) => screenStep(x) === s)
                const locked = s === 'transfer' && quizLocked
                return (
                  <li key={s}>
                    <button
                      className={`step-chip${i === current ? ' current' : ''}${i < current ? ' past' : ''}`}
                      aria-current={i === current ? 'step' : undefined}
                      disabled={locked}
                      onClick={() =>
                        go(`lesson/${lesson.id}/${s === 'practice' && steps[current] !== 'practice' ? resumeAt() : first}.0`)
                      }
                    >
                      {STEP_LABEL[s]}
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>
        </div>
      )}
      <NoteSheet lesson={lesson} open={noteOpen} onClose={closeNote} />

      <main className="page lesson book-page" ref={mainRef} tabIndex={-1}>
        {!screen || !page ? (
          <Done lesson={lesson} />
        ) : (
          <>
            {index === 0 && (
              <header className="lesson-head">
                <h1>{lesson.title}</h1>
                {lesson.subtitle && (
                  <p className="lesson-sub" dir="ltr" lang="en">
                    {lesson.subtitle}
                  </p>
                )}
                <p className="meta row-meta">
                  <span>כ-{lesson.minutes} דקות</span>
                  <span>{unit?.number ? `יחידה ${unit.number}: ${unit.title}` : 'מבוא'}</span>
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
                  go(`lesson/${lesson.id}/${showing.to}.0`)
                }}
              />
            ) : (
              <Onward.Provider value={onwardFrom(screens, page.step, blockNext, next)}>
                <FollowupContext.Provider value={followup}>
                  <ScreenBody
                    lesson={lesson}
                    screen={screen}
                    screens={screens}
                    goTo={(i) => go(`lesson/${lesson.id}/${i}.0`)}
                    part={page.part}
                  />
                </FollowupContext.Provider>
              </Onward.Provider>
            )}
            {!showing && <AskTeacher key={String(step)} lesson={lesson} screen={screen} />}
          </>
        )}
      </main>

      {!showing && aside === 'none' && (
      <BookNav
        count={step === 'done' ? 'סוף השיעור' : tabCount}
        label={screen ? STEP_LABEL[screenStep(screen)] : ''}
        atStart={step !== 'done' && index <= 0}
        isLast={isLast}
        done={step === 'done'}
        blockNext={blockNext}
        onPrev={prev}
        onNext={next}
      />
      )}
    </div>
  )
}

/** Previous, where we are, next: at the bottom of the screen ("3 מתוך 8"). */
function BookNav(props: {
  count: string
  label: string
  atStart: boolean
  isLast: boolean
  done?: boolean
  blockNext: string | null
  onPrev: () => void
  onNext: () => void
}) {
  const { count, label, atStart, isLast, done, blockNext, onPrev, onNext } = props
  return (
    <footer className="book-nav">
      <button className="book-turn" disabled={atStart} onClick={onPrev}>
        <span aria-hidden="true">→</span> הקודם
      </button>
      <p className="book-count" aria-live="polite">
        {count}
        {label && <span className="book-step">{label}</span>}
      </p>
      {done ? (
        <span className="book-turn-spacer" aria-hidden="true" />
      ) : (
        <button className="book-turn next" disabled={!!blockNext} onClick={onNext} aria-describedby={blockNext ? 'book-hint' : undefined}>
          {isLast ? 'סיום' : 'הבא'} <span aria-hidden="true">{isLast ? '✓' : '←'}</span>
        </button>
      )}
      {blockNext && (
        <p id="book-hint" className="book-hint">
          {blockNext}
        </p>
      )}
    </footer>
  )
}
