import type { Block } from '../content'
import { logTool } from '../storage/log'
import { setToolState, useProgress } from '../storage/progress'
import { Blocks } from '../ui/Text'
import { directionOf, valueBefore, type Direction } from './tools-core.ts'

// ```effect: an event, a prediction for each row, and what really changed. Each event starts where the last one ended.

export type Effect = {
  prompt: Block[]
  unit: string
  rows: { id: string; label: string; start: number }[]
  events: { title: string; text: Block[]; change: Record<string, number>; ask: string[]; explain: Block[] }[]
}
type State = { at: number; guess: Record<string, Direction>[]; shown: boolean[] }

const NAMES: Record<Direction, string> = { up: 'עולה', down: 'יורד', same: 'לא משתנה' }
const DID: Record<Direction, string> = { up: 'עלה', down: 'ירד', same: 'לא השתנה' }
const START: State = { at: 0, guess: [], shown: [] }
const num = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })

export function EffectTool({ id, d }: { id: string; d: Effect }) {
  const p = useProgress()
  const s = { ...START, ...(p.tools[id] as Partial<State> | undefined) }
  const set = (next: Partial<State>) => setToolState(id, { ...s, ...next })
  return (
    <>
      {d.prompt.length > 0 && (
        <div className="prose tool-prompt">
          <Blocks blocks={d.prompt} />
        </div>
      )}
      {d.unit && <p className="meta">הסכומים ב{d.unit}.</p>}
      {d.events.slice(0, s.at + 1).map((e, k) => {
        const guess = s.guess[k] ?? {}
        const shown = !!s.shown[k]
        const asked = d.rows.filter((r) => e.ask.includes(r.id))
        const hits = asked.filter((r) => guess[r.id] === directionOf(e.change[r.id])).length
        // After the reveal, a row that changed is shown even if it was not asked about.
        const rows = shown ? d.rows.filter((r) => e.ask.includes(r.id) || e.change[r.id]) : asked
        return (
          <div key={k} className="case-step">
            <p className="case-title">
              אירוע {k + 1}
              {e.title && `: ${e.title}`}
            </p>
            <div className="prose">
              <Blocks blocks={e.text} />
            </div>
            <p className="meta">{shown ? 'מה קרה בפועל:' : 'מה יקרה לכל שורה? בחר תחזית.'}</p>
            <ul className="effect-list">
              {rows.map((r) => {
                const real = directionOf(e.change[r.id])
                const mine = guess[r.id]
                const before = valueBefore(r.start, r.id, d.events, k)
                return (
                  <li key={r.id} className={shown && mine ? (mine === real ? 'right' : 'wrong') : ''}>
                    <span className="effect-name">
                      <strong>{r.label}</strong>
                      <span className="effect-val">
                        <bdi dir="ltr">{num(before)}</bdi>
                        {shown && real !== 'same' && (
                          <>
                            {' הפך ל-'}
                            <strong>
                              <bdi dir="ltr">{num(before + e.change[r.id])}</bdi>
                            </strong>
                          </>
                        )}
                      </span>
                    </span>
                    {shown ? (
                      <span className="pick-mark">
                        {DID[real]}
                        {mine && (mine === real ? ' ✓ כמו שחזית' : ` ✗ חזית: ${NAMES[mine]}`)}
                      </span>
                    ) : (
                      <span className="role-choices" role="group" aria-label={r.label}>
                        {(Object.keys(NAMES) as Direction[]).map((g) => (
                          <button
                            key={g}
                            className={`chip${mine === g ? ' on' : ''}`}
                            aria-pressed={mine === g}
                            onClick={() => {
                              const all = [...s.guess]
                              all[k] = { ...guess, [r.id]: g }
                              set({ guess: all })
                            }}
                          >
                            {NAMES[g]}
                          </button>
                        ))}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
            {!shown ? (
              <button
                className="btn primary"
                disabled={asked.some((r) => !guess[r.id])}
                onClick={() => {
                  const say = (f: (rid: string) => Direction) => asked.map((r) => `${r.label}: ${NAMES[f(r.id)]}`).join(' | ')
                  logTool(id, 'effect', say((x) => guess[x]), hits === asked.length, say((x) => directionOf(e.change[x])))
                  const all = [...s.shown]
                  all[k] = true
                  set({ shown: all })
                }}
              >
                מה קרה?
              </button>
            ) : (
              <>
                <div className={`verdict ${hits === asked.length ? 'right' : 'wrong'}`} aria-live="polite">
                  <p className="verdict-line">{hits === asked.length ? 'כל התחזיות נכונות.' : `${hits} מתוך ${asked.length} תחזיות נכונות.`}</p>
                </div>
                <div className="tool-explain">
                  <p className="eyebrow">הסבר</p>
                  <div className="prose">
                    <Blocks blocks={e.explain} />
                  </div>
                </div>
                {k === s.at && k < d.events.length - 1 && (
                  <button className="btn primary" onClick={() => set({ at: k + 1 })}>
                    לאירוע הבא
                  </button>
                )}
              </>
            )}
          </div>
        )
      })}
      {s.shown[0] && (
        <button className="link" onClick={() => set(START)}>
          להתחיל מחדש
        </button>
      )}
    </>
  )
}
