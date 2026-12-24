import { useEffect, useState } from 'react'
import { QuestionCard } from './Lesson'
import { CardFeedback } from './Feedback'
import { exams, isAnswered, lessons, type Lesson } from './content'
import {
  PASS,
  SITTING_LABEL,
  clock,
  deadline,
  examState,
  gradeExam,
  hasWriting,
  nextSitting,
  openSitting,
  ranOut,
  secondsLeft,
  writingMarks,
  type ClosedQuestion,
  type Exam,
  type ExamPart,
  type ExamQuestion,
  type SittingId,
  type WritingQuestion,
} from './exam-core.ts'
import { autoSendLog, logChoice } from './log'
import { choose, currentCourseId, startSitting, submitSitting, toggleCriterion, useProgress, type Progress } from './progress'
import { answersReachReview, feedbackFor, recordOpenAnswer, updateTicks, useReviewInbox } from './review-channel'
import { MAX_ANSWER, type ReviewInbox } from './review-channel-core.ts'
import { syncProgress } from './sync'
import { Blocks, Inline } from './Text'
import { QuizTable, logTableAnswer, tableMarks } from './TruthTable'
import { BackBar, go, href } from './ui'

const partsOf = (exam: Exam, id: SittingId) => exam.sittings.find((s) => s.id === id)!.parts
const covered = (exam: Exam) => lessons.filter((l) => l.number >= exam.from && l.number <= exam.to)
const closedMarks = (p: Progress, q: ClosedQuestion) => (q.type === 'choice' ? [p.choices[q.id] === q.answerId] : tableMarks(q, p.choices[q.id]))
const written = (p: Progress, inbox: ReviewInbox, q: WritingQuestion) =>
  writingMarks(q, p.choices[q.id], feedbackFor(inbox, currentCourseId() ?? '', q.id)?.met, p.criteria[q.id])
const isDone = (p: Progress, q: ExamQuestion) => (q.type === 'writing' ? !!p.choices[q.id]?.trim() : isAnswered(q, p.choices[q.id]))

/** The result of a sitting that was handed in. `final` is false while a written answer waits for the weekly review. */
function resultOf(exam: Exam, id: SittingId, p: Progress, inbox: ReviewInbox) {
  const parts = partsOf(exam, id)
  const r = gradeExam(parts, (q) => (q.type === 'writing' ? written(p, inbox, q).marks : closedMarks(p, q)))
  const final = parts.every((x) => x.questions.every((q) => q.type !== 'writing' || written(p, inbox, q).final))
  // Without writing, the score is the one that was given when the exam was handed in.
  return { ...r, final, score: hasWriting(parts) ? r.score : (examState(p.tools, exam.id)[id]?.score ?? r.score) }
}
/** "82", "82 (זמני)", or "45 מתוך 60 בשאלות הסגורות" while the writing was not checked at all. */
const scoreText = (r: ReturnType<typeof resultOf>) => (r.max < 100 ? `${r.score} מתוך ${r.max} בשאלות הסגורות` : `${r.score}${r.final ? '' : ' (זמני)'}`)

/** Mistakes so far in a lesson: practice questions not right the first time, and wrong answers in a submitted quiz. */
function mistakesIn(l: Lesson, p: Progress) {
  return l.questions.filter((q) => {
    if (l.mode !== 'check') return (p.tries[q.id]?.length ?? 0) > 0 && p.tries[q.id][0] !== q.answerId
    if (!p.submitted[l.id]) return false
    return q.type === 'choice' ? p.choices[q.id] !== q.answerId : tableMarks(q, p.choices[q.id]).includes(false)
  }).length
}

/** The points of one line to check in a part of written questions; undefined when it is not a whole number above one. */
function linePoints(part: ExamPart) {
  const each = part.points / part.questions.reduce((n, q) => n + (q.type === 'writing' ? q.criteria.length : 1), 0)
  return Number.isInteger(each) && each > 1 ? each : undefined
}

