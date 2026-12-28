// The rules of the "argument" tool, without the screen: what stands when a premise falls, and what is wrong
// with a map the learner built. The converter (scripts/argument.mjs) uses the same rules, so an author can't
// publish a map that the app would judge differently.

/** Premises that work together (`from`) to support one claim (`to`). Two steps to one claim are separate reasons. */
export type Step = { from: string[]; to: string }
export type ArgMap = { claims: { id: string; text: string }[]; conclusion: string; steps: Step[] }

/** A claim nobody accepts right now (`fallen`), and steps whose move from premises to claim is rejected. */
export type Doubt = { fallen: string[]; rejected: number[] }
export const NO_DOUBT: Doubt = { fallen: [], rejected: [] }

/**
 * 'given': a premise with nothing under it, accepted. 'fallen': not accepted now.
 * 'held': all its support stands. 'fewer': some support fell and some is left. 'lost': no support is left.
 */
export type State = 'given' | 'fallen' | 'held' | 'fewer' | 'lost'

export const MAX_CLAIMS = 8
export const MAX_TEXT = 200

const stands = (s: State) => s !== 'fallen' && s !== 'lost'

/** The state of every claim. The map has no circles (the converter and the builder both see to that). */
export function evaluate(map: Pick<ArgMap, 'claims' | 'steps'>, doubt: Doubt): Record<string, State> {
  const out: Record<string, State> = {}
  const of = (id: string): State => {
    if (out[id]) return out[id]
    const under = map.steps.map((s, i) => ({ s, i })).filter((x) => x.s.to === id)
    let state: State
    if (doubt.fallen.includes(id)) state = 'fallen'
    else if (!under.length) state = 'given'
    else {
      const ok = under.filter(({ s, i }) => !doubt.rejected.includes(i) && s.from.every((f) => stands(of(f))))
      if (!ok.length) state = 'lost'
      // A reason that itself rests on less than before passes that on.
      else state = ok.length === under.length && ok.every(({ s }) => s.from.every((f) => of(f) !== 'fewer')) ? 'held' : 'fewer'
    }
    return (out[id] = state)
  }
  for (const c of map.claims) of(c.id)
  return out
}

/** Every claim that `id` helps to support, directly or through others. */
export function above(steps: Step[], id: string): Set<string> {
  const seen = new Set<string>()
  const go = (x: string) => {
    for (const s of steps) {
      if (!s.from.includes(x) || seen.has(s.to)) continue
      seen.add(s.to)
      go(s.to)
    }
  }
  go(id)
  return seen
}

export const hasCircle = (steps: Step[]) => steps.some((s) => above(steps, s.to).has(s.to))

/** Predicting is worth asking only when more than one thing can happen: separate reasons, or a claim in the middle. */
export const canPredict = (map: Pick<ArgMap, 'steps'>) => map.steps.length > 1

const sorted = (from: string[]) => [...from].sort().join('+')
const asKey = (steps: Step[]) => steps.map((s) => `${sorted(s.from)}>${s.to}`).sort().join(';')
export const sameSteps = (a: Step[], b: Step[]) => asKey(a) === asKey(b)

export type Mistake = 'empty' | 'reversed' | 'background' | 'merged' | 'split' | 'missing' | 'place'

/** Is the learner's map one of the accepted ones, and if not, what kind of mistake is it? The order goes from the basic to the fine. */
export function judge(mine: Step[], accepted: Step[][], background: string[]): 'right' | Mistake {
  if (!mine.length) return 'empty'
  if (accepted.some((a) => sameSteps(a, mine))) return 'right'
  if (mine.some((s) => s.from.some((f) => background.includes(f)) || background.includes(s.to))) return 'background'
  // An unfinished map is compared to the accepted structure it is part of, and to the first one when it fits none.
  const fits = (a: Step[]) => mine.every((m) => a.some((r) => r.to === m.to && m.from.every((f) => r.from.includes(f))))
  const real = accepted.find(fits) ?? accepted[0]
  if (mine.some((s) => s.from.some((f) => above(real, s.to).has(f)))) return 'reversed'
  for (const m of mine) {
    const groups = real.filter((r) => r.to === m.to)
    if (groups.filter((g) => g.from.every((f) => m.from.includes(f))).length > 1) return 'merged'
  }
  for (const r of real) {
    if (r.from.length < 2 || mine.some((m) => m.to === r.to && r.from.every((f) => m.from.includes(f)))) continue
    const parts = mine.filter((m) => m.to === r.to && m.from.every((f) => r.from.includes(f)))
    if (new Set(parts.flatMap((m) => m.from)).size === r.from.length) return 'split'
  }
  // Everything drawn is right, but something is not drawn yet.
  if (fits(real)) return 'missing'
  return 'place'
}

