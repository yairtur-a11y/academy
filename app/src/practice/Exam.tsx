import { useEffect, useState } from 'react'
import { QuestionCard } from '../lesson/LessonQuestions'
import { CardFeedback } from '../teacher/Feedback'
import { courseMeta, courseQuestions, findQuestion, getLesson, isAnswered, lessons, units, type Lesson } from '../content'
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
import { practiceRound, practisedIdeas, weakIdeas, type Outcome } from './exam-practice.ts'
import { autoSendLog, lastAnswered, logChoice } from '../storage/log'
import { choose, currentCourseId, practiseIdea, startSitting, submitSitting, toggleCriterion, useProgress, type Progress } from '../storage/progress'
import { answersReachReview, feedbackFor, recordOpenAnswer, updateTicks, useReviewInbox } from '../teacher/review-channel'
import { MAX_ANSWER, type ReviewInbox } from '../teacher/review-channel-core.ts'
import { syncProgress } from '../storage/sync'
import { Blocks, Inline } from '../ui/Text'
import { QuestionFold, type FoldState } from '../lesson/QuestionFold'
import { LoneQuestion } from './Review'
import { QuizTable, logTableAnswer } from '../lesson/TruthTable'
import { tableMarks, tableOutcomes } from '../lesson/table-marks.ts'
import { Icon, RowFold, RowLink, Rows } from '../ui/Rows'
import { BackBar, go, goApp, href, useAnswering } from '../ui/ui'

const partsOf = (exam: Exam, id: SittingId) => exam.sittings.find((s) => s.id === id)!.parts
const covered = (exam: Exam) => lessons.filter((l) => l.number >= exam.from && l.number <= exam.to)
const closedMarks = (p: Progress, q: ClosedQuestion) => (q.type === 'choice' ? [p.choices[q.id] === q.answerId] : tableMarks(q, p.choices[q.id]))
const foldState = (p: Progress, q: ExamQuestion): FoldState => {
  if (q.type === 'writing') return 'open'
  const marks = closedMarks(p, q)
  return !marks.includes(false) ? 'right' : marks.includes(true) ? 'part' : 'wrong'
}
const written = (p: Progress, inbox: ReviewInbox, q: WritingQuestion) =>
  writingMarks(q, p.choices[q.id], feedbackFor(inbox, currentCourseId() ?? '', q.id)?.met, p.criteria[q.id])
const isDone = (p: Progress, q: ExamQuestion) => (q.type === 'writing' ? !!p.choices[q.id]?.trim() : isAnswered(q, p.choices[q.id]))

const outcomesOf = (p: Progress, q: ExamQuestion): Outcome[] | null =>
  q.type === 'writing'
    ? null
    : q.type === 'choice'
      ? [p.choices[q.id] === q.answerId ? 'right' : p.choices[q.id] ? 'wrong' : 'empty']
      : tableOutcomes(q, p.choices[q.id])
/** The next practice round after a sitting: empty when there is nothing left to practise. */
const roundOf = (exam: Exam, id: SittingId, p: Progress) => {
  const seen = lastAnswered()
  return practiceRound(
    weakIdeas(partsOf(exam, id), (q) => outcomesOf(p, q)),
    practisedIdeas(p.tools, exam.id, id),
    courseQuestions(),
    p,
    (x) => seen.get(x) ?? '',
  )
}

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

