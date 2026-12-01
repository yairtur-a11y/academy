import { Fragment, type ReactNode } from 'react'
import type { Block } from './content'

// Latin words, logical symbols and formulas inside Hebrew text are isolated as LTR runs,
// so parentheses and punctuation around them keep their right-to-left order.
const LTR_RUN = /[A-Za-z][A-Za-z0-9 →↔⇔¬∧∨'’.\-]*[A-Za-z0-9]|[A-Za-z]/g

function isolate(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(LTR_RUN)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(
      <bdi dir="ltr" key={`${key}-${i++}`}>
        {m[0]}
      </bdi>,
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** Renders inline text: **bold** plus LTR isolation. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/\*\*/)
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <strong key={i}>{isolate(part, `b${i}`)}</strong> : <Fragment key={i}>{isolate(part, `t${i}`)}</Fragment>,
      )}
    </>
  )
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => (
        <BlockView key={i} b={b} />
      ))}
    </>
  )
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case 'p':
      return (
        <p>
          <Inline text={b.text} />
        </p>
      )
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
    case 'ol':
    case 'ul': {
      const Tag = b.t
      return (
        <Tag>
          {b.items.map((it, i) => (
            <li key={i}>
              <Inline text={it} />
            </li>
          ))}
        </Tag>
      )
    }
    case 'table':
      return (
        <div className="table-wrap" role="region" aria-label="טבלה" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {b.head.map((h, i) => (
                  <th key={i} scope="col">
                    <Inline text={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className={r[0].startsWith('סך הכול') ? 'total' : undefined}>
                  {r.map((c, j) =>
                    j === 0 ? (
                      <th key={j} scope="row">
                        <Inline text={c} />
                      </th>
                    ) : (
                      <td key={j} className={b.align[j] ? 'num' : undefined}>
                        <Inline text={c} />
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'details':
      return (
        <details className="disclosure">
          <summary>
            <Inline text={b.summary} />
          </summary>
          <div className="disclosure-body">
            <Blocks blocks={b.blocks} />
          </div>
        </details>
      )
  }
}
