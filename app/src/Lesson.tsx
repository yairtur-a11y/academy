import { AnswerFields } from './AnswerFields'
import { ReinforceOffer } from './Reinforce'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { NoteSheet, RecallSummary, SummaryCard } from './Tools'
import { Owl, VerdictOwl, owlLine } from './Owl'
import {
  STEP_LABEL,
  courseMeta,
  getUnit,
  isLastInUnit,
  lessonScreens,
  lessonSteps,
  nextLessonId,
  getLesson,
  isAnswered,
  screenStep,
  type Lesson,
  type Question,
  type Screen,
} from './content'
import {
  choose,
  completeLesson,
  newQuizAttempt,
  practiceState,
  setActive,
  setCompleted,
  setWriting,
  submitQuiz,
  addSpellings,
  toggleCriterion,
  tryAnswer,
  activeLessonId,
  useProgress,
} from './progress'
import { Blocks, Inline, OptionWhy, Principle, ltr, markTerms } from './Text'
import { PracticeTable, QuizTable, logTableAnswer } from './TruthTable'
import { practicePoints, slipWords, tableCorrect } from './table-marks.ts'
import { autoSendLog, logChoice, type SendState } from './log'
import { sendForReview } from './review-channel'
import { recordQuiz, useAttempt } from './memory'
import { Onward, SocraticAfter, SocraticBefore } from './SocraticCard'
import { useStepBackPending } from './socratic'
import { Interlude } from './InterludeCard'
import { interludeAt, type Offered } from './interlude'
import { syncProgress } from './sync'
import { BookBlocks, ViewMenu, bookPages, captureReadPos, explainParts, readPos, restoreReadPos, usePageTurn, useSaveReadPos } from './Book'
import { QuestionFold } from './QuestionFold'
import { showFound } from './Search'
import type { Find } from './search-core'
import { AskTeacher } from './Teacher'
import { HomeButton, LevelBadge, NoteButton, OPEN_NOTE, SettingsButton, SyllabusButton, go, goApp } from './ui'

/** What the last button of a follow-up card says and does: on to the next question, the next part, or the end. */
function onwardFrom(screens: Screen[], step: number, blocked: string | null, move: () => void) {
  if (blocked) return null
  const after = screens[step + 1]
  const label = !after ? 'סיום השיעור' : after.kind === 'practice' ? 'המשך לשאלה הבאה' : `המשך לחלק הבא: ${STEP_LABEL[screenStep(after)]}`
  return { label, go: move }
}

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

/** On a computer, the lesson's tab bar slides away while you scroll down and comes back when you scroll up,
 *  move the mouse to the top edge, focus it with the keyboard, or open another part of the lesson.
 *  On a phone or tablet (no hover, or narrow) it never hides. */
