import { useMemo, useState, type ReactNode } from 'react'
import type { Block, Option, ToolKind } from '../content'
import { setToolState, useProgress } from '../storage/progress'
import { logTool } from '../storage/log'

const plain = (t: string) => t.replace(/\*\*/g, '')
import { Blocks, Inline, OptionWhy, ltr } from '../ui/Text'
import { SimulateTool, type Simulate } from './Simulator'
import { ReadTool, type Read } from './ReadTool'
import { EffectTool, type Effect } from './EffectTool'
import { GameTool, type Game } from './GameTool'
import { ArgumentTool, type Argument } from './ArgumentTool'

// Interactive tools placed inside lesson text (```evidence, ```roles … in the Markdown).
// Each keeps its state in progress under its tool id, so it survives leaving the lesson.

type Evidence = { prompt: Block[]; claim: string; items: { text: string; ok: boolean }[]; explain: Block[] }
type Roles = { prompt: Block[]; roles: string[]; items: { text: string; role: string }[]; explain: Block[] }
type Fix = {
  prompt: Block[]
  items: { text: string; wrong: boolean }[]
  options: Option[] | null
  answerId: string | null
  criteria: string[]
  /** With fixes to choose from: text above the per-fix explanations, and each fix's explanation. */
  intro?: Block[]
  why?: Record<string, string> | null
  explain: Block[]
}
type Order = { prompt: Block[]; items: string[]; after: [number, number][] | null; explain: Block[] }
type Compare = { prompt: Block[]; head: string[]; rows: string[][]; question: Block[]; explain: Block[] }
type Stage = {
  kind: 'stage'
  title: string
  facts: Block[]
  question: Block[]
  options: Option[] | null
  answerId: string | null
  discussion: Block[]
}
type WhatIf = { kind: 'whatif'; title: string; prompt: Block[]; variants: { label: string; facts: Block[]; analysis: Block[] }[] }
type Case = { steps: (Stage | WhatIf)[]; summary: Block[] }

const TITLES: Record<ToolKind, string> = {
  evidence: 'איתור ראיה',
  roles: 'סימון תפקידים',
  fix: 'מציאת טעות ותיקונה',
  order: 'סידור לפי הסדר',
  compare: 'השוואה',
  case: 'מקרה בשלבים',
  simulate: 'סימולטור',
  read: 'קריאה מהירה',
  effect: 'פעולה אחת, כמה דו״חות',
  game: 'משחק מול יריב',
  argument: 'מפת טיעון',
}

export function ToolBlock({ kind, id, data }: { kind: ToolKind; id: string; data: unknown }) {
  if (!data) return null
  const body = (() => {
    switch (kind) {
      case 'evidence':
        return <EvidenceTool id={id} d={data as Evidence} />
      case 'roles':
        return <RolesTool id={id} d={data as Roles} />
      case 'fix':
        return <FixTool id={id} d={data as Fix} />
      case 'order':
        return <OrderTool id={id} d={data as Order} />
      case 'compare':
        return <CompareTool d={data as Compare} />
      case 'case':
        return <CaseTool id={id} d={data as Case} />
      case 'simulate':
        return <SimulateTool id={id} d={data as Simulate} />
      case 'read':
        return <ReadTool id={id} d={data as Read} />
      case 'effect':
        return <EffectTool id={id} d={data as Effect} />
      case 'game':
        return <GameTool id={id} d={data as Game} />
      case 'argument':
        return <ArgumentTool id={id} d={data as Argument} />
    }
  })()
  return (
    <section className={`card tool-card tool-${kind}`} aria-label={TITLES[kind]}>
      <p className="eyebrow tool-kind">{TITLES[kind]}</p>
      {body}
    </section>
  )
}

/** Tool state from progress, with a setter; `init` until the learner does something. */
function useToolState<T>(id: string, init: T): [T, (next: T) => void] {
  const p = useProgress()
  const state = (p.tools[id] as T | undefined) ?? init
  return [state, (next: T) => setToolState(id, next)]
}

const Prompt = ({ blocks }: { blocks: Block[] }) =>
  blocks.length ? (
    <div className="prose tool-prompt">
      <Blocks blocks={blocks} />
    </div>
  ) : null

