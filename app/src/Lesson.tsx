import { useEffect, useRef } from 'react'
import {
  STEP_LABEL,
  getUnit,
  isLastInUnit,
  lessonSteps,
  nextLessonId,
  getLesson,
  type Lesson,
  type Question,
} from './content'
import {
  checkAnswer,
  choose,
  completeLesson,
  newQuizAttempt,
  setActive,
  setWriting,
  submitQuiz,
  toggleCriterion,
  useProgress,
} from './progress'
import { Blocks, Inline } from './Text'
import { TextSizeButton, go } from './ui'

export function LessonView({ lesson, step }: { lesson: Lesson; step: number | 'done' }) {
  const p = useProgress()
  const steps = lessonSteps(lesson)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (step !== 'done') setActive(lesson.id, step)
    scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [lesson.id, step])

  const quizLocked = lesson.mode === 'check' && !p.submitted[lesson.id]
  const kind = step === 'done' ? null : steps[step]
  const isLast = step !== 'done' && step === steps.length - 1
  const blockNext = kind === 'practice' && quizLocked

  const finish = () => {
    completeLesson(lesson.id)
    go(`lesson/${lesson.id}/done`)
  }

  return (
    <div className="lesson-shell">
      <header className="topbar lesson-top">
        <button className="link back" onClick={() => go('syllabus')} aria-label="יציאה לסילבוס">
          <span aria-hidden="true">→</span> סילבוס
        </button>
        <p className="top-title">
          שיעור {lesson.number}
          {lesson.mode === 'check' ? ' · מבדק' : ''}
        </p>
        <TextSizeButton />
      </header>

      {step !== 'done' && (
        <nav className="stepper" aria-label="שלבי השיעור">
          <ol>
            {steps.map((s, i) => {
              const locked = s === 'transfer' && lesson.mode === 'check' && quizLocked
              return (
                <li key={s}>
                  <button
                    className={`step-chip${i === step ? ' current' : ''}${i < step ? ' past' : ''}`}
                    aria-current={i === step ? 'step' : undefined}
                    disabled={locked}
                    onClick={() => go(`lesson/${lesson.id}/${i}`)}
                  >
                    {STEP_LABEL[s]}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
      )}

      <main className="page lesson" ref={mainRef} tabIndex={-1}>
        {step === 'done' ? (
          <Done lesson={lesson} />
        ) : (
          <>
            {step === 0 && (
              <header className="lesson-head">
                <h1>{lesson.title}</h1>
                <p className="meta">
                  כ־{lesson.minutes} דקות · {getUnit(lesson.unitId)?.number ? `יחידה ${getUnit(lesson.unitId)!.number}` : 'מבוא'}
                </p>
                <p className="objective">
                  <strong>מטרת השיעור</strong> · <Inline text={lesson.objective} />
                </p>
              </header>
            )}
            <StepBody lesson={lesson} kind={kind!} />
          </>
        )}
      </main>

      {step !== 'done' && (
        <footer className="step-nav">
          <button className="btn" disabled={step === 0} onClick={() => go(`lesson/${lesson.id}/${step - 1}`)}>
            <span aria-hidden="true">→</span> הקודם
          </button>
          {isLast ? (
            <button className="btn primary" onClick={finish}>
              סיום השיעור <span aria-hidden="true">✓</span>
            </button>
          ) : (
            <button
              className="btn primary"
              disabled={blockNext}
              onClick={() => go(`lesson/${lesson.id}/${step + 1}`)}
              aria-describedby={blockNext ? 'next-hint' : undefined}
            >
              הבא <span aria-hidden="true">←</span>
            </button>
          )}
          {blockNext && (
            <p id="next-hint" className="nav-hint">
              משימת היישום נפתחת אחרי הגשת המבדק
            </p>
          )}
        </footer>
      )}
    </div>
  )
}

function StepBody({ lesson, kind }: { lesson: Lesson; kind: string }) {
  switch (kind) {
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
        <section className="prose reading" aria-label="הסבר">
          {lesson.explain.map((s, i) => (
            <section key={i}>
              <h2>
                <Inline text={s.heading} />
              </h2>
              <Blocks blocks={s.blocks} />
            </section>
          ))}
        </section>
      )
    case 'example': {
      const ex = lesson.example!
      return (
        <section aria-label="דוגמה מודרכת">
          <h2 className="step-title">דוגמה מודרכת{ex.subtitle ? ` · ${ex.subtitle}` : ''}</h2>
          <div className="prose example">
            <Blocks blocks={ex.blocks} />
          </div>
          {ex.enrichment && (
            <details className="disclosure enrichment">
              <summary>
                <span className="tag">העשרה</span> <Inline text={ex.enrichment.summary} />
              </summary>
              <div className="disclosure-body prose">
                <Blocks blocks={ex.enrichment.blocks} />
              </div>
            </details>
          )}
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
    case 'practice':
      return lesson.mode === 'check' ? <Quiz lesson={lesson} /> : <Practice lesson={lesson} />
    case 'transfer':
      return <Transfer lesson={lesson} />
  }
  return null
}

function Practice({ lesson }: { lesson: Lesson }) {
  return (
    <section aria-label="תרגול">
      <h2 className="step-title">תרגול</h2>
      <div className="prose muted">
        <Blocks blocks={lesson.practiceIntro} />
      </div>
      {lesson.questions.map((q, i) => (
        <QuestionCard key={q.id} q={q} n={i + 1} mode="practice" />
      ))}
    </section>
  )
}

function Quiz({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const submitted = !!p.submitted[lesson.id]
  const answered = lesson.questions.filter((q) => p.choices[q.id]).length
  const total = lesson.questions.length
  const score = lesson.questions.filter((q) => p.choices[q.id] === q.answerId).length
  const result = p.quiz[lesson.id]

  return (
    <section aria-label="שאלות המבדק">
      <h2 className="step-title">שאלות המבדק</h2>
      {!submitted && (
        <p className="meta">ענה על כל השאלות ואז הגש. המשוב נחשף אחרי ההגשה.</p>
      )}
      {submitted && result && (
        <div className={`card score ${score >= 4 ? 'good' : 'warn'}`} role="status">
          <p className="score-num">
            {score}/{total}
          </p>
          <p>
            {score >= 4 || score === total
              ? 'מוכן להמשיך. עבור על המשוב ואז לשלב היישום.'
              : 'מומלץ לעבור על המשוב ולחזור לשיעורים הרלוונטיים לפני שממשיכים. אפשר להתקדם בכל מקרה.'}
          </p>
          {result.attempts > 1 && (
            <p className="meta">
              ניסיון {result.attempts} · ציון מיטבי {result.best}/{total}
            </p>
          )}
        </div>
      )}
      {lesson.questions.map((q, i) => (
        <QuestionCard key={q.id} q={q} n={i + 1} mode={submitted ? 'reveal' : 'quiz'} />
      ))}
      {!submitted ? (
        <button
          className="btn primary block"
          disabled={answered < total}
          onClick={() => submitQuiz(lesson.id, score, total)}
        >
          {answered < total ? `נענו ${answered} מתוך ${total}` : 'הגשה'}
        </button>
      ) : (
        <button className="btn block" onClick={() => newQuizAttempt(lesson.id, lesson.questions.map((q) => q.id))}>
          ניסיון חדש
        </button>
      )}
    </section>
  )
}

function QuestionCard({ q, n, mode }: { q: Question; n: number; mode: 'practice' | 'quiz' | 'reveal' }) {
  const p = useProgress()
  const chosen = p.choices[q.id]
  const revealed = mode === 'reveal' || (mode === 'practice' && !!p.checked[q.id])
  const locked = mode === 'reveal'
  const correct = chosen === q.answerId

  return (
    <fieldset className="card question">
      <legend className="q-num">שאלה {n}</legend>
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
                disabled={locked}
                className="option-btn"
                onClick={() => choose(q.id, o.id)}
              >
                <span className="opt-label" aria-hidden="true">
                  {o.label}
                </span>
                <span className="opt-text">
                  <Inline text={o.text} />
                </span>
                {revealed && (isAnswer || isChosen) && (
                  <span className="opt-mark">
                    {isAnswer && isChosen ? 'הבחירה שלך · נכון' : isAnswer ? 'התשובה הנכונה' : 'הבחירה שלך'}
                  </span>
                )}
              </button>
              {revealed && (
                <p className="opt-feedback">
                  <Inline text={q.feedback[o.id]} />
                </p>
              )}
            </div>
          )
        })}
      </div>
      {mode === 'practice' && !revealed && (
        <button className="btn primary" disabled={!chosen} onClick={() => checkAnswer(q.id)}>
          בדיקה
        </button>
      )}
      {revealed && (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`} role="status">
          <p className="verdict-line">{!chosen ? 'לא נבחרה תשובה.' : correct ? 'נכון.' : 'לא מדויק.'}</p>
          {q.principle && (
            <p className="principle">
              <Inline text={q.principle} />
            </p>
          )}
          {mode === 'practice' && !correct && <p className="meta">אפשר לבחור תשובה אחרת.</p>}
        </div>
      )}
    </fieldset>
  )
}

function Transfer({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const text = p.writing[lesson.id] ?? ''
  const ticks = p.criteria[lesson.id] ?? []
  const t = lesson.transfer
  return (
    <section aria-label="משימת יישום">
      <h2 className="step-title">משימת יישום</h2>
      <div className="prose">
        <Blocks blocks={t.prompt} />
      </div>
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
      <p className="meta">{text.trim() ? 'נשמר במכשיר' : 'אפשר גם לחשוב על התשובה בלי לכתוב'}</p>

      <details className="disclosure solution">
        <summary>פתרון לדוגמה ובדיקה עצמית</summary>
        <div className="disclosure-body">
          <div className="prose">
            <Blocks blocks={t.solution} />
          </div>
          <p className="eyebrow">בדיקה עצמית</p>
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
        </div>
      </details>
    </section>
  )
}

function Done({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const nextId = nextLessonId(lesson.id)
  const next = nextId ? getLesson(nextId) : null
  const unit = getUnit(lesson.unitId)
  const unitEnd = isLastInUnit(lesson) && unit && unit.number > 0
  const q = p.quiz[lesson.id]
  const unitDone = unit ? unit.lessonIds.filter((id) => p.completed.includes(id)).length : 0

  return (
    <section className="done" aria-live="polite">
      <p className="done-mark" aria-hidden="true">
        ✓
      </p>
      <h1>{unitEnd ? `סיימת את יחידה ${unit!.number}` : 'השיעור הושלם'}</h1>
      <p className="lede">{lesson.title}</p>
      {q && (
        <p className="meta">
          ציון המבדק {q.last}/{q.total}
          {q.attempts > 1 ? ` · מיטבי ${q.best}/${q.total}` : ''}
        </p>
      )}
      {unitEnd && (
        <div className="card unit-summary">
          <p className="eyebrow">{unit!.title}</p>
          <p>
            {unitDone} מתוך {unit!.lessonIds.length} שיעורים ביחידה הושלמו.
          </p>
          <p>
            <strong>מה תרגלת ביחידה:</strong> <Inline text={unit!.finalTask} />
          </p>
        </div>
      )}
      <div className="done-actions">
        {next && (
          <button className="btn primary block" onClick={() => go(`lesson/${next.id}/0`)}>
            לשיעור {next.number}: {next.title}
          </button>
        )}
        <button className="btn block" onClick={() => go('syllabus')}>
          לסילבוס
        </button>
      </div>
    </section>
  )
}
