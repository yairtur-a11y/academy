import { useEffect, useState } from 'react'
import { QuestionCard } from './Lesson'
import { exams, isAnswered, lessons, type Lesson } from './content'
import {
  PASS,
  SITTING_LABEL,
  clock,
  deadline,
  examState,
  gradeExam,
  nextSitting,
  openSitting,
  ranOut,
  secondsLeft,
  type Exam,
  type ExamPart,
  type ExamQuestion,
  type SittingId,
} from './exam-core.ts'
import { autoSendLog, logChoice } from './log'
import { startSitting, submitSitting, useProgress, type Progress } from './progress'
import { syncProgress } from './sync'
import { Blocks } from './Text'
import { QuizTable, logTableAnswer, tableMarks } from './TruthTable'
import { BackBar, go, href } from './ui'

const partsOf = (exam: Exam, id: SittingId) => exam.sittings.find((s) => s.id === id)!.parts
const covered = (exam: Exam) => lessons.filter((l) => l.number >= exam.from && l.number <= exam.to)
const marksOf = (p: Pick<Progress, 'choices'>) => (q: ExamQuestion) =>
  q.type === 'choice' ? [p.choices[q.id] === q.answerId] : tableMarks(q, p.choices[q.id])

/** Mistakes so far in a lesson: practice questions not right the first time, and wrong answers in a submitted quiz. */
function mistakesIn(l: Lesson, p: Progress) {
  return l.questions.filter((q) => {
    if (l.mode !== 'check') return (p.tries[q.id]?.length ?? 0) > 0 && p.tries[q.id][0] !== q.answerId
    if (!p.submitted[l.id]) return false
    return q.type === 'choice' ? p.choices[q.id] !== q.answerId : tableMarks(q, p.choices[q.id]).includes(false)
  }).length
}

/** Hands the sitting in, once: saves the score, and logs the answers for the weekly review. */
function handIn(exam: Exam, id: SittingId, p: Progress, end: Date) {
  const parts = partsOf(exam, id)
  if (!submitSitting(exam.id, id, end.toISOString(), gradeExam(parts, marksOf(p)).score)) return
  for (const q of parts.flatMap((x) => x.questions)) {
    if (q.type === 'choice') logChoice(q, 'exam', p.choices[q.id] ?? '')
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

  return (
    <main className="page exam">
      <BackBar title={exam.title} />
      <p className="lede">
        המבחן בודק את מה שלמדת בשיעורים {exam.from}-{exam.to}, במשפטים חדשים.
      </p>

      {done.map((x) => (
        <a key={x.id} className="card exam-done" href={href(`exam/${exam.id}/${x.id}`)}>
          <strong>
            {SITTING_LABEL[x.id]}: ציון {state[x.id]!.score}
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
              <li>שגיאת כתיב קטנה בדרך כלל לא נחשבת טעות.</li>
              <li>
                הציון מוצג מיד, וציון עובר הוא {PASS}. אם יהיו לך טעויות, תקבל רשימה של שיעורים שכדאי לחזור אליהם.{' '}
                {next === 'a' ? 'אחרי מועד א׳ אפשר לגשת גם למועד ב׳, עם שאלות אחרות.' : 'זה המועד האחרון של המבחן.'} אפשר להמשיך ללמוד בכל מקרה.
              </li>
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

function Sample({ q, n, total }: { q: ExamQuestion; n: number; total: number }) {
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

function ExamCard({ q, n, total, reveal }: { q: ExamQuestion; n: number; total: number; reveal: boolean }) {
  if (q.type === 'choice') return <QuestionCard q={q} n={n} total={total} mode={reveal ? 'reveal' : 'exam'} />
  return (
    <div className="card question tt-question">
      <p className="q-num">שאלה {n}</p>
      <QuizTable q={q} reveal={reveal} />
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

  const open = (x: ExamPart) => x.questions.filter((q) => !isAnswered(q, p.choices[q.id])).length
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
  const state = examState(p.tools, exam.id)
  const parts = partsOf(exam, id)
  const result = gradeExam(parts, marksOf(p))
  const score = state[id]!.score ?? result.score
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
      <div className={`card score ${passed ? 'good' : 'warn'}`} role="status">
        {ranOut(state[id]!, exam.minutes) && <p>הזמן נגמר, והמבחן הוגש עם התשובות שכבר מילאת.</p>}
        <p className="score-num">{score}</p>
        <p>{passed ? 'עברת את המבחן.' : `הציון נמוך מ-${PASS}. כדאי לחזור לשיעורים שברשימה${again ? ', ואחרי כמה ימים לגשת למועד ב׳' : ''}. אפשר להמשיך ללמוד בכל מקרה.`}</p>
      </div>
      <ul className="exam-parts">
        {result.parts.map((x) => (
          <li key={x.title}>
            <span>{x.title}</span>
            <span className="meta">
              תשובות נכונות: {x.right} מתוך {x.total}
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
          {part.questions.map((q) => (
            <ExamCard key={q.id} q={q} n={all.indexOf(q) + 1} total={all.length} reveal />
          ))}
        </section>
      ))}
    </main>
  )
}

/** The exam's row in the lesson list, after the last unit it covers. */
export function ExamRow({ exam }: { exam: Exam }) {
  const p = useProgress()
  const s = examState(p.tools, exam.id)
  const scores = [s.a, s.b].flatMap((x) => (x?.end ? [x.score ?? 0] : []))
  return (
    <a className="exam-row" href={href(`exam/${exam.id}`)}>
      <span className="row-title">{exam.title}</span>
      <span className="meta">
        {openSitting(s) ? 'בתהליך' : scores.length ? `ציון ${Math.max(...scores)}` : `שיעורים ${exam.from}-${exam.to}, ${exam.minutes} דקות`}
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
