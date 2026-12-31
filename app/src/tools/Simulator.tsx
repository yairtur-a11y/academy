import { useState } from 'react'
import type { Block } from '../content'
import { setToolState, useProgress } from '../storage/progress'
import { Blocks } from '../ui/Text'
import { evaluate, type Tree } from './formula.ts'

// ```simulate: sliders change inputs, and results are recomputed from formulas.
// The converter compiles each formula into a small tree; here we only evaluate it.

type Input = { id: string; label: string; unit: string; min: number; max: number; step: number; start: number }
type Step = { id: string; tree: Tree; show: boolean; label: string; unit: string }
export type Simulate = { prompt: Block[]; inputs: Input[]; steps: Step[]; bar: string[] | null; question: Block[]; explain: Block[] }

/** "$M" → $12.5M, "%" → 25%, "x" → 3x, "$" → $4.67, anything else → "12 units". */
export function formatValue(v: number, unit: string): string {
  if (!Number.isFinite(v)) return '-'
  const n = Math.abs(v) < 1e-9 ? 0 : v
  const s = n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (unit === '$M') return n < 0 ? `-$${s.slice(1)}M` : `$${s}M`
  if (unit === '$') return n < 0 ? `-$${s.slice(1)}` : `$${s}`
  if (unit === '%' || unit === 'x' || unit === 'M') return `${s}${unit}`
  return unit ? `${s} ${unit}` : s
}

// A Hebrew unit ("מיליון ש״ח") reads right to left, so the number comes first; "$200M" and "25%" stay left to right. The mark before a loss keeps its minus on the left of the number.
const Num = ({ v, unit }: { v: number; unit: string }) => (
  <bdi dir={/[\u0590-\u05FF]/.test(unit) ? 'rtl' : 'ltr'}>{v < 0 && '\u200E'}{formatValue(v, unit)}</bdi>
)

type State = { answer: string; shown: boolean }

export function SimulateTool({ id, d }: { id: string; d: Simulate }) {
  const p = useProgress()
  const saved = (p.tools[id] as State | undefined) ?? { answer: '', shown: false }
  const save = (next: State) => setToolState(id, next)
  const start = () => Object.fromEntries(d.inputs.map((i) => [i.id, i.start]))
  const [values, setValues] = useState<Record<string, number>>(start)
  const asked = d.question.length > 0
  const open = !asked || saved.shown

  const env: Record<string, number> = { ...values }
  for (const s of d.steps) env[s.id] = evaluate(s.tree, env)
  const results = d.steps.filter((s) => s.show)
  const changed = d.inputs.some((i) => values[i.id] !== i.start)

  return (
    <>
      {d.prompt.length > 0 && (
        <div className="prose tool-prompt">
          <Blocks blocks={d.prompt} />
        </div>
      )}
      {asked && (
        <>
          <div className="prose case-question">
            <Blocks blocks={d.question} />
          </div>
          <textarea
            className="writing"
            dir="rtl"
            rows={2}
            value={saved.answer}
            aria-label="התחזית שלך"
            placeholder="מה התחזית שלך, לפני שמזיזים את הבוררים?"
            onChange={(e) => save({ ...saved, answer: e.target.value })}
          />
          {!saved.shown && (
            <button className="btn" onClick={() => save({ ...saved, shown: true })}>
              פתח את הסימולטור
            </button>
          )}
        </>
      )}
      {open && (
        <div className="sim">
          {d.inputs.map((i) => (
            <label key={i.id} className="sim-input">
              <span className="sim-row">
                <span>{i.label}</span>
                <strong>
                  <Num v={values[i.id]} unit={i.unit} />
                </strong>
              </span>
              <input
                type="range"
                dir="ltr"
                min={i.min}
                max={i.max}
                step={i.step}
                value={values[i.id]}
                aria-valuetext={formatValue(values[i.id], i.unit)}
                onChange={(e) => setValues({ ...values, [i.id]: Number(e.target.value) })}
              />
            </label>
          ))}
          <div className="sim-results" aria-live="polite">
            {results.map((s) => (
              <div key={s.id} className="sim-row sim-result">
                <span>{s.label}</span>
                <strong>
                  <Num v={env[s.id]} unit={s.unit} />
                </strong>
              </div>
            ))}
          </div>
          {d.bar && <Bar parts={d.bar.map((bid) => results.find((s) => s.id === bid)!).map((s) => ({ label: s.label, value: env[s.id] }))} />}
          <button className="link" disabled={!changed} onClick={() => setValues(start())}>
            חזרה לערכי הפתיחה
          </button>
          {d.explain.length > 0 && (
            <div className="tool-explain" aria-live="polite">
              <p className="eyebrow">הסבר</p>
              <div className="prose">
                <Blocks blocks={d.explain} />
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}

/** A stacked bar of non-negative parts. Each part is named in the legend, so color is never the only cue. */
function Bar({ parts }: { parts: { label: string; value: number }[] }) {
  const total = parts.reduce((s, x) => s + Math.max(0, x.value), 0)
  if (total <= 0) return null
  return (
    <div className="sim-bar-wrap" aria-hidden="true">
      <div className="sim-bar">
        {parts.map((x, k) => {
          const w = (Math.max(0, x.value) / total) * 100
          return w > 0 ? <span key={k} className={`sim-seg seg-${k % 4}`} style={{ inlineSize: `${w}%` }} /> : null
        })}
      </div>
      <div className="sim-legend">
        {parts.map((x, k) => (
          <span key={k}>
            <span className={`sim-swatch seg-${k % 4}`} />
            {x.label} {Math.round((Math.max(0, x.value) / total) * 100)}%
          </span>
        ))}
      </div>
    </div>
  )
}
