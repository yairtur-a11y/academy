import type { Block } from '../content'
import { logTool } from '../storage/log'
import { setToolState, useProgress } from '../storage/progress'
import { Blocks, Inline } from '../ui/Text'
import { PICKS, asksMissing, judgeRead, readyToCheck, toggleRow, type ReadAnswer, type ReadRule } from './tools-core.ts'

// ```read: open several documents, answer a question, and point at the rows that support the answer.

type Doc = { title: string; note: Block[]; head: string[] | null; rows: string[][] }
type Ask = ReadRule & { prompt: Block[]; hint: Block[]; skill: string; explain: Block[] }
export type Read = {
  prompt: Block[]
  level: 'guided' | 'regular' | 'check'
  answers: string[]
  absent: string[]
  docs: Doc[]
  questions: Ask[]
  writing: { prompt: Block[]; model: Block[]; criteria: string[] } | null
}
type State = { at: number; doc: number; ans: ReadAnswer[]; text: string; crit: boolean[]; end: boolean }

const plain = (t: string) => t.replace(/\*\*/g, '')
const START: State = { at: 0, doc: 0, ans: [], text: '', crit: [], end: false }
const VERDICT = {
  right: 'נכון, והראיה שבחרת תומכת בתשובה.',
  weak: 'התשובה נכונה, אבל יש ראיה חזקה יותר.',
  wrong: 'המומחה קרא את זה אחרת.',
}

const MISSING = { right: 'נכון. זה המסמך שחסר.', weak: 'נכון שאי אפשר לדעת, אבל התשובה נמצאת במסמך אחר.' }

