import { useState, type ReactNode } from 'react'
import { lessons, type Block, type Option } from '../content'
import { logTool } from '../storage/log'
import { activeLessonId, setToolState, setWriting, useProgress } from '../storage/progress'
import { Blocks, Inline, OptionWhy } from '../ui/Text'
import {
  EMPTY_FREE, MAX_CLAIMS, MAX_TEXT, NO_DOUBT, addStep, apply, canSupport, countFree, cut, evaluate, freeMap, freeText, judge, placed, readyFree, sameSteps, targetKey,
  type ArgMap, type Doubt, type Free, type Mistake, type State, type Step, type Target,
} from './argument-core.ts'

// ```argument: a map of an argument. The learner builds it, criticises it, or writes one, and sees what is left
// when a premise falls. The tool never says that a conclusion is false, only what still supports it.

type Missing = { prompt: Block[]; options: Option[]; answerId: string; why: Record<string, string> }
type Objection = { text: string; target: Target; reply: string }
type Given = ArgMap & {
  mode: 'build' | 'check' | 'critique'
  prompt: Block[]
  also: Step[][]
  background: string[]
  predict: string[]
  missing: Missing | null
  objections: Objection[]
  skill: string
  explain: Block[]
}
type FreeTask = { mode: 'free'; prompt: Block[]; skill: string; explain: Block[]; criteria: string[]; model: Block[] }
export type Argument = Given | FreeTask

const NAMES: Record<State, string> = {
  given: 'מתקבלת',
  fallen: 'לא מתקבלת כרגע',
  held: 'נתמכת',
  fewer: 'נשארה עם פחות נימוקים',
  lost: 'איבדה את התמיכה',
}
const GUESSES: State[] = ['held', 'fewer', 'lost']
const SAY: Record<State, string> = {
  given: '',
  fallen: '',
  held: 'כל מה שתומך במסקנה עומד.',
  fewer: 'חלק מהתמיכה נפל וחלק נשאר. האם מה שנשאר מספיק לבדו?',
  lost: 'הטיעון הזה כבר לא תומך במסקנה. היא עדיין יכולה להיות נכונה מסיבה אחרת.',
}
const MISTAKES: Record<Mistake, string> = {
  empty: 'עוד לא חיברת אף משפט למסקנה.',
  reversed: 'יש קשר בכיוון הפוך. סימנת משפט כתומך, אבל הוא עצמו נשען על המשפט שמעליו.',
  background: 'אחד המשפטים שחיברת הוא רקע. נסה לדמיין את הטיעון בלעדיו: האם משהו נחלש?',
  merged: 'חיברת יחד נימוקים נפרדים. שאל: אם אחד מהם נופל, האם השני עדיין תומך לבדו?',
  split: 'הפרדת הנחות שפועלות רק יחד. שאל על כל אחת: האם היא תומכת גם בלי האחרת?',
  missing: 'מה שחיברת נכון, אבל חסר עוד קשר.',
  place: 'לפחות משפט אחד תומך במשהו אחר ממה שסימנת.',
}

const plain = (t: string) => t.replace(/\*\*/g, '')
const textOf = (m: ArgMap, id: string) => m.claims.find((c) => c.id === id)?.text ?? ''
const nameOf = (m: ArgMap, id: string) => (id === m.conclusion ? 'המסקנה' : `הנחה ${id}`)
const joined = (from: string[]) => (from.length === 1 ? from[0] : `${from.slice(0, -1).join(', ')} ו-${from.at(-1)}`)
const stepName = (m: ArgMap, s: Step) =>
  `המעבר מ${s.from.length > 1 ? 'הנחות' : 'הנחה'} ${joined(s.from)} ל${s.to === m.conclusion ? 'מסקנה' : `משפט ${s.to}`}`
const say = (m: ArgMap, steps: Step[]) =>
  steps.map((s) => `${s.from.join(' + ')} > ${s.to === m.conclusion ? 'מסקנה' : s.to}`).join(' ; ') || 'ריק'

function useTool<T extends object>(id: string, init: T): [T, (next: Partial<T>) => void, () => void] {
  const p = useProgress()
  const s = { ...init, ...(p.tools[id] as Partial<T> | undefined) }
  return [s, (next) => setToolState(id, { ...s, ...next }), () => setToolState(id, init)]
}

