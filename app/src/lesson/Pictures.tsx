// Pictures inside an explanation: which situations a claim allows, who is connected to whom, and what to check
// in order, what each side gains, how to think from the last decision back, whether there is a sum both sides agree to,
// how one number becomes another, what a sum is made of, when a profit and its money come,
// which deadline decides, who holds whom, how much each side gets at every price, and which words of a clause differ. They show and ask nothing, and the text around them says the same (app/scripts/pictures.mjs).
import { Fragment } from 'react'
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

// Numbers as in a financial report: a comma for thousands, and brackets for a sum below zero.
const digits = (n: number) => Math.abs(n).toLocaleString('en-US')
const report = (n: number) => (n < 0 ? `(${digits(n)})` : digits(n))

/** Starts at the right, as Hebrew is read. Each step begins where the one above it ended, and a stop is measured from zero. */
export function Bridge({ b }: { b: Of<'bridge'> }) {
  return (
    <ul className="bridge">
      {b.rows.map((r, i) => (
        <li key={i} className={r.kind}>
          <span>
            <Inline text={r.text} />
          </span>
          <bdi dir="ltr">{r.kind === 'minus' ? `-${digits(r.n)}` : r.kind === 'plus' ? `+${digits(r.n)}` : report(r.n)}</bdi>
          <div aria-hidden="true">
            <i style={{ insetInlineStart: `${r.at}%`, inlineSize: `${r.width}%` }} />
            <b style={{ insetInlineStart: `${b.zero}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Parts({ b }: { b: Of<'parts'> }) {
  return (
    <div className="parts">
      {b.rows.map((r, i) => (
        <div key={i}>
          <p>
            <span>
              <Inline text={r.text} />
            </span>
            {r.parts.length > 1 && (
              <small>
                {b.total}: <bdi>{digits(r.sum)}</bdi>
              </small>
            )}
          </p>
          <div className="parts-bar" aria-hidden="true">
            {r.parts.map((p) => (
              <i key={p.name} className={`part-${p.colour}`} style={{ inlineSize: `${p.width}%` }} />
            ))}
          </div>
          <ul>
            {r.parts.map((p) => (
              <li key={p.name}>
                <i className={`part-${p.colour}`} />
                {p.name}: <bdi>{digits(p.n)}</bdi>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function Timing({ b }: { b: Of<'timing'> }) {
  return (
    <table className="timing">
      <thead>
        <tr>
          {b.periods.map((p) => (
            <th key={p} scope="col">
              {p}
            </th>
          ))}
          <th scope="col">סך הכול</th>
        </tr>
      </thead>
      {b.rows.map((r) => (
        <tbody key={r.text}>
          <tr>
            <th colSpan={b.periods.length + 1} scope="rowgroup">
              <Inline text={r.text} />
            </th>
          </tr>
          <tr>
            {r.cells.map((c, i) => (
              <td key={i} className={c.n < 0 ? 'down' : c.n ? 'up' : undefined}>
                <div aria-hidden="true">{c.n !== 0 && <i style={{ blockSize: `${c.size}%` }} />}</div>
                <bdi dir="ltr">{c.n < 0 ? `-${digits(c.n)}` : c.n ? `+${digits(c.n)}` : '0'}</bdi>
              </td>
            ))}
            <td className="timing-sum">
              <bdi dir="ltr">{r.sum < 0 ? `-${digits(r.sum)}` : r.sum ? `+${digits(r.sum)}` : '0'}</bdi>
            </td>
          </tr>
        </tbody>
      ))}
    </table>
  )
}

export function Deadlines({ b }: { b: Of<'deadlines'> }) {
  return (
    <div className="deadlines">
      <ul>
        {b.rows.map((r) => (
          <li key={r.text} className={r.decides ? 'decides' : undefined}>
            <span>
              <Inline text={r.text} />
            </span>
            <small>{r.from === r.to ? `${b.unit} ${r.from}` : `מ${b.unit} ${r.from} עד ${b.unit} ${r.to}`}</small>
            <div aria-hidden="true">
              <i className={r.from === r.to ? 'moment' : undefined} style={{ insetInlineStart: `${r.at}%`, inlineSize: `${r.width}%` }} />
              {b.line !== null && <b style={{ insetInlineStart: `${b.line}%` }} />}
            </div>
          </li>
        ))}
      </ul>
      {b.says && <p>{b.says}</p>}
    </div>
  )
}

const BOX = { w: 104, h: 42, row: 100, width: 336 }
/** A dashed arrow is a debt, unless a word on it says what it is: a payment, a licence, a right that has to pass. */
function structureLegend(b: Of<'structure'>) {
  const edges = b.rows.flatMap((r) => r.edges)
  const arrows = edges.filter((e) => e.kind === 'owes')
  if (!arrows.length) return 'קו: מי שלמעלה מחזיק במי שמתחתיו.'
  const arrow = arrows.every((e) => e.label) ? 'חץ מקווקו: קשר אחר, לפי המילה שכתובה עליו.' : 'חץ מקווקו: מי חייב למי.'
  if (arrows.length < edges.length) return `קו רציף: מי מחזיק במי. ${arrow}`
  return arrow.replace('קשר אחר', 'קשר')
}

export function Structure({ b }: { b: Of<'structure'> }) {
  return (
    <div className="structure">
      {b.rows.map((r, i) => {
        // the first name in a row is on the right, as Hebrew is read
        const place = new Map(r.levels.flatMap((l, k) => l.map((n, j) => [n.name, { x: BOX.width - ((j + 0.5) * BOX.width) / l.length, y: 1 + k * BOX.row, k }] as const)))
        const height = (r.levels.length - 1) * BOX.row + BOX.h + 2
        return (
          <figure key={i}>
            <figcaption>
              <Inline text={r.text} />
            </figcaption>
            <svg viewBox={`0 0 ${BOX.width} ${height}`} role="img" aria-label={`${plain(r.text)}. ${r.edges.map((e) => e.says).join('. ')}`}>
              {r.edges.map((e, j) => {
                const [f, t] = [place.get(e.from)!, place.get(e.to)!]
                const beside = f.k === t.k
                const side = Math.sign(t.x - f.x)
                const down = Math.sign(t.k - f.k)
                // someone who both holds and owes the same company gets two lines, side by side
                const twin = !beside && r.edges.some((x) => x.kind !== e.kind && [x.from, x.to].sort().join() === [e.from, e.to].sort().join())
                const shift = twin ? (e.kind === 'holds' ? 26 : -26) : 0
                const [x1, y1, x2, y2] = beside
                  ? [f.x + (side * BOX.w) / 2, f.y + BOX.h / 2, t.x - (side * BOX.w) / 2, t.y + BOX.h / 2]
                  : [f.x + shift, down > 0 ? f.y + BOX.h : f.y, t.x + shift, down > 0 ? t.y : t.y + BOX.h]
                const turn = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
                return (
                  <g key={j} className={[e.kind, e.fresh && 'fresh'].filter(Boolean).join(' ')}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} />
                    {e.kind === 'owes' && <path d="M0 0L-9 -5L-9 5Z" transform={`translate(${x2} ${y2}) rotate(${turn})`} />}
                    {e.label && (
                      <text x={x1 + (x2 - x1) * (beside ? 0.5 : 0.42)} y={beside ? y1 - 8 : y1 + (y2 - y1) * 0.42 + 4}>
                        {e.label}
                      </text>
                    )}
                  </g>
                )
              })}
              {r.levels.flat().map((n) => {
                const { x, y } = place.get(n.name)!
                return (
                  <g key={n.name} className="box">
                    <rect x={x - BOX.w / 2} y={y} width={BOX.w} height={BOX.h} rx={6} />
                    {n.lines.map((l, j) => (
                      <text key={j} x={x} y={y + (n.lines.length > 1 ? 18 + j * 16 : 26)}>
                        {l}
                      </text>
                    ))}
                  </g>
                )
              })}
            </svg>
            {r.note && (
              <p className="pic-note">
                <Inline text={r.note} />
              </p>
            )}
          </figure>
        )
      })}
      <p className="pic-note">
        {structureLegend(b)}
        {b.marked && ' קו עבה: מה השתנה.'}
      </p>
    </div>
  )
}

/** Prices grow from left to right, as on any chart. Each line has its own pattern, so colour is not needed to tell them apart. */
const CHART = { left: 40, right: 306, top: 12, bottom: 158 }
export function Curve({ b }: { b: Of<'curve'> }) {
  const x = (n: number) => CHART.left + ((n - b.left) / (b.right - b.left)) * (CHART.right - CHART.left)
  const y = (n: number) => CHART.bottom - (n / b.top) * (CHART.bottom - CHART.top)
  // the two ends always get their number, and the others when there is room
  const shown: number[] = [b.left, b.right]
  for (const t of b.ticks) if (shown.every((s) => Math.abs(x(s) - x(t)) > 24)) shown.push(t)
  return (
    <figure className="curve">
      <p className="curve-names">
        {b.rows.map((r, i) => (
          <span key={r.name}>
            <svg viewBox="0 0 28 8" aria-hidden="true">
              <line className={`line-${i}`} x1={0} y1={4} x2={28} y2={4} />
            </svg>
            {r.name}
          </span>
        ))}
      </p>
      <p className="pic-note">לגובה: {b.y}.</p>
      <svg viewBox="0 0 320 180" role="img" aria-label={b.says.join(' ') || `${b.x}, ${b.y}`}>
        {b.ticks.map((t) => (
          <line key={t} className="grid" x1={x(t)} y1={CHART.top} x2={x(t)} y2={CHART.bottom} />
        ))}
        <path className="axis" d={`M${CHART.left} ${CHART.top}V${CHART.bottom}H${CHART.right}`} />
        {[...new Set([0, b.top, ...b.rows.flatMap((r) => r.points.filter((p, i) => r.points[i + 1]?.[1] === p[1]).map((p) => p[1]))])]
          .filter((n, i, all) => i < 2 || all.slice(0, i).every((m) => Math.abs(y(m) - y(n)) > 14))
          .map((n) => (
            <text key={n} className="at-side" x={CHART.left - 6} y={y(n) + 4}>
              {digits(n)}
            </text>
          ))}
        {shown.map((t) => (
          <text key={t} x={x(t)} y={CHART.bottom + 17}>
            {digits(t)}
          </text>
        ))}
        {b.rows.map((r, i) => (
          <polyline key={r.name} className={`line-${i}`} points={r.points.map((p) => `${x(p[0])},${y(p[1])}`).join(' ')} />
        ))}
      </svg>
      <p className="pic-note curve-x">לרוחב: {b.x}.</p>
      {b.says.length > 0 && (
        <ul>
          {b.says.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      )}
    </figure>
  )
}

export function Wording({ b }: { b: Of<'wording'> }) {
  return (
    <div className="wording">
      {b.rows.map((r, i) => (
        <div key={i}>
          <p>
            <Inline text={r.text} />
          </p>
          <blockquote className={r.english ? 'clause' : undefined} dir={r.english ? 'ltr' : undefined} lang={r.english ? 'en' : undefined}>
            {r.pieces.map((p, j) => (
              <Fragment key={j}>
                {j > 0 && ' '}
                {p.differs ? <mark>{p.text}</mark> : p.text}
              </Fragment>
            ))}
          </blockquote>
          {r.note && (
            <p className="pic-note">
              <Inline text={r.note} />
            </p>
          )}
        </div>
      ))}
    </div>
  )
}
