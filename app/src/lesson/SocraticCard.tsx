// Package ו: a Socratic sequence inside a practice lesson, right after the question it follows (or at the top
// of the explanation, for a prediction). Its steps are written in advance; the card says plainly which steps
// the app checks and which the learner checks alone against a model answer. It can always be skipped, and
// the lesson never waits for it: the lesson's own buttons stay where they are.
import { AnswerFields } from './AnswerFields'
import { numberedTail } from './answer-fields'
import { paragraphs } from '../ui/paragraphs.ts'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { VerdictOwl } from '../ui/Owl'
import { Inline, ltr } from '../ui/Text'
import { chooseAfter, fresh, grade, nextOf, shownOrder, type SeqState, type Sequence, type Step } from '../memory/socratic-core.ts'
import { draftOf, isFinished, lessonSequences, saveDraft, useAlreadyReasoned, useSeqState, useStepAttempt } from '../memory/socratic'
import { currentCourseId } from '../storage/progress'
import { answersReachReview, recordOpenAnswer, updateTicks } from '../teacher/review-channel'
import { CardFeedback } from '../teacher/Feedback'

/** Where the lesson goes after this question, given by the lesson view: the last button of a card that follows a
 *  question moves on there, so the learner is not left at the end of a folded card looking for the way out. */
export const Onward = createContext<{ label: string; go: () => void } | null>(null)
/** A step back before the second try returns to its question, and a prediction to the reading; neither moves on. */
const useOnward = (seq: Sequence) => {
  const onward = useContext(Onward)
  return 'on' in seq.at && seq.at.on !== 'wrong' ? onward : null
}

const LABEL: Record<Sequence['purpose'], string> = {
  predict: 'לפני שקוראים',
  reason: 'למה זה נכון?',
  step: 'צעד אחד אחורה',
  assumption: 'מה מניחים כאן?',
  counter: 'ואם נשנה נתון אחד?',
  whatif: 'ואם נשנה נתון אחד?',
  transfer: 'אותו עיקרון במקרה חדש',
  recommend: 'מה היית ממליץ?',
}

/** The option letters, as in the lesson's own questions (א׳, ב׳ ...), by the option's place as shown. */
const LETTER = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳']
const optionsOf = (seq: Sequence, step: Step) => (step.kind === 'choice' ? shownOrder(seq.id, step.id, step.options) : [])
const letterOf = (seq: Sequence, step: Step, id: string) => LETTER[optionsOf(seq, step).findIndex((o) => o.id === id)] ?? ''

/** Paragraphs split by a blank line; a paragraph in English alone stands on its own line, left to right. */
function Paras({ text }: { text: string }) {
  return (
    <>
      {paragraphs(text).map((t, i) => (
        <p key={i} {...ltr(t)}>
          <Inline text={t} />
        </p>
      ))}
    </>
  )
}

