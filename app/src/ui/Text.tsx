import { boldColon, splitEnglishQuotes } from './lead-in.ts'
import { Fragment, useState, type ReactNode } from 'react'
import { glossary, type Block } from '../content'
import { ToolBlock } from '../tools/LearningTools'
import { openTerm } from './ui'
import { Bridge, Curve, Deadlines, Links, Parts, Path, Payoff, Range, States, Structure, Timing, Turns, Wording } from '../lesson/Pictures'

// ---------- glossary links ----------
// Terms are marked as [[term|text as written]] before rendering, so linking stays a pure step.

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A multi-word term also matches with the definite article inside it ("מאגר האופציות" for
// "מאגר אופציות"), and Latin terms match in any letter case ("carry" for "Carry").
// A term that ends in a Latin letter also matches its English plural ("LPs" for "LP").
const termPattern = (t: string) => escape(t).replace(/ (?=[א-ת])/g, ' ה?') + (/[A-Za-z]$/.test(t) ? 's?' : '')
const termKey = (s: string) => s.toLowerCase().replace(/ ה(?=[א-ת])/g, ' ')
// Built once per course: the glossary changes when another course is opened.
let reFor: typeof glossary | null = null
let termRe: RegExp | null = null
let termByKey = new Map<string, string>()
function termRegExp() {
  if (reFor !== glossary) {
    reFor = glossary
    termByKey = new Map(
      glossary.flatMap((g) => {
        const k = termKey(g.term)
        return /[a-z]$/.test(k) ? [[k + 's', g.term] as const, [k, g.term] as const] : [[k, g.term] as const]
      }),
    )
    termRe = glossary.length
      ? new RegExp(
          // optional Hebrew prefix letters (ה, ו, ב, ל, מ, ש, כ), whole word only. As few as possible, so a
          // term that starts with one of them wins (״מרווח גולמי״ is ״מרווח״, not מ + ״רווח גולמי״)
          `(^|[^א-תA-Za-z])([והבלמשכ]{0,2}?)(${[...glossary]
            .map((g) => g.term)
            .sort((a, b) => b.length - a.length)
            .map(termPattern)
            .join('|')})(?![א-תA-Za-z])`,
          'gi',
        )
      : null
  }
  return termRe
}

function markText(text: string, seen: Set<string>) {
  const re = termRegExp()
  if (!re) return text
  return text.replace(re, (all, before: string, prefix: string, written: string) => {
    const term = termByKey.get(termKey(written))
    if (!term || seen.has(term)) return all
    seen.add(term)
    return `${before}[[${term}|${prefix}${written}]]`
  })
}

/** Returns a copy of the blocks where the first appearance of each glossary term is marked as a link. */
export function markTerms(blocks: Block[], seen: Set<string>): Block[] {
  return blocks.map((b): Block => {
    switch (b.t) {
      case 'p':
        return { ...b, text: markText(b.text, seen) }
      case 'ol':
      case 'ul':
        return { ...b, items: b.items.map((i) => markText(i, seen)) }
      case 'quote':
        return { ...b, blocks: markTerms(b.blocks, seen) }
      default:
        return b
    }
  })
}

function withTerms(text: string, key: string): ReactNode[] {
  const parts = text.split(/\[\[([^|\]]+)\|([^\]]+)\]\]/)
  if (parts.length === 1) return isolate(text, key)
  const out: ReactNode[] = []
  for (let i = 0; i < parts.length; i += 3) {
    out.push(...isolate(parts[i], `${key}-${i}`))
    if (parts[i + 1])
      out.push(
        <button key={`${key}-term-${i}`} className="term" onClick={() => openTerm(parts[i + 1])}>
          {parts[i + 2]}
        </button>,
      )
  }
  return out
}

