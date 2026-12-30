// The reinforcement lesson after a unit (reinforce-core.ts). For each idea the learner should strengthen: the mistake,
// the section of the lesson that teaches it, and two other questions. The app puts it together from the marks in the lessons, so it
// exists only in courses that were marked. It is an offer: nothing waits for it, and it is not one of the course's lessons.
import { useState } from 'react'
import { courseMeta, courseQuestions, findQuestion, getLesson, lessons, reinforce, units, type Question, type Unit } from '../content'
import { FeedbackItem } from '../teacher/Feedback'
import { lastAnswered } from '../storage/log'
import { currentCourseId, reinforceSkill, skipSkill, today, useProgress, type Progress } from '../storage/progress'
import { attemptsIn, EXAMPLE, recordsOf, ROUND_SKILLS, roundQuestions, SECTIONS_SHOWN, sectionsFor, unitOver, weakSkills, withoutExercises, type Mistake, type ReinforceSkill, type TeachingSection, type WeakSkill } from './reinforce-core.ts'
import { answersWaiting, useReviewInbox } from '../teacher/review-channel'
import type { ReviewInbox } from '../teacher/review-channel-core.ts'
import { questionCode, reviewContext } from './review-select.ts'
import { tableMarks } from '../lesson/table-marks.ts'
import { Blocks, Inline, ltr, OptionWhy, Principle } from '../ui/Text'
import { askedIn } from '../lesson/QuestionFold'
import { LoneQuestion } from './Review'
import { Round, useRound } from './Round'
import { QuizTable } from '../lesson/TruthTable'
import { BackBar, go, goApp } from '../ui/ui'

const isRight = (q: Question, choice: string | undefined) =>
  q.type === 'choice' ? choice === q.answerId : !tableMarks(q, choice).includes(false)

const localDay = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const planOf = (unit: Unit) => reinforce.find((r) => r.unit === unit.id)

type Item = { weak: WeakSkill; plan: ReinforceSkill; questions: string[] }

/** What the lesson of this unit holds now; null when none was prepared, or the unit is not over. */
function reinforcementOf(unit: Unit, p: Progress, inbox: ReviewInbox) {
  const plan = planOf(unit)
  if (!plan || !unitOver(unit, lessons, p)) return null
  const course = currentCourseId() ?? ''
  const feedback = Object.values(inbox.feedback).filter((f) => f.course === course)
  const seen = lastAnswered()
  const items: Item[] = weakSkills(plan, unit, lessons, p, feedback, isRight, { today: today(), day: localDay })
    .map((weak) => ({
      weak,
      plan: plan.skills.find((s) => s.label === weak.label)!,
      questions: roundQuestions(weak, courseQuestions(), p, (id) => seen.get(id) ?? ''),
    }))
    .filter((x) => x.questions.length > 0)
  return {
    now: items.filter((x) => !x.weak.later),
    later: items.filter((x) => x.weak.later),
    waiting: answersWaiting(inbox, course, unit.lessonIds),
    practised: Object.values(recordsOf(p.tools, unit.id)).some((r) => r.rounds > 0),
    inbox,
  }
}
const useReinforce = (unit: Unit) => reinforcementOf(unit, useProgress(), useReviewInbox())

const titleOf = (unit: Unit) => (unit.number === 0 ? 'שיעור חיזוק - מבוא' : `שיעור חיזוק - יחידה ${unit.number}`)
const topics = (n: number) => (n === 1 ? 'נושא אחד לחיזוק' : n === 2 ? 'שני נושאים לחיזוק' : `${n} נושאים לחיזוק`)
const waitingText = (n: number) =>
  n === 1 ? 'תשובה פתוחה אחת שלך עוד מחכה למשוב. אם המשוב יראה שיש עוד מה לחזק, הנושא יתווסף לכאן.' : `${n} תשובות פתוחות שלך עוד מחכות למשוב. אם המשוב יראה שיש עוד מה לחזק, הנושא יתווסף לכאן.`

/**
 * What the course map says about the lesson of this unit; null while the unit is not over. The map shows it also when
 * nothing needs strengthening: a missing row looks like a fault (the owner, 26.12.2026).
 */
export function useReinforceStatus(unit: Unit) {
  const r = useReinforce(unit)
  if (!r) return null
  const ready = r.now.length > 0
  return { ready, text: ready ? topics(r.now.length) : r.later.length ? 'סבב נוסף מחר' : r.practised ? 'הושלם' : r.waiting ? 'מחכה למשוב' : 'אין מה לחזק כרגע' }
}

