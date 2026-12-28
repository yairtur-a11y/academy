import { useState, type ReactNode } from 'react'
import type { Block, Option } from '../content'
import { logTool } from '../storage/log'
import { setToolState, useProgress } from '../storage/progress'
import { Blocks, Inline, OptionWhy } from '../ui/Text'
import {
  answerTo, averageOf, bestPack, chain, dealPay, offersOf, packPay, playTable, playTalk, playTree, priceFrom, rand, rivalOf, roundsOf,
  totals, tryPlan, worth,
  type MoveTree, type Offer, type Pack, type Pay, type Plan, type Rival, type Table,
} from './game-core.ts'

// ```game: decide against an opponent that reacts, and see what the choices led to.
// The game itself is replayed from the seed and the moves (game-core.ts). There is no score: only the question
// after the game goes to the answer log.

type Base = {
  prompt: Block[]
  names: [string, string]
  unit: string
  guess: { prompt: Block[]; options: string[] | null } | null
  rule: Block[]
  question: { prompt: Block[]; options: Option[]; answerId: string; why: Record<string, string>; skill: string } | null
  explain: Block[]
}
type TableGame = Base & {
  shape: 'table'
  before: Record<number, Block[]>
  table: Table
  hideEnd: boolean
  revealAt: number
  dice: number[] | null
  plans: Plan[]
  chainFrom: number | null
}
type MovesGame = Base & { shape: 'moves'; tree: MoveTree; pile: number | null }
type OfferGame = Base & { shape: 'offer'; words: [string, string] } & (
    | { pack: Pack; offer?: undefined }
    | { pack?: undefined; offer: Offer; label: string; offerUnit: string; compare: number[] }
  )
export type Game = TableGame | MovesGame | OfferGame

type MoveValue = number | string | number[]
/** `guess` and `answer` are the first ones, and playing again does not erase them. */
type State = { seed: number; plays: number; moves: MoveValue[]; guess?: string; answer?: string; skipped?: boolean }

const fmt = (n: number) => (Math.abs(n) < 1e-9 ? 0 : n).toLocaleString('en-US', { maximumFractionDigits: 1 })
const N = ({ v, unit = '' }: { v: number; unit?: string }) => (
  <>
    <bdi dir="ltr">{fmt(v)}</bdi>
    {unit && ` ${unit}`}
  </>
)
const newSeed = () => Math.floor(Math.random() * 1e9)

