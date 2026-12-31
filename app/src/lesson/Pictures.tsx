// Pictures inside an explanation: which situations a claim allows, who is connected to whom, and what to check
// in order. They show and ask nothing, and the text around them says the same (app/scripts/pictures.mjs).
import type { Block } from '../content'
import { Inline } from '../ui/Text'

type Of<T extends Block['t']> = Extract<Block, { t: T }>
const plain = (s: string) => s.replace(/\*\*/g, '')

export function States({ b }: { b: Of<'states'> }) {
  return (
    <div className="states">
      {b.rows.map((r, i) => {
        const on = r.marks.filter(Boolean).length
        const off = r.marks.length - on
        return (
          <div key={i}>
            <p>
              <Inline text={r.text} />
            </p>
            <div className="states-row" role="img" aria-label={[on && `${b.on}: ${on}`, off && `${b.off}: ${off}`].filter(Boolean).join(', ')}>
              {r.marks.map((m, j) => (
                <span key={j} className={m ? 'on' : undefined}>
                  {m ? '✓' : ''}
                </span>
              ))}
            </div>
            {r.note && (
              <p className="pic-note">
                <Inline text={r.note} />
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

const COL = 78
export function Links({ b }: { b: Of<'links'> }) {
  const cols = Math.max(...b.rows.flatMap((r) => [r.from.length, r.to.length]))
  const width = cols * COL
  // the first one is on the right, as Hebrew is read
  const x = (i: number, n: number) => width - ((width - n * COL) / 2 + (i + 0.5) * COL)
  return (
    <div className={cols > 2 ? 'links wide' : 'links'}>
      {b.rows.map((r, i) => (
        <figure key={i}>
          <figcaption>
            <Inline text={r.text} />
          </figcaption>
          <svg viewBox={`0 0 ${width} 118`} style={{ maxInlineSize: Math.min(300, cols * 150) }} role="img" aria-label={`${plain(r.text)} ${r.links.map(([f, t]) => `${r.from[f]} - ${r.to[t]}`).join(', ')}`}>
            {r.links.map(([f, t], j) => (
              <line key={j} x1={x(f, r.from.length)} y1={30} x2={x(t, r.to.length)} y2={88} />
            ))}
            {r.from.map((name, j) => (
              <g key={name} className={r.links.some(([f]) => f === j) ? 'who' : 'who off'}>
                <rect x={x(j, r.from.length) - 34} y={3} width={68} height={28} rx={14} />
                <text x={x(j, r.from.length)} y={22}>
                  {name}
                </text>
              </g>
            ))}
            {r.to.map((name, j) => (
              <g key={name} className="what">
                <rect x={x(j, r.to.length) - 36} y={87} width={72} height={28} rx={6} />
                <text x={x(j, r.to.length)} y={106}>
                  {name}
                </text>
              </g>
            ))}
          </svg>
          {r.note && (
            <p className="pic-note">
              <Inline text={r.note} />
            </p>
          )}
        </figure>
      ))}
    </div>
  )
}

export function Path({ b }: { b: Of<'path'> }) {
  return (
    <ol className="path">
      {b.steps.map((s, i) => {
        // the answer that ends the path first, and then the one that goes on to the next question
        const answers = [{ a: 'כן', text: s.yes }, { a: 'לא', text: s.no }].sort((p, q) => Number(p.text === null) - Number(q.text === null))
        return (
          <li key={i}>
            <p className="path-ask">
              <Inline text={s.ask} />
            </p>
            {answers.map(({ a, text }) => (
              <p key={a} className={text === null ? 'path-on' : undefined}>
                <strong>{a}</strong>
                <span>{text === null ? 'ממשיכים לשאלה הבאה' : <Inline text={text} />}</span>
              </p>
            ))}
          </li>
        )
      })}
    </ol>
  )
}