const DESKTOP = '(min-width: 900px) and (hover: hover)'
function useAutoHideNav(screenKey: string) {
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
function ReadProgress({ desk = false }: { desk?: boolean }) {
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

function ScreenBody({
  lesson,
  screen,
  screens,
  goTo,
  part,
}: {
  lesson: Lesson
  screen: Screen
  screens: Screen[]
  goTo: (i: number) => void
  /** Book mode: which page of this screen. Undefined shows the whole screen. */
  part?: number
}) {
  switch (screen.kind) {
    case 'opening':
      return (
        <section aria-label="פתיחה">
          <div className="prose">
            <Blocks blocks={lesson.opening} />
          </div>
          {lesson.recall && (
            <div className="recall card">
              <p className="eyebrow">שחזור מהשיעור הקודם</p>
              <div className="prose">
                <Blocks blocks={lesson.recall.prompt} />
              </div>
              <details className="disclosure">
                <summary>הצג תשובה</summary>
                <div className="disclosure-body prose">
                  <Blocks blocks={lesson.recall.answer} />
                </div>
              </details>
            </div>
          )}
        </section>
      )
    case 'explain':
      return (
        <>
          {!part && <Owl mood="hint" size={80} start line={owlLine("Here's the key idea.", 'הנה העיקר.')} />}
          {!part && lesson.mode === 'practice' && <SocraticBefore lessonId={lesson.id} />}
          <Explain lesson={lesson} part={part} />
        </>
      )
    case 'example': {
      const ex = lesson.example!
      const title = `דוגמה מודרכת${ex.subtitle ? ` · ${ex.subtitle}` : ''}`
      // The worked example and its "נסה בעצמך" carry their own owl and label (in every course, layout and look).
      return (
        <section aria-label="דוגמה מודרכת" className="prose book-marked">
          <BookBlocks blocks={ex.blocks} worked={title} />
          {ex.enrichment && <BookBlocks blocks={[{ t: 'details', summary: `להעמקה: ${ex.enrichment.summary}`, blocks: ex.enrichment.blocks }]} />}
        </section>
      )
    }
    case 'case':
      return (
        <section aria-label="המקרה">
          <h2 className="step-title">המקרה</h2>
          <div className="prose case">
            <Blocks blocks={lesson.caseText} />
          </div>
          <p className="meta">אפשר לחזור לשלב הזה בכל רגע בזמן המבדק.</p>
        </section>
      )
    case 'practice': {
      const q = lesson.questions[screen.q]
      const n = screen.q + 1
      const total = lesson.questions.length
      return (
        <section aria-label={`שאלה ${n} מתוך ${total}`}>
          {screen.q === 0 && lesson.mode === 'practice' && (
            <Owl mood="thinking" size={72} start line={owlLine('Your turn!', 'עכשיו תורך!')} />
          )}
          <QuestionProgress lesson={lesson} current={screen.q} screens={screens} goTo={goTo} />
          {/* Book mode: the case is a page of its own, so each question can open it in place. */}
          {part !== undefined && lesson.caseText.length > 0 && (
            <details className="disclosure case-peek">
              <summary>הצג את המקרה</summary>
              <div className="disclosure-body prose case">
                <Blocks blocks={lesson.caseText} />
              </div>
            </details>
          )}
          {/* Practice needs no instructions (the Markdown intros describe the old "open feedback" flow); a quiz shows its intro. */}
          {screen.q === 0 &&
            (lesson.mode === 'practice' ? null : (
              lesson.practiceIntro.length > 0 && (
                <div className="prose muted">
                  <Blocks blocks={lesson.practiceIntro} />
                </div>
              )
            ))}
          {lesson.mode === 'check' ? (
            <QuizQuestion key={q.id} q={q} n={n} total={total} />
          ) : (
            q.type !== 'choice' ? (
              <PracticeTable key={q.id} q={q} />
            ) : (
              <PracticeQuestion key={q.id} q={q} n={n} total={total} />
            )
          )}
        </section>
      )
    }
    case 'submit':
      return <QuizSubmit lesson={lesson} screens={screens} goTo={goTo} />
    case 'transfer':
      return <Transfer lesson={lesson} />
  }
}

/** The reading step. Glossary terms link on first appearance; enrichment cards come last. */
function Explain({ lesson, part }: { lesson: Lesson; part?: number }) {
  const sections = useMemo(() => {
    const seen = new Set<string>()
    return lesson.explain.map((s) => ({ ...s, blocks: markTerms(s.blocks, seen) }))
  }, [lesson])
  if (part !== undefined) {
    const x = explainParts(lesson)[part]
    if (!x) return null
    return (
      <section className="prose reading book-marked" aria-label="הסבר">
        {x.pieces.map(({ s, from, to }) => (
          <section key={`${s}.${from}`} data-sec={s}>
            <div className="section-head">
              <h2>
                <Inline text={sections[s].heading} />
                {from > 0 && <span className="cont"> (המשך)</span>}
              </h2>
            </div>
            <BookBlocks blocks={sections[s].blocks.slice(from, to)} />
          </section>
        ))}
        {x.enrich && (
          <div className="enrichments">
            {lesson.enrichments.map((e, i) => (
              <details key={i} className="disclosure enrichment">
                <summary>
                  <span className="tag">העשרה</span>
                  <span className="summary-text">
                    <Inline text={e.title} />
                  </span>
                </summary>
                <div className="disclosure-body prose">
                  <Blocks blocks={e.blocks} />
                </div>
              </details>
            ))}
            <p className="meta">כרטיסי ההעשרה אינם חובה. אפשר לדלג עליהם ולהמשיך.</p>
          </div>
        )}
      </section>
    )
  }
  return (
    <section className="prose reading" aria-label="הסבר">
      {sections.map((s, i) => (
        <section key={i} data-sec={i}>
          <div className="section-head">
            <h2>
              <Inline text={s.heading} />
            </h2>
          </div>
          <BookBlocks blocks={s.blocks} />
        </section>
      ))}
      {lesson.enrichments.length > 0 && (
        <div className="enrichments">
          {lesson.enrichments.map((e, i) => (
            <details key={i} className="disclosure enrichment">
              <summary>
                <span className="tag">העשרה</span>
                <span className="summary-text">
                  <Inline text={e.title} />
                </span>
              </summary>
              <div className="disclosure-body prose">
                <Blocks blocks={e.blocks} />
              </div>
            </details>
          ))}
          <p className="meta">כרטיסי ההעשרה אינם חובה. אפשר להמשיך גם בלי לפתוח אותם.</p>
        </div>
      )}
    </section>
  )
}

/**
 * Row of dots, one per question: answered/settled questions are filled. A dot opens its question.
 * Practice opens questions up to the first one not settled yet, like the next button; a quiz opens them all.
 */
function QuestionProgress({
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
      <p className="eyebrow">
        {lesson.mode === 'check' ? 'שאלות המבדק' : 'תרגול'} · שאלה {current + 1} מתוך {lesson.questions.length}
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

/**
 * Practice: tapping an option answers at once. A wrong answer gets one more try;
 * after a second miss the correct answer and the explanation are shown.
 */
function PracticeQuestion({ q, n, total }: { q: Question; n: number; total: number }) {
  const p = useProgress()
  const tries = p.tries[q.id] ?? []
  const { solved, failed, done } = practiceState(tries, q.answerId)
  const wrongs = tries.filter((t) => t !== q.answerId)
  // Explanations for the given option ids, in the order the options appear.
  const why = (ids: string[]) =>
    q.options.filter((o) => ids.includes(o.id)).map((o) => ({ label: o.label, text: q.feedback[o.id] ?? '', correct: o.id === q.answerId }))
  const verdictRef = useRef<HTMLDivElement>(null)
  // Learning memory (off by default): one attempt per try; the try after feedback is guided.
  const remember = useAttempt(done ? null : { item: q.id, mode: 'practice', queue: null }, tries.length)

  useEffect(() => {
    if (tries.length) verdictRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [tries.length])

  const lessonId = activeLessonId()
  const stepBack = useStepBackPending(lessonId, q.id, tries, q.answerId)
  return (
    <>
    {stepBack && (
      <p className="question-waiting" role="status">
        השאלה ממתינה. ענה קודם על השאלה הקטנה שלמטה, ואחר כך תחזור לכאן לניסיון השני.
      </p>
    )}
    <fieldset className={stepBack ? 'card question waiting' : 'card question'} disabled={stepBack} aria-disabled={stepBack}>
      <legend className="sr-only">
        שאלה {n} מתוך {total}
      </legend>
      {q.advanced && <p className="q-level">שאלה מתקדמת</p>}
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      <div className="options" role="radiogroup" aria-label={`תשובות לשאלה ${n}`}>
        {q.options.map((o) => {
          const isAnswer = o.id === q.answerId
          const wasWrong = wrongs.includes(o.id)
          const state = done && isAnswer ? 'right' : wasWrong ? 'wrong' : done ? 'other' : ''
          return (
            <div key={o.id} className={`option ${state}`}>
              <button
                role="radio"
                aria-checked={tries[tries.length - 1] === o.id}
                aria-label={`${o.label} ${o.text.replace(/\*\*/g, '')}`}
                disabled={done || wasWrong}
                className="option-btn"
                onClick={() => {
                  logChoice(q, 'practice', o.id, tries.length + 1)
                  remember(o.id === q.answerId, tries.length ? 'hint' : 'none')
                  tryAnswer(q.id, o.id, q.answerId)
                }}
              >
                <span className="opt-label" aria-hidden="true">
                  {o.label}
                </span>
                <span className="opt-text" {...ltr(o.text)}>
                  <Inline text={o.text} />
                </span>
                {state === 'right' && <span className="sr-only">{solved ? 'נכון' : 'התשובה הנכונה'}</span>}
                {state === 'wrong' && <span className="sr-only">לא נכון</span>}
              </button>
            </div>
          )
        })}
      </div>

      <div ref={verdictRef} aria-live="polite">
        {tries.length > 0 && !done && (
          <div className="verdict wrong has-owl">
            <VerdictOwl right={false} />
            <p className="verdict-line">לא מדויק. נסה שוב.</p>
            {stepBack ? <p>לפני הניסיון השני, שאלה קטנה אחת למטה. ההסבר על מה שבחרת יופיע אחריה.</p> : <OptionWhy items={why(wrongs)} />}
            <p className="meta">נשאר לך עוד ניסיון אחד.</p>
          </div>
        )}
        {solved && (
          <div className="verdict right has-owl">
            <VerdictOwl right />
            <p className="verdict-line">{tries.length === 1 ? 'נכון!' : 'נכון, בניסיון השני.'}</p>
            <OptionWhy items={why(tries)} />
            {q.principle && (
              <Principle text={q.principle} />
            )}
          </div>
        )}
        {failed && (
          <div className="verdict wrong has-owl">
            <VerdictOwl right={false} />
            <p className="verdict-line">התשובה הנכונה מסומנת בירוק.</p>
            <OptionWhy items={why(q.options.map((o) => o.id))} />
            {q.principle && (
              <Principle text={q.principle} />
            )}
          </div>
        )}
      </div>
    </fieldset>
    {lessonId && <SocraticAfter lessonId={lessonId} questionId={q.id} tries={tries} answerId={q.answerId} />}
    </>
  )
}

/** Quiz: choose freely; feedback is revealed only after the whole quiz is submitted. */
function QuizQuestion({ q, n, total }: { q: Question; n: number; total: number }) {
  const p = useProgress()
  // Learning memory (off by default): the question is offered when shown; the answers are saved at submission.
  // After the quiz is submitted the answers are locked and shown with their feedback, as on the results screen.
  // Otherwise a changed answer would change the score shown there, while the saved score stays as submitted.
  const submitted = !!p.submitted[activeLessonId() ?? '']
  useAttempt(submitted ? null : { item: q.id, mode: 'quiz', queue: null })
  if (q.type !== 'choice')
    return (
      <div className="card question tt-question">
        <QuizTable q={q} reveal={submitted} />
        {!submitted && <p className="meta">המשוב יוצג אחרי הגשת המבדק.</p>}
      </div>
    )
  return <QuestionCard q={q} n={n} total={total} mode={submitted ? 'reveal' : 'quiz'} />
}

function QuizSubmit({ lesson, screens, goTo }: { lesson: Lesson; screens: Screen[]; goTo: (i: number) => void }) {
  const p = useProgress()
  const submitted = !!p.submitted[lesson.id]
  const total = lesson.questions.length
  const answered = lesson.questions.filter((q) => isAnswered(q, p.choices[q.id])).length
  const right = (q: Question) => (q.type === 'choice' ? p.choices[q.id] === q.answerId : tableCorrect(q, p.choices[q.id]))
  const score = lesson.questions.filter(right).length
  const result = p.quiz[lesson.id]
  const screenOf = (i: number) => screens.findIndex((s) => s.kind === 'practice' && s.q === i)

  if (!submitted) {
    return (
      <section aria-label="הגשת המבדק">
        <h2 className="step-title">הגשת המבדק</h2>
        <p className="meta">אחרי ההגשה יוצגו הציון והמשוב לכל השאלות.</p>
        <ol className="answer-list">
          {lesson.questions.map((q, i) => {
            const c = p.choices[q.id]
            const done = isAnswered(q, c)
            const label =
              q.type !== 'choice' ? 'הטבלה מולאה' : `תשובה ${q.options.find((o) => o.id === c)?.label ?? ''}`
            return (
              <li key={q.id}>
                <button className="answer-row" onClick={() => goTo(screenOf(i))}>
                  <span>שאלה {i + 1}</span>
                  <span className={done ? 'meta' : 'missing'}>
                    {done ? label : q.type !== 'choice' && c ? 'הטבלה לא מולאה עד הסוף' : 'לא נענתה'}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <button
          className="btn primary block"
          disabled={answered < total}
          onClick={() => {
            for (const q of lesson.questions) {
              if (q.type === 'choice') logChoice(q, 'quiz', p.choices[q.id])
              else {
                logTableAnswer(q, 'quiz', p.choices[q.id])
                addSpellings(q.id, slipWords(q, p.choices[q.id]))
              }
            }
            recordQuiz(Object.fromEntries(lesson.questions.map((q) => [q.id, right(q)])))
            submitQuiz(
              lesson.id,
              score,
              total,
              Object.fromEntries(lesson.questions.map((q) => [q.id, right(q)])),
            )
          }}
        >
          {answered < total ? `נענו ${answered} מתוך ${total}` : 'הגשה'}
        </button>
      </section>
    )
  }

  return (
    <section aria-label="תוצאות המבדק">
      <h2 className="step-title">תוצאות המבדק</h2>
      {result && (
        <div className={`card score ${score >= Math.ceil(total * 0.8) ? 'good' : 'warn'}`} role="status">
          <p className="score-num">
            {score}/{total}
          </p>
          <p>
            {score >= Math.ceil(total * 0.8)
              ? lesson.transfer
                ? 'מוכן להמשיך. עבור על המשוב ואז לשלב היישום.'
                : 'מוכן להמשיך. עבור על המשוב לפני שממשיכים.'
              : 'מומלץ לעבור על המשוב ולחזור לשיעורים הרלוונטיים לפני שממשיכים. אפשר להתקדם בכל מקרה.'}
          </p>
          {result.attempts > 1 && (
            <p className="meta">
              ניסיון {result.attempts} · ציון מיטבי {result.best}/{total}
            </p>
          )}
        </div>
      )}
      <h3>השאלות והתשובות</h3>
      <p className="meta">לחיצה על שאלה פותחת את התשובה המלאה.</p>
      {lesson.questions.map((q, i) => (
        <QuestionFold key={q.id} n={i + 1} prompt={q.prompt} state={right(q) ? 'right' : 'wrong'}>
          {q.type !== 'choice' ? (
            <div className="card question tt-question">
              <QuizTable q={q} reveal />
            </div>
          ) : (
            <QuestionCard q={q} n={i + 1} total={total} mode="reveal" />
          )}
        </QuestionFold>
      ))}
      {lesson.advice && (
        <section className="card advice" aria-labelledby="quiz-advice">
          <h3 id="quiz-advice">המלצה להתקדמות</h3>
          <div className="prose">
            <Blocks blocks={lesson.advice} />
          </div>
        </section>
      )}
      <button
        className="btn block"
        onClick={() => {
          newQuizAttempt(lesson.id, lesson.questions.map((q) => q.id))
          goTo(screenOf(0))
        }}
      >
        {score === total ? 'תרגול חוזר' : 'ניסיון חדש'}
      </button>
    </section>
  )
}

/** Quiz or exam question, before submission (choose) or after it (show everything). */
export function QuestionCard({ q, n, total, mode }: { q: Question; n: number; total: number; mode: 'quiz' | 'exam' | 'reveal' }) {
  const p = useProgress()
  const chosen = p.choices[q.id]
  const revealed = mode === 'reveal'
  const correct = chosen === q.answerId

  return (
    <fieldset className="card question">
      {revealed || mode === 'exam' ? (
        <legend className="q-num">שאלה {n}</legend>
      ) : (
        <legend className="sr-only">
          שאלה {n} מתוך {total}
        </legend>
      )}
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      <div className="options" role="radiogroup" aria-label={`תשובות לשאלה ${n}`}>
        {q.options.map((o) => {
          const isChosen = chosen === o.id
          const isAnswer = o.id === q.answerId
          const state = revealed ? (isAnswer ? 'right' : isChosen ? 'wrong' : 'other') : isChosen ? 'chosen' : ''
          return (
            <div key={o.id} className={`option ${state}`}>
              <button
                role="radio"
                aria-checked={isChosen}
                aria-label={`${o.label} ${o.text.replace(/\*\*/g, '')}`}
                disabled={revealed}
                className="option-btn"
                onClick={() => choose(q.id, o.id)}
              >
                <span className="opt-label" aria-hidden="true">
                  {o.label}
                </span>
                <span className="opt-text" {...ltr(o.text)}>
                  <Inline text={o.text} />
                </span>
                {revealed && isChosen && <span className="opt-mark">הבחירה שלך</span>}
                {revealed && isAnswer && <span className="sr-only">התשובה הנכונה</span>}
              </button>
            </div>
          )
        })}
      </div>
      {revealed && (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`}>
          <p className="verdict-line">{correct ? 'נכון.' : chosen ? 'לא מדויק.' : 'לא ענית על השאלה.'}</p>
          <OptionWhy items={q.options.map((o) => ({ label: o.label, text: q.feedback[o.id] ?? '', correct: o.id === q.answerId }))} />
          {q.principle && (
            <Principle text={q.principle} />
          )}
        </div>
      )}
      {mode === 'quiz' && <p className="meta">{chosen ? 'הבחירה נשמרה. אפשר לשנות עד ההגשה.' : 'המשוב יוצג אחרי הגשת המבדק.'}</p>}
    </fieldset>
  )
}

function Transfer({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const text = p.writing[lesson.id] ?? ''
  const ticks = p.criteria[lesson.id] ?? []
  const t = lesson.transfer
  if (!t) return null
  // A task that ends with a numbered list of questions gets an answer field per question.
  const last = t.prompt[t.prompt.length - 1]
  const asked = last && last.t === 'ol' && last.items.length >= 2 ? last.items : null
  return (
    <section aria-label="משימת יישום">
      <h2 className="step-title">משימת יישום</h2>
      <div className="prose">
        <Blocks blocks={asked ? t.prompt.slice(0, -1) : t.prompt} />
      </div>
      {asked ? (
        <AnswerFields key={lesson.id} questions={asked} value={text} onChange={(v) => setWriting(lesson.id, v)} />
      ) : (
        <>
          <label className="write-label" htmlFor="writing">
            התשובה שלך
          </label>
          <textarea
            id="writing"
            className="writing"
            dir="rtl"
            rows={8}
            value={text}
            placeholder="כתוב כאן. הטקסט נשמר במכשיר תוך כדי כתיבה."
            onChange={(e) => setWriting(lesson.id, e.target.value)}
          />
        </>
      )}
      <p className="meta">{text.trim() ? 'נשמר במכשיר' : 'אפשר גם לחשוב על התשובה בלי לכתוב'}</p>

      <details className="disclosure solution">
        <summary>פתרון לדוגמה ובדיקה עצמית</summary>
        <div className="disclosure-body">
          <div className="prose">
            <Blocks blocks={t.solution} />
          </div>
          <section className="self-check" aria-labelledby="self-check">
          <h3 id="self-check">בדיקה עצמית</h3>
          <ul className="criteria">
            {t.criteria.map((c, i) => (
              <li key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!ticks[i]}
                    onChange={() => toggleCriterion(lesson.id, i, t.criteria.length)}
                  />
                  <span>
                    <Inline text={c} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
          </section>
        </div>
      </details>
    </section>
  )
}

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

function Done({ lesson }: { lesson: Lesson }) {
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
          בית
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

/** "מצב ספר": the same lesson, read one page at a time on quiet paper. The pages come from bookPages:
 *  one topic each, so a turn of the page is a step forward in the subject. Buttons, arrow keys and a
 *  swipe turn pages; the exact place (page and scroll) is kept per lesson on this device. */
export function BookLessonView({ lesson, step, part: asked, find }: { lesson: Lesson; step: number | 'done'; part?: number; find?: Find }) {
  const p = useProgress()
  const screens = lessonScreens(lesson)
  const pages = useMemo(() => bookPages(lesson), [lesson])
  const steps = lessonSteps(lesson)
  const posKey = `${courseMeta.id}:${lesson.id}`
  const look = p.bookLook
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
  usePageTurn(next, prev, noteOpen || !!showing)

  // The count at the bottom is per tab (פתיחה, הסבר, דוגמה...), so it says how many cards this part has.
  const tabPages = page ? pages.filter((p) => screenStep(screens[p.step]) === screenStep(screens[page.step])) : []
  const tabCount = page ? `${tabPages.indexOf(page) + 1} מתוך ${tabPages.length}` : ''

  return (
    <div className={look ? 'book-shell' : `lesson-shell cards-shell${lesson.subtitle ? ' has-sub' : ''}`}>
      <LessonTop lesson={lesson} look={look} hasNote={hasNote} onNote={() => setNoteOpen(true)} />
      {/* The lesson's tabs, as in the regular view: each opens the first page of its part. */}
      {page && (
        <div className={`stepper-dock${look ? ' book-dock' : ''}`}>
          <nav className={`stepper${look ? ' book-stepper' : ''}`} aria-label="שלבי השיעור">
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
                <ScreenBody
                  lesson={lesson}
                  screen={screen}
                  screens={screens}
                  goTo={(i) => go(`lesson/${lesson.id}/${i}.0`)}
                  part={page.part}
                />
              </Onward.Provider>
            )}
            {!showing && <AskTeacher key={String(step)} lesson={lesson} screen={screen} />}
          </>
        )}
      </main>

      {!showing && (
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

/** The lesson's top bar: the quiet one of the book look, or the regular one (on a computer the fixed bar in App.tsx takes its place). */
function LessonTop({ lesson, look, hasNote, onNote }: { lesson: Lesson; look: boolean; hasNote: boolean; onNote: () => void }) {
  const unit = getUnit(lesson.unitId)
  if (look)
    return (
      <header className="book-top">
        <div className="book-actions">
          <HomeButton />
          <SyllabusButton />
        </div>
        <p className="book-title" title={lesson.title}>
          <span className="book-kicker">
            {unit?.number ? `יחידה ${unit.number} · ` : ''}שיעור {lesson.number}
          </span>
          <span className="book-name">{lesson.title}</span>
        </p>
        <div className="book-actions">
          <NoteButton hasNote={hasNote} onClick={onNote} />
          <ViewMenu variant="pill" />
        </div>
      </header>
    )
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

/** Previous, where we are, next: at the bottom of the screen, in both looks (cards: "3 מתוך 8"). */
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
