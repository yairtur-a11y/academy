import { useContext, useEffect, useRef } from 'react'
import { VerdictOwl, useOwl } from '../ui/Owl'
import { isAnswered, type Lesson, type Question, type Screen } from '../content'
import { choose, newQuizAttempt, practiceState, submitQuiz, addSpellings, tryAnswer, activeLessonId, useProgress } from '../storage/progress'
import { Blocks, Inline, OptionWhy, Principle, ltr } from '../ui/Text'
import { QuizTable, logTableAnswer } from './TruthTable'
import { slipWords, tableCorrect } from './table-marks.ts'
import { logChoice } from '../storage/log'
import { recordQuiz, useAttempt } from '../memory/memory'
import { FollowupContext, SocraticAfter } from './SocraticCard'
import { useStepBackPending } from '../memory/socratic'
import { askedIn, QuestionFold } from './QuestionFold'
import { Prompt } from './Prompt'
import { Rows } from '../ui/Rows'

/**
 * Practice: tapping an option answers at once. A wrong answer gets one more try;
 * after a second miss the correct answer and the explanation are shown.
 */
export function PracticeQuestion({ q, n, total }: { q: Question; n: number; total: number }) {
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

  const owl = useOwl()
  const lessonId = activeLessonId()
  const stepBack = useStepBackPending(lessonId, q.id, tries, q.answerId)
  // Follow-up questions that are on the screen alone: the question comes back when they end.
  const aside = useContext(FollowupContext).at === 'inside'
  return (
    <>
    {stepBack && !aside && (
      <p className="question-waiting" role="status">
        השאלה ממתינה. ענה קודם על ההמשך שלמטה, ואחר כך תחזור לכאן לניסיון השני.
      </p>
    )}
    {!aside && (
    <fieldset className={stepBack ? 'card question waiting' : 'card question'} disabled={stepBack} aria-disabled={stepBack}>
      <legend className="sr-only">
        שאלה {n} מתוך {total}
      </legend>
      {q.advanced && <p className="q-level">שאלה מתקדמת</p>}
      <Prompt blocks={q.prompt} />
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
                  owl.react(o.id === q.answerId, q.advanced)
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

      {owl.says}
      <div ref={verdictRef} aria-live="polite">
        {tries.length > 0 && !done && (
          <div className={owl.says ? 'verdict wrong' : 'verdict wrong has-owl'}>
            {!owl.says && <VerdictOwl right={false} />}
            <p className="verdict-line">לא מדויק. נסה שוב.</p>
            {stepBack ? <p>ההסבר על מה שבחרת יופיע אחרי ההמשך שלמטה.</p> : <OptionWhy items={why(wrongs)} />}
          </div>
        )}
        {solved && (
          <div className={owl.says ? 'verdict right' : 'verdict right has-owl'}>
            {!owl.says && <VerdictOwl right />}
            <p className="verdict-line">{tries.length === 1 ? 'נכון!' : 'נכון, בניסיון השני.'}</p>
            <OptionWhy items={why(tries)} />
            {q.principle && (
              <Principle text={q.principle} />
            )}
          </div>
        )}
        {failed && (
          <div className={owl.says ? 'verdict wrong' : 'verdict wrong has-owl'}>
            {!owl.says && <VerdictOwl right={false} />}
            <p className="verdict-line">התשובה הנכונה מסומנת בירוק.</p>
            <OptionWhy items={why(q.options.map((o) => o.id))} />
            {q.principle && (
              <Principle text={q.principle} />
            )}
          </div>
        )}
      </div>
    </fieldset>
    )}
    {lessonId && <SocraticAfter lessonId={lessonId} questionId={q.id} tries={tries} answerId={q.answerId} place={{ n, total }} />}
    </>
  )
}

/** Quiz: choose freely; feedback is revealed only after the whole quiz is submitted. */
export function QuizQuestion({ q, n, total }: { q: Question; n: number; total: number }) {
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
      </div>
    )
  return <QuestionCard q={q} n={n} total={total} mode={submitted ? 'reveal' : 'quiz'} />
}

export function QuizSubmit({ lesson, screens, goTo }: { lesson: Lesson; screens: Screen[]; goTo: (i: number) => void }) {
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
      <div className="map-unit">
        <Rows>
          {lesson.questions.map((q, i) => (
            <QuestionFold key={q.id} title={`שאלה ${i + 1}`} sub={askedIn(q.prompt)} state={right(q) ? 'right' : 'wrong'}>
              {q.type !== 'choice' ? (
                <div className="card question tt-question">
                  <QuizTable q={q} reveal />
                </div>
              ) : (
                <QuestionCard q={q} n={i + 1} total={total} mode="reveal" />
              )}
            </QuestionFold>
          ))}
        </Rows>
      </div>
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
      <Prompt blocks={q.prompt} />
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
      {mode === 'quiz' && chosen && <p className="meta">הבחירה נשמרה. אפשר לשנות עד ההגשה.</p>}
    </fieldset>
  )
}
