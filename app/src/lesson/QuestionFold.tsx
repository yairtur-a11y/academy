// A question after it was answered: a row that says how it went, and a tap opens its answers and feedback (the owner,
// 26.12.2026). Used by the quiz of a unit, by the results of an exam, and at the end of every round of practice.
import type { ReactNode } from 'react'
import type { Block } from '../content'
import { Chevron } from '../ui/Rows'
import { Inline } from '../ui/Text'

const words = (blocks: Block[]): string =>
  blocks
    .map((b) => ('blocks' in b ? words(b.blocks) : 'items' in b ? b.items.filter((x) => typeof x === 'string').join(' ') : 'text' in b ? b.text : ''))
    .filter(Boolean)
    .join(' ')
    .replace(/\*\*|==|`/g, '')

/** What the question asks, without the case before it: the last paragraph that is a question, or the last one with words. */
export function askedIn(prompt: Block[]): string {
  const lines = prompt.map((b) => words([b])).filter(Boolean)
  return lines.findLast((x) => x.trim().endsWith('?')) ?? lines.at(-1) ?? ''
}

export type FoldState = 'right' | 'wrong' | 'part' | 'open'
const LABEL: Record<FoldState, string> = { right: 'נכון', wrong: 'לא נכון', part: 'נכון חלקית', open: 'שאלת כתיבה' }
const MARK: Record<FoldState, string> = { right: '✓', wrong: '✗', part: '½', open: '✎' }

/**
 * `now`: the question is being answered, so it is drawn alone, without the row. At the end of the round the same element
 * becomes a row, and what was answered in it stays.
 */
export function QuestionFold({ title, sub, state, now, hidden, children }: { title: ReactNode; sub?: string; state: FoldState; now?: boolean; hidden?: boolean; children: ReactNode }) {
  return (
    <li hidden={hidden}>
      <details className="row-open" open={now}>
        <summary className="map-lesson" hidden={now}>
          <span className={`map-mark ${state}`} aria-hidden="true">
            {MARK[state]}
          </span>
          <span className="map-text">
            <span className="map-title q-asked">{title}</span>
            <span className="sr-only">{LABEL[state]}</span>
            {sub && (
              <span className="meta">
                <Inline text={sub} />
              </span>
            )}
          </span>
          <Chevron />
        </summary>
        <div className={now ? undefined : 'q-opened'}>{children}</div>
      </details>
    </li>
  )
}