/** #/<course>/exam/<id> (preparation) · /exam/<id>/<a|b>/<part> (the exam, and its results once handed in) · /exam/<id>/<a|b>/practice */
export function ExamPage({ exam, sitting, part }: { exam: Exam; sitting?: string; part?: string }) {
  const p = useProgress()
  const state = examState(p.tools, exam.id)
  const id = sitting === 'a' || sitting === 'b' ? sitting : null
  const s = id && state[id]
  if (!id || !s) return <Preparation exam={exam} />
  if (s.end && part === 'practice') return <Practice key={`${id}-practice`} exam={exam} id={id} />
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
      <p className="meta exam-about">
        {courseMeta.title} · שיעורים {exam.from}-{exam.to}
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
          <ul className="exam-facts">
            <Fact n={exam.minutes} name="דקות" />
            <Fact n={parts.length} name={parts.length === 1 ? 'חלק' : 'חלקים'} />
            <Fact n={PASS} name="ציון עובר" />
          </ul>
          <section className="card" aria-labelledby="exam-before">
            <h2 id="exam-before">לפני שמתחילים</h2>
            <ul className="exam-rules">
              <li>השעון ממשיך לרוץ גם אם יוצאים מהאפליקציה.</li>
              <li>אפשר לעבור בין החלקים ולשנות תשובות עד ההגשה.</li>
              <li>כשהזמן נגמר, המבחן מוגש לבד.</li>
              {next === 'b' && <li>זה המועד האחרון של המבחן.</li>}
              {left.length > 5 && <li>נשאר לך לסיים {left.length} מתוך השיעורים שבמבחן. כדאי לסיים אותם קודם.</li>}
            </ul>
            <button
              className="btn primary block"
              onClick={() => {
                startSitting(exam.id, next)
                go(`exam/${exam.id}/${next}/0`)
              }}
            >
              להתחיל את {SITTING_LABEL[next]}
            </button>
          </section>

          <h2 className="group-h">להתכונן</h2>
          <div className="map-unit">
            <Rows>
              {left.length > 0 && left.length <= 5 && (
                <LessonsRow mark={left.length} one="נשאר לסיים את" many={`נשאר לסיים ${left.length} שיעורים`} items={left.map((l) => ({ l }))} />
              )}
              {weak.length > 0 && (
                <LessonsRow
                  mark={weak.length}
                  one="כדאי לחזור על"
                  many={`כדאי לחזור על ${weak.length} שיעורים`}
                  items={weak.map(({ l, n }) => ({ l, note: n === 1 ? 'טעות אחת' : `${n} טעויות` }))}
                />
              )}
              <RowFold icon="lines" title="נושאי המבחן">
                <div className="prose">
                  <Blocks blocks={exam.prep} />
                </div>
              </RowFold>
              {exam.samples.length > 0 && (
                <RowFold icon="question" title="שאלות לדוגמה" sub={exam.samples.length === 1 ? 'שאלה אחת' : `${exam.samples.length} שאלות`}>
                  <p className="meta">השאלות האלה לא מופיעות במבחן, והן לא נכנסות לציון.</p>
                  {exam.samples.map((q, i) => (
                    <Sample key={q.id} q={q} n={i + 1} total={exam.samples.length} />
                  ))}
                </RowFold>
              )}
              <RowFold icon="exam" title="חלקי המבחן והניקוד">
                <ul className="exam-parts">
                  {parts.map((x) => (
                    <li key={x.title}>
                      <span>{x.title}</span>
                      <span className="meta">{x.points} נקודות</span>
                    </li>
                  ))}
                </ul>
                <ul className="exam-rules">
                  {typed && <li>שגיאת כתיב קטנה בדרך כלל לא נחשבת טעות.</li>}
                  {writing ? (
                    <>
                      <li>אחרי ההגשה מוצג מיד הציון של השאלות הסגורות.</li>
                      <li>
                        את שאלות הכתיבה תבדוק בעצמך מול תשובה לדוגמה, ותקבל ציון זמני.
                        {answersReachReview() ? ' הציון הסופי נקבע אחרי בדיקה של מה שכתבת.' : ''}
                      </li>
                    </>
                  ) : (
                    <li>הציון וההסברים מוצגים מיד אחרי ההגשה.</li>
                  )}
                  {next === 'a' && <li>אחרי מועד א׳ אפשר לגשת גם למועד ב׳, עם שאלות אחרות.</li>}
                </ul>
              </RowFold>
            </Rows>
          </div>
        </>
      )}
    </main>
  )
}

const Fact = ({ n, name }: { n: number; name: string }) => (
  <li className="card">
    <strong>{n}</strong>
    <span className="meta">{name}</span>
  </li>
)

/** One lesson: a row that opens it. More than one: a row that opens their list. */
function LessonsRow({ mark, one, many, items }: { mark: number; one: string; many: string; items: { l: Lesson; note?: string }[] }) {
  const [first] = items
  if (items.length === 1) return <RowLink to={href(`lesson/${first.l.id}/0`)} mark={mark} title={`${one} שיעור ${first.l.number}`} sub={first.note ?? first.l.title} />
  return (
    <RowFold mark={mark} title={many}>
      <LessonLinks items={items} />
    </RowFold>
  )
}

