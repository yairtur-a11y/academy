import { useEffect, useRef, useState } from 'react'
import { normalizeCell, type Question } from './content'
import { answerOk, oneAnswer, rowNotes, spellingSlip, type Slip } from './table-core.ts'
import { addSpellings, choose, practiceState, tryAnswer, useProgress } from './progress'
import { Blocks, Inline, Principle, englishOnly, ltr } from './Text'
import { logTable, type LogKind } from './log'
import { useAttempt } from './memory'

// Tables to fill, in two kinds:
// - Truth table: the learner taps each empty cell to set it to א (true) or ש (false).
//   Values are kept as a string, one character per blank: 'T', 'F', or '-' for not filled yet.
// - Fill table: the learner types a value (a number, a word). Values are kept as the typed
//   texts joined by "|"; numbers compare by value, so "1,200" matches "1200".

/** 'spell': the form is right and one word is misspelled; the cell shows the right spelling. */
type Mark = 'right' | 'wrong' | 'reveal' | 'spell' | undefined

const SHOW = { T: 'א', F: 'ש', '-': '' } as const
const SAY = { T: 'אמת', F: 'שקר', '-': 'לא מולא' } as const

const isFill = (q: Question) => q.type === 'fillTable'
/** The right value of each blank, in reading order. */
const expected = (q: Question): string[] =>
  isFill(q) ? q.table!.rows.flatMap((r) => r.filter((c) => c.blank).map((c) => c.v ?? '')) : [...q.answerId]
const blankCount = (q: Question) => expected(q).length
/** What the verdict says once the right values are shown. */
const revealLine = (q: Question) =>
  allChoices(q) ? 'התשובות הנכונות מסומנות בירוק.' : 'התשובות הנכונות מסומנות במסגרת אדומה.'
/** Every blank is answered by tapping an option, none by typing. */
const allChoices = (q: Question) => q.table!.rows.every((r) => r.every((c) => !c.blank || !!c.choices))

const decode = (q: Question, s: string | undefined): string[] => {
  const n = blankCount(q)
  if (!s) return Array(n).fill(isFill(q) ? '' : '-')
  return isFill(q) ? s.split('|').concat(Array(n).fill('')).slice(0, n) : [...s]
}
const encode = (q: Question, v: string[]) => (isFill(q) ? v.map((x) => x.replace(/\|/g, '')).join('|') : v.join(''))
/** For each blank: the text of its row, and whether it is typed. */
const blanks = (q: Question) =>
  q.table!.rows.flatMap((r) => {
    const given = r.map((c) => (c.blank ? '' : c.text)).join(' ')
    return r.filter((c) => c.blank).map((c) => ({ given, typed: !c.choices }))
  })
/** A question that teaches spelling (its skill is named "איות…"): there a misspelled word is a mistake. */
const teachesSpelling = (q: Question) => /^איות/.test(q.skill ?? '')
/** The misspelled word in a cell whose form is right, or null. */
const slip = (q: Question, v: string[], i: number): Slip | null => {
  if (!isFill(q) || teachesSpelling(q)) return null
  const b = blanks(q)[i]
  return b?.typed ? spellingSlip(expected(q)[i], v[i], b.given) : null
}
/** The words misspelled in an answer whose form is right, as they should be written. */
const slips = (q: Question, v: string[]) => [...new Set(v.flatMap((_, i) => slip(q, v, i)?.word ?? []))]
export const slipWords = (q: Question, stored: string | undefined) => slips(q, decode(q, stored))
const cellOk = (q: Question, v: string[], i: number) =>
  isFill(q) ? answerOk(expected(q)[i], v[i]) || !!slip(q, v, i) : v[i] === q.answerId[i]
/** The form stored as a practice try, comparable to answerId. A misspelled word is stored as it should be written. */
const encodeTry = (q: Question, v: string[]) =>
  isFill(q) ? v.map((x, i) => normalizeCell(slip(q, v, i)?.answer ?? oneAnswer(expected(q)[i], x))).join('|') : v.join('')