// Latin words, logical symbols and formulas inside Hebrew text are isolated as LTR runs,
// so parentheses and punctuation around them keep their right-to-left order.
// Covers terms like "M&A", "Pre-Money", "S&P 500", "Earn-out", and amounts like "$10M" or "12.5x".
const LTR_RUN =
  /[$€£]?\d[\d,.]*[A-Za-z]+(?![A-Za-z])|[$€£]\d[\d,.]*|[A-Za-z][A-Za-z0-9 →↔⇔¬∧∨'’.\-&/]*[A-Za-z0-9]|[A-Za-z]/g

/** `formula` in the Markdown becomes one LTR-isolated run; other Latin runs are isolated automatically. */
function isolate(text: string, key: string): ReactNode[] {
  if (text.includes('`')) {
    const parts = text.split(/`([^`]+)`/)
    return parts.flatMap((part, i): ReactNode[] =>
      i % 2 === 1
        ? [
            <bdi dir="ltr" className="formula" key={`${key}-f${i}`}>
              {part}
            </bdi>,
          ]
        : isolateLatin(part, `${key}-${i}`),
    )
  }
  return isolateLatin(text, key)
}

// An English quotation between Hebrew gershayim (״Section 3.14(c) of the …״) is one LTR run,
// so its own punctuation and parentheses keep their order. Only multi-word quotes with no Hebrew letters
// qualify, starting with a Latin letter or digit, so the gap between two short quotes (״P״, ״Q״) never matches.
const EN_QUOTE = /״([A-Za-z0-9][^״֐-׿]*\s[^״֐-׿]*[^\s״])״/

/** An English sentence: starts with a capital letter and has four words or more. A shorter or
 *  lowercase run ("used to", "when it comes to food") is a phrase and stays inside the Hebrew line. */
const isSentence = (s: string) => /^[A-Z]/.test(s.trim()) && s.trim().split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).length >= 4

function isolateLatin(text: string, key: string): ReactNode[] {
  const q = text.match(EN_QUOTE)
  if (q && q.index !== undefined) {
    const end = q.index + q[0].length
    return [
      ...isolateLatin(text.slice(0, q.index), `${key}-a`),
      '״',
      <bdi dir="ltr" lang="en" className={`latin${isSentence(q[1]) ? ' sentence' : ''}`} key={`${key}-q`}>
        {q[1]}
      </bdi>,
      '״',
      ...isolateLatin(text.slice(end), `${key}-b`),
    ]
  }
  const out: ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(LTR_RUN)) {
    if (m.index < last) continue
    if (m.index > last) out.push(...checkMarks(text.slice(last, m.index), `${key}-m${i}`))
    // A whole English sentence: it ends where the text ends, or with its own . ? or ! , which it takes
    // with it. A run that the Hebrew sentence goes on after ("Could you tell me, ולכן …") stays in the line.
    const rest = text.slice(m.index + m[0].length)
    const end = rest.match(/^[.?!]/)?.[0] ?? (rest.trim() === '' ? '' : null)
    const sentence = isSentence(m[0]) && end !== null
    const tail = sentence ? end! : ''
    out.push(
      <bdi dir="ltr" className={`latin${sentence ? ' sentence' : ''}`} key={`${key}-${i++}`}>
        {m[0] + tail}
      </bdi>,
    )
    last = m.index + m[0].length + tail.length
  }
  if (last < text.length) out.push(...checkMarks(text.slice(last), `${key}-m${i}`))
  return out
}

// ✓ after a correct example and ✗ after a wrong one are coloured, so they stand out on the phone.
function checkMarks(text: string, key: string): ReactNode[] {
  if (!/[✓✗]/.test(text)) return [text]
  return text.split(/([✓✗])/).map((part, i) =>
    part === '✓' ? (
      <span className="mark-ok" aria-label="נכון" key={`${key}-${i}`}>
        ✓
      </span>
    ) : part === '✗' ? (
      <span className="mark-bad" aria-label="שגוי" key={`${key}-${i}`}>
        ✗
      </span>
    ) : (
      part
    ),
  )
}

/**
 * ==word== is highlighted: the word that changes between two forms, like Are → was.
 * In a wrong example (its text has ✗) the highlight is red instead of yellow.
 */
/** A blank to fill in is written "___" in the content; it shows as one continuous line, not three dashes. */
function withMarks(text: string, key: string, bad = false): ReactNode[] {
  const segs = text.split(/(_{3,})/)
  if (segs.length === 1) return marks(text, key, bad)
  return segs.flatMap((s, i): ReactNode[] =>
    i % 2 === 1 ? [<span key={`${key}-u${i}`} className="blank" role="img" aria-label="מקום ריק" />] : marks(s, `${key}-u${i}`, bad),
  )
}
function marks(text: string, key: string, bad: boolean): ReactNode[] {
  const parts = text.split(/==([^=]+)==/)
  if (parts.length === 1) return withTerms(text, key)
  return parts.flatMap((part, i): ReactNode[] => {
    if (i % 2 === 0) return withTerms(part, `${key}-${i}`)
    // ==תנאי: …== and ==תוצאה: …==: the two parts of a rule, each always in its own colour
    const role = part.match(/^(תנאי|תוצאה): /)
    return [
      <mark key={`${key}-m${i}`} className={role ? (role[1] === 'תנאי' ? 'part-if' : 'part-then') : bad ? 'hl bad' : 'hl'}>
        {withTerms(role ? part.slice(role[0].length) : part, `${key}-m${i}`)}
      </mark>,
    ]
  })
}

// ---------- English inside Hebrew ----------
// Each English run inside a line is wrapped in Unicode isolate marks (LRI … PDI). Without
// them the browser lets punctuation drift: two English words with only punctuation between
// them merge into one run, and an English sentence that ends a Hebrew line shows its period
// before its first word (".carefully"). A whole English sentence (a capital letter, three
// words or more) keeps its final period inside the run; a word or phrase leaves it to the
// Hebrew sentence, as Hebrew text does. The marks are invisible and pass through **bold**
// and ==highlight==. Glossary links ([[term|text]]) and code (`…`) are left as they are.
const LRI = '\u2066'
const PDI = '\u2069'
const MARK = String.raw`(?:\*\*|==)`
const ENGLISH_RUN = new RegExp(
  String.raw`[A-Za-z](?:[A-Za-z0-9'’_\-/]|${MARK}|…|\.\.\.|[ ,]+(?=${MARK}*[A-Za-z0-9_])|[.?!:;]+ +(?=${MARK}*[A-Za-z]))*` +
    String.raw`(?:${MARK}*[.?!]+(?=${MARK}*(?:$|\s|[)״"”'’])))?`,
  'g',
)
function isolateRun(run: string): string {
  // Markup that closes after the English (bold, highlight) stays outside the isolate.
  const [, body, marks, stop] = run.match(/^([\s\S]*?)((?:\*\*|==)*)([.?!]*)$/) as RegExpMatchArray
  const sentence = /^[A-Z]/.test(body) && (body.match(/ /g) ?? []).length >= 2
  return sentence && !marks ? LRI + body + stop + PDI : LRI + body + PDI + marks + stop
}
export function isolateEnglish(text: string): string {
  if (!/[A-Za-z]/.test(text)) return text
  return text
    .split(/(\[\[[^\]]*\]\]|`[^`]*`)/)
    .map((part, i) => (i % 2 === 1 ? part : part.replace(ENGLISH_RUN, isolateRun)))
    .join('')
}

/** Renders inline text: **bold**, ==highlight== and LTR isolation. */
export function Inline({ text: raw }: { text: string }) {
  const quotes = splitEnglishQuotes(raw)
  if (quotes)
    return (
      <>
        {quotes.map((q, i) =>
          q.english ? (
            <span key={i} className="en-line" dir="ltr" lang="en">
              "<Inline text={q.text} />"
            </span>
          ) : (
            <Inline key={i} text={q.text} />
          ),
        )}
      </>
    )
  const text = isolateEnglish(raw)
  const parts = text.split(/\*\*/)
  const bad = raw.includes('✗')
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <Fragment key={i}>
            <strong>{withMarks(boldColon(part)[0], `b${i}`, bad)}</strong>
            {boldColon(part)[1]}
          </Fragment>
        ) : (
          <Fragment key={i}>{withMarks(part, `t${i}`, bad)}</Fragment>
        ),
      )}
    </>
  )
}

/**
 * Why each option is right or wrong, shown inside the verdict box under the question
 * (never under the option itself). With several options, each gets its own paragraph that
 * opens with its letter and whether it is right ("א׳ - התשובה הנכונה."), and an English
 * sentence inside it stands on its own line (see .option-why in styles). A lone explanation
 * goes without its label, and a leading "נכון." is dropped because the label or verdict line says it.
 */
export function OptionWhy({ items }: { items: { label: string; text: string; correct?: boolean }[] }) {
  const one = items.length === 1
  return (
    <div className={`option-why${one ? ' one' : ''}`}>
      {items.map((it) => {
        const text = it.text.replace(/^\s*נכון[.!:,]\s*/, '')
        if (!text) return null
        return (
          <p className="verdict-why" key={it.label}>
            {!one && (
              <strong className="why-label">
                {it.label}
                {it.correct === undefined ? '' : it.correct ? ' - התשובה הנכונה' : ' - תשובה שגויה'}.{' '}
              </strong>
            )}
            <Inline text={text} />
          </p>
        )
      })}
    </div>
  )
}

/**
 * Question feedback: each paragraph (split on blank lines) on its own line, English lines left to
 * right. Paragraphs that start with "- " are list items, grouped into one bulleted list.
 */
export function Principle({ text }: { text: string }) {
  const parts = text.split(/\n{2,}/).filter((t) => t.trim())
  const out: ReactNode[] = []
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith('- ')) {
      const items: string[] = []
      while (i < parts.length && parts[i].startsWith('- ')) items.push(parts[i++].slice(2))
      i--
      out.push(
        <ul key={i} className="principle principle-list">
          {items.map((t, j) => (
            <li key={j} {...ltr(t)}>
              <Inline text={t} />
            </li>
          ))}
        </ul>,
      )
    } else
      out.push(
        <p key={i} className="principle" {...ltr(parts[i])}>
          <Inline text={parts[i]} />
        </p>,
      )
  }
  return <>{out}</>
}

const STEP = /^(\d+)\.\s+(.+)$/

/**
 * A heading that starts with a number ("#### 1. דבר") opens a numbered card: the number in a
 * circle, the title, and every block up to the next heading. Other blocks render as they are.
 */
export function Blocks({ blocks }: { blocks: Block[] }) {
  const out: ReactNode[] = []
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    const m = b.t === 'h' ? b.text.match(STEP) : null
    if (!m) {
      out.push(<BlockView key={i} b={b} />)
      continue
    }
    const body: Block[] = []
    while (i + 1 < blocks.length && blocks[i + 1].t !== 'h') body.push(blocks[++i])
    out.push(
      <section key={i} className="step-card">
        <h4 className="step-title">
          <span className="step-num" aria-hidden="true">
            {m[1]}
          </span>
          <span className="summary-text">
            <span className="sr-only">{m[1]}. </span>
            <Inline text={m[2]} />
          </span>
        </h4>
        {body.map((x, j) => (
          <BlockView key={j} b={x} />
        ))}
      </section>,
    )
  }
  return <>{out}</>
}

function CalculationCard({ title, expression }: { title: string; expression: string }) {
  const rows: { operator: string; term: string }[] = []
  let depth = 0
  let start = 0
  let operator = '='

  for (let i = 0; i < expression.length; i++) {
    const character = expression[i]
    if (character === '(') depth++
    if (character === ')') depth--
    if (depth === 0 && '+-−±×÷*/'.includes(character) && expression[i - 1] === ' ' && expression[i + 1] === ' ') {
      rows.push({ operator, term: expression.slice(start, i).trim() })
      operator = character
      start = i + 1
    }
  }
  rows.push({ operator, term: expression.slice(start).trim() })

  return (
    <div className="calculation-card" dir={/[א-ת]/.test(title + expression) ? 'rtl' : 'ltr'}>
      <strong><Inline text={title.trim()} /></strong>
      <ul>
        {rows.map(({ operator, term }, index) => (
          <li key={index}>
            <bdi dir="ltr" className="calculation-sign">{operator}</bdi>
            <span><Inline text={term} /></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * A paragraph, list item or table cell of two English words or more, with no Hebrew, is a line of English:
 * it runs left to right. A lone term ("Pre-Money", "$10M") keeps the cell's direction.
 */
/** English with no Hebrew: two or more English words, or a single English word on its own (an option like "losing"). */
export const englishOnly = (s: string) =>
  !/[֐-׿]/.test(s) &&
  (/[A-Za-z]+[^A-Za-z֐-׿]+[A-Za-z]+/.test(s) || /^[^A-Za-z]*[A-Za-z]{2,}(?:['’-][A-Za-z]+)*[^A-Za-z]*$/.test(s))
export const ltr = (s: string) => (englishOnly(s) ? ({ dir: 'ltr', lang: 'en' } as const) : {})

/** The words of a cell, for whoever listens to the screen. */
const plain = (s: string) => s.replace(/\*\*|==|`/g, '')

type TableBlock = Extract<Block, { t: 'table' }>
type Cover = { hidden: (row: number, col: number) => boolean; show: (row: number, col: number) => void }

function TableView({ b, cover }: { b: TableBlock; cover?: Cover }) {
  // A table whose first column is English (a phrase and its meaning) reads left to right:
  // the English on the left, the Hebrew on the right. Hebrew cells keep their own direction.
  // A formula in code marks (`P`) is not English: such tables keep the right-to-left order.
  const leftToRight = b.rows.length > 0 && b.rows.every((r) => englishOnly(r[0]) && !/^`[^`]*`$/.test(r[0].trim()))
  // A column that holds both Hebrew and English cells keeps them all on the right, under each other.
  const mixed = b.head.map((_, j) => b.rows.some((r) => englishOnly(r[j] ?? '')) && b.rows.some((r) => /[֐-׿]/.test(r[j] ?? '')))
  const sideOf = (j: number) => (mixed[j] ? { textAlign: 'right' as const } : undefined)
  const dirOf = (c: string) => (englishOnly(c) ? ltr(c) : leftToRight ? ({ dir: 'rtl' } as const) : {})
  return (
    <div className="table-wrap" role="region" aria-label="טבלה" tabIndex={0}>
      <table {...(leftToRight ? { dir: 'ltr' } : {})}>
        <thead>
          <tr>
            {b.head.map((h, i) => (
              <th
                key={i}
                scope="col"
                {...dirOf(h)}
                style={leftToRight && !mixed[i] && englishOnly(b.rows[0][i] ?? '') ? { textAlign: 'left' } : undefined}
              >
                <Inline text={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.rows.map((r, i) => (
            <tr key={i} className={r[0].startsWith('סך הכול') ? 'total' : r.slice(1).every((c) => !c) ? 'ahead' : undefined}>
              {r.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" {...dirOf(c)} style={sideOf(j)}>
                    <Inline text={c} />
                  </th>
                ) : (
                  <td key={j} className={[b.align[j] && 'num', c && cover?.hidden(i, j) && 'covered'].filter(Boolean).join(' ') || undefined} {...dirOf(c)} style={sideOf(j)}>
                    {c && cover?.hidden(i, j) ? (
                      <>
                        {/* the answer keeps its place, so nothing on the page moves when it is shown */}
                        <span aria-hidden="true">
                          <Inline text={c} />
                        </span>
                        <button aria-label={`הצגת התשובה: ${plain(r[0])}, ${plain(b.head[j])}`} onClick={() => cover.show(i, j)}>
                          ?
                        </button>
                      </>
                    ) : (
                      <Inline text={c} />
                    )}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** What to remember from a chapter. The learner can cover the answers in its table and show them one by one: nothing is scored or saved. */
function Keep({ b }: { b: Extract<Block, { t: 'keep' }> }) {
  const [shown, setShown] = useState<string[] | null>(null) // null: not testing
  const cells = b.table?.rows.reduce((n, r) => n + r.slice(1).filter(Boolean).length, 0) ?? 0
  const testing = shown !== null && shown.length < cells
  return (
    <div className="keep">
      <p>
        <Inline text={b.text} />
      </p>
      {b.table && (
        <>
          <div className="keep-title">
            <strong>{b.filled === undefined ? 'טבלת סיכום' : 'טבלה מתעדכנת'}</strong>
            {b.filled !== undefined && (
              <span>
                {b.filled} מתוך {b.table.rows.length} שורות
              </span>
            )}
            {cells > 0 && <button onClick={() => setShown(testing ? null : [])}>{testing ? 'הצג הכול' : 'בחן את עצמך'}</button>}
          </div>
          {testing && <p className="keep-hint">נסה להיזכר, ואז לחץ על סימן השאלה.</p>}
          <TableView b={b.table} cover={testing ? { hidden: (i, j) => !shown.includes(`${i}-${j}`), show: (i, j) => setShown([...shown, `${i}-${j}`]) } : undefined} />
        </>
      )}
    </div>
  )
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case 'p': {
      const equation = b.text.match(/^`([^`=]+)\s+=\s+([^`=]+)`$/)
      if (equation) return <CalculationCard title={equation[1]} expression={equation[2]} />
      return (
        <p {...ltr(b.text)}>
          <Inline text={b.text} />
        </p>
      )
    }
    case 'h':
      return (
        <h4>
          <Inline text={b.text} />
        </h4>
      )
    case 'quote':
      return (
        <blockquote>
          <Blocks blocks={b.blocks} />
        </blockquote>
      )
    case 'clause':
      return (
        <blockquote className="clause" dir="ltr" lang="en">
          {b.text}
        </blockquote>
      )
    case 'ol':
    case 'ul': {
      const Tag = b.t
      return (
        <Tag>
          {b.items.map((it, i) => (
            <li key={i} {...ltr(it)}>
              <Inline text={it} />
            </li>
          ))}
        </Tag>
      )
    }
    case 'table':
      return <TableView b={b} />
    case 'keep':
      return <Keep b={b} />
    // Outside "נסה עכשיו" (a reinforcement lesson) the options are read, and the answer is in the fold after them.
    case 'pick':
      return <BlockView b={{ t: 'ul', items: b.options }} />
    case 'states':
      return <States b={b} />
    case 'links':
      return <Links b={b} />
    case 'path':
      return <Path b={b} />
    case 'payoff':
      return <Payoff b={b} />
    case 'turns':
      return <Turns b={b} />
    case 'range':
      return <Range b={b} />
    case 'bridge':
      return <Bridge b={b} />
    case 'parts':
      return <Parts b={b} />
    case 'timing':
      return <Timing b={b} />
    case 'deadlines':
      return <Deadlines b={b} />
    case 'structure':
      return <Structure b={b} />
    case 'curve':
      return <Curve b={b} />
    case 'wording':
      return <Wording b={b} />
    case 'tool':
      return <ToolBlock kind={b.kind} id={b.id} data={b.data} />
    case 'details':
      return (
        <details className="disclosure">
          <summary>
            {/* one flex item: English words inside the title must not split it into columns */}
            <span className="summary-text">
              <Inline text={b.summary} />
            </span>
          </summary>
          <div className="disclosure-body">
            <Blocks blocks={b.blocks} />
          </div>
        </details>
      )
  }
}