/** Adds a group. A premise can serve two reasons, but the same group twice, or a circle, is refused. */
export function addStep(steps: Step[], from: string[], to: string): Step[] {
  const next = [...steps, { from: [...from], to }]
  return !from.length || from.includes(to) || steps.some((s) => s.to === to && sorted(s.from) === sorted(from)) || hasCircle(next) ? steps : next
}

/** Which claims may still be tapped as support for `to` without making a circle. */
export const canSupport = (map: ArgMap, steps: Step[], to: string) =>
  map.claims.filter((c) => c.id !== to && c.id !== map.conclusion && !above(steps, to).has(c.id)).map((c) => c.id)

// ---------- objections ----------

/**
 * What an objection attacks: a claim, the move from premises to a claim (a step), or a word that means one thing
 * in one premise and another in the next. The word breaks the step that it holds together.
 */
export type Target = { k: 'claim'; id: string } | { k: 'step'; i: number } | { k: 'word'; word: string; i: number }
export const targetKey = (t: Target) => (t.k === 'claim' ? `c${t.id}` : t.k === 'step' ? `s${t.i}` : 'word')

/** Pointing at the step that a shifting word breaks is right too: it is the same place, named less exactly. */
export const placed = (key: string, t: Target) => key === targetKey(t) || (t.k === 'word' && key === `s${t.i}`)

/**
 * What an accepted objection does. Against the conclusion it changes nothing by itself: it is a reason on the other
 * side, and the learner decides which premise to give up.
 */
export function apply(map: ArgMap, doubt: Doubt, t: Target): Doubt {
  if (t.k === 'claim') return t.id === map.conclusion || doubt.fallen.includes(t.id) ? doubt : { ...doubt, fallen: [...doubt.fallen, t.id] }
  return { ...doubt, rejected: [...new Set([...doubt.rejected, t.i])] }
}

// ---------- the free map ----------

export type Free = { claim: string; reasons: string[][]; objection: string; target: string; reply: string }
export const EMPTY_FREE: Free = { claim: '', reasons: [['']], objection: '', target: '', reply: '' }

export const countFree = (f: Free) => 1 + f.reasons.flat().length
export const cut = (s: string) => s.slice(0, MAX_TEXT)
export const readyFree = (f: Free) => !!f.claim.trim() && f.reasons.some((g) => g.some((x) => x.trim()))

/** What the learner wrote, as a map to try. Empty boxes are left out. */
export function freeMap(f: Free): ArgMap {
  const claims: ArgMap['claims'] = []
  const steps = f.reasons.flatMap((g) => {
    const from = g.filter((x) => x.trim()).map((x) => {
      const id = String(claims.length + 1)
      claims.push({ id, text: x.trim() })
      return id
    })
    return from.length ? [{ from, to: 'C' }] : []
  })
  return { claims: [...claims, { id: 'C', text: f.claim.trim() }], conclusion: 'C', steps }
}

/** The map as plain sentences, for the writing box: one line for each part. */
export function freeText(f: Free): string {
  // Each part ends as a sentence, so premises written without a period don't run into each other.
  const clean = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/([^.!?…:;,״"])$/, '$1.')
  const reasons = f.reasons.map((g) => g.map(clean).filter(Boolean)).filter((g) => g.length)
  const lines = [`הטענה שלי: ${clean(f.claim)}`]
  reasons.forEach((g, i) => lines.push(`${reasons.length > 1 ? `נימוק ${i + 1}` : 'הנימוק'}: ${g.join(' ')}`))
  if (clean(f.objection)) lines.push(`ההתנגדות החזקה ביותר: ${clean(f.objection)}`)
  if (clean(f.reply)) lines.push(`התשובה שלי: ${clean(f.reply)}`)
  return lines.join('\n')
}