function Explanation({ blocks, title = 'הסבר' }: { blocks: Block[]; title?: string }) {
  return (
    <div className="tool-explain" aria-live="polite">
      <p className="eyebrow">{title}</p>
      <div className="prose">
        <Blocks blocks={blocks} />
      </div>
    </div>
  )
}

/** Starts the tool over. After a success it must not read as "try again", which sounds like a miss (Yair, 23.12.2026). */
const Again = ({ onClick, ok = false, children = ok ? 'תרגול חוזר' : 'נסה שוב' }: { onClick: () => void; ok?: boolean; children?: ReactNode }) => (
  <button className="link" onClick={onClick}>
    {children}
  </button>
)

// ---------- evidence: tap the sentences that support a claim ----------

function EvidenceTool({ id, d }: { id: string; d: Evidence }) {
  const [s, set] = useToolState(id, { sel: [] as number[], checked: false })
  const found = d.items.filter((it, i) => it.ok && s.sel.includes(i)).length
  const needed = d.items.filter((it) => it.ok).length
  const extra = s.sel.filter((i) => !d.items[i].ok).length
  return (
    <>
      <Prompt blocks={d.prompt} />
      <p className="tool-claim">
        <strong>הקביעה</strong>: <Inline text={d.claim} />
      </p>
      <p className="meta">{s.checked ? 'הסימון שלך והתשובה:' : 'הקש על כל משפט שתומך בקביעה, ואז ״בדיקה״.'}</p>
      <ul className="pick-list">
        {d.items.map((it, i) => {
          const on = s.sel.includes(i)
          let mark = ''
          if (s.checked) mark = it.ok ? (on ? 'right' : 'missed') : on ? 'wrong' : ''
          return (
            <li key={i}>
              <button
                className={`pick${on ? ' on' : ''}${mark ? ` ${mark}` : ''}`}
                aria-pressed={on}
                disabled={s.checked}
                onClick={() => set({ ...s, sel: on ? s.sel.filter((x) => x !== i) : [...s.sel, i] })}
              >
                <span className="pick-text" {...ltr(it.text)}>
                  <Inline text={it.text} />
                </span>
                {mark === 'right' && <span className="pick-mark">תומך ✓</span>}
                {mark === 'missed' && <span className="pick-mark">תומך · לא סומן</span>}
                {mark === 'wrong' && <span className="pick-mark">לא תומך ✗</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {!s.checked ? (
        <button className="btn primary" disabled={!s.sel.length} onClick={() => set({ ...s, checked: true })}>
          בדיקה
        </button>
      ) : (
        <>
          <div className={`verdict ${found === needed && !extra ? 'right' : 'wrong'}`}>
            <p className="verdict-line">
              {found === needed && !extra
                ? 'נכון! מצאת בדיוק את המשפטים שתומכים בקביעה.'
                : `סימנת ${found} מתוך ${needed} המשפטים התומכים${
                    extra === 1 ? ', ועוד משפט אחד שאינו תומך' : extra ? `, ועוד ${extra} משפטים שאינם תומכים` : ''
                  }.`}
            </p>
          </div>
          <Explanation blocks={d.explain} />
          <Again ok={found === needed && !extra} onClick={() => set({ sel: [], checked: false })} />
        </>
      )}
    </>
  )
}

// ---------- roles: label each sentence with its role ----------

function RolesTool({ id, d }: { id: string; d: Roles }) {
  const [s, set] = useToolState(id, { roles: {} as Record<number, string>, checked: false })
  const [open, setOpen] = useState<number | null>(null)
  const all = d.items.every((_, i) => s.roles[i])
  const right = d.items.filter((it, i) => s.roles[i] === it.role).length
  return (
    <>
      <Prompt blocks={d.prompt} />
      <p className="meta">
        {s.checked ? 'הסימון שלך והתשובה:' : `הקש על משפט ובחר את התפקיד שלו: ${d.roles.join(', ')}.`}
      </p>
      <ul className="pick-list">
        {d.items.map((it, i) => {
          const mine = s.roles[i]
          const ok = mine === it.role
          return (
            <li key={i}>
              <button
                className={`pick${mine ? ' on' : ''}${s.checked ? (ok ? ' right' : ' wrong') : ''}`}
                aria-expanded={!s.checked ? open === i : undefined}
                disabled={s.checked}
                onClick={() => setOpen(open === i ? null : i)}
              >
                <span className="pick-text" {...ltr(it.text)}>
                  <Inline text={it.text} />
                </span>
                {mine && !s.checked && <span className="role-chip">{mine}</span>}
                {s.checked && (
                  <span className="pick-mark">{ok ? `${it.role} ✓` : `${mine ?? 'לא סומן'} ✗ · נכון: ${it.role}`}</span>
                )}
              </button>
              {open === i && !s.checked && (
                <div className="role-choices" role="group" aria-label="תפקיד המשפט">
                  {d.roles.map((r) => (
                    <button
                      key={r}
                      className={`chip${mine === r ? ' on' : ''}`}
                      aria-pressed={mine === r}
                      onClick={() => {
                        set({ ...s, roles: { ...s.roles, [i]: r } })
                        setOpen(null)
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!s.checked ? (
        <button className="btn primary" disabled={!all} onClick={() => set({ ...s, checked: true })}>
          {all ? 'בדיקה' : 'סמן תפקיד לכל משפט'}
        </button>
      ) : (
        <>
          <div className={`verdict ${right === d.items.length ? 'right' : 'wrong'}`}>
            <p className="verdict-line">
              {right === d.items.length ? 'נכון! כל התפקידים מתאימים.' : `${right} מתוך ${d.items.length} נכונים.`}
            </p>
          </div>
          <Explanation blocks={d.explain} />
          <Again ok={right === d.items.length} onClick={() => set({ roles: {}, checked: false })} />
        </>
      )}
    </>
  )
}

// ---------- fix: find the mistake, then choose or write the fix ----------

function FixTool({ id, d }: { id: string; d: Fix }) {
  const [s, set] = useToolState(id, {
    tries: [] as number[],
    fix: '' as string,
    shown: false,
    crit: [] as boolean[],
  })
  const foundIt = s.tries.some((i) => d.items[i].wrong)
  const located = foundIt || s.tries.length >= 2
  return (
    <>
      <Prompt blocks={d.prompt} />
      <p className="meta">
        {located ? (
          'המקום הבעייתי מסומן.'
        ) : (
          <>
            שלב 1: הקש על השורה שבה נמצאת <strong className="mark-bad">הטעות</strong>.
          </>
        )}
      </p>
      <ul className="pick-list">
        {d.items.map((it, i) => {
          const tried = s.tries.includes(i)
          const mark = located && it.wrong ? 'right' : tried && !it.wrong ? 'wrong' : ''
          return (
            <li key={i}>
              <button
                className={`pick${mark ? ` ${mark}` : ''}`}
                disabled={located || tried}
                onClick={() => {
                  logTool(id, 'fix-line', plain(it.text), it.wrong, plain(d.items.find((x) => x.wrong)?.text ?? ''))
                  set({ ...s, tries: [...s.tries, i] })
                }}
              >
                <span className="pick-text" {...ltr(it.text)}>
                  <Inline text={it.text} />
                </span>
                {mark === 'right' && <span className="pick-mark">{foundIt ? 'כאן הטעות ✓' : 'כאן הטעות'}</span>}
                {mark === 'wrong' && <span className="pick-mark">לא כאן ✗</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {s.tries.length === 1 && !foundIt && <p className="meta">לא כאן. נסה שוב.</p>}

      {located && (
        <div className="fix-step">
          <p className="meta">
            שלב 2:{' '}
            {d.options ? (
              <>
                בחר את התיקון <strong className="mark-ok">הנכון</strong>.
              </>
            ) : (
              'כתוב תיקון במילים שלך.'
            )}
          </p>
          {d.options ? (
            <div className="options" role="radiogroup" aria-label="תיקונים">
              {d.options.map((o) => {
                const picked = s.fix === o.id
                const state = s.fix ? (o.id === d.answerId ? 'right' : picked ? 'wrong' : 'other') : ''
                return (
                  <div key={o.id} className={`option ${state}`}>
                    <button
                      role="radio"
                      aria-checked={picked}
                      className="option-btn"
                      disabled={!!s.fix}
                      onClick={() => {
                        const right = d.options!.find((x) => x.id === d.answerId)
                        logTool(id, 'fix-option', `${o.label} ${plain(o.text)}`, o.id === d.answerId, right ? `${right.label} ${plain(right.text)}` : undefined)
                        set({ ...s, fix: o.id, shown: true })
                      }}
                    >
                      <span className="opt-label" aria-hidden="true">
                        {o.label}
                      </span>
                      <span className="opt-text" {...ltr(o.text)}>
                        <Inline text={o.text} />
                      </span>
                      {state === 'right' && <span className="opt-mark">{picked ? 'נכון' : 'התיקון הנכון'}</span>}
                      {state === 'wrong' && <span className="opt-mark">לא מדויק</span>}
                    </button>
                  </div>
                )
              })}
            </div>
          ) : (
            <>
              <textarea
                className="writing"
                dir="rtl"
                rows={4}
                value={s.fix}
                aria-label="התיקון שלך"
                placeholder="כתוב כאן את הנוסח המתוקן"
                onChange={(e) => set({ ...s, fix: e.target.value })}
              />
              {!s.shown && (
                <button className="btn" onClick={() => set({ ...s, shown: true })}>
                  הצג תיקון לדוגמה
                </button>
              )}
            </>
          )}
          {s.shown && (
            <>
              {d.options && d.why ? (
                <div className="tool-explain" aria-live="polite">
                  <p className="eyebrow">הסבר</p>
                  <div className="prose">
                    {d.intro && <Blocks blocks={d.intro} />}
                    <OptionWhy
                      items={d.options.map((o) => ({ label: o.label, text: d.why![o.id] ?? '', correct: o.id === d.answerId }))}
                    />
                    <Blocks blocks={d.explain} />
                  </div>
                </div>
              ) : (
                <Explanation blocks={d.explain} title="תיקון לדוגמה והסבר" />
              )}
              {d.criteria.length > 0 && (
                <>
                  <p className="eyebrow">בדיקה עצמית</p>
                  <ul className="criteria">
                    {d.criteria.map((c, i) => (
                      <li key={i}>
                        <label>
                          <input
                            type="checkbox"
                            checked={!!s.crit[i]}
                            onChange={() => {
                              const crit = [...s.crit]
                              crit[i] = !crit[i]
                              set({ ...s, crit })
                            }}
                          />
                          <span>
                            <Inline text={c} />
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <Again onClick={() => set({ tries: [], fix: '', shown: false, crit: [] })}>להתחיל מחדש</Again>
            </>
          )}
        </div>
      )}
    </>
  )
}

// ---------- order: tap the cards in order (no dragging) ----------

/** A fixed shuffle per tool, so the cards don't jump around between visits. */
function shuffled(n: number, seed: string) {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) | 0
    const j = Math.abs(h) % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  // Never start in the right order.
  if (a.every((v, i) => v === i)) a.reverse()
  return a
}

function OrderTool({ id, d }: { id: string; d: Order }) {
  const [s, set] = useToolState(id, { seq: [] as number[], checked: false })
  const pool = useMemo(() => shuffled(d.items.length, id), [d.items.length, id])
  const left = pool.filter((i) => !s.seq.includes(i))
  const pos = (card: number) => s.seq.indexOf(card)
  // Strict: every card in its place. Flexible: every "a after b" holds.
  const broken = d.after ? d.after.filter(([a, b]) => pos(a) < pos(b)) : []
  const ok = d.after ? broken.length === 0 : s.seq.every((v, i) => v === i)
  return (
    <>
      <Prompt blocks={d.prompt} />
      <p className="meta">
        {s.checked ? 'הסדר שלך:' : 'הקש על הכרטיסים לפי הסדר. הקשה על כרטיס שכבר בחרת מחזירה אותו.'}
      </p>
      {s.seq.length > 0 && (
        <ol className="order-seq">
          {s.seq.map((card, i) => {
            const mark = s.checked && !d.after ? (card === i ? 'right' : 'wrong') : ''
            return (
              <li key={card}>
                <button
                  className={`pick on${mark ? ` ${mark}` : ''}`}
                  disabled={s.checked}
                  aria-label={`${i + 1}. ${d.items[card].replace(/\*\*/g, '')}. הקש כדי להחזיר`}
                  onClick={() => set({ ...s, seq: s.seq.filter((x) => x !== card) })}
                >
                  <span className="order-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="pick-text" {...ltr(d.items[card])}>
                    <Inline text={d.items[card]} />
                  </span>
                  {mark === 'right' && <span className="pick-mark">✓</span>}
                  {mark === 'wrong' && <span className="pick-mark">✗</span>}
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {left.length > 0 && (
        <ul className="pick-list order-pool" aria-label="כרטיסים שעוד לא סודרו">
          {left.map((card) => (
            <li key={card}>
              <button className="pick" onClick={() => set({ ...s, seq: [...s.seq, card] })}>
                <span className="pick-text" {...ltr(d.items[card])}>
                  <Inline text={d.items[card]} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!s.checked ? (
        <button className="btn primary" disabled={left.length > 0} onClick={() => set({ ...s, checked: true })}>
          {left.length ? `נשארו ${left.length} כרטיסים` : 'בדיקה'}
        </button>
      ) : (
        <>
          <div className={`verdict ${ok ? 'right' : 'wrong'}`}>
            <p className="verdict-line">{ok ? 'נכון! הסדר תקין.' : 'הסדר לא תקין.'}</p>
            {broken.map(([a, b]) => (
              <p key={`${a}-${b}`} className="meta">
                ״{d.items[a].replace(/\*\*/g, '')}״ צריך לבוא אחרי ״{d.items[b].replace(/\*\*/g, '')}״.
              </p>
            ))}
          </div>
          {!ok && !d.after && (
            <>
              <p className="eyebrow">הסדר הנכון</p>
              <ol className="order-answer">
                {d.items.map((t, i) => (
                  <li key={i} {...ltr(t)}>
                    <Inline text={t} />
                  </li>
                ))}
              </ol>
            </>
          )}
          <Explanation blocks={d.explain} />
          <Again ok={ok} onClick={() => set({ seq: [], checked: false })} />
        </>
      )}
    </>
  )
}

// ---------- compare: two or more options along shared criteria ----------

function CompareTool({ d }: { d: Compare }) {
  const options = d.head.slice(1)
  // -1: criterion by criterion, all options together; otherwise one option at a time.
  const [view, setView] = useState(-1)
  return (
    <>
      <Prompt blocks={d.prompt} />
      <div className="segmented compare-tabs" role="group" aria-label="תצוגה">
        <button aria-pressed={view === -1} onClick={() => setView(-1)}>
          זו מול זו
        </button>
        {options.map((o, i) => (
          <button key={i} aria-pressed={view === i} onClick={() => setView(i)}>
            <Inline text={o} />
          </button>
        ))}
      </div>
      <dl className="compare-list">
        {d.rows.map((r, k) => (
          <div key={k} className="compare-row">
            <dt>
              <Inline text={r[0]} />
            </dt>
            {view === -1 ? (
              options.map((o, i) => (
                <dd key={i}>
                  <span className="compare-opt">
                    <Inline text={o} />
                  </span>
                  <Inline text={r[i + 1] ?? ''} />
                </dd>
              ))
            ) : (
              <dd>
                <Inline text={r[view + 1] ?? ''} />
              </dd>
            )}
          </div>
        ))}
      </dl>
      {d.question.length > 0 && (
        <div className="compare-q">
          <div className="prose">
            <Blocks blocks={d.question} />
          </div>
          <details className="disclosure">
            <summary>חשוף הסבר</summary>
            <div className="disclosure-body prose">
              <Blocks blocks={d.explain} />
            </div>
          </details>
        </div>
      )}
      {!d.question.length && d.explain.length > 0 && (
        <div className="prose">
          <Blocks blocks={d.explain} />
        </div>
      )}
    </>
  )
}

// ---------- case: a scenario revealed stage by stage, with "what if" ----------

type CaseState = {
  reached: number
  answers: Record<number, string>
  shown: Record<number, boolean>
  variant: Record<number, number>
}

function CaseTool({ id, d }: { id: string; d: Case }) {
  const init: CaseState = { reached: 0, answers: {}, shown: {}, variant: {} }
  const [s, set] = useToolState<CaseState>(id, init)
  const last = d.steps.length - 1
  const stepDone = (k: number) => (d.steps[k].kind === 'stage' ? !!s.shown[k] : s.variant[k] !== undefined)
  return (
    <>
      {d.steps.slice(0, s.reached + 1).map((step, k) => (
        <div key={k} className="case-step">
          {step.kind === 'stage' ? (
            <CaseStage
              n={d.steps.slice(0, k + 1).filter((x) => x.kind === 'stage').length}
              step={step}
              answer={s.answers[k] ?? ''}
              shown={!!s.shown[k]}
              onAnswer={(a, show) => set({ ...s, answers: { ...s.answers, [k]: a }, shown: { ...s.shown, [k]: show || !!s.shown[k] } })}
            />
          ) : (
            <CaseWhatIf step={step} picked={s.variant[k]} onPick={(v) => set({ ...s, variant: { ...s.variant, [k]: v } })} />
          )}
          {k === s.reached && k < last && stepDone(k) && (
            <button className="btn primary" onClick={() => set({ ...s, reached: k + 1 })}>
              להמשיך לשלב הבא
            </button>
          )}
        </div>
      ))}
      {s.reached === last && stepDone(last) && d.summary.length > 0 && (
        <details className="disclosure case-summary">
          <summary>ניתוח מסכם</summary>
          <div className="disclosure-body prose">
            <Blocks blocks={d.summary} />
          </div>
        </details>
      )}
      {(s.reached > 0 || stepDone(0)) && <Again onClick={() => set(init)}>להתחיל את המקרה מחדש</Again>}
    </>
  )
}

function CaseStage({
  n,
  step,
  answer,
  shown,
  onAnswer,
}: {
  n: number
  step: Stage
  answer: string
  shown: boolean
  onAnswer: (answer: string, show: boolean) => void
}) {
  return (
    <>
      <p className="case-title">
        שלב {n}
        {step.title ? `: ${step.title}` : ''}
      </p>
      <div className="prose">
        <Blocks blocks={step.facts} />
      </div>
      <div className="prose case-question">
        <Blocks blocks={step.question} />
      </div>
      {step.options ? (
        <div className="options" role="radiogroup" aria-label={`שאלה בשלב ${n}`}>
          {step.options.map((o) => {
            const picked = answer === o.id
            const state = shown && step.answerId ? (o.id === step.answerId ? 'right' : picked ? 'wrong' : 'other') : picked ? 'chosen' : ''
            return (
              <div key={o.id} className={`option ${state}`}>
                <button role="radio" aria-checked={picked} className="option-btn" disabled={shown} onClick={() => onAnswer(o.id, true)}>
                  <span className="opt-label" aria-hidden="true">
                    {o.label}
                  </span>
                  <span className="opt-text" {...ltr(o.text)}>
                    <Inline text={o.text} />
                  </span>
                  {state === 'right' && <span className="opt-mark">{picked ? 'נכון' : 'התשובה המועדפת'}</span>}
                  {state === 'wrong' && <span className="opt-mark">הבחירה שלך</span>}
                  {state === 'chosen' && <span className="opt-mark">הבחירה שלך</span>}
                </button>
              </div>
            )
          })}
        </div>
      ) : (
        <>
          <textarea
            className="writing"
            dir="rtl"
            rows={3}
            value={answer}
            aria-label={`התשובה שלך בשלב ${n}`}
            placeholder="מה ההחלטה או התחזית שלך, ולמה?"
            onChange={(e) => onAnswer(e.target.value, false)}
          />
          {!shown && (
            <button className="btn" onClick={() => onAnswer(answer, true)}>
              הצג דיון
            </button>
          )}
        </>
      )}
      {shown && <Explanation blocks={step.discussion} title="דיון" />}
    </>
  )
}

function CaseWhatIf({ step, picked, onPick }: { step: WhatIf; picked: number | undefined; onPick: (v: number) => void }) {
  const v = picked !== undefined ? step.variants[picked] : null
  return (
    <>
      <p className="case-title">ומה אם{step.title ? `: ${step.title}` : ''}</p>
      <Prompt blocks={step.prompt} />
      <div className="segmented" role="group" aria-label="בחר מצב">
        {step.variants.map((x, i) => (
          <button key={i} aria-pressed={picked === i} onClick={() => onPick(i)}>
            <Inline text={x.label} />
          </button>
        ))}
      </div>
      {v ? (
        <>
          <div className="prose">
            <Blocks blocks={v.facts} />
          </div>
          <details className="disclosure" key={picked}>
            <summary>חשוף ניתוח</summary>
            <div className="disclosure-body prose">
              <Blocks blocks={v.analysis} />
            </div>
          </details>
        </>
      ) : (
        <p className="meta">בחר מצב כדי לראות מה משתנה.</p>
      )}
    </>
  )
}