/** Hands the sitting in, once: saves the score of the closed questions, logs them, and sends what was written to the weekly review. */
function handIn(exam: Exam, id: SittingId, p: Progress, end: Date) {
  const parts = partsOf(exam, id)
  const closed = gradeExam(parts, (q) => (q.type === 'writing' ? null : closedMarks(p, q))).score
  if (!submitSitting(exam.id, id, end.toISOString(), closed)) return
  const course = currentCourseId()
  for (const q of parts.flatMap((x) => x.questions)) {
    if (q.type === 'writing') {
      const text = p.choices[q.id]?.trim()
      if (course && text) recordOpenAnswer({ course, source: 'exam', item: q.id, lesson: null, text })
    } else if (q.type === 'choice') logChoice(q, 'exam', p.choices[q.id] ?? '')
    else logTableAnswer(q, 'exam', p.choices[q.id])
  }
  void autoSendLog()
  void syncProgress()
}

/** #/<course>/exam/<id> (preparation) · /exam/<id>/<a|b>/<part> (the exam, and its results once handed in) */
export function ExamPage({ exam, sitting, part }: { exam: Exam; sitting?: string; part?: string }) {
  const p = useProgress()
  const state = examState(p.tools, exam.id)
  const id = sitting === 'a' || sitting === 'b' ? sitting : null
  const s = id && state[id]
  if (!id || !s) return <Preparation exam={exam} />
  if (s.end) return <Results key={id} exam={exam} id={id} />
  const parts = partsOf(exam, id)
  return <Sitting exam={exam} id={id} start={s.start} index={Math.min(Math.max(Number(part) || 0, 0), parts.length - 1)} />
}

