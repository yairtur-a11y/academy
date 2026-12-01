import { useEffect, useRef, useState } from 'react'
import type { Question } from './content'
import { choose, practiceState, tryAnswer, useProgress } from './progress'
import { Blocks, Inline } from './Text'

// Interactive truth tables. The learner taps each empty cell to set it to
// א (true) or ש (false). Values are kept as a string, one character per blank
// cell in reading order: 'T', 'F', or '-' for a cell not filled yet.

type Mark = 'right' | 'wrong' | 'reveal' | undefined

const SHOW = { T: 'א', F: 'ש', '-': '' } as const
const SAY = { T: 'אמת', F: 'שקר', '-': 'לא מולא' } as const

const blankCount = (q: Question) => q.answerId.length
const nextValue = (v: string) => (v === 'T' ? 'F' : 'T')

/** The table itself. `marks[i]` colours blank cell i; with 'reveal' it shows the correct value. */
function Grid({
  q,
  values,
  marks = [],
  locked,
  onToggle,
}: {
  q: Question
  values: string
  marks?: Mark[]
  locked?: boolean
  onToggle?: (i: number) => void
}) {
  const t = q.table!
  let k = -1
  return (
    <div className="table-wrap tt-wrap">
      <table className="truth-table">
        <thead>
          <tr>
            {t.head.map((h, i) => (
              <th key={i} scope="col">
                <Inline text={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((row, r) => (
            <tr key={r}>
              {row.map((c, j) => {
                if (!c.blank)
                  return (
                    <td key={j} className="tt-given">
                      <Inline text={c.text} />
                    </td>
                  )
                k++
                const i = k
                const mark = marks[i]
                const v = (mark === 'reveal' ? q.answerId[i] : values[i]) as 'T' | 'F' | '-'
                const label = `שורה ${r + 1}, עמודה ${t.head[j].replace(/`/g, '')}: ${SAY[v]}`
                return (
                  <td key={j}>
                    <button
                      className={`tt-cell ${v === '-' ? 'is-empty' : v === 'T' ? 'is-t' : 'is-f'}${mark ? ` ${mark}` : ''}`}
                      disabled={locked}
                      aria-label={label}
                      onClick={() => onToggle?.(i)}
                    >
                      {SHOW[v] || <span aria-hidden="true">?</span>}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const Legend = () => (
  <p className="meta tt-legend">
    לחיצה על תא מחליפה בין <strong>א</strong> (אמת) ל<strong>ש</strong> (שקר).
  </p>
)

/** Practice: fill, check; one more try after a miss; after two misses the right table is shown. */
export function PracticeTable({ q }: { q: Question }) {
  const p = useProgress()
  const tries = p.tries[q.id] ?? []
  const { solved, failed, done } = practiceState(tries, q.answerId)
  const last = tries[tries.length - 1]
  const n = blankCount(q)
  const [draft, setDraft] = useState(() => last ?? '-'.repeat(n))
  const verdictRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (tries.length) verdictRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [tries.length])

  // After a miss, cells still holding the checked wrong value stay red until changed.
  const marks: Mark[] = Array.from({ length: n }, (_, i) => {
    if (solved) return 'right'
    if (failed) return draft[i] === q.answerId[i] ? 'right' : 'reveal'
    if (last && draft[i] === last[i] && last[i] !== q.answerId[i]) return 'wrong'
    return undefined
  })
  const wrongCount = last && !done ? [...last].filter((v, i) => v !== q.answerId[i]).length : 0
  const complete = !draft.includes('-')

  return (
    <div className="card question tt-question">
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      {!done && <Legend />}
      <Grid
        q={q}
        values={draft}
        marks={marks}
        locked={done}
        onToggle={(i) => setDraft((d) => d.slice(0, i) + nextValue(d[i]) + d.slice(i + 1))}
      />
      {q.after && q.after.length > 0 && (
        <div className="prose">
          <Blocks blocks={q.after} />
        </div>
      )}
      {!done && (
        <button
          className="btn primary"
          disabled={!complete || draft === last}
          onClick={() => tryAnswer(q.id, draft, q.answerId)}
        >
          {!complete ? 'מלא את כל התאים' : draft === last ? 'שנה תא כדי לבדוק שוב' : 'בדיקה'}
        </button>
      )}
      <div ref={verdictRef} aria-live="polite">
        {tries.length > 0 && !done && (
          <div className="verdict wrong">
            <p className="verdict-line">
              {wrongCount === 1 ? 'תא אחד שגוי, והוא מסומן באדום.' : `${wrongCount} תאים שגויים, והם מסומנים באדום.`} נסה לתקן.
            </p>
            <p className="meta">נשאר לך עוד ניסיון אחד.</p>
          </div>
        )}
        {solved && (
          <div className="verdict right">
            <p className="verdict-line">{tries.length === 1 ? 'נכון!' : 'נכון, בניסיון השני.'}</p>
            <p className="principle">
              <Inline text={q.principle} />
            </p>
          </div>
        )}
        {failed && (
          <div className="verdict wrong">
            <p className="verdict-line">הערכים הנכונים מסומנים במסגרת אדומה.</p>
            <p className="principle">
              <Inline text={q.principle} />
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

/** Quiz: fill freely; feedback only after submission (reveal). */
export function QuizTable({ q, reveal }: { q: Question; reveal?: boolean }) {
  const p = useProgress()
  const n = blankCount(q)
  const values = p.choices[q.id] ?? '-'.repeat(n)
  const marks: Mark[] | undefined = reveal
    ? Array.from({ length: n }, (_, i) => (values[i] === q.answerId[i] ? 'right' : 'reveal'))
    : undefined
  const correct = values === q.answerId
  return (
    <>
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      {!reveal && <Legend />}
      <Grid
        q={q}
        values={values}
        marks={marks}
        locked={reveal}
        onToggle={(i) => choose(q.id, values.slice(0, i) + nextValue(values[i]) + values.slice(i + 1))}
      />
      {q.after && q.after.length > 0 && (
        <div className="prose">
          <Blocks blocks={q.after} />
        </div>
      )}
      {reveal && (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`}>
          <p className="verdict-line">{correct ? 'נכון.' : 'הערכים הנכונים מסומנים במסגרת אדומה.'}</p>
          <p className="principle">
            <Inline text={q.principle} />
          </p>
        </div>
      )}
    </>
  )
}

/** Spaced review: one check, then the answer. */
export function ReviewTable({ q, onAnswer }: { q: Question; onAnswer: (correct: boolean) => void }) {
  const n = blankCount(q)
  const [draft, setDraft] = useState('-'.repeat(n))
  const [checked, setChecked] = useState(false)
  const correct = draft === q.answerId
  const marks: Mark[] | undefined = checked
    ? Array.from({ length: n }, (_, i) => (draft[i] === q.answerId[i] ? 'right' : 'reveal'))
    : undefined
  return (
    <div className="card question tt-question">
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      {!checked && <Legend />}
      <Grid
        q={q}
        values={draft}
        marks={marks}
        locked={checked}
        onToggle={(i) => setDraft((d) => d.slice(0, i) + nextValue(d[i]) + d.slice(i + 1))}
      />
      {!checked ? (
        <button
          className="btn primary"
          disabled={draft.includes('-')}
          onClick={() => {
            setChecked(true)
            onAnswer(correct)
          }}
        >
          {draft.includes('-') ? 'מלא את כל התאים' : 'בדיקה'}
        </button>
      ) : (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`} aria-live="polite">
          <p className="verdict-line">{correct ? 'נכון! השאלה תחזור בעוד כמה ימים.' : 'השאלה תחזור מחר.'}</p>
          <p className="principle">
            <Inline text={q.principle} />
          </p>
        </div>
      )}
    </div>
  )
}
