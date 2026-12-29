// One question of a Socratic sequence: the case, what changed, the question, the answer and what the app says
// about it. The cards and screens around it are in SocraticCard.tsx.
import { AnswerFields } from './AnswerFields'
import { numberedTail } from './answer-fields'
import { paragraphs } from '../ui/paragraphs.ts'
import { useEffect, useRef, useState } from 'react'
import { VerdictOwl } from '../ui/Owl'
import { Inline, ltr } from '../ui/Text'
import { caseAndQuestion, grade, shownOrder, type SeqState, type Sequence, type Step } from '../memory/socratic-core.ts'
import { draftOf, saveDraft, type useStepAttempt } from '../memory/socratic'
import { currentCourseId } from '../storage/progress'
import { answersReachReview, recordOpenAnswer, updateTicks } from '../teacher/review-channel'
import { CardFeedback } from '../teacher/Feedback'

/** The option letters, as in the lesson's own questions (א׳, ב׳ ...), by the option's place as shown. */
const LETTER = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳']
const optionsOf = (seq: Sequence, step: Step) => (step.kind === 'choice' ? shownOrder(seq.id, step.id, step.options) : [])
const letterOf = (seq: Sequence, step: Step, id: string) => LETTER[optionsOf(seq, step).findIndex((o) => o.id === id)] ?? ''

/** Paragraphs split by a blank line; a paragraph in English alone stands on its own line, left to right. */
export function Paras({ text }: { text: string }) {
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

/** What is asked, in named parts: the case or what changed in it, and then the question. */
function Prompt({ step, text }: { step: Step; text: string }) {
  const { given, question } = step.change ? { given: null, question: text } : caseAndQuestion(text)
  const before = step.change ?? given
  return (
    <>
      {before && (
        <div className="socratic-given">
          <p className="socratic-label">{step.change ? 'מה השתנה' : 'המקרה'}</p>
          <Paras text={before} />
        </div>
      )}
      <div className="prose q-prompt">
        {before && <p className="socratic-label">השאלה</p>}
        <Paras text={question} />
      </div>
    </>
  )
}

/** How a step already answered ended, in a few words. */
function resultOf(step: Step, answer: string | undefined): { text: string; mark: '' | 'right' | 'wrong' } {
  const right = step.kind === 'choice' ? step.options.find((o) => o.id === answer)?.valid : answer === 'right' ? true : answer === 'wrong' ? false : undefined
  if (right !== undefined) return right ? { text: 'ענית נכון', mark: 'right' } : { text: 'לא מדויק', mark: 'wrong' }
  if (answer === 'self') return { text: answersReachReview() ? 'כתבת, והתשובה נשלחת לבדיקה' : 'כתבת והשווית לתשובת מופת', mark: '' }
  return { text: 'קראת את התשובה', mark: '' }
}
export const markOf = (step: Step, answer: string | undefined) => (answer === undefined ? '' : resultOf(step, answer).mark || 'unmarked')

/** A step already answered: how it ended, and on a tap its question, the answer given and what was said about it. */
export function PastStep({ seq, step, n, state, onState }: { seq: Sequence; step: Step; n: number | null; state: SeqState; onState: (s: Partial<SeqState>) => void }) {
  const a = state.answers[step.id]
  const chosen = step.kind === 'choice' ? step.options.find((o) => o.id === a) : undefined
  const written = step.kind === 'open' && a === 'self' ? draftOf(currentCourseId() ?? '', `${seq.id}:${step.id}`) : ''
  const line = chosen ? `${letterOf(seq, step, chosen.id)} ${chosen.text}` : written
  const asked = step.kind === 'open' ? numberedTail(step.prompt) : { lead: step.prompt, items: [] }
  const result = seq.purpose === 'predict' ? 'הניחוש שלך' : resultOf(step, a).text
  return (
    <details className="disclosure row-fold socratic-past">
      <summary>
        <span className="row-title">
          {n !== null && <strong>שאלה {n}: </strong>}
          {result}
        </span>
      </summary>
      <div className="disclosure-body">
        <Prompt step={step} text={asked.lead} />
        {asked.items.length > 0 && (
          <ol className="prose">
            {asked.items.map((t, i) => (
              <li key={i}>
                <Inline text={t} />
              </li>
            ))}
          </ol>
        )}
        {line && (
          <div className="socratic-mine">
            <p className="socratic-label">התשובה שלך</p>
            <Paras text={line} />
          </div>
        )}
        <Verdict seq={seq} step={step} value={a} state={state} onState={onState} unseen={!written} />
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
          <p className="socratic-label">{hints.length > 1 ? `רמז ${i + 1}` : 'רמז'}</p>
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

type Attempt = ReturnType<typeof useStepAttempt>

export function CurrentStep({
  seq,
  step,
  state,
  attempt,
  onState,
  onNext,
}: {
  seq: Sequence
  step: Step
  state: SeqState
  attempt: Attempt
  onState: (s: Partial<SeqState>) => void
  /** The button under the answer; left out where the bar at the bottom moves on. */
  onNext?: { label: string; go: () => void }
}) {
  const answered = step.id in state.answers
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

  // An open step that ends with numbered questions gets an answer field per question.
  const asked = step.kind === 'open' ? numberedTail(step.prompt) : { lead: step.prompt, items: [] }

  return (
    <div className="socratic-step">
      <Prompt step={step} text={asked.items.length ? asked.lead : step.prompt} />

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
        {answered && <Verdict seq={seq} step={step} value={value} state={state} onState={onState} unseen={!written.trim()} />}
      </div>
      {answered && onNext && (
        <button className="btn primary socratic-next" onClick={onNext.go}>
          {onNext.label}
        </button>
      )}
    </div>
  )
}

export function Verdict({
  seq,
  step,
  value,
  state,
  onState,
  unseen,
}: {
  seq: Sequence
  step: Step
  value: string
  state: SeqState
  onState: (s: Partial<SeqState>) => void
  /** The card does not show what was written: it was written on another device. */
  unseen: boolean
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
      <CardFeedback course={currentCourseId()} item={`${seq.id}:${step.id}`} unseen={unseen} />
    </div>
  )
}
