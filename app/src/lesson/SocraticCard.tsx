// Package ו: a Socratic sequence inside a practice lesson, right after the question it follows (or at the top
// of the explanation, for a prediction). Its steps are written in advance; each says plainly whether the app
// checks it or the learner checks it alone against a model answer. It can always be skipped, and the lesson
// never waits for it.
//
// One question is a card under the practice question. Several are a part of their own, "העמקה" (Yair, 29.12.2026:
// in one long card it was not clear how many there are, what is asked, where one is and where the practice goes
// on): a card that says how many and of what kind, then one question on the screen at a time, then a summary.
// Meanwhile the bar at the bottom belongs to it, so there is one way on and it says where it leads.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AskButton } from '../teacher/AskAnywhere'
import { chooseAfter, fresh, nextAfter, pathFrom, type SeqState, type Sequence, type Step } from '../memory/socratic-core.ts'
import { isFinished, lessonSequences, useAlreadyReasoned, useSeqState, useStepAttempt } from '../memory/socratic'
import { CurrentStep, Paras, PastStep, markOf } from './SocraticStep'

/** Where the lesson goes after this question, given by the lesson view: the last button of a card that follows a
 *  question moves on there, so the learner is not left at the end of a folded card looking for the way out. */
export const Onward = createContext<{ label: string; go: () => void } | null>(null)
/** A step back before the second try returns to its question, and a prediction to the reading; neither moves on. */
const useOnward = (seq: Sequence) => {
  const onward = useContext(Onward)
  return isStepBack(seq) || !('on' in seq.at) ? null : onward
}
const isStepBack = (seq: Sequence) => 'on' in seq.at && seq.at.on === 'wrong'

/** Whose bar is at the bottom: the lesson's, or the follow-up's ('ahead': offered under the question; 'inside': on the screen alone). */
export type Followup = 'none' | 'ahead' | 'inside'
export const FollowupContext = createContext<{ at: Followup; set: (f: Followup) => void }>({ at: 'none', set: () => undefined })

/** The practice question a sequence follows: its number, and how many there are. */
type Place = { n: number; total: number }

/** The sequences that follow a practice question, once its tries open them. */
export function SocraticAfter({ lessonId, questionId, tries, answerId, place }: { lessonId: string; questionId: string; tries: string[]; answerId: string; place: Place }) {
  const seq = chooseAfter(lessonSequences(lessonId), questionId, tries, answerId)
  return seq ? <Gate key={seq.id} seq={seq} place={place} /> : null
}

/** A prediction at the top of the explanation, before it is read. */
export function SocraticBefore({ lessonId }: { lessonId: string }) {
  const seqs = lessonSequences(lessonId).filter((s) => 'explain' in s.at)
  return (
    <>
      {seqs.map((s) => (
        <Gate key={s.id} seq={s} />
      ))}
    </>
  )
}

/** A "why" the learner already gave alone in another sitting is left out, unless it was started here. */
function Gate({ seq, place }: { seq: Sequence; place?: Place }) {
  const [saved] = useSeqState(seq)
  const known = useAlreadyReasoned(seq)
  if (known && !saved) return null
  return place && pathFrom(seq, seq.steps[0].id).length > 1 ? <Deepening seq={seq} place={place} /> : <SocraticCard seq={seq} />
}

/** The state of a sequence, and its steps already answered, in the order they are asked. */
function useSequence(seq: Sequence) {
  const [saved, save] = useSeqState(seq)
  const state: SeqState = saved ?? fresh(seq)
  const ended = isFinished(saved)
  const current = seq.steps.find((s) => s.id === state.step)
  const done = seq.steps.filter((s) => s.id in state.answers && s.id !== state.step)
  const update = (s: Partial<SeqState>) => save({ ...state, ...s })
  return { saved, state, ended, current, done, update }
}

// A card that opens now, after an answer, is brought into view so the learner sees it is the next step.
// A step back comes to the top (its question waits above it, dimmed); a card after a right answer is
// brought up only as far as needed, so the explanation of the answer stays in view above it.
function useArrival(seq: Sequence, top: React.RefObject<HTMLElement | null>, isNew: boolean) {
  const arrived = useRef(isNew && 'question' in seq.at)
  useEffect(() => {
    if (!arrived.current) return
    const t = setTimeout(() => {
      arrived.current = false
      const el = top.current
      if (!el) return
      if (isStepBack(seq)) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      else {
        const r = el.getBoundingClientRect()
        if (r.top > innerHeight * 0.6) scrollBy({ top: r.top - innerHeight * 0.55, behavior: 'smooth' })
      }
    }, 350)
    return () => clearTimeout(t)
  }, [seq, top])
}