/** The sequences that follow a practice question, once its tries open them. */
export function SocraticAfter({ lessonId, questionId, tries, answerId }: { lessonId: string; questionId: string; tries: string[]; answerId: string }) {
  const seq = chooseAfter(lessonSequences(lessonId), questionId, tries, answerId)
  return seq ? <Gate key={seq.id} seq={seq} /> : null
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
function Gate({ seq }: { seq: Sequence }) {
  const [saved] = useSeqState(seq)
  const known = useAlreadyReasoned(seq)
  if (known && !saved) return null
  return <SocraticCard seq={seq} />
}

export function SocraticCard({ seq }: { seq: Sequence }) {
  const [saved, save] = useSeqState(seq)
  const state: SeqState = saved ?? fresh(seq)
  const ended = isFinished(saved)
  const [open, setOpen] = useState(!ended)
  const onward = useOnward(seq)
  const current = seq.steps.find((s) => s.id === state.step)
  const attempt = useStepAttempt(seq, current, !ended && !!current && !(current.id in state.answers))
  const top = useRef<HTMLElement>(null)
  // A card that opens now, after an answer, is brought into view so the learner sees it is the next step.
  // A step back comes to the top (its question waits above it, dimmed); a card after a right answer is
  // brought up only as far as needed, so the explanation of the answer stays in view above it.
  const arrived = useRef(saved === undefined && 'question' in seq.at)
  useEffect(() => {
    if (!arrived.current) return
    const back = 'on' in seq.at && seq.at.on === 'wrong'
    const t = setTimeout(() => {
      arrived.current = false
      const el = top.current
      if (!el) return
      if (back) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      else {
        const r = el.getBoundingClientRect()
        if (r.top > innerHeight * 0.6) scrollBy({ top: r.top - innerHeight * 0.55, behavior: 'smooth' })
      }
    }, 350)
    return () => clearTimeout(t)
  }, [seq])

  const update = (s: Partial<SeqState>) => {
    save({ ...state, ...s })
    // A step back before the second try ends by returning to the question, which is just above the card.
    // It waits for the screen to update: the note above the question goes away and the question moves up.
    if (s.step === 'end' && 'on' in seq.at && seq.at.on === 'wrong') {
      const question = top.current?.previousElementSibling
      setTimeout(() => question?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
    }
  }
  const done = seq.steps.filter((s) => s.id in state.answers && s.id !== state.step)

  const skip = () => {
    attempt.mark('skip')
    update({ skipped: true })
    setOpen(false)
  }

  if (ended && !open) {
    return (
      <div className="socratic-closed">
        <button className="btn ghost small" onClick={() => setOpen(true)}>
          {state.skipped ? `${LABEL[seq.purpose]} (דילגת)` : `${LABEL[seq.purpose]} (הושלם)`} · פתח שוב
        </button>
      </div>
    )
  }

  return (
    <section ref={top} className="card socratic" aria-label={LABEL[seq.purpose]}>
      <div className="socratic-head">
        <p className="eyebrow">{LABEL[seq.purpose]}</p>
        {!ended && (
          <button className="btn ghost small" onClick={skip}>
            דלג וחזור לשיעור
          </button>
        )}
      </div>
      {!ended && 'on' in seq.at && seq.at.on !== 'wrong' && done.length === 0 && (
        <p className="meta socratic-lead">שאלת המשך קצרה, לפני שממשיכים בשיעור. אפשר גם לדלג.</p>
      )}
      <div className="prose socratic-intro">
        <Paras text={seq.intro} />
      </div>

      {done.map((s) => (
        <PastStep key={s.id} seq={seq} step={s} state={state} />
      ))}

      {current && !ended && (
        <CurrentStep
          key={current.id}
          seq={seq}
          step={current}
          state={state}
          attempt={attempt}
          onState={update}
        />
      )}

      {ended && !state.skipped && (
        <p className="meta socratic-end">סיימת את שאלות ההמשך. אפשר להמשיך בשיעור.</p>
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

type Attempt = ReturnType<typeof useStepAttempt>

function Change({ text }: { text: string }) {
  return (
    <div className="socratic-change">
      <p className="socratic-change-label">שינוי אחד במקרה:</p>
      <Paras text={text} />
    </div>
  )
}

/** A step already answered: its question and what the learner chose, short. */
function PastStep({ seq, step, state }: { seq: Sequence; step: Step; state: SeqState }) {
  const a = state.answers[step.id]
  let line = ''
  if (step.kind === 'choice') {
    const o = step.options.find((x) => x.id === a)
    line = o ? `${letterOf(seq, step, o.id)} ${o.text}` : ''
  }
  else if (a === 'right') line = 'ענית נכון.'
  else if (a === 'wrong') line = 'לא מדויק, וראית את ההסבר.'
  else if (a === 'self') line = 'כתבת והשווית לתשובת מופת.'
  else if (a === 'revealed') line = 'ראית את התשובה.'
  else line = 'ראית את ההסבר.'
  return (
    <details className="disclosure socratic-past">
      <summary>
        <Inline text={step.prompt.split('\n')[0]} />
      </summary>
      <div className="disclosure-body">
        {step.change && <Change text={step.change} />}
        <Paras text={step.prompt} />
        <p className="meta" {...ltr(line)}>
          <Inline text={line} />
        </p>
      </div>
    </details>
  )
}

function Hints({ step, used, onMore }: { step: Step; used: number; onMore: () => void }) {
  if (!('hints' in step) || !step.hints?.length) return null
  const hints = step.hints
  return (
    <div className="socratic-hints">
      {hints.slice(0, used).map((h, i) => (
        <div key={i} className="socratic-hint">
          <p className="socratic-hint-label">{hints.length > 1 ? `רמז ${i + 1}` : 'רמז'}</p>
          <Paras text={h} />
        </div>
      ))}
      {used < hints.length && (
        <button className="btn ghost small" onClick={onMore}>
          {used === 0 ? 'רמז' : 'רמז נוסף'}
        </button>
      )}
    </div>
  )
}

function CurrentStep({
  seq,
  step,
  state,
  attempt,
  onState,
}: {
  seq: Sequence
  step: Step
  state: SeqState
  attempt: Attempt
  onState: (s: Partial<SeqState>) => void
}) {
  const answered = step.id in state.answers
  const onward = useOnward(seq)
  const hints = state.hints[step.id] ?? 0
  const [typed, setTyped] = useState('')
  /** A number written in another unit: the learner is asked to write it again; nothing is counted. */
  const [unitNote, setUnitNote] = useState<string | null>(null)
  const [written, setWritten] = useState(() => (step.kind === 'open' ? draftOf(currentCourseId() ?? '', `${seq.id}:${step.id}`) : ''))
  const [kept, setKept] = useState(true)
  const verdict = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (answered) verdict.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [answered])

  const moreHint = () => {
    attempt.mark('help')
    onState({ hints: { ...state.hints, [step.id]: hints + 1 } })
  }
  const settle = (value: string, right: boolean | null) => {
    if (answered) return
    attempt.answer(seq.purpose === 'predict' ? null : right, hints)
    onState({ answers: { ...state.answers, [step.id]: value } })
  }
  const value = state.answers[step.id]
  const right =
    value === 'right' ? true : value === 'wrong' ? false : step.kind === 'choice' ? (step.options.find((o) => o.id === value)?.valid ?? null) : null
  const to = answered ? nextOf(seq, step, value, right) : 'end'

  // An open step that ends with numbered questions gets an answer field per question.
  const asked = step.kind === 'open' ? numberedTail(step.prompt) : { lead: step.prompt, items: [] }

  return (
    <div className="socratic-step">
      {step.change && <Change text={step.change} />}
      <div className="prose q-prompt">
        <Paras text={asked.items.length ? asked.lead : step.prompt} />
      </div>

      {step.kind === 'choice' && (
        <div className="options" role="radiogroup">
          {optionsOf(seq, step).map((o, i) => {
            const chosen = value === o.id
            const predict = seq.purpose === 'predict'
            const state = !answered ? '' : chosen ? (predict ? 'picked' : o.valid ? 'right' : 'wrong') : o.valid ? 'right-other' : 'other'
            return (
              <div key={o.id} className={`option ${state}`}>
                <button
                  role="radio"
                  aria-checked={chosen}
                  aria-label={`${LETTER[i] ?? ''} ${o.text.replace(/\*\*/g, '')}`}
                  disabled={answered}
                  className="option-btn"
                  onClick={() => settle(o.id, o.valid)}
                >
                  <span className="opt-label" aria-hidden="true">
                    {LETTER[i]}
                  </span>
                  <span className="opt-text" {...ltr(o.text)}>
                    <Inline text={o.text} />
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {(step.kind === 'typed' || step.kind === 'number') && (
        <form
          className="interlude-type"
          onSubmit={(e) => {
            e.preventDefault()
            if (!typed.trim() || answered) return
            const g = grade(step, typed)
            if (g.clash) return setUnitNote(g.feedback ?? null)
            setUnitNote(null)
            settle(g.right ? 'right' : 'wrong', g.right)
          }}
        >
          <input
            dir="ltr"
            lang={step.kind === 'typed' ? 'en' : undefined}
            inputMode={step.kind === 'number' ? 'decimal' : undefined}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="התשובה שלך"
            value={typed}
            readOnly={answered}
            onChange={(e) => {
              setTyped(e.target.value)
              setUnitNote(null)
            }}
          />
          {step.kind === 'number' && step.unit && <span className="socratic-unit">{step.unit}</span>}
          {unitNote && (
            <p className="meta socratic-unit-note" role="status">
              {unitNote}
            </p>
          )}
          {!answered && (
            <button className="btn primary" disabled={!typed.trim()}>
              בדיקה
            </button>
          )}
        </form>
      )}

      {step.kind === 'open' && (
        <>
          {asked.items.length ? (
            <AnswerFields
              questions={asked.items}
              className="interlude-write"
              value={written}
              readOnly={answered}
              onChange={(v) => {
                setWritten(v)
                setKept(saveDraft(currentCourseId() ?? '', `${seq.id}:${step.id}`, v))
              }}
            />
          ) : (
            <textarea
              className="interlude-write"
              rows={5}
              aria-label="התשובה שלך"
              value={written}
              readOnly={answered}
              onChange={(e) => {
                setWritten(e.target.value)
                setKept(saveDraft(currentCourseId() ?? '', `${seq.id}:${step.id}`, e.target.value))
              }}
            />
          )}
          {!answered && (
            <>
              <p className="meta">
                {!kept
                  ? 'המכשיר לא שומר כרגע טיוטות: מה שתכתוב יישאר רק על המסך.'
                  : answersReachReview()
                    ? 'אחרי שתכתוב תשווה את התשובה לתשובת מופת. היא תישלח גם לבדיקה, ותקבל עליה משוב.'
                    : 'מה שתכתוב נשמר רק במכשיר הזה, לא נבדק ולא נשלח לשום מקום. אחר כך תשווה אותו לתשובת מופת.'}
              </p>
              <div className="socratic-actions">
                <button
                  className="btn primary"
                  disabled={!written.trim()}
                  onClick={() => {
                    const course = currentCourseId()
                    if (course) recordOpenAnswer({ course, source: 'socratic', item: `${seq.id}:${step.id}`, lesson: seq.lesson, text: written })
                    settle('self', null)
                  }}
                >
                  כתבתי, הצג תשובת מופת
                </button>
                <button
                  className="btn ghost small"
                  onClick={() => {
                    attempt.mark('reveal')
                    onState({ answers: { ...state.answers, [step.id]: 'revealed' } })
                  }}
                >
                  הצג בלי לכתוב
                </button>
              </div>
            </>
          )}
        </>
      )}

      {step.kind === 'reveal' && !answered && (
        <button className="btn primary" onClick={() => settle('seen', null)}>
          חשבתי, הצג
        </button>
      )}

      {!answered && <Hints step={step} used={hints} onMore={moreHint} />}

      <div ref={verdict} aria-live="polite">
        {answered && <Verdict seq={seq} step={step} value={value} state={state} onState={onState} />}
      </div>
      {answered && (
        <button
          className="btn primary socratic-next"
          onClick={() => {
            onState({ step: to })
            if (to === 'end') onward?.go()
          }}
        >
          {to === 'end' ? (onward?.label ?? 'סיום') : 'להמשיך'}
        </button>
      )}
    </div>
  )
}

function Verdict({
  seq,
  step,
  value,
  state,
  onState,
}: {
  seq: Sequence
  step: Step
  value: string
  state: SeqState
  onState: (s: Partial<SeqState>) => void
}) {
  if (step.kind === 'choice') {
    const o = step.options.find((x) => x.id === value)
    if (!o) return null
    if (seq.purpose === 'predict')
      return (
        <div className="verdict open">
          <Paras text={o.feedback} />
          {step.explanation && <Paras text={step.explanation} />}
        </div>
      )
    return (
      <div className={`verdict ${o.valid ? 'right' : 'wrong'} has-owl`}>
        <VerdictOwl right={o.valid} />
        <p className="verdict-line">{o.valid ? 'נכון.' : 'לא בדיוק.'}</p>
        <Paras text={o.feedback} />
        {step.explanation && <Paras text={step.explanation} />}
      </div>
    )
  }
  if (step.kind === 'typed' || step.kind === 'number') {
    const right = value === 'right'
    return (
      <div className={`verdict ${right ? 'right' : 'wrong'} has-owl`}>
        <VerdictOwl right={right} />
        <p className="verdict-line">{right ? 'נכון!' : 'לא מדויק.'}</p>
        <Paras text={step.explanation} />
      </div>
    )
  }
  if (step.kind === 'reveal')
    return (
      <div className="verdict open">
        <Paras text={step.answer} />
      </div>
    )
  // An open step: a model answer, other reasonable answers, and a rubric the learner ticks alone.
  const ticked = state.self[step.id] ?? []
  const toggle = (i: number) => {
    const next = ticked.includes(i) ? ticked.filter((x) => x !== i) : [...ticked, i].sort()
    onState({ self: { ...state.self, [step.id]: next } })
    const course = currentCourseId()
    if (course) updateTicks(course, `${seq.id}:${step.id}`, next)
  }
  return (
    <div className="verdict open">
      <p className="verdict-line">תשובת מופת</p>
      <Paras text={step.model} />
      {step.alternatives && (
        <>
          <p className="interlude-check">תשובות אחרות שאולי כתבת:</p>
          <ul className="socratic-alts">
            {step.alternatives.map((a, i) => (
              <li key={i}>
                <Inline text={a.text} /> <span className="meta">({a.when})</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {value === 'self' && (
        <>
          <p className="interlude-check">סמן מה יש בתשובה שלך. זו הערכה שלך, והאפליקציה לא בודקת אותה:</p>
          <ul className="socratic-rubric">
            {step.rubric.map((r, i) => (
              <li key={i}>
                <label>
                  <input type="checkbox" checked={ticked.includes(i)} onChange={() => toggle(i)} /> <Inline text={r} />
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {value === 'revealed' && (
        <ul className="interlude-rubric">
          {step.rubric.map((r, i) => (
            <li key={i}>
              <Inline text={r} />
            </li>
          ))}
        </ul>
      )}
      {step.escalate && (
        <p className="socratic-escalate">
          <strong>כאן כדאי בדיקה מקצועית נוספת</strong>:{' '}
          <Inline text={step.escalate} />
        </p>
      )}
      <CardFeedback course={currentCourseId()} item={`${seq.id}:${step.id}`} />
    </div>
  )
}