export function GameTool({ id, d }: { id: string; d: Game }) {
  const p = useProgress()
  const saved = p.tools[id] as State | undefined
  const [fresh] = useState(newSeed)
  const s: State = saved ?? { seed: fresh, plays: 0, moves: [] }
  const set = (next: Partial<State>) => setToolState(id, { ...s, ...next })
  const play = { d, s, seed: s.seed + s.plays * 7919, move: (m: MoveValue) => set({ moves: [...s.moves, m] }) }
  const guessing = !!d.guess && s.guess === undefined
  const view = d.shape === 'table' ? tableView({ ...play, d }) : d.shape === 'moves' ? movesView({ ...play, d }) : d.pack ? packView({ ...play, d }) : offerView({ ...play, d })
  const ended = view.done || !!s.skipped
  const q = d.question

  return (
    <>
      {d.prompt.length > 0 && (
        <div className="prose tool-prompt">
          <Blocks blocks={d.prompt} />
        </div>
      )}
      {d.unit && <p className="meta">התוצאות ב{d.unit}.</p>}
      {view.board}
      {guessing ? (
        <Guess guess={d.guess!} onDone={(guess) => set({ guess })} />
      ) : (
        <>
          {view.play}
          {view.done && (
            <div className="tool-explain" aria-live="polite">
              <p className="eyebrow">מה קרה</p>
              {s.guess && (
                <p>
                  <strong>שיערת לפני המשחק</strong>: <Inline text={s.guess} />
                </p>
              )}
              {view.result}
              {(view.rule || d.rule.length > 0) && (
                <>
                  <p className="game-sub">
                    <strong>הכלל שלפיו פעל המשחק</strong>
                  </p>
                  {view.rule && <p>{view.rule}</p>}
                  <div className="prose">
                    <Blocks blocks={d.rule} />
                  </div>
                </>
              )}
              {view.compare}
            </div>
          )}
        </>
      )}
      {ended && !guessing && q && <After q={q} answer={s.answer} onAnswer={(answer) => {
        const mine = q.options.find((o) => o.id === answer)!
        const right = q.options.find((o) => o.id === q.answerId)!
        logTool(id, 'game', `${mine.label} ${mine.text}`, mine === right, `${right.label} ${right.text}`, q.skill)
        set({ answer })
      }} />}
      {ended && !guessing && (!q || s.answer) && (
        <div className="tool-explain" aria-live="polite">
          <p className="eyebrow">הסבר</p>
          <div className="prose">
            <Blocks blocks={d.explain} />
          </div>
        </div>
      )}
      {!guessing && (
        <div className="game-foot">
          {(view.done || (s.skipped && s.moves.length > 0)) && (
            <button className="btn" onClick={() => set({ plays: s.plays + 1, moves: [] })}>
              שחק שוב
            </button>
          )}
          {!ended && (
            <button className="link" onClick={() => set({ skipped: true })}>
              לעבור ישר להסבר
            </button>
          )}
        </div>
      )}
    </>
  )
}

function Guess({ guess, onDone }: { guess: NonNullable<Base['guess']>; onDone: (g: string) => void }) {
  const [text, setText] = useState('')
  return (
    <div className="game-guess">
      <p className="case-title">לפני שמשחקים</p>
      <div className="prose case-question">
        <Blocks blocks={guess.prompt} />
      </div>
      {guess.options ? (
        <div className="game-choices">
          {guess.options.map((o) => (
            <button key={o} className="btn" onClick={() => onDone(o)}>
              <Inline text={o} />
            </button>
          ))}
        </div>
      ) : (
        <>
          <textarea className="writing" dir="rtl" rows={2} value={text} aria-label="ההשערה שלך" placeholder="מה לדעתך יקרה, ולמה?" onChange={(e) => setText(e.target.value)} />
          <button className="btn primary" disabled={!text.trim()} onClick={() => onDone(text.trim())}>
            להתחיל לשחק
          </button>
        </>
      )}
      <p>
        <button className="link" onClick={() => onDone('')}>
          להמשיך בלי לשער
        </button>
      </p>
    </div>
  )
}

function After({ q, answer, onAnswer }: { q: NonNullable<Base['question']>; answer?: string; onAnswer: (id: string) => void }) {
  return (
    <div className="case-step game-after">
      <p className="case-title">שאלה אחרי המשחק</p>
      <div className="prose case-question">
        <Blocks blocks={q.prompt} />
      </div>
      <div className="options" role="radiogroup" aria-label="שאלה אחרי המשחק">
        {q.options.map((o) => {
          const picked = answer === o.id
          const state = answer ? (o.id === q.answerId ? 'right' : picked ? 'wrong' : 'other') : ''
          return (
            <div key={o.id} className={`option ${state}`}>
              <button role="radio" aria-checked={picked} className="option-btn" disabled={!!answer} onClick={() => onAnswer(o.id)}>
                <span className="opt-label" aria-hidden="true">
                  {o.label}
                </span>
                <span className="opt-text">
                  <Inline text={o.text} />
                </span>
                {state === 'right' && <span className="opt-mark">{picked ? 'נכון' : 'התשובה הנכונה'}</span>}
                {state === 'wrong' && <span className="opt-mark">הבחירה שלך</span>}
              </button>
            </div>
          )
        })}
      </div>
      {answer && (
        <div className={`verdict ${answer === q.answerId ? 'right' : 'wrong'}`} aria-live="polite">
          <OptionWhy items={q.options.map((o) => ({ label: o.label, text: q.why[o.id] ?? '', correct: o.id === q.answerId }))} />
        </div>
      )}
    </div>
  )
}