/** The units with something to strengthen now, for the course's home. */
export function useReinforceReady() {
  const p = useProgress()
  const inbox = useReviewInbox()
  return units.flatMap((unit) => {
    const n = reinforcementOf(unit, p, inbox)?.now.length
    return n ? [{ unit, title: titleOf(unit), text: topics(n) }] : []
  })
}

/** After the unit's test: what to strengthen, or that the unit is solid. */
export function ReinforceOffer({ unit }: { unit: Unit }) {
  const r = useReinforce(unit)
  if (!r) return null
  return (
    <section className="card reinforce-offer" aria-labelledby="reinforce-offer">
      <h2 id="reinforce-offer">{titleOf(unit)}</h2>
      {r.now.length > 0 ? (
        <>
          <p>לפי התשובות שלך ביחידה, כדאי לחזק:</p>
          <ul>
            {r.now.slice(0, ROUND_SKILLS).map((x) => (
              <li key={x.weak.label}>
                <Inline text={x.weak.label} />
              </li>
            ))}
          </ul>
          <button className="btn block" onClick={() => go(`reinforce/${unit.id}`)}>
            לשיעור החיזוק
          </button>
        </>
      ) : r.later.length > 0 ? (
        <p>תרגלת היום. מחר יחכה כאן סבב נוסף על מה שעוד לא התחזק.</p>
      ) : (
        <p>אין כרגע נושא שצריך לחזק, ואפשר להמשיך הלאה.</p>
      )}
      {r.waiting > 0 && <p className="meta">{waitingText(r.waiting)}</p>}
    </section>
  )
}

/** Why an idea is on the list, in a few words. */
function reason(w: WeakSkill): string {
  const quiz = w.mistakes.filter((m) => m.from === 'quiz').length
  const practice = w.mistakes.length - quiz
  const parts = [
    quiz ? (quiz === 1 ? 'טעות במבדק' : `${quiz} טעויות במבדק`) : '',
    practice ? (practice === 1 ? 'טעות בתרגול של שיעור' : `${practice} טעויות בתרגול של השיעורים`) : '',
    w.feedback.length ? 'משוב על תשובה פתוחה' : '',
  ].filter(Boolean)
  return `${w.again ? 'סבב נוסף · ' : ''}${parts.join(' · ')}`
}

/** #/<course>/reinforce/<unit> */
export function ReinforcePage({ unit }: { unit: Unit }) {
  const r = useReinforce(unit)
  const p = useProgress()
  // Fixed when the round starts: every idea that is finished leaves the live list.
  const [round, setRound] = useState<Item[] | null>(null)
  if (round) return <ReinforceRound unit={unit} items={round} />
  const now = r?.now.slice(0, ROUND_SKILLS) ?? []
  const more = (r?.now.length ?? 0) - now.length
  return (
    <main className="page exam">
      <BackBar title="שיעור חיזוק" />
      <h1>{titleOf(unit)}</h1>
      {!r ? (
        <p className="lede">שיעור החיזוק נפתח כשמסיימים את היחידה.</p>
      ) : now.length > 0 ? (
        <>
          <ul className="row-list reinforce-list">
            {now.map(({ weak }) => (
              <li key={weak.label}>
                <span className="row-main">
                  <span className="row-title">
                    <Inline text={weak.label} />
                  </span>
                  <span className="meta">{reason(weak)}</span>
                </span>
                <button
                  className="link"
                  aria-label={`הסר את הנושא ${weak.label}`}
                  onClick={() => skipSkill(unit.id, weak.label, { quiz: attemptsIn(unit, lessons, p), feedback: weak.feedback })}
                >
                  הסר
                </button>
              </li>
            ))}
          </ul>
          {more > 0 && <p className="meta">{more === 1 ? 'נושא נוסף יחכה' : more === 2 ? 'שני נושאים נוספים יחכו' : `${more} נושאים נוספים יחכו`} לסבב הבא, כדי שהשיעור לא יהיה ארוך מדי.</p>}
          {r.waiting > 0 && <p className="meta">{waitingText(r.waiting)}</p>}
        </>
      ) : (
        <>
          <p className="lede">{r.later.length ? 'תרגלת היום. מחר יחכה כאן סבב נוסף על מה שעוד לא התחזק:' : 'אין כרגע נושא שצריך לחזק ביחידה הזו.'}</p>
          {r.later.length > 0 && (
            <ul>
              {r.later.map((x) => (
                <li key={x.weak.label}>
                  <Inline text={x.weak.label} />
                </li>
              ))}
            </ul>
          )}
          {r.waiting > 0 && <p className="meta">{waitingText(r.waiting)}</p>}
        </>
      )}
      <div className="done-actions">
        {now.length > 0 && (
          <button className="btn primary block" onClick={() => setRound(now)}>
            להתחיל
          </button>
        )}
        <button className="btn block" onClick={() => go('syllabus')}>
          למפת הקורס
        </button>
      </div>
    </main>
  )
}

