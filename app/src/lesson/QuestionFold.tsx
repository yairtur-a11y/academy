// The questions of a test after it was handed in: a short list, and a tap on a question opens its answers and feedback
// (the owner, 26.12.2026). Used by the quiz of a unit and by the exams.
import type { ReactNode } from 'react'
import type { Block } from '../content'

/** The words of the question alone, for the closed row. */
const words = (blocks: Block[]): string =>
  blocks
    .map((b) => ('blocks' in b ? words(b.blocks) : 'items' in b ? b.items.filter((x) => typeof x === 'string').join(' ') : 'text' in b ? b.text : ''))
    .filter(Boolean)
    .join(' ')
    .replace(/\*\*|==|`/g, '')

export type FoldState = 'right' | 'wrong' | 'part' | 'open'
const LABEL: Record<FoldState, string> = { right: 'נכון', wrong: 'לא נכון', part: 'נכון חלקית', open: 'שאלת כתיבה' }

export function QuestionFold({ n, prompt, state, children }: { n: number; prompt: Block[]; state: FoldState; children: ReactNode }) {
  return (
    <details className="q-fold">
      <summary>
        <span className="q-fold-head">
          <span className="q-fold-n">שאלה {n}</span>
          <span className={`q-fold-state ${state}`}>{LABEL[state]}</span>
        </span>
        {/* The question itself is written in full inside, so the short text goes away once it is open. */}
        <span className="q-fold-text">{words(prompt)}</span>
      </summary>
      {children}
    </details>
  )
}