function LessonLinks({ items }: { items: { l: Lesson; note?: string }[] }) {
  return (
    <ul className="row-list">
      {items.map(({ l, note }) => (
        <li key={l.id}>
          <a href={href(`lesson/${l.id}/0`)}>
            <span className="row-title">
              שיעור {l.number}: {l.title}
            </span>
            {note && <span className="meta">{note}</span>}
          </a>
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
  useAnswering()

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
          !final && answersReachReview() && <p>הציון הסופי ייקבע אחרי בדיקה של מה שכתבת.</p>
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
      <PracticeOffer exam={exam} id={id} />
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
      <p className="meta">לחיצה על שאלה פותחת את התשובה המלאה.</p>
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
            <QuestionFold key={q.id} n={all.indexOf(q) + 1} prompt={q.prompt} state={foldState(p, q)}>
              <ExamCard q={q} n={all.indexOf(q) + 1} total={all.length} reveal each={linePoints(part)} />
            </QuestionFold>
          ))}
        </section>
      ))}
      <button className="btn block" onClick={() => goApp('')}>
        לבית
      </button>
    </main>
  )
}

/** In the results: one tap opens a short round on the mistakes. Without the tap nothing is added to the learner's day. */
function PracticeOffer({ exam, id }: { exam: Exam; id: SittingId }) {
  const p = useProgress()
  const round = roundOf(exam, id, p)
  const before = practisedIdeas(p.tools, exam.id, id).length > 0
  if (!round.length && !before) return null
  const wrong = round.some((x) => x.wrong)
  const empty = round.some((x) => !x.wrong)
  const about = wrong && empty ? 'על מה שטעית בו ועל שאלות שלא ענית עליהן' : wrong ? 'על מה שטעית בו' : 'על שאלות שלא ענית עליהן'
  return (
    <section aria-labelledby="exam-practice">
      <h2 id="exam-practice">תרגול קצר</h2>
      {round.length > 0 ? (
        <>
          <p>
            {['', 'שאלה אחת', 'שתי שאלות', 'שלוש שאלות'][round.length]} {about}. השאלות לא לקוחות מהמבחן, והן לא משנות את הציון.
          </p>
          <button className="btn primary block" onClick={() => go(`exam/${exam.id}/${id}/practice`)}>
            {before ? 'לתרגול נוסף' : 'לתרגול'}
          </button>
        </>
      ) : (
        <p>סיימת את התרגול שאחרי המבחן. מה שתרגלת יופיע שוב בתרגול היומי.</p>
      )}
    </section>
  )
}