/** What each shape gives to the frame above. `play` has the buttons and the history. */
type View = { board: ReactNode; play: ReactNode; done: boolean; result: ReactNode; rule: ReactNode; compare: ReactNode }
type Play<G> = { d: G; s: State; seed: number; move: (m: MoveValue) => void }

const Both = ({ names, pay, unit }: { names: [string, string]; pay: [number, number | null]; unit?: string }) => (
  <span className="game-pay">
    <span>
      {names[0]} <strong><N v={pay[0]} unit={unit} /></strong>
    </span>
    {pay[1] !== null && (
      <span>
        {names[1]} <strong><N v={pay[1]} unit={unit} /></strong>
      </span>
    )}
  </span>
)

/** One line for each round or offer so far. */
const History = ({ children }: { children: ReactNode[] }) =>
  children.length ? <ol className="game-history" aria-live="polite">{children}</ol> : null

/** "What would have happened": a short table, a label and its results. */
function Compare({ title, head, rows }: { title: string; head: string[]; rows: { label: ReactNode; cells: (string | number)[]; on?: boolean }[] }) {
  return (
    <>
      <p className="game-sub">
        <strong>{title}</strong>
      </p>
      <div className="table-wrap">
        <table className="game-compare">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={r.on ? 'on' : ''}>
                <th scope="row">{r.label}</th>
                {r.cells.map((c, j) => (
                  <td key={j}>{typeof c === 'number' ? <N v={c} /> : c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------- table ----------

function ruleText(d: Table, r: Rival, them: string): string {
  switch (r.k) {
    case 'fixed':
      return `הבחירות של ${them} נקבעו מראש, ולא היו תלויות במה שבחרת.`
    case 'chance':
      return `הבחירות של ${them} נקבעו בהגרלה, בלי קשר למה שבחרת: ${d.theirs.map((o, i) => `״${o}״ ב-${r.weights[i]}% מהמקרים`).join(', ')}.`
    case 'copy':
      return `המשחק התחיל ב״${d.theirs[r.first]}״, ומהסבב השני ${them} חוזר על מה שאתה בחרת בסבב הקודם.`
    case 'grudge':
      return `כל עוד בחרת ״${d.theirs[r.good]}״, גם ${them} בחר כך. מהסבב שאחרי הבחירה האחרת הראשונה שלך, הבחירה הייתה ״${d.theirs[1 - r.good]}״ עד הסוף.`
    case 'reply':
      return `המשחק התחיל ב״${d.theirs[r.first]}״, ומהסבב השני ${them} בוחר את התשובה הטובה ביותר למה שבחרת בסבב הקודם.`
    case 'habits':
      return `בכל סבב נבדק מה בחרת הכי הרבה עד עכשיו, ו${them} בוחר את התשובה הטובה ביותר להרגל הזה.`
    case 'computed':
      return `${them} מחושב: הוא בוחר את מה שטוב לו לפי הטבלה, ומניח שגם אתה עושה כך.`
  }
}

const planName = (d: Table, x: Plan, one: boolean) =>
  x.k === 'always' ? `${one ? '' : 'תמיד '}${d.mine[x.move]}` : { copy: 'לחקות את הצד השני', forgive: 'לחקות, ולסלוח פעם אחת', grudge: 'לא לסלוח אחרי הפרה' }[x.k]

function tableView({ d, s, seed, move }: Play<TableGame>): View {
  const t = d.table
  const n = roundsOf(t, seed)
  const rival = rivalOf(t, s.plays)
  const rounds = playTable(t, rival, seed, (s.moves as number[]).slice(0, n))
  const at = rounds.length
  const done = at >= n
  const last = rounds[at - 1]
  const seen = at >= d.revealAt
  const cell = (c: [number, number | null]): [number, number | null] => (seen ? c : [c[0], null])
  const known = t.more === null && !d.hideEnd
  const sum = totals(t, rounds)
  const both = t.pay[0][0][1] !== null
  const one = n === 1
  const total: [number, number | null] = [sum[0], both ? sum[1] : null]

  return {
    done,
    board: (
      <div className="table-wrap">
        <table className="game-table">
          <thead>
            <tr>
              <td />
              {t.theirs.map((o) => (
                <th key={o} scope="col">
                  <span className="game-who">{d.names[1]}:</span> {o}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.mine.map((o, i) => (
              <tr key={o}>
                <th scope="row">
                  <span className="game-who">{d.names[0]}:</span> {o}
                </th>
                {t.theirs.map((_, j) => {
                  const on = last?.me === i && last.them === j
                  return (
                    <td key={j} className={on ? 'on' : ''}>
                      <Both names={d.names} pay={cell(t.pay[i][j])} />
                      {on && <span className="pick-mark">{one ? 'כאן נגמר' : `סבב ${at}`}</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
    play: (
      <>
        <History>
          {one
            ? []
            : rounds.map((r, i) => (
                <li key={i}>
                  <span className="game-round">סבב {i + 1}</span>
                  <span>
                    {d.names[0]}: {t.mine[r.me]}. {d.names[1]}: {t.theirs[r.them]}.
                  </span>
                  <Both names={d.names} pay={i + 1 >= d.revealAt ? t.pay[r.me][r.them] : [t.pay[r.me][r.them][0], null]} />
                </li>
              ))}
        </History>
        {!done && (
          <div className="game-turn">
            {d.before[at] && (
              <div className="prose game-news">
                <Blocks blocks={d.before[at]} />
              </div>
            )}
            <p className="case-title">
              {one ? 'הבחירה שלך' : `סבב ${at + 1}${known ? ` מתוך ${n}` : ''}`}
            </p>
            <p className="meta">
              הבחירה של {d.names[1]} כבר נקבעה, ותראה אותה אחרי שתבחר.
              {t.more !== null && ` אחרי כל סבב יש סיכוי של ${t.more}% לסבב נוסף.`}
              {d.hideEnd && ' מספר הסבבים לא ידוע לך.'}
            </p>
            <div className="game-choices">
              {t.mine.map((o, i) => (
                <button key={o} className="btn" onClick={() => move(i)}>
                  {o}
                </button>
              ))}
            </div>
            {d.dice && (
              <button
                className="link"
                onClick={() => {
                  let left = rand(newSeed()) * 100
                  move(Math.max(0, d.dice!.findIndex((w) => (left -= w) < 0)))
                }}
              >
                להגריל במקומי ({d.dice.map((w, i) => `${t.mine[i]} ${w}%`).join(', ')})
              </button>
            )}
          </div>
        )}
      </>
    ),
    result: (
      <p>
        <strong>{one ? 'התוצאה:' : `סך הכול ב-${n} סבבים:`}</strong> <Both names={d.names} pay={total} />
      </p>
    ),
    rule: ruleText(t, rival, d.names[1]) + (t.slip && t.slip <= n ? ` בסבב ${t.slip} הצד השני טעה, ונבחר ההפך ממה שהכלל קובע.` : ''),
    compare: (
      <>
        <Compare
          title={one ? 'מה היה קורה בכל בחירה שלך' : `אותו צד שני, אותם ${n} סבבים, ובחירה אחרת שלך`}
          head={['הבחירה', d.names[0], ...(both ? [d.names[1]] : [])]}
          rows={d.plans.map((x) => {
            const pay = tryPlan(t, rival, seed, x)
            return { label: planName(t, x, one), on: one && x.k === 'always' && x.move === last?.me, cells: [pay[0], ...(both ? [pay[1]] : [])] }
          })}
        />
        {d.chainFrom !== null && (
          <>
            <p className="game-sub">
              <strong>אם כל צד עונה בתורו במהלך הטוב ביותר שלו</strong>
            </p>
            <ol className="game-chain">
              {chain(t, d.chainFrom).map((x, i) => (
                <li key={i}>
                  {x.who === 'me' ? d.names[0] : d.names[1]}: {(x.who === 'me' ? t.mine : t.theirs)[x.move]}
                </li>
              ))}
            </ol>
            <p>כאן אין למי מהצדדים סיבה לשנות.</p>
          </>
        )}
      </>
    ),
  }
}

// ---------- moves ----------

function movesView({ d, s, move }: Play<MovesGame>): View {
  // The deck of chance stays the same across replays, so it uses the saved seed and not this game's.
  const { steps, at, pay } = playTree(d.tree, s.seed, s.plays, s.moves as number[])
  const first = steps.find((x) => x.node.who === 'me')
  const pile = d.pile !== null
  return {
    done: !!pay,
    board: null,
    play: (
      <>
        <History>
          {steps
            // What chance decided is told only at the end.
            .filter((x) => x.node.who !== 'chance' || pay)
            .map((x, i) => (
              <li key={i}>
                <span>
                  {x.node.who === 'me' ? `${d.names[0]}: ` : x.node.who === 'them' ? `${d.names[1]}: ` : 'מה שלא ידעת: '}
                  {x.move.label}.
                </span>
              </li>
            ))}
        </History>
        {at && (
          <div className="game-turn">
            {at.text && (
              <p className="case-question">
                <Inline text={at.text} />
              </p>
            )}
            <div className="game-choices">
              {at.moves.map((m, i) => (
                <button key={m.label} className="btn" onClick={() => move(i)}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </>
    ),
    result: pay && (
      <p>
        <strong>התוצאה</strong>: {pile ? (pay[0] ? 'ניצחת, כי לקחת את האחרון.' : `${d.names[1]} לקח את האחרון וניצח.`) : <Both names={d.names} pay={pay} />}
      </p>
    ),
    rule: d.tree.computed ? `${d.names[1]} מחושב: לפני כל מהלך נבדק מה יקרה עד סוף המשחק, ונבחר המהלך שמביא לו את התוצאה הטובה ביותר.` : null,
    compare: first && (
      <Compare
        title={pile ? 'לאן מוביל כל מהלך ראשון, אם שני הצדדים משחקים נכון' : 'לאן מובילה כל בחירה שלך, אם ממשיכים ממנה נכון'}
        head={pile ? ['המהלך', 'מי מנצח'] : ['הבחירה', d.names[0], d.names[1]]}
        rows={first.node.moves.map((m) => {
          const v = worth(d.tree, m)
          return { label: m.label, on: m === first.move, cells: pile ? [v[0] ? d.names[0] : d.names[1]] : [v[0], v[1]] }
        })}
      />
    ),
  }
}

// ---------- offer ----------

function Slider({ label, unit, offers, start, button, onOffer }: { label: string; unit: string; offers: number[]; start?: number; button: string; onOffer: (x: number) => void }) {
  const [i, setI] = useState(() => Math.max(0, start === undefined ? Math.floor((offers.length - 1) / 2) : offers.indexOf(start)))
  const nudge = (by: number) => setI(Math.min(offers.length - 1, Math.max(0, i + by)))
  return (
    <div className="sim">
      <label className="sim-input">
        <span className="sim-row">
          <span>{label}</span>
          <strong className="game-offer">
            <N v={offers[i]} unit={unit} />
          </strong>
        </span>
        <input type="range" dir="ltr" min={0} max={offers.length - 1} step={1} value={i} aria-valuetext={`${fmt(offers[i])} ${unit}`} onChange={(e) => setI(Number(e.target.value))} />
      </label>
      <div className="game-nudge">
        <button className="chip" disabled={i === 0} onClick={() => nudge(-1)}>
          פחות
        </button>
        <button className="chip" disabled={i === offers.length - 1} onClick={() => nudge(1)}>
          יותר
        </button>
      </div>
      <button className="btn primary" onClick={() => onOffer(offers[i])}>
        {button}
      </button>
    </div>
  )
}

function offerView(play: Play<Extract<OfferGame, { offer: Offer }>>): View {
  const { d, s, seed, move } = play
  const o = d.offer
  if (o.accept.k === 'mirror') return talkView(play)
  const u = d.offerUnit
  const compareBody = (mine: number | null): ReactNode => {
    const deckOf = !!o.hidden || o.accept.k === 'chance'
    const xs = [...new Set([...d.compare, ...(mine === null ? [] : [mine])])].sort((a, b) => a - b)
    return (
      <Compare
        title={deckOf ? 'הממוצע של כל הצעה' : 'מה היה קורה בהצעות אחרות'}
        head={o.hidden ? ['ההצעה', `כמה פעמים ${d.words[0]}`, `${d.names[0]}, על כל המקרים`] : o.accept.k === 'chance' ? ['ההצעה', 'סיכוי', `${d.names[0]}, בממוצע`] : ['ההצעה', 'התשובה', d.names[0], d.names[1]]}
        rows={xs.map((x) => {
          const a = averageOf(o, x)
          const cells = o.hidden
            ? [`${a.yes} מתוך ${a.n}`, a.all[0]]
            : o.accept.k === 'chance'
              ? [`${fmt(a.yes)}%`, a.all[0]]
              : [a.yes ? d.words[0] : d.words[1], a.all[0], a.all[1]]
          return { label: <N v={x} />, on: x === mine, cells }
        })}
      />
    )
  }

  // One offer against every hidden value: the result is an average, and not the luck of one round.
  if (o.hidden) {
    const x = s.moves[0] as number | undefined
    const a = x === undefined ? null : averageOf(o, x)
    return {
      done: !!a,
      board: null,
      play: a ? (
        <details className="disclosure">
          <summary>כל {a.n} המקרים</summary>
          <div className="disclosure-body">
            <Compare
              title={`ההצעה שלך: ${fmt(x!)}${u ? ` ${u}` : ''}`}
              head={[o.hidden.label, 'התשובה', d.names[0]]}
              rows={o.hidden.values.map((v) => {
                const r = answerTo(o, x!, v, seed, 0)
                return { label: <N v={v} />, cells: [r.ok ? d.words[0] : d.words[1], r.pay[0]] }
              })}
            />
          </div>
        </details>
      ) : (
        <>
          <p className="meta">ההצעה שלך תרוץ על {o.hidden.values.length} מקרים, ותראה את הממוצע ולא תוצאה של מקרה אחד.</p>
          <Slider label={d.label} unit={u} offers={offersOf(o)} button="להריץ את ההצעה" onOffer={move} />
        </>
      ),
      result: a && (
        <>
          <p>
            ההצעה <strong>{d.words[0]}</strong> ב-{a.yes} מתוך {a.n} מקרים.
          </p>
          {a.whenYes && (
            <p>
              הממוצע שלך כשההצעה {d.words[0]}: <strong><N v={a.whenYes[0]} unit={d.unit} /></strong>
            </p>
          )}
          <p>
            הממוצע שלך על כל המקרים: <strong><N v={a.all[0]} unit={d.unit} /></strong>
          </p>
        </>
      ),
      rule: null,
      compare: a && compareBody(x!),
    }
  }

  const tries = (s.moves as (number | string)[]).slice(0, o.tries)
  const left = tries.includes('leave')
  const answers = tries.filter((x): x is number => typeof x === 'number').map((x, i) => ({ x, ...answerTo(o, x, 0, seed, i) }))
  const last = answers[answers.length - 1]
  const done = left || !!last?.ok || answers.length >= o.tries
  return {
    done,
    board: null,
    play: (
      <>
        <History>
          {answers.map((a, i) => (
            <li key={i}>
              <span>
                ההצעה שלך: <N v={a.x} unit={u} />. {d.words[a.ok ? 0 : 1]}.
              </span>
            </li>
          ))}
        </History>
        {!done && (
          <>
            {o.tries > 1 && <p className="meta">הצעה {answers.length + 1} מתוך {o.tries}, לכל היותר.</p>}
            <Slider key={answers.length} start={last?.x} label={d.label} unit={u} offers={offersOf(o)} button="להציע" onOffer={move} />
            {answers.length > 0 && (
              <button className="link" onClick={() => move('leave')}>
                לסיים בלי הסכמה
              </button>
            )}
          </>
        )}
      </>
    ),
    result: (
      <p>
        <strong>{last?.ok && !left ? 'יש הסכמה.' : 'אין הסכמה.'}</strong>{' '}
        {last && <Both names={d.names} pay={last.pay} unit={d.unit} />}
      </p>
    ),
    rule: o.accept.k === 'chance' ? 'התשובה נקבעה בהגרלה לפי הסיכויים שבטבלה. הסיכויים הם המחשה, ולא נתון ממחקר.' : null,
    compare: compareBody(last?.x ?? null),
  }
}

/** The opponent that opens with a price and gives way as much as the learner does. */
function talkView({ d, s, move }: Play<Extract<OfferGame, { offer: Offer }>>): View {
  const o = d.offer
  const a = o.accept as Extract<Offer['accept'], { k: 'mirror' }>
  const { talk, standing, end } = playTalk(o, s.moves as (number | string)[])
  const price = end?.end === 'deal' ? end.price : null
  const WHY = { walked: `${d.names[1]} פרש אחרי ההצעה הראשונה.`, left: 'בחרת לסיים בלי עסקה.', over: 'נגמרו הסבבים בלי הסכמה.' }
  const u = d.offerUnit
  const first = talk[0]?.mine
  const opening = [...new Set([...d.compare, ...(first === undefined ? [] : [first])])].sort((x, y) => x - y)
  return {
    done: !!end,
    board: null,
    play: (
      <>
        <History>
          {[
            <li key="open">
              <span>
                {d.names[1]} פותח ב-<N v={a.open} unit={u} />.
              </span>
            </li>,
            ...talk.map((x, i) => (
              <li key={i}>
                <span>
                  ההצעה שלך: <N v={x.mine} unit={u} />. {d.names[1]}: <N v={x.theirs} unit={u} />.
                </span>
              </li>
            )),
          ]}
        </History>
        {!end && (
          <>
            <p className="meta">סבב {talk.length + 1} מתוך {o.tries}, לכל היותר.</p>
            <Slider key={talk.length} start={talk[talk.length - 1]?.mine} label={d.label} unit={u} offers={offersOf(o)} button="להציע" onOffer={move} />
            <div className="game-foot">
              <button className="btn" onClick={() => move('accept')}>
                לקבל <N v={standing} unit={u} />
              </button>
              <button className="link" onClick={() => move('leave')}>
                לסיים בלי עסקה
              </button>
            </div>
          </>
        )}
      </>
    ),
    result: end && (
      <>
        <p>
          <strong>{price === null ? WHY[end.end as keyof typeof WHY] : <>נסגרה עסקה ב-<N v={price} unit={u} />.</>}</strong>
        </p>
        <p>
          <Both names={d.names} pay={dealPay(o, price)} unit={d.unit} />
        </p>
      </>
    ),
    rule: (
      <>
        {d.names[1]} מוותר בכל סבב בדיוק כמו שאתה ויתרת, עד הגבול שלו: <N v={a.floor} unit={u} />. אם חזרת בך מהצעה ואחר כך חזרת אליה, זה לא נחשב ויתור חדש. הצעה ראשונה {a.open > a.floor ? 'נמוכה' : 'גבוהה'} מ-
        <N v={a.walk} unit={u} /> גורמת לו לפרוש.
      </>
    ),
    compare: (
      <Compare
        title="איפה נגמר משא ומתן שבו שני הצדדים ממשיכים לוותר"
        head={['ההצעה הראשונה', 'המחיר בסוף']}
        rows={opening.map((x) => {
          const end = priceFrom(o, x)
          return { label: <N v={x} />, on: x === first, cells: [end === null ? 'אין עסקה' : end] }
        })}
      />
    ),
  }
}

function packView({ d, s, move }: Play<Extract<OfferGame, { pack: Pack }>>): View {
  const o = d.pack
  const tries = s.moves.slice(0, o.tries)
  const offers = tries.filter((m): m is number[] => Array.isArray(m)).map((levels) => ({ levels, pay: packPay(o, levels) }))
  const left = tries.includes('leave')
  const last = offers[offers.length - 1]
  const ok = !!last && last.pay[1] >= o.need
  const done = left || ok || offers.length >= o.tries
  const top = bestPack(o)
  const name = (levels: number[]) => o.issues.map((q, i) => `${q.label}: ${q.levels[levels[i]].label}`).join('. ')
  return {
    done,
    board: null,
    play: (
      <>
        <History>
          {offers.map((x, i) => (
            <li key={i}>
              <span>
                {name(x.levels)}. {d.words[x.pay[1] >= o.need ? 0 : 1]}.
              </span>
            </li>
          ))}
        </History>
        {!done && (
          <>
            {o.tries > 1 && <p className="meta">הצעה {offers.length + 1} מתוך {o.tries}, לכל היותר.</p>}
            <Package key={offers.length} d={o} start={last?.levels} onOffer={move} />
            {offers.length > 0 && (
              <button className="link" onClick={() => move('leave')}>
                לסיים בלי הסכמה
              </button>
            )}
          </>
        )}
      </>
    ),
    result: (
      <p>
        <strong>{ok ? 'יש הסכמה.' : 'אין הסכמה.'}</strong> <Both names={d.names} pay={ok ? last.pay : (o.none as Pay)} unit={d.unit} />
      </p>
    ),
    rule: null,
    compare: top && (
      <p>
        <strong>החבילה הטובה ביותר בשבילך שהייתה מתקבלת</strong>: {name(top.levels)}. <Both names={d.names} pay={top.pay} unit={d.unit} />
      </p>
    ),
  }
}

function Package({ d, start, onOffer }: { d: Pack; start?: number[]; onOffer: (levels: number[]) => void }) {
  const [levels, setLevels] = useState<(number | null)[]>(start ?? d.issues.map(() => null))
  const ready = levels.every((x) => x !== null)
  return (
    <>
      <ul className="effect-list">
        {d.issues.map((q, i) => (
          <li key={q.label}>
            <strong>{q.label}</strong>
            <span className="role-choices" role="group" aria-label={q.label}>
              {q.levels.map((l, k) => (
                <button key={l.label} className={`chip${levels[i] === k ? ' on' : ''}`} aria-pressed={levels[i] === k} onClick={() => setLevels(levels.map((x, j) => (j === i ? k : x)))}>
                  {l.label} (<bdi dir="ltr">{fmt(l.pay[0])}</bdi>)
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="meta">
        המספר בסוגריים הוא מה שהבחירה שווה לך.
        {ready && (
          <>
            {' '}
            סך הכול לך: <strong><N v={packPay(d, levels as number[])[0]} /></strong>
          </>
        )}
      </p>
      <button className="btn primary" disabled={!ready} onClick={() => onOffer(levels as number[])}>
        להציע
      </button>
    </>
  )
}