/** What to store as a practice try: a fully right table is stored as answerId, so a second accepted form also counts as solved. */
const practiceTry = (q: Question, v: string[]) => (v.every((_, i) => cellOk(q, v, i)) ? q.answerId : encodeTry(q, v))
const isEmpty = (q: Question, v: string) => (isFill(q) ? v.trim() === '' : v === '-')
const complete = (q: Question, v: string[]) => v.every((x) => !isEmpty(q, x))

/** True when a stored answer (quiz choice) is right. */
export const tableCorrect = (q: Question, stored: string | undefined) => {
  const v = decode(q, stored)
  return complete(q, v) && v.every((_, i) => cellOk(q, v, i))
}

/** Which blanks of a stored answer are right, in reading order. An empty blank is not. */
export const tableMarks = (q: Question, stored: string | undefined): boolean[] => {
  const v = decode(q, stored)
  return v.map((_, i) => cellOk(q, v, i))
}

/** What happened to each blank of an exam table: right, wrong, or left empty. */
export const tableOutcomes = (q: Question, stored: string | undefined) => {
  const v = decode(q, stored)
  return v.map((x, i) => (cellOk(q, v, i) ? 'right' : isEmpty(q, x) ? 'empty' : 'wrong') as 'right' | 'wrong' | 'empty')
}

/** Logs a table answer: the value of each cell, and the expected values (truth tables as א/ש). */
export function logTableAnswer(q: Question, kind: LogKind, answer: string | string[] | undefined, attempt?: number) {
  const v = Array.isArray(answer) ? answer : decode(q, answer)
  const show = (x: string) => (isFill(q) ? x : SHOW[x as keyof typeof SHOW] || '?')
  const correct = complete(q, v) && v.every((_, i) => cellOk(q, v, i))
  logTable(q, kind, v.map(show), expected(q).map(show), correct, attempt, slips(q, v))
}

/** The colours of a checked table: misspelled cells and wrong ones show the right value. */
const checkedMarks = (q: Question, v: string[]): Mark[] =>
  v.map((_, i) => (slip(q, v, i) ? 'spell' : cellOk(q, v, i) ? 'right' : 'reveal'))

/** Said next to a right answer: how the misspelled words are written. */
function SpellingNote({ q, values }: { q: Question; values: string[] }) {
  const words = slips(q, values)
  if (!words.length) return null
  return (
    <>
      <p className="principle">
        {words.length === 1 ? 'יש שגיאת כתיב במילה אחת. היא לא נחשבת טעות, וכך כותבים אותה:' : 'יש שגיאות כתיב בכמה מילים. הן לא נחשבות טעות, וכך כותבים אותן:'}
      </p>
      {words.map((w) => (
        <p key={w} className="principle" dir="ltr" lang="en">
          <strong>{w}</strong>
        </p>
      ))}
    </>
  )
}

/**
 * The explanation after a mistake. When every row has its own explanation, the rows that were wrong come first and
 * the others are folded; otherwise the whole explanation is shown.
 */
function MissedRows({ q, values }: { q: Question; values: string[] }) {
  const text = q.principle ?? ''
  let k = 0
  const ok = q.table!.rows.map((r) => r.filter((c) => c.blank).map(() => cellOk(q, values, k++)).every(Boolean))
  const notes = rowNotes(text, ok.length)
  if (!notes || ok.every((x) => x === ok[0])) return <Principle text={text} />
  const pick = (want: boolean) => notes.rows.filter((_, r) => ok[r] === want).join('\n\n')
  return (
    <>
      <Principle text={pick(false)} />
      {notes.general && <Principle text={notes.general} />}
      <details className="disclosure">
        <summary>ההסבר לשורות שענית עליהן נכון</summary>
        <div className="disclosure-body">
          <Principle text={pick(true)} />
        </div>
      </details>
    </>
  )
}