export function ReadTool({ id, d }: { id: string; d: Read }) {
  const p = useProgress()
  const s = { ...START, ...(p.tools[id] as Partial<State> | undefined) }
  const set = (next: Partial<State>) => setToolState(id, { ...s, ...next })
  const n = d.questions.length
  const check = d.level === 'check'
  const writingAt = d.writing ? n : -1
  const last = d.writing ? n : n - 1
  const onWriting = s.at === writingAt
  const q = d.questions[Math.min(s.at, n - 1)]
  const x: ReadAnswer = s.ans[s.at] ?? { rows: [] }
  const shown = !onWriting && !!x.done && (!check || s.end)
  const locked = !!x.done
  const change = (next: Partial<ReadAnswer>) => {
    const ans = [...s.ans]
    ans[s.at] = { ...x, ...next }
    return ans
  }
  const missingAsked = asksMissing(x.a, d.answers, d.absent)
  const verdict = judgeRead(q, x)
  const rowName = (key: string) => {
    const [k, r] = key.split(':').map(Number)
    const row = d.docs[k].rows[r][0]
    // A note is named by its bold start ("ביאור 1"), a table row by its label.
    return `${d.docs[k].title}: ${plain(row.match(/^\*\*(.+?)\*\*/)?.[1] ?? row).replace(/[.:]$/, '')}`
  }

  const save = () => {
    const mine = [x.a, ...(missingAsked ? [x.miss] : x.rows.map(rowName))].join(' | ')
    const best = [q.accept[0], ...(q.missing ? [q.missing] : q.key.map(rowName))].join(' | ')
    logTool(id, 'read', mine, verdict !== 'wrong', best, q.skill)
    const ans = change({ done: true })
    // In a check the readings are shown only after the last question.
    if (check && s.at < last) set({ ans, at: s.at + 1 })
    else set({ ans, end: check ? !d.writing : s.end })
  }
  const right = d.questions.filter((k, i) => judgeRead(k, s.ans[i] ?? { rows: [] }) !== 'wrong').length
  const doc = d.docs[s.doc] ?? d.docs[0]
  const di = d.docs.indexOf(doc)

  return (
    <>
      {d.prompt.length > 0 && (
        <div className="prose tool-prompt">
          <Blocks blocks={d.prompt} />
        </div>
      )}
      {s.end && check && (
        <p className="read-score">
          {right} מתוך {n} תשובות מתאימות לקריאה של המומחה. אפשר לעבור בין השאלות ולראות את ההסברים.
        </p>
      )}
      <div className="read-steps" role="group" aria-label="השאלות">
        {Array.from({ length: last + 1 }, (_, i) => {
          const open = i === 0 || i <= s.ans.filter((a) => a?.done).length
          return (
            <button key={i} className="chip" aria-pressed={i === s.at} disabled={!open} onClick={() => set({ at: i })}>
              {i === writingAt ? 'כתיבה' : `שאלה ${i + 1}`}
            </button>
          )
        })}
      </div>

      {!onWriting && (
        <>
          <div className="prose case-question">
            <Blocks blocks={q.prompt} />
          </div>
          <div className="role-choices read-answers" role="group" aria-label="התשובה שלך">
            {d.answers.map((a) => (
              <button key={a} className={`chip${x.a === a ? ' on' : ''}`} aria-pressed={x.a === a} disabled={locked} onClick={() => set({ ans: change({ a, miss: undefined }) })}>
                {a}
              </button>
            ))}
          </div>
          {missingAsked ? (
            <>
              <p className="meta">איזה מסמך יענה על השאלה?</p>
              <div className="role-choices" role="group" aria-label="המסמך החסר">
                {d.absent.map((a) => (
                  <button key={a} className={`chip${x.miss === a ? ' on' : ''}`} aria-pressed={x.miss === a} disabled={locked} onClick={() => set({ ans: change({ miss: a }) })}>
                    {a}
                  </button>
                ))}
              </div>
            </>
          ) : (
            !locked && <p className="meta">הקש במסמך על שורה אחת או שתיים שתומכות בתשובה.</p>
          )}
          {d.level === 'guided' && !locked && q.hint.length > 0 && (
            <details className="disclosure" key={s.at}>
              <summary>רמז</summary>
              <div className="disclosure-body prose">
                <Blocks blocks={q.hint} />
              </div>
            </details>
          )}
        </>
      )}

      {d.docs.length > 1 && (
        <div className="segmented" role="group" aria-label="המסמכים">
          {d.docs.map((k, i) => (
            <button key={i} aria-pressed={i === di} onClick={() => set({ doc: i })}>
              {k.title}
            </button>
          ))}
        </div>
      )}
      <Document
        doc={doc}
        di={di}
        picked={onWriting ? [] : x.rows}
        rule={shown ? q : null}
        onPick={onWriting || locked || missingAsked ? null : (key) => set({ ans: change({ rows: toggleRow(x.rows, key) }) })}
      />

      {onWriting && d.writing && (
        <Writing w={d.writing} s={s} set={set} />
      )}
      {!onWriting && !locked && (
        <button className="btn primary" disabled={!readyToCheck(x, d.answers, d.absent)} onClick={save}>
          {check ? (s.at < last ? 'שמירה והמשך' : 'סיום') : 'בדיקה'}
        </button>
      )}
      {shown && (
        <>
          <div className={`verdict ${verdict === 'wrong' ? 'wrong' : 'right'}`} aria-live="polite">
            <p className="verdict-line">{q.missing && verdict !== 'wrong' ? MISSING[verdict] : VERDICT[verdict]}</p>
            <p className="meta">
              התשובה של המומחה: {q.accept[0]}
              {q.accept.length > 1 && `. מתקבל גם: ${q.accept.slice(1).join(', ')}`}
              {q.missing && `. המסמך החסר: ${q.missing}`}
            </p>
            {q.key.length > 0 && (
              <ul className="read-key">
                {q.key.map((k) => (
                  <li key={k}>{rowName(k)}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="tool-explain">
            <p className="eyebrow">איך המומחה קרא</p>
            <div className="prose">
              <Blocks blocks={q.explain} />
            </div>
          </div>
          {s.at < last && (
            <button className="btn primary" onClick={() => set({ at: s.at + 1 })}>
              {s.at + 1 === writingAt ? 'להמשיך לכתיבה' : 'לשאלה הבאה'}
            </button>
          )}
        </>
      )}
      {s.ans.some((a) => a?.done) && (s.end || (!check && s.ans.filter((a) => a?.done).length === n && !onWriting)) && (
        <button className="link" onClick={() => set(START)}>
          להתחיל מחדש
        </button>
      )}
    </>
  )
}

function Document({ doc, di, picked, rule, onPick }: { doc: Doc; di: number; picked: string[]; rule: ReadRule | null; onPick: ((key: string) => void) | null }) {
  const rows = doc.rows.map((r, i) => {
    const key = `${di}:${i}`
    const on = picked.includes(key)
    const strong = rule?.key.includes(key)
    const fair = rule?.also.includes(key)
    // A color is never the only cue: each marked row also says what it is.
    const tag = strong ? (on ? 'ראיה מרכזית ✓' : 'ראיה מרכזית') : fair && on ? 'ראיה תומכת ✓' : on ? 'הבחירה שלך' : ''
    return { key, r, on, tag, cls: `${on ? ' on' : ''}${strong ? ' key' : ''}` }
  })
  const label = (x: (typeof rows)[number]) => (
    <button className="read-row" aria-pressed={x.on} disabled={!onPick} onClick={() => onPick?.(x.key)}>
      <Inline text={x.r[0]} />
      {x.tag && <span className="pick-mark">{x.tag}</span>}
    </button>
  )
  return (
    <div className="read-doc">
      {doc.note.length > 0 && (
        <div className="prose">
          <Blocks blocks={doc.note} />
        </div>
      )}
      {doc.head ? (
        <div className="table-wrap">
          <table className="read-table">
            <thead>
              <tr>
                {doc.head.map((h, i) => (
                  <th key={i} scope="col">
                    {h || <span className="sr-only">שורה</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.key} className={x.cls} onClick={(e) => !(e.target as HTMLElement).closest('button') && onPick?.(x.key)}>
                  <th scope="row">{label(x)}</th>
                  {x.r.slice(1).map((v, i) => (
                    <td key={i}>
                      <bdi dir="ltr">{plain(v)}</bdi>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="read-notes">
          {rows.map((x) => (
            <li key={x.key} className={x.cls}>
              {label(x)}
            </li>
          ))}
        </ul>
      )}
      {onPick && picked.length === PICKS && <p className="meta">סימנת שתי שורות. שורה נוספת תחליף את הראשונה.</p>}
    </div>
  )
}

function Writing({ w, s, set }: { w: NonNullable<Read['writing']>; s: State; set: (n: Partial<State>) => void }) {
  return (
    <>
      <div className="prose case-question">
        <Blocks blocks={w.prompt} />
      </div>
      <textarea className="writing" dir="rtl" rows={5} value={s.text} readOnly={s.end} aria-label="מה שכתבת" placeholder="כתוב כאן" onChange={(e) => set({ text: e.target.value })} />
      {!s.end ? (
        <button className="btn primary" disabled={!s.text.trim()} onClick={() => set({ end: true })}>
          סיום והצגת הקריאה של המומחה
        </button>
      ) : (
        <>
          <div className="tool-explain" aria-live="polite">
            <p className="eyebrow">תשובת מופת</p>
            <div className="prose">
              <Blocks blocks={w.model} />
            </div>
          </div>
          <p className="eyebrow">בדיקה עצמית</p>
          <ul className="criteria">
            {w.criteria.map((c, i) => (
              <li key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!s.crit[i]}
                    onChange={() => {
                      const crit = [...s.crit]
                      crit[i] = !crit[i]
                      set({ crit })
                    }}
                  />
                  <span>
                    <Inline text={c} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