function Preparation({ exam }: { exam: Exam }) {
  const p = useProgress()
  const inbox = useReviewInbox()
  const state = examState(p.tools, exam.id)
  const open = openSitting(state)
  const next = nextSitting(state)
  const list = covered(exam)
  const left = list.filter((l) => !p.completed.includes(l.id))
  const weak = list
    .map((l) => ({ l, n: mistakesIn(l, p) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.l.number - b.l.number)
    .slice(0, 5)
  const done = exam.sittings.filter((x) => state[x.id]?.end)
  const parts = partsOf(exam, next ?? open ?? 'a')
  const writing = hasWriting(parts)
  const typed = parts.some((x) => x.questions.some((q) => q.type === 'fillTable'))

  return (
    <main className="page exam">
      <BackBar title={exam.title} />
      <p className="lede">
        המבחן בודק את מה שלמדת בשיעורים {exam.from}-{exam.to}, בשאלות חדשות.
      </p>

      {done.map((x) => (
        <a key={x.id} className="card exam-done" href={href(`exam/${exam.id}/${x.id}`)}>
          <strong>
            {SITTING_LABEL[x.id]}: ציון {scoreText(resultOf(exam, x.id, p, inbox))}
          </strong>
          <span className="meta">לצפייה בתשובות ובהסברים</span>
        </a>
      ))}

      {open && (
        <>
          <button className="btn primary block" onClick={() => go(`exam/${exam.id}/${open}/0`)}>
            חזרה למבחן שהתחלת
          </button>
          <p className="meta">השעון ממשיך לרוץ.</p>
        </>
      )}

      {!open && next && (
        <>
          <section aria-labelledby="exam-what">
            <h2 id="exam-what">מה יש במבחן</h2>
            <ul className="exam-parts">
              {parts.map((x) => (
                <li key={x.title}>
                  <span>{x.title}</span>
                  <span className="meta">{x.points} נקודות</span>
                </li>
              ))}
            </ul>
            <ul className="exam-rules">
              <li>המבחן נמשך {exam.minutes} דקות. השעון ממשיך לרוץ גם אם יוצאים מהאפליקציה, ולכן כדאי להתחיל רק כשיש לך זמן פנוי.</li>
              <li>במהלך המבחן אפשר לעבור בין החלקים ולשנות תשובות. ההסברים מוצגים רק אחרי ההגשה.</li>
              <li>כשהזמן נגמר, המבחן מוגש אוטומטית, עם התשובות שכבר מילאת.</li>
              {typed && <li>שגיאת כתיב קטנה בדרך כלל לא נחשבת טעות.</li>}
              {writing ? (
                <>
                  <li>אחרי ההגשה מוצג מיד הציון של השאלות הסגורות.</li>
                  <li>
                    את שאלות הכתיבה תבדוק בעצמך מול תשובה לדוגמה, ותקבל ציון זמני.
                    {answersReachReview() ? ' הציון הסופי נקבע אחרי שהסקירה השבועית קוראת את מה שכתבת.' : ''}
                  </li>
                  <li>ציון עובר הוא {PASS}.</li>
                </>
              ) : (
                <li>הציון מוצג מיד, וציון עובר הוא {PASS}.</li>
              )}
              <li>אם יהיו לך טעויות, תקבל רשימה של שיעורים שכדאי לחזור אליהם. אפשר להמשיך ללמוד בכל מקרה.</li>
              <li>{next === 'a' ? 'אחרי מועד א׳ אפשר לגשת גם למועד ב׳, עם שאלות אחרות.' : 'זה המועד האחרון של המבחן.'}</li>
            </ul>
          </section>

          <section aria-labelledby="exam-prep">
            <h2 id="exam-prep">איך להתכונן</h2>
            <div className="prose">
              <Blocks blocks={exam.prep} />
            </div>
            {left.length > 0 && (
              <>
                <p>
                  {left.length === 1 ? 'נשאר לך לסיים שיעור אחד מתוך השיעורים שבמבחן' : `נשאר לך לסיים ${left.length} מתוך השיעורים שבמבחן`}
                  {left.length > 5 ? '. כדאי לסיים אותם לפני שניגשים.' : ':'}
                </p>
                {left.length <= 5 && <LessonLinks items={left.map((l) => ({ l }))} />}
              </>
            )}
            {weak.length > 0 && (
              <>
                <p>בשיעורים האלה היו לך טעויות בתרגול או במבדק, ולכן כדאי להתחיל בהם את החזרה:</p>
                <LessonLinks items={weak.map(({ l, n }) => ({ l, note: n === 1 ? 'טעות אחת' : `${n} טעויות` }))} />
              </>
            )}
          </section>

          {exam.samples.length > 0 && (
            <section aria-labelledby="exam-samples">
              <h2 id="exam-samples">שאלות לדוגמה</h2>
              <p className="meta">השאלות האלה לא מופיעות במבחן, והן לא נכנסות לציון.</p>
              {exam.samples.map((q, i) => (
                <Sample key={q.id} q={q} n={i + 1} total={exam.samples.length} />
              ))}
            </section>
          )}

          <button
            className="btn primary block"
            onClick={() => {
              startSitting(exam.id, next)
              go(`exam/${exam.id}/${next}/0`)
            }}
          >
            להתחיל את {SITTING_LABEL[next]}
          </button>
        </>
      )}
    </main>
  )
}

function LessonLinks({ items }: { items: { l: Lesson; note?: string }[] }) {
  return (
    <ul className="exam-lessons">
      {items.map(({ l, note }) => (
        <li key={l.id}>
          <a href={href(`lesson/${l.id}/0`)}>
            שיעור {l.number}: {l.title}
          </a>
          {note && <span className="meta">{note}</span>}
        </li>
      ))}
    </ul>
  )
}

function Sample({ q, n, total }: { q: ClosedQuestion; n: number; total: number }) {
  const p = useProgress()
  const [shown, setShown] = useState(false)
  return (
    <>
      <ExamCard q={q} n={n} total={total} reveal={shown} />
      {!shown && (
        <button className="btn block" disabled={!isAnswered(q, p.choices[q.id])} onClick={() => setShown(true)}>
          בדיקת התשובה
        </button>
      )}
    </>
  )
}

function ExamCard({ q, n, total, reveal, each }: { q: ExamQuestion; n: number; total: number; reveal: boolean; each?: number }) {
  if (q.type === 'writing') return reveal ? <WrittenAnswer q={q} n={n} each={each} /> : <WritingCard q={q} n={n} />
  if (q.type === 'choice') return <QuestionCard q={q} n={n} total={total} mode={reveal ? 'reveal' : 'exam'} />
  return (
    <div className="card question tt-question">
      <p className="q-num">שאלה {n}</p>
      <QuizTable q={q} reveal={reveal} />
    </div>
  )
}

function WritingCard({ q, n }: { q: WritingQuestion; n: number }) {
  const p = useProgress()
  return (
    <div className="card question">
      <p className="q-num">שאלה {n}</p>
      <div className="prose">
        <Blocks blocks={q.prompt} />
      </div>
      <textarea
        className="writing"
        dir="auto"
        rows={9}
        maxLength={MAX_ANSWER}
        aria-label={`התשובה שלך לשאלה ${n}`}
        value={p.choices[q.id] ?? ''}
        onChange={(e) => choose(q.id, e.target.value)}
      />
    </div>
  )
}

/** A written answer after the exam: what was written, a model answer, and the lines to look for in it. */
function WrittenAnswer({ q, n, each }: { q: WritingQuestion; n: number; each?: number }) {
  const p = useProgress()
  const inbox = useReviewInbox()
  const course = currentCourseId() ?? ''
  const text = p.choices[q.id]?.trim()
  const { marks, final } = written(p, inbox, q)
  const tick = (i: number) => {
    const next = q.criteria.map((_, k) => (k === i ? !marks?.[k] : !!marks?.[k]))
    toggleCriterion(q.id, i, q.criteria.length)
    updateTicks(course, q.id, next.flatMap((on, k) => (on ? [k] : [])))
  }
  return (
    <div className="card question">
      <p className="q-num">שאלה {n}</p>
      <div className="prose">
        <Blocks blocks={q.prompt} />
      </div>
      <p className="eyebrow">מה שכתבת</p>
      <p className="note-text">{text || 'לא כתבת תשובה לשאלה הזאת.'}</p>
      <p className="eyebrow">תשובה לדוגמה</p>
      <div className="prose">
        <Blocks blocks={q.solution} />
      </div>
      {text && (
        <>
          <p className="eyebrow">{final ? 'מה הסקירה מצאה בתשובה שלך' : 'בדיקה עצמית'}</p>
          {!final && (
            <p className="meta">
              סמן שורה רק אם כל מה שכתוב בה נכון לגבי התשובה שלך. גם ניסוח שונה מזה שבתשובה לדוגמה נחשב, אם הרעיון זהה.
              {each ? ` כל שורה שווה ${each} נקודות.` : ''}
            </p>
          )}
          <ul className="criteria">
            {q.criteria.map((c, i) => (
              <li key={i}>
                <label>
                  <input type="checkbox" checked={!!marks?.[i]} disabled={final} onChange={() => tick(i)} />
                  <span>
                    <Inline text={c} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <CardFeedback course={course} item={q.id} />
        </>
      )}
    </div>
  )
}

function Sitting({ exam, id, start, index }: { exam: Exam; id: SittingId; start: string; index: number }) {
  const p = useProgress()
  const parts = partsOf(exam, id)
  const part = parts[index]
  const [now, setNow] = useState(() => Date.now())
  const [asking, setAsking] = useState(false)
  const left = secondsLeft(start, exam.minutes, now)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const t = setInterval(tick, 1000)
    // A phone stops timers in the background: the clock is right again as soon as the app is back.
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  useEffect(() => {
    if (left === 0) handIn(exam, id, p, new Date(deadline(start, exam.minutes)))
  }, [left, exam, id, p, start])
  useEffect(() => {
    scrollTo(0, 0)
    setAsking(false)
  }, [index])

  const open = (x: ExamPart) => x.questions.filter((q) => !isDone(p, q)).length
  const missing = parts.reduce((n, x) => n + open(x), 0)
  const before = parts.slice(0, index).reduce((n, x) => n + x.questions.length, 0)
  const total = parts.reduce((n, x) => n + x.questions.length, 0)
  const to = (i: number) => go(`exam/${exam.id}/${id}/${i}`)

  return (
    <main className="page exam">
      <header className="exam-bar">
        <span>
          {exam.title} · {SITTING_LABEL[id]}
        </span>
        <span className={`exam-clock${left <= 300 ? ' low' : ''}`} role="timer" aria-label={left <= 60 ? 'נשארה דקה אחת' : `נשארו ${Math.ceil(left / 60)} דקות`}>
          {clock(left)}
        </span>
        {/* Said once at five minutes and once at one, and not every second. */}
        <span className="sr-only" aria-live="polite">
          {left <= 60 ? 'נשארה דקה אחת' : left <= 300 ? 'נשארו חמש דקות' : ''}
        </span>
      </header>

      <nav className="segmented exam-tabs" aria-label="חלקי המבחן">
        {parts.map((x, i) => (
          <button key={x.title} aria-pressed={i === index} onClick={() => to(i)}>
            חלק {i + 1}
            {open(x) === 0 ? ' ✓' : ''}
          </button>
        ))}
      </nav>

      <h1 className="step-title">{part.title}</h1>
      <p className="meta">{part.points} נקודות</p>
      <div className="prose">
        <Blocks blocks={part.intro} />
      </div>
      {part.questions.map((q, i) => (
        <ExamCard key={q.id} q={q} n={before + i + 1} total={total} reveal={false} />
      ))}

      {index < parts.length - 1 ? (
        <button className="btn primary block" onClick={() => to(index + 1)}>
          לחלק הבא
        </button>
      ) : asking && missing > 0 ? (
        <div className="card exam-ask" role="alert">
          <p>
            {missing === 1 ? 'שאלה אחת לא נענתה עד הסוף.' : `${missing} שאלות לא נענו עד הסוף.`} תשובה שחסרה נחשבת טעות. להגיש בכל זאת?
          </p>
          <button className="btn primary block" onClick={() => handIn(exam, id, p, new Date())}>
            כן, להגיש
          </button>
          <button className="btn block" onClick={() => {
              setAsking(false)
              scrollTo(0, 0)
              to(parts.findIndex((x) => open(x) > 0))
            }}>
            לחזור לשאלות
          </button>
        </div>
      ) : (
        <button className="btn primary block" onClick={() => (missing ? setAsking(true) : handIn(exam, id, p, new Date()))}>
          הגשת המבחן
        </button>
      )}
    </main>
  )
}

function Results({ exam, id }: { exam: Exam; id: SittingId }) {
  const p = useProgress()
  const inbox = useReviewInbox()
  const state = examState(p.tools, exam.id)
  const parts = partsOf(exam, id)
  const result = resultOf(exam, id, p, inbox)
  const { score, max, final } = result
  const waiting = max < 100
  const passed = score >= PASS
  const again = nextSitting(state)
  const review = result.lessons.flatMap(({ number, missed }) => {
    const l = lessons.find((x) => x.number === number)
    return l ? [{ l, note: missed === 1 ? 'טעות אחת' : `${missed} טעויות` }] : []
  })
  useEffect(() => {
    scrollTo(0, 0)
  }, [])
  const all = parts.flatMap((x) => x.questions)

  return (
    <main className="page exam">
      <BackBar title={`${exam.title} · ${SITTING_LABEL[id]}`} />
      <div className={`card score ${passed ? 'good' : waiting ? '' : 'warn'}`} role="status">
        {ranOut(state[id]!, exam.minutes) && <p>הזמן נגמר, והמבחן הוגש עם התשובות שכבר מילאת.</p>}
        {hasWriting(parts) && <p>{waiting ? 'השאלות הסגורות' : final ? 'הציון הסופי' : 'ציון זמני'}</p>}
        <p className="score-num">{waiting ? `${score} מתוך ${max}` : score}</p>
        {waiting ? (
          <p>כדי לקבל ציון זמני למבחן כולו, בדוק בהמשך העמוד את מה שכתבת מול התשובה לדוגמה.</p>
        ) : (
          !final && answersReachReview() && <p>הציון הסופי ייקבע אחרי שהסקירה השבועית תקרא את מה שכתבת.</p>
        )}
        <p hidden={waiting}>{passed ? 'עברת את המבחן.' : `הציון נמוך מ-${PASS}. כדאי לחזור לשיעורים שברשימה${again ? ', ואחרי כמה ימים לגשת למועד ב׳' : ''}. אפשר להמשיך ללמוד בכל מקרה.`}</p>
      </div>
      <ul className="exam-parts">
        {result.parts.map((x, i) => (
          <li key={x.title}>
            <span>{x.title}</span>
            <span className="meta">
              {x.right === null
                ? 'עוד לא נבדק'
                : parts[i].questions[0].type === 'writing'
                  ? `${Math.round((x.points * x.right) / x.total)} מתוך ${x.points} נקודות`
                  : `תשובות נכונות: ${x.right} מתוך ${x.total}`}
            </span>
          </li>
        ))}
      </ul>
      {review.length > 0 && (
        <section aria-labelledby="exam-review">
          <h2 id="exam-review">שיעורים שכדאי לחזור אליהם</h2>
          <LessonLinks items={review} />
        </section>
      )}
      {again && (
        <a className="btn block" href={href(`exam/${exam.id}`)}>
          {passed ? 'מועד ב׳, כתרגול נוסף' : 'הכנה למועד ב׳'}
        </a>
      )}
      <h2>התשובות וההסברים</h2>
      {parts.map((part) => (
        <section key={part.title} aria-label={part.title}>
          <h3>{part.title}</h3>
          {/* The case the questions are about, when the part has one. */}
          {part.intro.some((b) => b.t === 'quote') && (
            <div className="prose">
              <Blocks blocks={part.intro} />
            </div>
          )}
          {part.questions.map((q) => (
            <ExamCard key={q.id} q={q} n={all.indexOf(q) + 1} total={all.length} reveal each={linePoints(part)} />
          ))}
        </section>
      ))}
    </main>
  )
}

/** The exam's row in the lesson list, after the last unit it covers. */
export function ExamRow({ exam }: { exam: Exam }) {
  const p = useProgress()
  const inbox = useReviewInbox()
  const s = examState(p.tools, exam.id)
  // The best sitting: a whole score before one whose writing was not checked yet.
  const best = (['a', 'b'] as const)
    .filter((id) => s[id]?.end)
    .map((id) => resultOf(exam, id, p, inbox))
    .sort((x, y) => y.max - x.max || y.score - x.score)[0]
  return (
    <a className="exam-row" href={href(`exam/${exam.id}`)}>
      <span className="row-title">{exam.title}</span>
      <span className="meta">
        {openSitting(s) ? 'בתהליך' : best ? `ציון ${scoreText(best)}` : `שיעורים ${exam.from}-${exam.to}, ${exam.minutes} דקות`}
      </span>
    </a>
  )
}

/** The exams of the course, on its home screen. */
export const ExamTiles = () =>
  exams.length === 0 ? null : (
    <section className="exam-tiles" aria-label="מבחנים">
      <h2>מבחנים</h2>
      {exams.map((e) => (
        <ExamRow key={e.id} exam={e} />
      ))}
    </section>
  )