const nextValue = (v: string) => (v === 'T' ? 'F' : 'T')

const same = (a: string, b: string) => normalizeCell(a) === normalizeCell(b)

/** The options of one blank. With 'reveal' the right option is green and a wrong pick crossed out in red. */
function ChoiceButtons({
  opts,
  value,
  right,
  mark,
  locked,
  label,
  onPick,
}: {
  opts: string[]
  value: string
  right: string
  mark: Mark
  locked?: boolean
  label: string
  onPick: (v: string) => void
}) {
  return (
    <div className="cell-choices" role="radiogroup" aria-label={label}>
      {opts.map((opt) => {
        const picked = same(value, opt)
        const st = mark === 'reveal' ? (same(opt, right) ? 'right' : picked ? 'wrong' : '') : picked ? (mark ?? 'chosen') : ''
        return (
          <button
            key={opt}
            role="radio"
            aria-checked={picked}
            className={`cell-choice${st ? ` ${st}` : ''}`}
            disabled={locked}
            dir="auto"
            onClick={() => onPick(opt)}
          >
            {opt}
          </button>
        )
      })}
    </div>
  )
}

/** Hebrew that says what an English sentence should mean is read first, so it goes above the sentence. */
const meaningFirst = <C extends { blank?: boolean; text: string }>(row: C[]): C[] => {
  const isMeaning = (c: C) => !c.blank && /[א-ת]/.test(c.text)
  if (!row.some((c) => !c.blank && englishOnly(c.text))) return row
  return [...row.filter(isMeaning), ...row.filter((c) => !isMeaning(c))]
}

