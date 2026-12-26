// Free practice (free-core.ts): choose a unit or a lesson and how many questions, and practise at any time.
// A mistake brings the idea back to the daily review tomorrow. A right answer changes nothing there: it does not
// postpone what the review planned.
import { useEffect, useState } from 'react'
import { courseMeta, courseQuestions, findQuestion, lessons, units } from './content'
import { freePool, freeRound, isNewTo, ROUND_SIZES } from './free-core.ts'
import { autoSendLog, lastAnswered } from './log'
import { missedInFree, useProgress } from './progress'
import { hasMet } from './review-select.ts'
import { syncProgress } from './sync'
import { Inline } from './Text'
import { LoneQuestion } from './Tools'
import { BackBar, goApp, href } from './ui'

const TITLE = 'תרגול חופשי'
const seenOn = () => {
  const map = lastAnswered()
  return (id: string) => map.get(id) ?? ''
}
const questions = (n: number) => (n === 1 ? 'שאלה אחת' : `${n} שאלות`)

/** #/<course>/free */
export function FreePage() {
  const p = useProgress()
  const [scope, setScope] = useState('')
  const [later, setLater] = useState(false)
  const [size, setSize] = useState<number>(10)
  // Fixed when the round starts, so answering does not change it.
  const [round, setRound] = useState<{ n: number; ids: string[] } | null>(null)

  const all = [...courseQuestions()]
  const start = () => {
    setRound((r) => ({ n: (r?.n ?? 0) + 1, ids: freeRound(freePool(all, p, scope, later), p, seenOn(), size) }))
    scrollTo(0, 0)
  }
  if (round) return <Round key={round.n} ids={round.ids} onAgain={start} onChoose={() => setRound(null)} />

  const open = new Set(freePool(all, p, '', later).map((x) => x.lesson.id))
  const pool = freePool(all, p, scope, later)
  const seen = seenOn()
  const fresh = pool.filter((x) => isNewTo(x, p, seen)).length
  const listed = units.map((u) => ({ u, own: lessons.filter((l) => u.lessonIds.includes(l.id) && open.has(l.id)) })).filter((x) => x.own.length > 0)
  const moreLater = freePool(all, p, '', true).length > freePool(all, p, '', false).length
  return (
    <main className="page exam free">
      <BackBar title={TITLE} />
      <h1>{courseMeta.title}</h1>
      <p className="lede">כאן אתה בוחר מה לתרגל ומתי. השאלות נבחרות באקראי, וקודם מופיעות שאלות שעוד לא ראית.</p>
      {open.size > 0 && (
        <>
          <label className="free-field">
            <span>מה לתרגל</span>
            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="">{later ? 'כל הקורס' : 'כל מה שלמדתי'}</option>
              {listed.map(({ u, own }) => (
                <optgroup key={u.id} label={u.number === 0 ? 'מבוא' : `יחידה ${u.number}: ${u.title}`}>
                  {own.length > 1 && <option value={u.id}>{u.number === 0 ? 'כל המבוא' : `כל יחידה ${u.number}`}</option>}
                  {own.map((l) => (
                    <option key={l.id} value={l.id}>
                      שיעור {l.number}: {l.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <p className="free-label" id="free-size">
            כמה שאלות
          </p>
          <div className="segmented" role="group" aria-labelledby="free-size">
            {ROUND_SIZES.map((n) => (
              <button key={n} aria-pressed={size === n} onClick={() => setSize(n)}>
                {n}
              </button>
            ))}
          </div>
        </>
      )}
      {moreLater && (
        <label className="free-check">
          <input
            type="checkbox"
            checked={later}
            onChange={(e) => {
              setLater(e.target.checked)
              setScope('')
            }}
          />
          <span>גם משיעורים שעוד לא למדתי</span>
        </label>
      )}
      <p className="meta" aria-live="polite">
        {pool.length === 0
          ? 'עוד אין כאן שאלות. הן ייפתחו אחרי שתסיים שיעור בקורס.'
          : `${pool.length === 1 ? 'יש כאן שאלה אחת' : `יש כאן ${pool.length} שאלות`}${fresh === 0 ? '.' : fresh === pool.length ? ', ועוד לא ראית אף אחת מהן.' : fresh === 1 ? ', ואחת מהן עוד לא ראית.' : `, ו-${fresh} מהן עוד לא ראית.`}${pool.length < size ? ' הסבב יכלול את כולן.' : ''}`}
      </p>
      <div className="done-actions">
        <button className="btn primary block" disabled={!pool.length} onClick={start}>
          להתחיל
        </button>
        <button className="btn block" onClick={() => goApp('')}>
          בית
        </button>
      </div>
    </main>
  )
}

function Round({ ids, onAgain, onChoose }: { ids: string[]; onAgain: () => void; onChoose: () => void }) {
  const p = useProgress()
  const [i, setI] = useState(0)
  /** The furthest question reached: the learner may go back to the ones before it. */
  const [last, setLast] = useState(0)
  const [results, setResults] = useState<Record<string, boolean>>({})
  const finished = i >= ids.length
  useEffect(() => {
    scrollTo(0, 0)
  }, [i])
  useEffect(() => {
    if (!finished) return
    void autoSendLog()
    void syncProgress()
  }, [finished])

  if (finished) {
    const missed = ids.filter((id) => results[id] === false).map((id) => findQuestion(id)!)
    // One line for each idea, with the lesson that teaches it.
    const ideas = [...new Map(missed.map((x) => [x.question.skill ?? x.lesson.id, x])).values()]
    const back = missed.some((x) => hasMet(x, p))
    return (
      <main className="page exam free">
        <BackBar title={TITLE} />
        <h1>סיימת את הסבב</h1>
        <p className="lede">
          ענית נכון על {ids.length - missed.length} מתוך {questions(ids.length)}.
        </p>
        {ideas.length > 0 && (
          <section aria-labelledby="free-missed">
            <h2 id="free-missed">כדאי לחזק</h2>
            <ul className="row-list">
              {ideas.map((x) => (
                <li key={x.question.id}>
                  <a href={href(`lesson/${x.lesson.id}/0`)}>
                    <span className="row-title">
                      <Inline text={x.question.skill ?? x.lesson.title} />
                    </span>
                    <span className="meta">שיעור {x.lesson.number}</span>
                  </a>
                </li>
              ))}
            </ul>
            {back && <p className="meta">הנושאים שטעית בהם יחזרו מחר בחזרה הרגילה.</p>}
          </section>
        )}
        <div className="done-actions">
          <button className="btn primary block" onClick={onAgain}>
            לסבב נוסף
          </button>
          <button className="btn block" onClick={onChoose}>
            לבחירה אחרת
          </button>
          <button className="btn block" onClick={() => goApp('')}>
            בית
          </button>
        </div>
      </main>
    )
  }

  const show = (to: number) => {
    setI(to)
    setLast(Math.max(last, to))
  }
  const answer = (id: string, ok: boolean) => {
    if (id in results) return
    setResults((r) => ({ ...r, [id]: ok }))
    const x = findQuestion(id)!
    // An idea from a lesson not learned yet does not enter the daily review.
    if (ok || !hasMet(x, p)) return
    const skill = x.question.skill
    missedInFree(skill ? [...courseQuestions()].filter((y) => y.question.skill === skill).map((y) => y.question.id) : [id], id)
  }
  return (
    <div className="lesson-shell">
      <BackBar title={TITLE} />
      <main className="page lesson">
        <div className="q-progress">
          <p className="eyebrow">
            שאלה {i + 1} מתוך {ids.length} · שיעור {findQuestion(ids[i])!.lesson.number}
          </p>
          <ol className="dots" aria-hidden="true">
            {ids.map((id, k) => (
              <li key={id} className={`${id in results ? (results[id] ? 'right' : 'wrong') : ''}${k === i ? ' current' : ''}`} />
            ))}
          </ol>
        </div>
        {/* The questions already seen stay drawn, out of sight, so going back finds the answer and its explanation. */}
        {ids.slice(0, last + 1).map((id, k) => (
          <div key={id} hidden={k !== i}>
            <LoneQuestion located={findQuestion(id)!} kind="free" onAnswer={(ok) => answer(id, ok)} />
          </div>
        ))}
      </main>
      <footer className="step-nav at-questions">
        <button className="btn" disabled={i === 0} onClick={() => show(i - 1)}>
          <span aria-hidden="true">→</span> הקודם
        </button>
        <button className="btn" onClick={() => goApp('')}>
          בית
        </button>
        <button className="btn primary" disabled={!(ids[i] in results)} onClick={() => show(i + 1)}>
          {i + 1 < ids.length ? 'הבא' : 'סיום'} <span aria-hidden="true">←</span>
        </button>
      </footer>
    </div>
  )
}