type Step = { item: Item; question?: string }

function ReinforceRound({ unit, items }: { unit: Unit; items: Item[] }) {
  const p = useProgress()
  const [steps] = useState<Step[]>(() => items.flatMap((item) => [{ item }, ...item.questions.map((question) => ({ item, question }))]))
  const at = useRound(steps.length)
  const [results, setResults] = useState<Record<string, boolean>>({})
  const ok = items.filter((x) => x.questions.every((id) => results[id]))
  const left = items.filter((x) => !ok.includes(x))
  const answer = (step: Step, right: boolean) => {
    const { item, question } = step
    if (question! in results) return
    const next = { ...results, [question!]: right }
    setResults(next)
    if (!item.questions.every((id) => id in next)) return
    const ids = [...courseQuestions()].filter((x) => x.question.skill === item.weak.label).map((x) => x.question.id)
    reinforceSkill(unit.id, item.weak.label, ids, item.questions[0], {
      ok: item.questions.every((id) => next[id]),
      quiz: attemptsIn(unit, lessons, p),
      feedback: item.weak.feedback,
    })
  }
  return (
    <Round
      bar="שיעור חיזוק"
      at={at}
      steps={steps.map((s, k) => {
        const topic = `נושא ${items.indexOf(s.item) + 1} מתוך ${items.length}`
        // No way out to the lessons from here (the owner, 27.12.2026), so the steps name no lesson.
        if (!s.question) return { key: `why-${k}`, where: topic, reading: true, asked: '', body: <Why item={s.item} unit={unit} /> }
        const located = findQuestion(s.question)!
        return {
          key: `${k}-${s.question}`,
          where: `${topic} · שאלה ${s.item.questions.indexOf(s.question) + 1} מתוך ${s.item.questions.length}`,
          code: questionCode(s.question),
          body: <LoneQuestion located={located} kind="reinforce" onAnswer={(right) => answer(s, right)} />,
          ok: results[s.question],
          asked: askedIn(located.question.prompt),
          topic: s.item.weak.label,
        }
      })}
      end={{
        title: 'סיימת את שיעור החיזוק',
        about: `${unit.number === 0 ? 'מבוא' : `יחידה ${unit.number}`} · ${courseMeta.title}`,
        rows: (
          <>
            {ok.length > 0 && <Outcome title="התחזק" items={ok} />}
            {left.length > 0 && <Outcome title="עוד לא התחזק" items={left} />}
          </>
        ),
        note: left.length > 0 ? 'מחר יחכה כאן סבב קצר נוסף, ומה שתרגלת יחזור גם בתרגול היומי.' : 'מחר יחזור מה שתרגלת בתרגול היומי, כדי לבדוק מה נשאר בזיכרון.',
        actions: (
          <>
            <button className="btn primary block" onClick={() => go('syllabus')}>
              למפת הקורס
            </button>
            <button className="btn" onClick={() => goApp('')}>
              לבית
            </button>
          </>
        ),
      }}
    />
  )
}

const Outcome = ({ title, items }: { title: string; items: Item[] }) => (
  <li className="map-lesson">
    <span className="map-text">
      <span className="map-title">{title}</span>
      {items.map((x) => (
        <span key={x.weak.label} className="meta">
          <Inline text={x.weak.label} />
        </span>
      ))}
    </span>
  </li>
)

/**
 * The first screen of an idea, with all it needs in one place and no way out to the lessons (the owner, 27.12.2026):
 * what was missed, the section that teaches the idea in full, and the principle. More sections are folded below.
 */
