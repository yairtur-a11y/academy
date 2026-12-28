// Free practice (free-core.ts): all that was learned in the course, or one unit or lesson of it, at any time.
// A mistake brings the idea back to the daily review tomorrow. A right answer changes nothing there: it does not
// postpone what the review planned.
import { useEffect, useState } from 'react'
import { courseMeta, courseQuestions, findBankQuestion, findQuestion, lessons, loadBank, units } from '../content'
import { freePool, freeRound, isNewTo, ROUND_SIZES, toReview } from './free-core.ts'
import { autoSendLog, lastAnswered } from '../storage/log'
import { missedInFree, useProgress } from '../storage/progress'
import type { Located } from './review-select.ts'
import { syncProgress } from '../storage/sync'
import { Inline } from '../ui/Text'
import { LoneQuestion } from './Review'
import { BackBar, goApp, href, useAnswering } from '../ui/ui'

const TITLE = 'תרגול חופשי'
const seenOn = () => {
  const map = lastAnswered()
  return (id: string) => map.get(id) ?? ''
}
const find = (id: string): Located => (findQuestion(id) ?? findBankQuestion(id))!
const questions = (n: number) => (n === 1 ? 'שאלה אחת' : `${n} שאלות`)

/** #/<course>/free */
export function FreePage() {
  const p = useProgress()
  /** '' is everything learned in the course; otherwise the id of a unit or a lesson. */
  const [scope, setScope] = useState('')
  const [size, setSize] = useState<number>(10)
  const [hard, setHard] = useState(false)
  // Fixed when the round starts, so answering does not change it.
  const [round, setRound] = useState<{ n: number; ids: string[] } | null>(null)

  /** The question bank; null while it loads. Without it (a failed load) the course's own questions are still here. */
  const [bank, setBank] = useState<Located[] | null>(null)
  useEffect(() => {
    let here = true
    loadBank().then(
      (b) => here && setBank(b),
      () => here && setBank([]),
    )
    return () => {
      here = false
    }
  }, [])

  const all: Located[] = [...courseQuestions(), ...(bank ?? [])]
  // The level is a choice only where there are advanced questions.
  const anyHard = freePool(all, p, scope, true).length > 0
  const advanced = hard && anyHard
  const start = () => {
    setRound((r) => ({ n: (r?.n ?? 0) + 1, ids: freeRound(freePool(all, p, scope, advanced), p, seenOn(), size) }))
    scrollTo(0, 0)
  }
  if (round) return <Round key={round.n} ids={round.ids} onAgain={start} onChoose={() => setRound(null)} />

  const open = new Set(freePool(all, p, '').map((x) => x.lesson.id))
  const pool = freePool(all, p, scope, advanced)
  const seen = seenOn()
  const fresh = pool.filter((x) => isNewTo(x, p, seen)).length
  const listed = units.map((u) => ({ u, own: lessons.filter((l) => u.lessonIds.includes(l.id) && open.has(l.id)) })).filter((x) => x.own.length > 0)
  // The focused practice opens on the unit learned last.
  const latest = listed.at(-1)
  const focus = latest ? (latest.own.length > 1 ? latest.u.id : latest.own[0].id) : ''
  return (
    <main className="page exam free">
      <BackBar title={TITLE} />
      <h1>{courseMeta.title}</h1>
      <p className="lede">השאלות נבחרות באקראי מתוך מה שכבר למדת, וקודם מופיעות שאלות שעוד לא ראית. כל שיעור שתסיים יוסיף לכאן שאלות.</p>
      {open.size > 0 && (
        <>
          <p className="free-label" id="free-what">
            מה לתרגל
          </p>
          <div className="segmented" role="group" aria-labelledby="free-what">
            <button aria-pressed={!scope} onClick={() => setScope('')}>
              כל מה שלמדתי
            </button>
            <button aria-pressed={!!scope} onClick={() => setScope(scope || focus)}>
              נושא או שיעור
            </button>
          </div>
          {scope && (
            <select className="free-select" aria-label="נושא או שיעור" value={scope} onChange={(e) => setScope(e.target.value)}>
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
          )}
          {anyHard && (
            <>
              <p className="free-label" id="free-level">
                רמת השאלות
              </p>
              <div className="segmented" role="group" aria-labelledby="free-level">
                <button aria-pressed={!advanced} onClick={() => setHard(false)}>
                  כל הרמות
                </button>
                <button aria-pressed={advanced} onClick={() => setHard(true)}>
                  מתקדמות
                </button>
              </div>
            </>
          )}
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
      <p className="meta" aria-live="polite">
        {!bank
          ? 'השאלות נטענות.'
          : pool.length === 0
          ? 'עוד אין כאן שאלות. הן ייפתחו אחרי שתסיים שיעור בקורס.'
          : `${pool.length === 1 ? 'יש כאן שאלה אחת' : `יש כאן ${pool.length} שאלות`}${fresh === 0 ? '.' : fresh === pool.length ? ', ועוד לא ראית אף אחת מהן.' : fresh === 1 ? ', ואחת מהן עוד לא ראית.' : `, ו-${fresh} מהן עוד לא ראית.`}${pool.length < size ? ' הסבב יכלול את כולן.' : ''}`}
      </p>
      <div className="done-actions">
        <button className="btn primary block" disabled={!bank || !pool.length} onClick={start}>
          להתחיל
        </button>
        <button className="btn block" onClick={() => goApp('')}>
          לבית
        </button>
      </div>
    </main>
  )
}

function Round({ ids, onAgain, onChoose }: { ids: string[]; onAgain: () => void; onChoose: () => void }) {
  const [i, setI] = useState(0)
  /** The furthest question reached: the learner may go back to the ones before it. */
  const [last, setLast] = useState(0)
  const [results, setResults] = useState<Record<string, boolean>>({})
  const finished = i >= ids.length
  useAnswering(!finished)
  useEffect(() => {
    scrollTo(0, 0)
  }, [i])
  useEffect(() => {
    if (!finished) return
    void autoSendLog()
    void syncProgress()
  }, [finished])

  if (finished) {
    const missed = ids.filter((id) => results[id] === false).map(find)
    // One line for each idea, with the lesson that teaches it.
    const ideas = [...new Map(missed.map((x) => [x.question.skill ?? x.lesson.id, x])).values()]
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
            <p className="meta">הנושאים שטעית בהם יחזרו מחר בתרגול היומי.</p>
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
  const answer = (id: string, ok: boolean) => {
    if (id in results) return
    setResults((r) => ({ ...r, [id]: ok }))
    if (ok) return
    const back = toReview(find(id), courseQuestions())
    missedInFree(back.ids, back.show)
  }
  return (
    <div className="lesson-shell">
      <BackBar title={TITLE} />
      <main className="page lesson">
        <div className="q-progress">
          <p className="eyebrow">
            שאלה {i + 1} מתוך {ids.length} · שיעור {find(ids[i]).lesson.number}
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
            <LoneQuestion located={find(id)} kind="free" onAnswer={(ok) => answer(id, ok)} />
          </div>
        ))}
      </main>
      <footer className="step-nav at-questions">
        <button className="btn" disabled={i === 0} onClick={() => show(i - 1)}>
          <span aria-hidden="true">→</span> הקודם
        </button>
        <button className="btn" onClick={() => goApp('')}>
          לבית
        </button>
        <button className="btn primary" disabled={!(ids[i] in results)} onClick={() => show(i + 1)}>
          {i + 1 < ids.length ? 'הבא' : 'סיום'} <span aria-hidden="true">←</span>
        </button>
      </footer>
    </div>
  )
}