/** The table itself. `marks[i]` colours blank cell i; with 'reveal' it shows the right value. */
function Grid({
  q,
  values,
  marks = [],
  locked,
  onChange,
}: {
  q: Question
  values: string[]
  marks?: Mark[]
  locked?: boolean
  onChange?: (i: number, value: string) => void
}) {
  const t = q.table!
  const right = expected(q)
  const fill = isFill(q)
  let k = -1
  // Once the answers are shown, the rows that were wrong are marked, unless all of them were.
  let n = 0
  const wrongRows = t.rows.map((r) => r.filter((c) => c.blank).map(() => marks[n++] === 'reveal').some(Boolean))
  const missed = (r: number) => wrongRows[r] && !wrongRows.every(Boolean)
  const tag = <span className="row-tag" dir="rtl">כאן טעית</span>
  // Only options to tap: each row is the sentence, with its options under it, using the full width.
  if (fill && allChoices(q))
    return (
      <ol className="choice-rows">
        {t.rows.map((row, r) => {
          const english = row.some((c) => !c.blank && englishOnly(c.text))
          return (
            <li key={r} className={`choice-row${missed(r) ? ' missed' : ''}`} {...(english ? { dir: 'ltr' } : {})}>
              {missed(r) && tag}
              {meaningFirst(row).map((c, j) => {
                if (!c.blank)
                  return c.text.trim() ? (
                    <p key={j} className="choice-text" {...(/[א-ת]/.test(c.text) ? { dir: 'rtl' } : ltr(c.text))}>
                      <Inline text={c.text} />
                    </p>
                  ) : null
                k++
                const i = k
                return (
                  <ChoiceButtons
                    key={j}
                    opts={c.choices!}
                    value={values[i]}
                    right={right[i]}
                    mark={marks[i]}
                    locked={locked}
                    label={`שורה ${r + 1}`}
                    onPick={(v) => onChange?.(i, v)}
                  />
                )
              })}
            </li>
          )
        })}
      </ol>
    )
  // A table to fill whose sentences are all English reads left to right: the sentence, then the answer
  // cell on its right, where the reader's eye ends up. The Hebrew headings keep their own direction.
  const englishRows = fill && t.rows.every((row) => row.filter((c) => !c.blank).every((c) => englishOnly(c.text)))
  return (
    <div className="table-wrap tt-wrap">
      <table className={fill ? 'truth-table fill-table' : 'truth-table'} {...(englishRows ? { dir: 'ltr' } : {})}>
        <thead>
          <tr>
            {t.head.map((h, i) => (
              <th key={i} scope="col" {...(englishRows && !englishOnly(h) ? { dir: 'rtl' } : {})}>
                <Inline text={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((row, r) => (
            <tr key={r} className={missed(r) ? 'missed' : undefined}>
              {row.map((c, j) => {
                if (!c.blank)
                  return (
                    <td key={j} className="tt-given" {...(englishOnly(c.text) ? { dir: 'ltr', lang: 'en' } : {})}>
                      {j === row.findIndex((x) => !x.blank) && missed(r) && tag}
                      <Inline text={c.text} />
                    </td>
                  )
                k++
                const i = k
                const mark = marks[i]
                const where = `שורה ${r + 1}, עמודה ${t.head[j].replace(/[`*]/g, '')}`
                if (fill && c.choices)
                  return (
                    <td key={j}>
                      <ChoiceButtons opts={c.choices} value={values[i]} right={right[i]} mark={mark} locked={locked} label={where} onPick={(v) => onChange?.(i, v)} />
                    </td>
                  )
                if (fill) {
                  const numeric = /^-?[\d,.]+%?$/.test(right[i].trim())
                  return (
                    <td key={j}>
                      {mark === 'spell' ? (
                        <span className="fill-cell reveal spell" aria-label={`${where}: ${slip(q, values, i)?.answer}`}>
                          <bdi>{slip(q, values, i)?.answer}</bdi>
                          <s className="fill-was">{values[i]}</s>
                        </span>
                      ) : mark === 'reveal' ? (
                        <span className="fill-cell reveal" aria-label={`${where}: ${right[i]}`}>
                          <bdi>{right[i]}</bdi>
                          {values[i] && <s className="fill-was">{values[i]}</s>}
                        </span>
                      ) : mark === 'right' && locked ? (
                        // Plain text, so an answer of several words is shown to its end.
                        <span className="fill-cell right" aria-label={`${where}: ${values[i]}`}>
                          <bdi>{values[i]}</bdi>
                        </span>
                      ) : (
                        <input
                          className={`fill-cell${mark ? ` ${mark}` : ''}${values[i].length > 9 ? ' long' : ''}`}
                          value={values[i]}
                          readOnly={locked}
                          inputMode={numeric ? 'decimal' : 'text'}
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          dir="auto"
                          aria-label={where}
                          onChange={(e) => onChange?.(i, e.target.value)}
                        />
                      )}
                    </td>
                  )
                }
                const v = (mark === 'reveal' ? q.answerId[i] : values[i]) as 'T' | 'F' | '-'
                return (
                  <td key={j}>
                    <button
                      className={`tt-cell ${v === '-' ? 'is-empty' : v === 'T' ? 'is-t' : 'is-f'}${mark ? ` ${mark}` : ''}`}
                      disabled={locked}
                      aria-label={`${where}: ${SAY[v]}`}
                      onClick={() => onChange?.(i, nextValue(values[i]))}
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

const Legend = ({ q }: { q: Question }) => (
  <p className="meta tt-legend">
    {isFill(q) && allChoices(q) ? (
      'בכל שורה, הקש על האפשרות הנכונה.'
    ) : isFill(q) ? (
      `מלא את התאים הריקים.${expected(q).some((v) => /\d/.test(v)) ? ' במספרים אפשר לכתוב עם פסיקים או בלעדיהם.' : ''}`
    ) : (
      <>
        לחיצה על תא מחליפה בין <strong>א</strong> (אמת) ל<strong>ש</strong> (שקר).
      </>
    )}
  </p>
)

const sameCell = (q: Question, a: string, b: string) => (isFill(q) ? same(a, b) : a === b)

const setAt = (v: string[], i: number, x: string) => v.map((y, k) => (k === i ? x : y))

/** Practice: fill, check; one more try after a miss; after two misses the right table is shown. */
export function PracticeTable({ q }: { q: Question }) {
  const p = useProgress()
  const tries = p.tries[q.id] ?? []
  const { solved, failed, done } = practiceState(tries, q.answerId)
  const last = tries[tries.length - 1]
  const lastV = last ? decode(q, last) : null
  const [draft, setDraft] = useState<string[]>(() => decode(q, last))
  const verdictRef = useRef<HTMLDivElement>(null)
  // Learning memory (off by default): one attempt per try; the try after feedback is guided.
  const remember = useAttempt(done ? null : { item: q.id, mode: 'practice', queue: null }, tries.length)

  useEffect(() => {
    if (tries.length) verdictRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [tries.length])

  // After a miss, cells still holding the checked wrong value stay red until changed.
  const marks: Mark[] = draft.map((_, i) => {
    if (lastV && slip(q, draft, i) && encodeTry(q, draft).split('|')[i] === normalizeCell(lastV[i])) return 'spell'
    if (solved) return 'right'
    if (failed) return cellOk(q, draft, i) ? 'right' : 'reveal'
    if (lastV && sameCell(q, draft[i], lastV[i]) && !cellOk(q, lastV, i)) return 'wrong'
    return undefined
  })
  const wrongCount = lastV && !done ? lastV.filter((_, i) => !cellOk(q, lastV, i)).length : 0
  const full = complete(q, draft)
  const same = last === encodeTry(q, draft)

  return (
    <div className="card question tt-question">
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      {!done && <Legend q={q} />}
      <Grid q={q} values={draft} marks={marks} locked={done} onChange={(i, x) => setDraft((d) => setAt(d, i, x))} />
      {q.after && q.after.length > 0 && (
        <div className="prose">
          <Blocks blocks={q.after} />
        </div>
      )}
      {!done && (
        <button
          className="btn primary"
          disabled={!full || same}
          onClick={() => {
            logTableAnswer(q, 'practice', draft, tries.length + 1)
            remember(practiceTry(q, draft) === q.answerId, tries.length ? 'hint' : 'none')
            tryAnswer(q.id, practiceTry(q, draft), q.answerId)
            addSpellings(q.id, slips(q, draft).filter((w) => !lastV?.some((x) => x.includes(w))))
          }}
        >
          {!full ? 'מלא את כל התאים' : same ? 'שנה תא כדי לבדוק שוב' : 'בדיקה'}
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
            <SpellingNote q={q} values={draft} />
            <Principle text={q.principle} />
          </div>
        )}
        {failed && (
          <div className="verdict wrong">
            <p className="verdict-line">{revealLine(q)}</p>
            <SpellingNote q={q} values={draft} />
            <MissedRows q={q} values={draft} />
          </div>
        )}
      </div>
    </div>
  )
}

/** Quiz: fill freely; feedback only after submission (reveal). */
export function QuizTable({ q, reveal }: { q: Question; reveal?: boolean }) {
  const p = useProgress()
  const values = decode(q, p.choices[q.id])
  const marks: Mark[] | undefined = reveal ? checkedMarks(q, values) : undefined
  const correct = tableCorrect(q, p.choices[q.id])
  return (
    <>
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      {!reveal && <Legend q={q} />}
      <Grid
        q={q}
        values={values}
        marks={marks}
        locked={reveal}
        onChange={(i, x) => choose(q.id, encode(q, setAt(values, i, x)))}
      />
      {q.after && q.after.length > 0 && (
        <div className="prose">
          <Blocks blocks={q.after} />
        </div>
      )}
      {reveal && (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`}>
          <p className="verdict-line">{correct ? 'נכון.' : revealLine(q)}</p>
          <SpellingNote q={q} values={values} />
          <MissedRows q={q} values={values} />
        </div>
      )}
    </>
  )
}

/** Spaced review, and the practice after an exam: one check, then the answer. */
export function ReviewTable({ q, kind, onAnswer }: { q: Question; kind: LogKind; onAnswer: (correct: boolean) => void }) {
  const [draft, setDraft] = useState<string[]>(() => decode(q, undefined))
  const [checked, setChecked] = useState(false)
  const correct = draft.every((_, i) => cellOk(q, draft, i))
  const marks: Mark[] | undefined = checked ? checkedMarks(q, draft) : undefined
  const full = complete(q, draft)
  return (
    <div className="card question tt-question">
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      {!checked && <Legend q={q} />}
      <Grid q={q} values={draft} marks={marks} locked={checked} onChange={(i, x) => setDraft((d) => setAt(d, i, x))} />
      {!checked ? (
        <button
          className="btn primary"
          disabled={!full}
          onClick={() => {
            setChecked(true)
            logTableAnswer(q, kind, draft)
            addSpellings(q.id, slips(q, draft))
            onAnswer(correct)
          }}
        >
          {full ? 'בדיקה' : 'מלא את כל התאים'}
        </button>
      ) : (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`} aria-live="polite">
          <p className="verdict-line">{correct ? 'נכון!' : revealLine(q)}</p>
          <SpellingNote q={q} values={draft} />
          <MissedRows q={q} values={draft} />
        </div>
      )}
    </div>
  )
}

/** Where a "spell:<question id>:<word>" item comes from: the sentence, with only the word missing. Null when it is gone. */
export function spellingItem(key: string, find: (qid: string) => Question | undefined) {
  const [, qid, word] = key.split(':')
  const q = find(qid)
  if (!q?.table || !word) return null
  for (const row of q.table.rows)
    for (const c of row)
      for (const answer of c.blank && !c.choices ? (c.v ?? '').split(' / ') : []) {
        const parts = answer.split(' ')
        const at = parts.findIndex((x) => x.toLowerCase() === word)
        if (at < 0) continue
        const gap = parts.map((x, i) => (i === at ? '___' : x)).join(' ')
        const text = row.find((x) => !x.blank && x.text.includes('___'))?.text.replace('___', gap) ?? gap
        return { q, word: parts[at], text }
      }
  return null
}

/** Spaced review of one word that was misspelled: the sentence, the first letter and the length, and one try. */
export function ReviewSpelling({ q, word, text, onAnswer }: { q: Question; word: string; text: string; onAnswer: (correct: boolean) => void }) {
  const [draft, setDraft] = useState('')
  const [checked, setChecked] = useState(false)
  const correct = same(draft, word)
  return (
    <form
      className="card question"
      onSubmit={(e) => {
        e.preventDefault()
        if (checked || !draft.trim()) return
        setChecked(true)
        logTable({ ...q, skill: 'איות' }, 'spelling', [draft], [word], correct)
        onAnswer(correct)
      }}
    >
      <p className="recall-prompt">כתוב את המילה החסרה, ושים לב לאיות.</p>
      <p dir="ltr" lang="en">
        <Inline text={text} />
      </p>
      <p className="meta">
        המילה מתחילה באות <bdi>{word[0]}</bdi>, ויש בה {word.length} אותיות.
      </p>
      <input
        className={`fill-cell spell-input${checked ? (correct ? ' right' : ' wrong') : ''}`}
        value={draft}
        readOnly={checked}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        dir="ltr"
        aria-label="המילה החסרה"
        onChange={(e) => setDraft(e.target.value)}
      />
      {!checked ? (
        <button className="btn primary" disabled={!draft.trim()}>
          בדיקה
        </button>
      ) : (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`} aria-live="polite">
          <p className="verdict-line">{correct ? 'נכון!' : 'לא מדויק. כך כותבים את המילה:'}</p>
          {!correct && (
            <p className="principle" dir="ltr" lang="en">
              <strong>{word}</strong>
            </p>
          )}
        </div>
      )}
    </form>
  )
}