function Why({ item, unit }: { item: Item; unit: Unit }) {
  const inbox = useReviewInbox()
  const { weak, plan } = item
  const feedback = weak.feedback.map((id) => inbox.feedback[id]).filter(Boolean)
  // One mistake in view, the test's before the practice's; the others are folded.
  const [first, ...rest] = weak.mistakes
  const [main, ...more] = sectionsFor(plan, unit, weak.mistakes)
  const principle = first?.question.principle || [...courseQuestions()].find((x) => x.question.skill === weak.label && x.question.principle)?.question.principle
  return (
    <>
      <h1>
        <Inline text={weak.label} />
      </h1>
      {(first || feedback.length > 0) && <h2>הטעות שלך</h2>}
      {first && <MistakeCard m={first} brief />}
      {feedback.map((f) => (
        <FeedbackItem key={f.answer} f={f} />
      ))}
      {rest.length > 0 && (
        <details className="disclosure">
          <summary>{rest.length === 1 ? 'טעות נוספת בנושא הזה' : `עוד ${rest.length} טעויות בנושא הזה`}</summary>
          <div className="disclosure-body">
            {rest.map((m) => (
              <MistakeCard key={m.question.id} m={m} />
            ))}
          </div>
        </details>
      )}
      <h2>ההסבר</h2>
      {plan.focus.length > 0 && (
        <div className="card prose">
          <Blocks blocks={plan.focus} />
        </div>
      )}
      {main && (
        <section className="card" aria-label={`ההסבר משיעור ${getLesson(main.lesson)?.number}`}>
          <p className="meta">משיעור {getLesson(main.lesson)?.number}</p>
          <h3>
            <Inline text={main.heading} />
          </h3>
          <div className="prose">
            <Blocks blocks={blocksOf(main)} />
          </div>
        </section>
      )}
      {principle && (
        <div className="card">
          <Principle text={principle} />
        </div>
      )}
      {more.slice(0, SECTIONS_SHOWN - 1).map((s) => (
        <MoreSection key={`${s.lesson}:${s.index}:${s.from}`} s={s} />
      ))}
      {more.length >= SECTIONS_SHOWN && (
        <details className="disclosure">
          <summary>
            <span className="summary-text">
              {more.length === SECTIONS_SHOWN ? 'קטע נוסף' : `${more.length - SECTIONS_SHOWN + 1} קטעים נוספים`} על הנושא, משיעורים אחרים
            </span>
          </summary>
          <div className="disclosure-body">
            {more.slice(SECTIONS_SHOWN - 1).map((s) => (
              <MoreSection key={`${s.lesson}:${s.index}:${s.from}`} s={s} />
            ))}
          </div>
        </details>
      )}
    </>
  )
}

const blocksOf = (s: TeachingSection) => {
  const lesson = getLesson(s.lesson)
  const from = s.index === EXAMPLE ? lesson?.example : lesson?.explain[s.index]
  return withoutExercises(from?.blocks.slice(s.from, s.to) ?? [])
}

const MoreSection = ({ s }: { s: TeachingSection }) => (
  <details className="disclosure">
    <summary>
      <span className="summary-text">
        עוד על הנושא, משיעור {getLesson(s.lesson)?.number}: <Inline text={s.heading} />
      </span>
    </summary>
    <div className="disclosure-body prose">
      <Blocks blocks={blocksOf(s)} />
    </div>
  </details>
)

/** `brief`: without the principle, which the screen shows after the explanation. */
function MistakeCard({ m, brief }: { m: Mistake; brief?: boolean }) {
  const { question: q, lesson } = m
  const context = reviewContext({ lesson, question: q })
  const picked = q.options.find((o) => o.id === m.picked)
  const right = q.options.find((o) => o.id === q.answerId)
  return (
    <article className="card">
      <p className="meta">{m.from === 'quiz' ? 'מהמבדק' : `מהתרגול בשיעור ${lesson.number}`}</p>
      {context && (
        <details className="disclosure" open={context.lines}>
          <summary>{context.label}</summary>
          <div className="disclosure-body prose">
            <Blocks blocks={context.blocks} />
          </div>
        </details>
      )}
      {q.type === 'choice' && right ? (
        <>
          <div className="prose">
            <Blocks blocks={q.prompt} />
          </div>
          <div className="my-answer">
            <p className="verdict-line">{picked ? 'מה שבחרת' : 'לא ענית על השאלה'}</p>
            {picked && (
              <p {...ltr(picked.text)}>
                {picked.label} <Inline text={picked.text} />
              </p>
            )}
          </div>
          <div className="my-answer">
            <p className="verdict-line">התשובה הנכונה</p>
            <p {...ltr(right.text)}>
              {right.label} <Inline text={right.text} />
            </p>
          </div>
          <OptionWhy
            items={q.options
              .filter((o) => o === right || o === picked)
              .map((o) => ({ label: o.label, text: q.feedback[o.id] ?? '', correct: o === right }))}
          />
        </>
      ) : (
        <QuizTable q={q} reveal answer={m.picked} />
      )}
      {!brief && q.type === 'choice' && q.principle && <Principle text={q.principle} />}
    </article>
  )
}