/** One question: a card under the practice question, which stays on the screen above it. */
function SocraticCard({ seq }: { seq: Sequence }) {
  const { saved, state, ended, current, done, update: put } = useSequence(seq)
  const [open, setOpen] = useState(!ended)
  const onward = useOnward(seq)
  const attempt = useStepAttempt(seq, current, !ended && !!current && !(current.id in state.answers))
  const top = useRef<HTMLElement>(null)
  useArrival(seq, top, saved === undefined)

  const update = (s: Partial<SeqState>) => {
    put(s)
    // A step back before the second try ends by returning to the question, which is just above the card.
    // It waits for the screen to update: the note above the question goes away and the question moves up.
    if (s.step === 'end' && isStepBack(seq)) {
      const question = top.current?.previousElementSibling
      setTimeout(() => question?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
    }
  }
  const title = 'explain' in seq.at ? 'לפני שקוראים' : isStepBack(seq) ? 'שאלה אחת לפני הניסיון השני' : 'שאלת המשך אחת'

  if (ended && !open)
    return (
      <Closed
        title={title}
        skipped={state.skipped}
        onOpen={() => {
          if (state.skipped) put({ skipped: false })
          setOpen(true)
        }}
      />
    )

  return (
    <section ref={top} className="card socratic" aria-label={title}>
      <div className="socratic-head">
        <p className="eyebrow">{title}</p>
        {!ended && (
          <button
            className="btn ghost small"
            onClick={() => {
              attempt.mark('skip')
              put({ skipped: true })
              setOpen(false)
            }}
          >
            דלג וחזור לשיעור
          </button>
        )}
      </div>
      <div className="prose socratic-intro">
        <Paras text={seq.intro} />
      </div>

      {done.map((s) => (
        <PastStep key={s.id} seq={seq} step={s} n={null} state={state} onState={put} />
      ))}

      {current && !ended && (
        <CurrentStep
          key={current.id}
          seq={seq}
          step={current}
          state={state}
          attempt={attempt}
          onState={update}
          onNext={{
            label: onward?.label ?? 'סיום',
            go: () => {
              update({ step: 'end' })
              onward?.go()
            },
          }}
        />
      )}

      {ended && onward && (
        <button className="btn primary socratic-next" onClick={onward.go}>
          {onward.label}
        </button>
      )}
      {ended && (
        <button className="btn ghost small" onClick={() => setOpen(false)}>
          סגור
        </button>
      )}
    </section>
  )
}

function Closed({ title, skipped, onOpen }: { title: string; skipped?: boolean; onOpen: () => void }) {
  return (
    <div className="socratic-closed">
      <button className="btn ghost small" onClick={onOpen}>
        {title} ({skipped ? 'דילגת' : 'הושלם'}) · פתח שוב
      </button>
    </div>
  )
}

const KIND: Record<Step['kind'], [one: string, many: string]> = {
  choice: ['שאלת בחירה', 'שאלות בחירה'],
  number: ['שאלת חישוב', 'שאלות חישוב'],
  typed: ['שאלת השלמה', 'שאלות השלמה'],
  open: ['שאלת כתיבה', 'שאלות כתיבה'],
  reveal: ['שאלה למחשבה', 'שאלות למחשבה'],
}
/** "2 שאלות בחירה · שאלת כתיבה אחת" */
const kindsOf = (steps: Step[]) =>
  [...new Set(steps.map((s) => s.kind))]
    .map((k) => {
      const n = steps.filter((s) => s.kind === k).length
      return n === 1 ? `${KIND[k][0]} אחת` : `${n} ${KIND[k][1]}`
    })
    .join(' · ')

/** Several questions: offered under the practice question, then on the screen alone, one at a time, then a summary. */
function Deepening({ seq, place }: { seq: Sequence; place: Place }) {
  const { saved, state, ended, current, done, update } = useSequence(seq)
  const [inside, setInside] = useState(false)
  const { set } = useContext(FollowupContext)
  const at: Followup = inside ? 'inside' : ended ? 'none' : 'ahead'
  useLayoutEffect(() => {
    set(at)
    return () => set('none')
  }, [at, set])
  const answered = !!current && current.id in state.answers
  const attempt = useStepAttempt(seq, current, inside && !ended && !!current && !answered)
  const onward = useOnward(seq)
  const back = isStepBack(seq)

  // Each question, and the way in and out, starts at the top of the screen.
  const shown = `${inside}/${inside && state.step}`
  const was = useRef(shown)
  const top = useRef<HTMLElement>(null)
  const card = useRef<HTMLElement>(null)
  useArrival(seq, card, saved === undefined)
  useLayoutEffect(() => {
    if (was.current === shown) return
    was.current = shown
    scrollTo(0, 0)
    top.current?.focus({ preventScroll: true })
  }, [shown])

  // Every way through a sequence asks the same number of questions, also when an answer chooses the next one.
  const rest = current ? pathFrom(seq, current.id) : []
  const steps = [...done, ...rest]
  const n = done.length + 1
  const title = `העמקה ${back ? 'לפני הניסיון השני' : `אחרי שאלה ${place.n}`}`
  const nextQuestion = place.n < place.total ? place.n + 1 : null
  const leave = () => {
    setInside(false)
    onward?.go()
  }
  const skip = () => {
    attempt.mark('skip')
    update({ skipped: true })
    leave()
  }
  const skipButton = (
    <button className="btn" onClick={skip}>
      {back || !nextQuestion ? 'לדלג' : `לדלג לשאלה ${nextQuestion}`}
    </button>
  )

  if (!inside) {
    if (ended)
      return (
        <Closed
          title={title}
          skipped={state.skipped}
          onOpen={() => {
            if (state.skipped) update({ skipped: false })
            setInside(true)
          }}
        />
      )
    return (
      <>
        <section ref={card} className="card socratic" aria-label={title}>
          <p className="eyebrow">{title}</p>
          <h2 className="socratic-title">{steps.length} שאלות המשך</h2>
          <Paras text={seq.intro} />
          <p className="meta">{kindsOf(steps)}</p>
        </section>
        <Bar>
          {skipButton}
          <AskButton />
          <button className="btn primary" onClick={() => setInside(true)}>
            {done.length || answered ? `להמשיך משאלה ${n}` : 'להתחיל'} <span aria-hidden="true">←</span>
          </button>
        </Bar>
      </>
    )
  }

  const next = current && answered ? nextAfter(seq, current, state.answers[current.id]) : null
  // The opening was just read on the way in. One that holds facts the questions need stays open above them.
  const facts = seq.intro.length > 160 || /\d/.test(seq.intro)
  const opening = (
    <details className="disclosure" open={facts}>
      <summary>הפתיחה</summary>
      <div className="disclosure-body">
        <Paras text={seq.intro} />
      </div>
    </details>
  )
  return (
    <section ref={top} tabIndex={-1} className="socratic-screen" aria-label={title}>
      <div className="q-progress">
        <p className="eyebrow" aria-live="polite">
          העמקה · {ended ? 'הושלמה' : `שאלה ${n} מתוך ${steps.length}`}
        </p>
      </div>
      <ol className="socratic-bars" aria-hidden="true">
        {steps.map((s) => (
          <li key={s.id} className={`${markOf(s, state.answers[s.id])}${!ended && s.id === state.step ? ' current' : ''}`} />
        ))}
      </ol>

      {ended ? (
        <>
          <h2 className="socratic-title">סיימת את ההעמקה</h2>
          {done.map((s, i) => (
            <PastStep key={s.id} seq={seq} step={s} n={i + 1} state={state} onState={update} />
          ))}
          <p className="meta">
            {back
              ? `עכשיו חוזרים לשאלה ${place.n}, לניסיון השני.`
              : nextQuestion
                ? `עכשיו חוזרים לתרגול. ${place.total - place.n === 1 ? 'נשארה בו שאלה אחת.' : `נשארו בו ${place.total - place.n} שאלות.`}`
                : 'זו הייתה השאלה האחרונה בתרגול.'}
          </p>
        </>
      ) : (
        <>
          {done.map((s, i) => (
            <PastStep key={s.id} seq={seq} step={s} n={i + 1} state={state} onState={update} />
          ))}
          {facts && opening}
          {current && (
            <div className="card socratic">
              <CurrentStep key={current.id} seq={seq} step={current} state={state} attempt={attempt} onState={update} />
            </div>
          )}
          {!facts && opening}
        </>
      )}

      <Bar>
        {!ended ? (
          next !== 'end' && skipButton
        ) : (
          !back && (
            <button className="btn" onClick={() => setInside(false)}>
              חזרה לשאלה {place.n}
            </button>
          )
        )}
        <AskButton />
        {ended ? (
          <button className="btn primary" onClick={leave}>
            {back ? 'לניסיון השני' : nextQuestion ? `לשאלה ${nextQuestion}` : (onward?.label ?? 'סיום')} <span aria-hidden="true">←</span>
          </button>
        ) : (
          <button className="btn primary" disabled={!next} onClick={() => next && update({ step: next })}>
            {(next ? next === 'end' : rest.length === 1) ? 'לסיכום' : 'הבא'} <span aria-hidden="true">←</span>
          </button>
        )}
      </Bar>
    </section>
  )
}

/** The bar at the bottom, in the place of the lesson's own. */
function Bar({ children }: { children: React.ReactNode }) {
  return <footer className="step-nav at-questions">{children}</footer>
}