export function ArgumentTool({ id, d }: { id: string; d: Argument }) {
  return (
    <>
      <div className="prose tool-prompt">
        <Blocks blocks={d.prompt} />
      </div>
      {d.mode === 'free' ? <FreeMap id={id} d={d} /> : d.mode === 'critique' ? <Critique id={id} d={d} /> : <Build id={id} d={d} />}
    </>
  )
}

// ---------- shared parts ----------

/** The map as an indented list: the conclusion on top, under it each reason, and the premises that work together in one frame. */
function MapView({
  map,
  states,
  onTap,
  extra,
}: {
  map: ArgMap
  states?: Record<string, State>
  onTap?: (id: string) => void
  extra?: (at: { id?: string; step?: number }) => ReactNode
}) {
  const card = (id: string) => {
    const st = states?.[id]
    const end = id === map.conclusion
    const body = (
      <>
        <span className="arg-n">{end ? 'מסקנה' : id}</span>
        <span className="pick-text">
          <Inline text={textOf(map, id)} />
        </span>
        {st && st !== 'given' && <span className="arg-state">{NAMES[st]}</span>}
      </>
    )
    const cls = `arg-claim${end ? ' end' : ''}${st ? ` ${st}` : ''}`
    return onTap && !end ? (
      <button className={cls} aria-pressed={st === 'fallen'} onClick={() => onTap(id)}>
        {body}
      </button>
    ) : (
      <div className={cls}>{body}</div>
    )
  }
  const under = (id: string, depth: number): ReactNode => {
    const groups = map.steps.map((s, i) => ({ s, i })).filter((x) => x.s.to === id)
    if (!groups.length) return null
    const list = (
      <ul className="arg-groups">
        {groups.map(({ s, i }, k) => (
          <li key={i} className={`arg-group${s.from.length > 1 ? ' linked' : ''}`}>
            <p className="arg-label">
              {groups.length > 1 ? `נימוק ${k + 1}` : 'הנימוק'}
              {s.from.length > 1 && ' · יחד'}
              {extra?.({ step: i })}
            </p>
            <ul className="arg-from">
              {s.from.map((f) => (
                <li key={f}>
                  {card(f)}
                  {extra?.({ id: f })}
                  {under(f, depth + 1)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    )
    // Deeper than two levels there is no room on a phone, so it opens with a tap.
    return depth < 2 ? (
      list
    ) : (
      <details className="disclosure">
        <summary>מה תומך במשפט {id}</summary>
        {list}
      </details>
    )
  }
  return (
    <div className="arg-map">
      {card(map.conclusion)}
      {under(map.conclusion, 0)}
    </div>
  )
}

function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <div className={`verdict ${ok ? 'right' : 'wrong'}`} aria-live="polite">
      <p className="verdict-line">{children}</p>
    </div>
  )
}

const Explain = ({ blocks }: { blocks: Block[] }) =>
  blocks.length ? (
    <div className="tool-explain">
      <p className="eyebrow">הסבר</p>
      <div className="prose">
        <Blocks blocks={blocks} />
      </div>
    </div>
  ) : null

/** Tap a premise to drop it or bring it back, and watch the conclusion. The status line stays on the screen. */
function Explore({ map }: { map: ArgMap }) {
  const [fallen, setFallen] = useState<string[]>([])
  const states = evaluate(map, { fallen, rejected: [] })
  const end = states[map.conclusion]
  return (
    <div className="arg-explore">
      <p className="meta">הקש על משפט כדי לא לקבל אותו כרגע, והקש שוב כדי להחזיר אותו.</p>
      <MapView map={map} states={states} onTap={(id) => setFallen(fallen.includes(id) ? fallen.filter((x) => x !== id) : [...fallen, id])} />
      <p className={`arg-status ${end}`} role="status">
        <strong>המסקנה {NAMES[end]}.</strong> {SAY[end]}
      </p>
    </div>
  )
}

function Predict({
  map,
  id,
  guess,
  quiet,
  onGuess,
}: {
  map: ArgMap
  id: string
  guess: State | undefined
  /** In a check the answer is shown only at the end. */
  quiet: boolean
  onGuess: (g: State) => void
}) {
  const states = evaluate(map, { fallen: [id], rejected: [] })
  const real = states[map.conclusion]
  return (
    <div className="case-step">
      <p className="case-title">מה נופל?</p>
      <p>
        נניח שאתה לא מקבל את הנחה {id}: ״<Inline text={textOf(map, id).replace(/\.$/, '')} />״. מה קורה למסקנה?
      </p>
      <div className="role-choices" role="group" aria-label={`מה קורה למסקנה בלי הנחה ${id}`}>
        {GUESSES.map((g) => (
          <button key={g} className={`chip${guess === g ? ' on' : ''}`} aria-pressed={guess === g} disabled={!!guess} onClick={() => onGuess(g)}>
            {g === 'held' ? 'שום דבר לא משתנה' : NAMES[g]}
          </button>
        ))}
      </div>
      {guess && !quiet && (
        <>
          <Verdict ok={guess === real}>{guess === real ? 'נכון.' : 'לא מדויק.'} המסקנה {NAMES[real]}.</Verdict>
          <p>{SAY[real]}</p>
          <MapView map={map} states={states} />
        </>
      )}
    </div>
  )
}

// ---------- build, and the same as a check ----------

type BuildState = {
  end: string
  endTries: string[]
  steps: Step[]
  tries: number
  mistake: Mistake | ''
  done: boolean
  miss: string
  guess: Record<string, State>
}
const NEW_BUILD: BuildState = { end: '', endTries: [], steps: [], tries: 0, mistake: '', done: false, miss: '', guess: {} }

function Build({ id, d }: { id: string; d: Given }) {
  const [s, set, reset] = useTool<BuildState>(id, NEW_BUILD)
  const [sel, setSel] = useState<string[]>([])
  const [target, setTarget] = useState('')
  const quiet = d.mode === 'check'
  const accepted = [d.steps, ...d.also]
  const map: ArgMap = { claims: d.claims, conclusion: s.end || d.conclusion, steps: s.steps }
  const right = s.end === d.conclusion && judge(s.steps, accepted, d.background) === 'right'
  const to = target || s.end

  const pickEnd = (c: string) => {
    const ok = c === d.conclusion
    logTool(id, 'argument', `מסקנה: ${plain(textOf(d, c))}`, ok, `מסקנה: ${plain(textOf(d, d.conclusion))}`, d.skill)
    if (ok || quiet) set({ end: c })
    else if (s.endTries.length) set({ end: d.conclusion, endTries: [...s.endTries, c] })
    else set({ endTries: [c] })
  }
  const submit = () => {
    const j = s.end === d.conclusion ? judge(s.steps, accepted, d.background) : 'place'
    logTool(id, 'argument', `מפה: ${say(map, s.steps)}`, j === 'right', `מפה: ${say(d, d.steps)}`, d.skill)
    set({ tries: s.tries + 1, mistake: j === 'right' ? '' : j, done: j === 'right' || quiet || s.tries >= 1 })
    setSel([])
    setTarget('')
  }

  if (!s.end)
    return (
      <>
        <p className="meta">שלב 1: הקש על המסקנה, המשפט ששאר המשפטים באים לבסס.</p>
        <ul className="pick-list">
          {d.claims.map((c) => (
            <li key={c.id}>
              <button className={`pick${s.endTries.includes(c.id) ? ' wrong' : ''}`} disabled={s.endTries.includes(c.id)} onClick={() => pickEnd(c.id)}>
                <span className="arg-n">{c.id}</span>
                <span className="pick-text">
                  <Inline text={c.text} />
                </span>
              </button>
            </li>
          ))}
        </ul>
        {s.endTries.length > 0 && (
          <Verdict ok={false}>זו לא המסקנה. שאל על כל משפט: האם הוא הסיבה, או הדבר שמנסים לבסס?</Verdict>
        )}
      </>
    )

  const inMap = (c: string) => s.steps.some((x) => x.to === c || x.from.includes(c))
  // What is not in the map yet comes first.
  const open = canSupport(map, s.steps, to).sort((a, b) => Number(inMap(a)) - Number(inMap(b)))
  const after = [...(d.missing ? ['missing'] : []), ...d.predict]
  const answered = (x: string) => (x === 'missing' ? !!s.miss : !!s.guess[x])
  const reached = s.done ? after.slice(0, after.findIndex((x) => !answered(x)) + 1 || after.length) : []
  const finished = s.done && after.every(answered)
  // In a check nothing is revealed until the last answer.
  const reveal = quiet ? finished : s.done

  return (
    <>
      {!s.done && (
        <>
          <p className="meta">
            {s.endTries.length > 1 && 'המסקנה מסומנת. '}
            שלב 2: בנה את המפה. סמן משפטים שתומכים <strong>יחד</strong>, והוסף אותם כנימוק אחד. נימוק נפרד מוסיפים בנפרד.
          </p>
          <MapView
            map={map}
            extra={({ id: c, step }) =>
              step !== undefined ? (
                <button
                  className="link arg-small"
                  onClick={() => {
                    set({ steps: s.steps.filter((_, i) => i !== step) })
                    setTarget('')
                    setSel([])
                  }}
                >
                  הסר
                </button>
              ) : c && c !== to && canSupport(map, s.steps, c).length > 0 ? (
                <button
                  className="link arg-small"
                  onClick={() => {
                    setTarget(c)
                    setSel([])
                  }}
                >
                  מה תומך במשפט {c}?
                </button>
              ) : null
            }
          />
          <div className="arg-pool">
            <p className="arg-ask">
              מה תומך ישירות {to === s.end ? 'במסקנה' : `במשפט ${to}`}?
              {to !== s.end && (
                <button className="link arg-small" onClick={() => (setTarget(''), setSel([]))}>
                  חזרה למסקנה
                </button>
              )}
            </p>
            <ul className="pick-list">
              {open.map((c) => {
                const on = sel.includes(c)
                return (
                  <li key={c}>
                    <button className={`pick${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setSel(on ? sel.filter((x) => x !== c) : [...sel, c])}>
                      <span className="arg-n">{c}</span>
                      <span className="pick-text">
                        <Inline text={textOf(d, c)} />
                      </span>
                      {inMap(c) && <span className="pick-mark">כבר במפה</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
            <button
              className="btn"
              disabled={!sel.length}
              onClick={() => {
                set({ steps: addStep(s.steps, d.claims.map((c) => c.id).filter((c) => sel.includes(c)), to), mistake: '' })
                setSel([])
              }}
            >
              {sel.length > 1 ? `הוסף: ${joined([...sel].sort())} תומכים יחד` : sel.length ? `הוסף את משפט ${sel[0]} כנימוק` : 'סמן משפט או כמה'}
            </button>
          </div>
          {s.mistake && <Verdict ok={false}>{MISTAKES[s.mistake]}</Verdict>}
          <p className="meta">משפט שלא תחבר ייחשב רקע.</p>
          <button className="btn primary" disabled={!s.steps.length || sel.length > 0} onClick={submit}>
            {sel.length > 0 ? 'קודם הוסף את מה שסימנת' : quiet ? 'סיימתי את המפה' : 'בדוק את המפה'}
          </button>
        </>
      )}

      {s.done && !reveal && (
        <>
          <p className="meta">המפה שלך נשמרה. התשובות יוצגו בסוף.</p>
          <MapView map={map} />
        </>
      )}
      {reveal && (
        <>
          <Verdict ok={right}>{right ? 'המפה נכונה.' : 'המפה לא מדויקת. זו המפה הנכונה:'}</Verdict>
          <MapView map={right ? map : d} />
          {right && !sameSteps(s.steps, d.steps) && (
            <details className="disclosure">
              <summary>אפשר למפות את הטיעון גם כך</summary>
              <MapView map={d} />
            </details>
          )}
          {d.background.length > 0 && <p className="meta">רקע: {d.background.length > 1 ? 'משפטים' : 'משפט'} {joined(d.background)}.</p>}
        </>
      )}

      {reached.map((x) =>
        x === 'missing' ? (
          <MissingStep key={x} m={d.missing!} picked={s.miss} quiet={quiet && !finished} onPick={(o) => {
            const m = d.missing!
            const label = (oid: string) => { const q = m.options.find((y) => y.id === oid)!; return `${q.label} ${plain(q.text)}` }
            logTool(id, 'argument', label(o), o === m.answerId, label(m.answerId), d.skill)
            set({ miss: o })
          }} />
        ) : (
          <Predict key={x} map={d} id={x} guess={s.guess[x]} quiet={quiet && !finished} onGuess={(g) => {
            const real = evaluate(d, { fallen: [x], rejected: [] })[d.conclusion]
            logTool(id, 'argument', `בלי הנחה ${x}: ${NAMES[g]}`, g === real, `בלי הנחה ${x}: ${NAMES[real]}`, d.skill)
            set({ guess: { ...s.guess, [x]: g } })
          }} />
        ),
      )}
      {/* Last, so it doesn't answer the questions above it. */}
      {finished && <Explain blocks={d.explain} />}
      {finished && !quiet && (
        <details className="disclosure">
          <summary>נסה בעצמך: מה נופל עם כל הנחה</summary>
          <Explore map={d} />
        </details>
      )}
      <Restart onClick={() => (reset(), setSel([]), setTarget(''))} />
    </>
  )
}

const Restart = ({ onClick }: { onClick: () => void }) => (
  <p className="arg-foot">
    <button className="link" onClick={onClick}>
      להתחיל מחדש
    </button>
  </p>
)

function MissingStep({ m, picked, quiet, onPick }: { m: Missing; picked: string; quiet: boolean; onPick: (id: string) => void }) {
  return (
    <div className="case-step">
      <p className="case-title">מה לא נאמר?</p>
      <div className="prose">
        <Blocks blocks={m.prompt} />
      </div>
      <div className="options" role="radiogroup" aria-label="ההנחה החסרה">
        {m.options.map((o) => {
          const on = picked === o.id
          const state = !picked ? '' : quiet ? (on ? 'chosen' : 'other') : o.id === m.answerId ? 'right' : on ? 'wrong' : 'other'
          return (
            <div key={o.id} className={`option ${state}`}>
              <button role="radio" aria-checked={on} className="option-btn" disabled={!!picked} onClick={() => onPick(o.id)}>
                <span className="opt-label" aria-hidden="true">
                  {o.label}
                </span>
                <span className="opt-text">
                  <Inline text={o.text} />
                </span>
                {state === 'right' && <span className="opt-mark">{on ? 'נכון' : 'ההנחה החסרה'}</span>}
                {state === 'wrong' && <span className="opt-mark">לא מדויק</span>}
              </button>
            </div>
          )
        })}
      </div>
      {picked && !quiet && (
        <div className="tool-explain prose" aria-live="polite">
          <OptionWhy items={m.options.map((o) => ({ label: o.label, text: m.why[o.id] ?? '', correct: o.id === m.answerId }))} />
        </div>
      )}
    </div>
  )
}

// ---------- critique ----------

type Handled = { target?: string; accept?: boolean; give?: string; stay?: boolean }
type CritiqueState = { guess: Record<string, State>; said: Handled[] }

function Critique({ id, d }: { id: string; d: Given }) {
  const [s, set, reset] = useTool<CritiqueState>(id, { guess: {}, said: [] })
  const closed = (h: Handled | undefined, o: Objection) =>
    !!h && (h.accept === false || (h.accept === true && h.stay !== undefined && (!hitsEnd(d, o) || !h.stay || h.give !== undefined)))
  const guessed = d.predict.filter((x) => s.guess[x]).length
  const predicted = guessed === d.predict.length
  const handled = d.objections.findIndex((o, i) => !closed(s.said[i], o))
  const shown = predicted ? (handled < 0 ? d.objections.length : handled + 1) : 0
  const finished = predicted && handled < 0
  return (
    <>
      {!finished && <MapView map={d} />}
      {d.predict.slice(0, guessed + 1).map((x) => (
        <Predict key={x} map={d} id={x} guess={s.guess[x]} quiet={false} onGuess={(g) => {
          const real = evaluate(d, { fallen: [x], rejected: [] })[d.conclusion]
          logTool(id, 'argument', `בלי הנחה ${x}: ${NAMES[g]}`, g === real, `בלי הנחה ${x}: ${NAMES[real]}`, d.skill)
          set({ guess: { ...s.guess, [x]: g } })
        }} />
      ))}
      {d.objections.slice(0, shown).map((o, i) => (
        <ObjectionStep key={i} d={d} o={o} n={i} h={s.said[i] ?? {}} onChange={(h, answer) => {
          if (answer) logTool(id, 'argument', answer.mine, answer.ok, answer.real, d.skill)
          const said = [...s.said]
          said[i] = h
          set({ said })
        }} />
      ))}
      {finished && (
        <>
          <Explain blocks={d.explain} />
          <p className="case-title arg-gap">נסה בעצמך</p>
          <Explore map={d} />
        </>
      )}
      <Restart onClick={reset} />
    </>
  )
}

const hitsEnd = (d: Given, o: Objection) => o.target.k === 'claim' && o.target.id === d.conclusion

function ObjectionStep({
  d,
  o,
  n,
  h,
  onChange,
}: {
  d: Given
  o: Objection
  n: number
  h: Handled
  onChange: (h: Handled, answer?: { mine: string; ok: boolean; real: string }) => void
}) {
  const label = (t: Target) =>
    t.k === 'claim' ? (t.id === d.conclusion ? 'המסקנה עצמה' : nameOf(d, t.id)) : t.k === 'step' ? stepName(d, d.steps[t.i]) : 'המשמעות של מילה'
  const targets: Target[] = [
    ...d.claims.filter((c) => c.id !== d.conclusion && !d.background.includes(c.id)).map((c): Target => ({ k: 'claim', id: c.id })),
    ...d.steps.map((_, i): Target => ({ k: 'step', i })),
    // Offered on every objection of a map that has one, so its place doesn't give the answer away.
    ...(d.objections.some((x) => x.target.k === 'word') ? [{ k: 'word', word: '', i: 0 } as Target] : []),
    { k: 'claim', id: d.conclusion },
  ]
  const end = hitsEnd(d, o)
  // What the learner holds now: nothing falls until the objection is accepted, and it returns if the reply convinced.
  const holds = h.accept && h.stay !== false
  const doubt: Doubt = !holds ? NO_DOUBT : h.give && h.give !== 'none' ? { fallen: [h.give], rejected: [] } : apply(d, NO_DOUBT, o.target)
  const states = evaluate(d, doubt)
  const state = states[d.conclusion]
  return (
    <div className="case-step">
      <p className="case-title">התנגדות{d.objections.length > 1 ? ` ${n + 1}` : ''}</p>
      <p className="tool-claim">
        <Inline text={o.text} />
      </p>
      <p className="meta">מה ההתנגדות הזו תוקפת?</p>
      <div className="role-choices" role="group" aria-label="מה ההתנגדות תוקפת">
        {targets.map((t) => {
          const k = targetKey(t)
          return (
            <button
              key={k}
              className={`chip${h.target === k ? ' on' : ''}`}
              aria-pressed={h.target === k}
              disabled={!!h.target}
              onClick={() => onChange({ target: k }, { mine: `התנגדות ${n + 1} תוקפת: ${label(t)}`, ok: placed(k, o.target), real: `התנגדות ${n + 1} תוקפת: ${label(o.target)}` })}
            >
              {label(t)}
            </button>
          )
        })}
      </div>
      {h.target && (
        <>
          <Verdict ok={placed(h.target, o.target)}>
            {placed(h.target, o.target) ? 'נכון.' : 'לא מדויק.'} היא תוקפת את {label(o.target)}
            {o.target.k === 'word' && ` ״${o.target.word}״`}.
          </Verdict>
          {o.target.k === 'word' && (
            <p>
              לפי ההתנגדות, ״{o.target.word}״ מקבלת בטיעון שתי משמעויות, ולכן {stepName(d, d.steps[o.target.i])} לא מחזיק. מי שדוחה אותה צריך להראות משמעות אחת לכל אורך הטיעון.
            </p>
          )}
          {o.target.k === 'step' && <p>גם מי שמקבל את ההנחות יכול לטעון שהמסקנה לא נובעת מהן.</p>}
          <p className="meta">האם אתה מקבל אותה?</p>
          <div className="role-choices" role="group" aria-label="האם אתה מקבל את ההתנגדות">
            {[true, false].map((a) => (
              <button key={String(a)} className={`chip${h.accept === a ? ' on' : ''}`} aria-pressed={h.accept === a} disabled={h.accept !== undefined} onClick={() => onChange({ ...h, accept: a })}>
                {a ? 'אני מקבל אותה' : 'אני לא מקבל אותה'}
              </button>
            ))}
          </div>
        </>
      )}
      {h.accept !== undefined && (
        <>
          {h.accept && !end && h.stay === undefined && (
            <p className={`arg-now ${state}`}>
              <strong>כרגע המסקנה {NAMES[state]}.</strong> {SAY[state]}
            </p>
          )}
          <p className="arg-reply">
            <strong>תשובה אפשרית</strong>: <Inline text={o.reply} />
          </p>
        </>
      )}
      {h.accept && (
        <>
          <p className="meta">ומה עכשיו?</p>
          <div className="role-choices" role="group" aria-label="אחרי התשובה">
            {[true, false].map((a) => (
              <button key={String(a)} className={`chip${h.stay === a ? ' on' : ''}`} aria-pressed={h.stay === a} disabled={h.stay !== undefined} onClick={() => onChange({ ...h, stay: a })}>
                {a ? 'אני נשאר עם ההתנגדות' : 'התשובה שכנעה אותי'}
              </button>
            ))}
          </div>
        </>
      )}
      {h.accept && h.stay && end && (
        <>
          <p>יש עכשיו סיבה נגד המסקנה. אם אתה דוחה אותה, והמעבר תקף, על איזו הנחה תוותר?</p>
          <div className="role-choices" role="group" aria-label="על איזו הנחה תוותר">
            {[...d.claims.filter((c) => c.id !== d.conclusion && !d.background.includes(c.id)).map((c) => c.id), 'none'].map((c) => (
              <button key={c} className={`chip${h.give === c ? ' on' : ''}`} aria-pressed={h.give === c} onClick={() => onChange({ ...h, give: c })}>
                {c === 'none' ? 'עוד לא יודע' : nameOf(d, c)}
              </button>
            ))}
          </div>
        </>
      )}
      {(h.stay === false || (h.stay && (!end || (h.give && h.give !== 'none')))) && (
        <p className={`arg-now ${state}`} aria-live="polite">
          <strong>המסקנה {NAMES[state]}.</strong> {SAY[state]}
        </p>
      )}
      {h.stay && h.give === 'none' && <p className="arg-now">זה מצב לגיטימי: יש לך סיבה נגד המסקנה, ועוד לא מצאת מה שגוי בטיעון.</p>}
    </div>
  )
}

// ---------- free ----------

type FreeState = { f: Free; checked: boolean; sent: string }

function FreeMap({ id, d }: { id: string; d: FreeTask }) {
  const p = useProgress()
  const [s, set, reset] = useTool<FreeState & { crit: boolean[] }>(id, { f: EMPTY_FREE, checked: false, sent: '', crit: [] })
  const f = s.f
  const edit = (next: Partial<Free>) => set({ f: { ...f, ...next } })
  const full = countFree(f) >= MAX_CLAIMS
  const lessonId = activeLessonId()
  const canSend = !!lessonId && !!lessons.find((l) => l.id === lessonId)?.transfer
  const text = freeText(f)
  const field = (value: string, label: string, onChange: (v: string) => void, rows = 2) => (
    <label className="arg-field">
      <span>{label}</span>
      <textarea className="writing" dir="rtl" rows={rows} maxLength={MAX_TEXT} value={value} onChange={(e) => onChange(cut(e.target.value))} />
    </label>
  )
  const setReason = (g: number, i: number, v: string | null) =>
    edit({
      reasons: f.reasons.map((r, k) => (k !== g ? r : v === null ? r.filter((_, j) => j !== i) : r.map((x, j) => (j === i ? v : x)))).filter((r) => r.length),
      ...(v === null ? { target: '' } : {}),
    })
  const written = f.reasons.flatMap((r, g) => r.map((x, i) => ({ key: `${g}-${i}`, x }))).filter((r) => r.x.trim())
  return (
    <>
      {field(f.claim, 'הטענה שלי', (v) => edit({ claim: v }))}
      {f.reasons.map((r, g) => (
        <div key={g} className={`arg-group${r.length > 1 ? ' linked' : ''}`}>
          <p className="arg-label">
            {f.reasons.length > 1 ? `נימוק ${g + 1}` : 'הנימוק'}
            {r.length > 1 && ' · יחד'}
          </p>
          {r.map((x, i) => (
            <div key={i}>
              {field(x, r.length > 1 ? `הנחה ${i + 1}` : 'הנחה', (v) => setReason(g, i, v))}
              {(r.length > 1 || f.reasons.length > 1) && (
                <button className="link arg-small" onClick={() => setReason(g, i, null)}>
                  הסר
                </button>
              )}
            </div>
          ))}
          <button className="link arg-small" disabled={full} onClick={() => edit({ reasons: f.reasons.map((y, k) => (k === g ? [...y, ''] : y)) })}>
            הוסף הנחה שפועלת יחד איתה
          </button>
        </div>
      ))}
      <button className="btn small" disabled={full} onClick={() => edit({ reasons: [...f.reasons, ['']] })}>
        הוסף נימוק נפרד
      </button>
      {full && <p className="meta">הגעת ל-{MAX_CLAIMS} משפטים. זה מספיק לטיעון אחד.</p>}
      {field(f.objection, 'ההתנגדות החזקה ביותר', (v) => edit({ objection: v }))}
      {f.objection.trim() && written.length > 0 && (
        <>
          <p className="meta">מה היא תוקפת?</p>
          <div className="role-choices" role="group" aria-label="מה ההתנגדות תוקפת">
            {[...written, { key: 'end', x: 'הטענה עצמה' }].map((t) => (
              <button key={t.key} className={`chip arg-chip${f.target === t.key ? ' on' : ''}`} aria-pressed={f.target === t.key} onClick={() => edit({ target: t.key })}>
                {t.key === 'end' ? t.x : `״${t.x.trim()}״`}
              </button>
            ))}
          </div>
        </>
      )}
      {f.objection.trim() && field(f.reply, 'התשובה שלי להתנגדות', (v) => edit({ reply: v }))}

      {readyFree(f) && (
        <>
          <details className="disclosure">
            <summary>ראה את המפה: מה נופל עם כל הנחה</summary>
            <Explore key={text} map={freeMap(f)} />
          </details>
          {canSend && (
            <>
              <button
                className="btn"
                disabled={s.sent === text}
                onClick={() => {
                  const old = (p.writing[lessonId] ?? '').trimEnd()
                  setWriting(lessonId, old ? `${old}\n\n${text}` : text)
                  set({ sent: text })
                }}
              >
                {s.sent === text ? 'הועבר ✓' : 'העבר לתיבת הכתיבה'}
              </button>
              {s.sent === text && <p className="meta" role="status">הטקסט מחכה במשימת היישום של השיעור. מה שכבר כתבת שם נשאר.</p>}
            </>
          )}
          {!s.checked && (
            <p>
              <button className="btn primary" onClick={() => set({ checked: true })}>
                תשובה לדוגמה ובדיקה עצמית
              </button>
            </p>
          )}
        </>
      )}
      {s.checked && (
        <>
          <div className="tool-explain">
            <p className="eyebrow">תשובה לדוגמה</p>
            <div className="prose">
              <Blocks blocks={d.model} />
              <Blocks blocks={d.explain} />
            </div>
          </div>
          <p className="eyebrow">בדיקה עצמית</p>
          <ul className="criteria">
            {d.criteria.map((c, i) => (
              <li key={i}>
                <label>
                  <input type="checkbox" checked={!!s.crit[i]} onChange={() => set({ crit: d.criteria.map((_, k) => (k === i ? !s.crit[k] : !!s.crit[k])) })} />
                  <span>
                    <Inline text={c} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {readyFree(f) && <Restart onClick={reset} />}
    </>
  )
}
