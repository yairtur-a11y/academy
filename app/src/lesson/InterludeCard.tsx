// The interlude card (December 2026 upgrade, package ד): a short exercise shown between a lesson's worked example
// and its practice, in place of the next screen, without changing the lesson's screens, links or reading
// place. It has no score, title or counter of its own: it looks like one more question of the lesson.
// What the learner types stays in this card: only right, wrong or "compared alone" is saved. An open answer is
// also kept for the weekly review when sending to it is on (package ח, review-channel.ts), and its feedback
// shows here later.
import { AnswerFields } from './AnswerFields'
import { numberedTail } from './answer-fields'
import { paragraphs } from '../ui/paragraphs.ts'
import { useRef, useState } from 'react'
import { VerdictOwl } from '../ui/Owl'
import { Inline, ltr } from '../ui/Text'
import { typedRight } from '../memory/interlude-core.ts'
import { interludeAnswer, interludeHelp, interludeSkip, type Offered } from '../memory/interlude'
import { activeLessonId } from '../storage/progress'
import { answersReachReview, recordOpenAnswer } from '../teacher/review-channel'
import { CardFeedback } from '../teacher/Feedback'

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

export function Interlude({ offered, onDone }: { offered: Offered; onDone: () => void }) {
  const it = offered.item
  const [hint, setHint] = useState(false)
  const [typed, setTyped] = useState('')
  const [written, setWritten] = useState('')
  const [result, setResult] = useState<'right' | 'wrong' | 'open' | null>(null)
  const [more, setMore] = useState('')
  const [moreShown, setMoreShown] = useState(false)
  const once = useRef(false)

  const openHint = () => {
    if (!hint && !result) interludeHelp(offered)
    setHint(true)
  }
  const answer = (r: 'right' | 'wrong' | 'open') => {
    if (once.current) return
    once.current = true
    setResult(r)
    interludeAnswer(offered, r === 'open' ? null : r === 'right', hint)
    if (r === 'open') recordOpenAnswer({ course: offered.course, source: 'interlude', item: it.id, lesson: activeLessonId(), text: written })
  }
  const leave = () => {
    if (!once.current) {
      once.current = true
      interludeSkip(offered)
    }
    onDone()
  }
  const typedAnswer = it.answer.kind === 'typed' ? it.answer : null
  const openAnswer = it.answer.kind === 'open' ? it.answer : null

  // An open task that ends with numbered questions gets an answer field per question.
  const asked = openAnswer ? numberedTail(it.task) : { lead: it.task, items: [] }

  return (
    <section className="card question interlude" aria-label="תרגיל קצר לפני התרגול">
      <p className="interlude-intro">
        <Inline text={it.intro} />
      </p>
      <div className="prose q-prompt">
        <Paras text={it.prompt} />
        <Paras text={asked.items.length ? asked.lead : it.task} />
      </div>

      {typedAnswer && (
        <form
          className="interlude-type"
          onSubmit={(e) => {
            e.preventDefault()
            if (typed.trim()) answer(typedRight(typedAnswer.accept, typed) ? 'right' : 'wrong')
          }}
        >
          <input
            dir="ltr"
            lang="en"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="התשובה שלך"
            value={typed}
            readOnly={!!result}
            onChange={(e) => setTyped(e.target.value)}
          />
          {!result && (
            <button className="btn primary" disabled={!typed.trim()}>
              בדיקה
            </button>
          )}
        </form>
      )}

      {openAnswer && (
        <>
          {asked.items.length ? (
            <AnswerFields questions={asked.items} className="interlude-write" value={written} readOnly={!!result} onChange={setWritten} />
          ) : (
            <textarea
              className="interlude-write"
              rows={4}
              aria-label="התשובה שלך"
              value={written}
              readOnly={!!result}
              onChange={(e) => setWritten(e.target.value)}
            />
          )}
          {!result && (
            <>
              <p className="meta">
                {answersReachReview()
                  ? 'אחרי שתכתוב תשווה את התשובה לתשובה אפשרית. היא תישלח גם לבדיקה, ותקבל עליה משוב.'
                  : 'מה שתכתוב נשאר כאן, ולא נבדק ולא נשמר. אחר כך תשווה אותו לתשובה אפשרית.'}
              </p>
              <button className="btn primary" disabled={!written.trim()} onClick={() => answer('open')}>
                כתבתי, הצג תשובה אפשרית
              </button>
            </>
          )}
        </>
      )}

      {it.hint && !result && (
        <details className="disclosure" onToggle={(e) => (e.currentTarget.open ? openHint() : null)}>
          <summary>רמז</summary>
          <div className="disclosure-body">
            <p>
              <Inline text={it.hint} />
            </p>
          </div>
        </details>
      )}

      <div aria-live="polite">
        {(result === 'right' || result === 'wrong') && (
          <div className={`verdict ${result} has-owl`}>
            <VerdictOwl right={result === 'right'} />
            <p className="verdict-line">{result === 'right' ? 'נכון!' : 'לא מדויק.'}</p>
            <Paras text={it.explanation} />
          </div>
        )}
        {result === 'open' && openAnswer && (
          <div className="verdict open">
            <p className="verdict-line">תשובה אפשרית</p>
            <Paras text={openAnswer.model} />
            <p className="interlude-check">בדוק את מה שכתבת:</p>
            <ul className="interlude-rubric">
              {openAnswer.rubric.map((r, i) => (
                <li key={i}>
                  <Inline text={r} />
                </li>
              ))}
            </ul>
            <Paras text={it.explanation} />
            <CardFeedback course={offered.course} item={it.id} />
          </div>
        )}
        {result && it.followUp && (
          <div className="interlude-more">
            <p>
              <Inline text={it.followUp.question} />
            </p>
            {it.followUp.prompt && (
              <p {...ltr(it.followUp.prompt)}>
                <Inline text={it.followUp.prompt} />
              </p>
            )}
            {it.followUp.accept && (
              <input
                dir="ltr"
                lang="en"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-label="התשובה שלך לשאלת ההמשך"
                value={more}
                readOnly={moreShown}
                onChange={(e) => setMore(e.target.value)}
              />
            )}
            {!moreShown ? (
              <button className="btn" onClick={() => setMoreShown(true)}>
                {it.followUp.accept && more.trim() ? 'בדיקה' : 'הצג תשובה'}
              </button>
            ) : (
              <div className="verdict open">
                {it.followUp.accept && more.trim() && (
                  <p className="verdict-line">{typedRight(it.followUp.accept, more) ? 'נכון!' : 'לא מדויק.'}</p>
                )}
                <Paras text={it.followUp.answer} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="interlude-actions">
        <button className={`btn${result ? ' primary' : ''}`} onClick={leave}>
          {result ? 'להמשיך לתרגול' : 'דלג ועבור לתרגול'} <span aria-hidden="true">←</span>
        </button>
      </div>
    </section>
  )
}