/** The round itself. Apart from the spaced review: it is logged as practice, and each idea returns to review tomorrow. */
function Practice({ exam, id }: { exam: Exam; id: SittingId }) {
  const p = useProgress()
  // Fixed when the round starts: every answer takes its idea off the list of what is left.
  const [round] = useState(() => roundOf(exam, id, p))
  const [i, setI] = useState(0)
  /** The furthest question reached: the learner may go back to the ones before it. */
  const [last, setLast] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const back = `exam/${exam.id}/${id}`
  const finished = i >= round.length
  useAnswering(!finished)
  useEffect(() => {
    scrollTo(0, 0)
  }, [i])
  useEffect(() => {
    if (!finished || !round.length) return
    void autoSendLog()
    void syncProgress()
  }, [finished, round])

  if (finished) {
    const right = results.filter(Boolean).length
    const missed = [...new Map(round.flatMap((x, k) => (results[k] ? [] : [findQuestion(x.show)!.lesson])).map((l) => [l.id, l])).values()]
    return (
      <main className="page exam">
        <BackBar title="תרגול אחרי המבחן" />
        {round.length === 0 ? (
          <p className="lede">אין כרגע שאלות לתרגול אחרי המבחן הזה.</p>
        ) : (
          <>
            <h1>סיימת את התרגול</h1>
            <p className="lede">{right === round.length ? 'כל התשובות נכונות.' : `תשובות נכונות: ${right} מתוך ${round.length}.`}</p>
            <p>מחר יופיעו בתרגול היומי שאלות על אותם נושאים, גם אם ענית נכון. כך אפשר לבדוק אם אתה זוכר אותם גם אחרי זמן.</p>
            {missed.length > 0 && (
              <>
                <p>{missed.length === 1 ? 'כדאי לחזור לשיעור הזה:' : 'כדאי לחזור לשיעורים האלה:'}</p>
                <LessonLinks items={missed.map((l) => ({ l }))} />
              </>
            )}
          </>
        )}
        <div className="done-actions">
          <button className="btn primary block" onClick={() => go(back)}>
            לתוצאות המבחן
          </button>
          <button className="btn block" onClick={() => goApp('')}>
            לבית
          </button>
        </div>
      </main>
    )
  }

  const show = (to: number) => {
    setI(to)
    setLast(Math.max(last, to))
  }
  return (
    <div className="lesson-shell">
      <BackBar title="תרגול אחרי המבחן" />
      <main className="page lesson">
        <div className="q-progress">
          <p className="eyebrow">
            שאלה {i + 1} מתוך {round.length} · שיעור {findQuestion(round[i].show)!.lesson.number}
          </p>
        </div>
        {/* The questions already seen stay drawn, out of sight, so going back finds the answer and its explanation. */}
        {round.slice(0, last + 1).map((item, k) => (
          <div key={item.show} hidden={k !== i}>
            <LoneQuestion
              located={findQuestion(item.show)!}
              kind="exam-practice"
              onAnswer={(ok) => {
                if (results.length > k) return
                setResults((r) => (r.length > k ? r : [...r, ok]))
                const ids = [...courseQuestions()].filter((x) => x.question.skill === item.idea).map((x) => x.question.id)
                practiseIdea(exam.id, id, item.idea, ids, item.show)
              }}
            />
          </div>
        ))}
      </main>
      <footer className="step-nav at-questions">
        <button className="btn" disabled={i === 0} onClick={() => show(i - 1)}>
          <span aria-hidden="true">→</span> הקודם
        </button>
        <button className="btn" onClick={() => go(back)}>
          לתוצאות
        </button>
        <button className="btn primary" disabled={results.length <= i} onClick={() => show(i + 1)}>
          {i + 1 < round.length ? 'הבא' : 'סיום'} <span aria-hidden="true">←</span>
        </button>
      </footer>
    </div>
  )
}

/** Where the exam stands: open now, or its best score. */
function useExamStatus(exam: Exam) {
  const p = useProgress()
  const inbox = useReviewInbox()
  const s = examState(p.tools, exam.id)
  // The best sitting: a whole score before one whose writing was not checked yet.
  const best = (['a', 'b'] as const)
    .filter((id) => s[id]?.end)
    .map((id) => resultOf(exam, id, p, inbox))
    .sort((x, y) => y.max - x.max || y.score - x.score)[0]
  return { open: !!openSitting(s), score: best && `ציון ${scoreText(best)}` }
}

/** What the unit's card on the course map says about its exam, also when the card is closed. */
export function ExamNote({ exam }: { exam: Exam }) {
  const { open, score } = useExamStatus(exam)
  return <> · <span className="map-exam">{exam.title}{open ? ' (בתהליך)' : score ? ` (${score})` : ''}</span></>
}

/** The exam on the course map: the last row in the card of the last unit it covers. */
export function ExamLine({ exam }: { exam: Exam }) {
  const { open, score } = useExamStatus(exam)
  const covered = units.filter((u) => u.number > 0 && u.lessonIds.some((id) => {
    const n = getLesson(id)!.number
    return n >= exam.from && n <= exam.to
  }))
  const [first, last] = [covered[0].number, covered[covered.length - 1].number]
  return (
    <a className="map-lesson" href={href(`exam/${exam.id}`)}>
      <span className="map-num map-icon">
        <Icon name="exam" />
      </span>
      <span className="map-text">
        {exam.title}
        <span className="meta">
          {first === last ? `על יחידה ${first}` : `על יחידות ${first}-${last}`} · {score ?? `${exam.minutes} דקות`}
        </span>
      </span>
      <span className="map-go">{open ? 'להמשיך' : score ? 'לתוצאות' : 'להתחיל'}</span>
    </a>
  )
}
