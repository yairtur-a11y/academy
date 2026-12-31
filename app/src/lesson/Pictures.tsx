// Pictures inside an explanation: which situations a claim allows, who is connected to whom, and what to check
// in order, what each side gains, how to think from the last decision back, and whether there is a sum both sides agree to. They show and ask nothing, and the text around them says the same (app/scripts/pictures.mjs).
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

/** A loss is said in words: a minus sign gets lost next to Hebrew. */
const amount = (n: number) => (n < 0 ? `הפסד של ${-n}` : `${n}`)
const forWhom = (name: string) => (name === 'אני' ? 'בשבילי' : `בשביל ${name}`)

export function Payoff({ b }: { b: Of<'payoff'> }) {
  const two = b.rows[0][0].pay.length === 2
  const stable = b.mark === 'stable'
  const isStable = (best: boolean[]) => stable && best.every(Boolean)
  const legend = {
    me: `מודגש: מה הכי טוב ${forWhom(b.names[0])}, בכל עמודה.`,
    them: `מודגש: מה הכי טוב ${forWhom(b.names[1])}, בכל שורה.`,
    both: 'מודגש: מה הכי טוב לכל צד, מול כל בחירה של האחר.',
    stable: b.rows.some((r) => r.some((c) => isStable(c.best))) ? 'מודגש: מה הכי טוב לכל צד. במסגרת: תא שבו שני המספרים מודגשים.' : 'מודגש: מה הכי טוב לכל צד. אין תא שבו שני המספרים מודגשים.',
  }[b.mark]
  return (
    <figure className="payoff">
      {two && (
        <p className="payoff-names">
          {b.names.map((n, k) => (
            <span key={n}>
              <i className={k ? 'them' : 'me'} />
              {n}
            </span>
          ))}
        </p>
      )}
      <table>
        <thead>
          <tr>
            <td />
            {b.theirs.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.rows.map((r, i) => (
            <tr key={i}>
              <th scope="row">{b.mine[i]}</th>
              {r.map((c, j) => (
                <td key={j} className={isStable(c.best) ? 'stable' : undefined}>
                  <span className="payoff-pair">
                    {c.pay.map((n, k) => {
                      const text = <bdi dir="ltr">{n}</bdi>
                      return c.best[k] ? (
                        <strong key={k} className={k ? 'them' : 'me'}>
                          {text}
                        </strong>
                      ) : (
                        <span key={k}>{text}</span>
                      )
                    })}
                  </span>
                  {isStable(c.best) && <small>יציב</small>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="pic-note">{legend}</figcaption>
    </figure>
  )
}

export function Turns({ b }: { b: Of<'turns'> }) {
  return (
    <ol className="path turns">
      {b.steps.map((s, i) => (
        <li key={i}>
          <p className="turns-when">
            {i === 0 ? 'ההחלטה האחרונה' : i === b.steps.length - 1 ? 'ההחלטה הראשונה' : 'ההחלטה שלפניה'} · {s.who}
          </p>
          <p className="path-ask">
            <Inline text={s.ask} />
          </p>
          <ul>
            {s.options.map((o) => (
              <li key={o.text} className={o.best ? 'best' : undefined}>
                <span>
                  <Inline text={o.text} />
                  {o.note && <small>{o.note}</small>}
                </span>
                <b>{amount(o.pay)}</b>
                <span className="turns-mark">{o.best ? '✓ עדיף' : ''}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

/** Numbers grow from left to right, as on any number line. The side that takes "70 and up" is on top, the side that gives "up to 100" under it. */
export function Range({ b }: { b: Of<'range'> }) {
  return (
    <div className="range">
      {b.rows.map((r, i) => {
        const [low, high] = r.from.at < r.to.at ? [r.from, r.to] : [r.to, r.from]
        return (
          <div key={i}>
            <p>
              <Inline text={r.text} />
            </p>
            <p className="payoff-names">
              <span>
                <i className="them" />
                {r.from.name}: {r.from.at} ומעלה
              </span>
              <span>
                <i className="me" />
                {r.to.name}: עד {r.to.at}
              </span>
            </p>
            <div className="range-line" aria-hidden="true">
              <i className={low === r.from ? 'range-both' : 'range-gap'} style={{ left: `${low.pct}%`, width: `${high.pct - low.pct}%` }} />
              <i className="them" style={{ left: `${r.from.pct}%`, right: 0 }} />
              <i className="me" style={{ left: 0, width: `${r.to.pct}%` }} />
              <b style={{ right: `${100 - low.pct}%` }}>{low.at}</b>
              <b style={{ left: `${high.pct}%` }}>{high.at}</b>
            </div>
            <p className="range-says">{r.says}</p>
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
