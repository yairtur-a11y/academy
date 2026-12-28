// The rules of the "game" tool, without the screen: the app plays by them, and the converter uses the same
// functions to check what an author claims. A game is replayed from its seed and the learner's moves, so
// nothing but those has to be saved, and leaving the lesson never changes a game in the middle.

import { evaluate, type Tree } from './formula.ts'

export type Pay = [number, number]

// ---------- chance ----------

/** A fixed pseudo-random number in [0, 1) for this seed and position. */
export function rand(seed: number, at = 0): number {
  let t = (seed + Math.imul(at + 1, 0x6d2b79f5)) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** `n` cards that keep the weights as closely as whole cards allow, shuffled. */
export function deck(weights: number[], n: number, seed: number): number[] {
  const total = weights.reduce((a, b) => a + b, 0)
  const exact = weights.map((w) => (w / total) * n)
  const count = exact.map(Math.floor)
  const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0])
  for (let k = 0; count.reduce((a, b) => a + b, 0) < n; k++) count[order[k % order.length][1]]++
  const cards = count.flatMap((c, i) => Array<number>(c).fill(i))
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rand(seed, i) * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

// ---------- table: both sides choose at the same time ----------

export type Rival =
  /** One move per round; the last one repeats. */
  | { k: 'fixed'; moves: number[] }
  | { k: 'chance'; weights: number[] }
  | { k: 'copy'; first: number }
  /** Plays `good` until the learner plays anything else, and then the other option. */
  | { k: 'grudge'; good: number }
  /** The best reply to the learner's previous move. */
  | { k: 'reply'; first: number }
  /** The best reply to the learner's most frequent move so far. */
  | { k: 'habits' }
  /** The only stable choice, worked out by the converter. */
  | { k: 'computed'; move: number }

/** pay[my option][their option]; their part is null when only the learner has results. */
export type Table = {
  mine: string[]
  theirs: string[]
  pay: [number, number | null][][]
  rounds: number
  /** Percent chance of another round after each one, instead of a known number. */
  more: number | null
  rivals: Rival[]
  /** The round in which the opponent does the opposite of its rule. */
  slip: number | null
}
export type Round = { me: number; them: number }

export const MAX_ROUNDS = 20
const argmax = (xs: number[]) => xs.reduce((best, x, i) => (x > xs[best] ? i : best), 0)
export const replyOfThem = (d: Pick<Table, 'pay'>, me: number) => argmax(d.pay[me].map((c) => c[1] ?? 0))
export const replyOfMe = (d: Pick<Table, 'pay'>, them: number) => argmax(d.pay.map((r) => r[them][0]))

export function roundsOf(d: Pick<Table, 'rounds' | 'more'>, seed: number): number {
  if (d.more === null) return d.rounds
  let n = 1
  while (n < MAX_ROUNDS && rand(seed, 1000 + n) * 100 < d.more) n++
  return n
}

export const rivalOf = (d: Table, plays: number) => d.rivals[plays % d.rivals.length]

/** What the opponent plays next. It never sees the learner's current choice. */
export function theirMove(d: Table, rival: Rival, seed: number, past: Round[]): number {
  const at = past.length
  const last = past[at - 1]
  const pick = (() => {
    switch (rival.k) {
      case 'fixed':
        return rival.moves[Math.min(at, rival.moves.length - 1)]
      case 'chance':
        return deck(rival.weights, roundsOf(d, seed), seed)[at]
      case 'copy':
        return last ? last.me : rival.first
      case 'grudge':
        return past.every((r) => r.me === rival.good) ? rival.good : 1 - rival.good
      case 'reply':
        return last ? replyOfThem(d, last.me) : rival.first
      case 'habits': {
        const seen = d.mine.map((_, i) => past.filter((r) => r.me === i).length)
        const top = seen.flatMap((n, i) => (n === Math.max(...seen) ? [i] : []))
        return replyOfThem(d, top[Math.floor(rand(seed, 500 + at) * top.length)])
      }
      case 'computed':
        return rival.move
    }
  })()
  return d.slip === at + 1 ? 1 - pick : pick
}

export function playTable(d: Table, rival: Rival, seed: number, mine: number[]): Round[] {
  const past: Round[] = []
  for (const me of mine) past.push({ me, them: theirMove(d, rival, seed, past) })
  return past
}

export const totals = (d: Table, rounds: Round[]): Pay => [
  rounds.reduce((s, r) => s + d.pay[r.me][r.them][0], 0),
  rounds.reduce((s, r) => s + (d.pay[r.me][r.them][1] ?? 0), 0),
]

/** A way for the learner to play the whole game, for "what would have happened". */
export type Plan = { k: 'always'; move: number } | { k: 'copy' | 'forgive' | 'grudge'; good: number }

function planMove(plan: Plan, past: Round[]): number {
  if (plan.k === 'always') return plan.move
  const bad = past.filter((r) => r.them !== plan.good).length
  const last = past[past.length - 1]
  if (plan.k === 'grudge') return bad ? 1 - plan.good : plan.good
  // "Forgive" copies the opponent too, but lets the first bad move pass.
  if (!last || last.them === plan.good || (plan.k === 'forgive' && bad === 1)) return plan.good
  return 1 - plan.good
}

export function tryPlan(d: Table, rival: Rival, seed: number, plan: Plan, n = roundsOf(d, seed)): Pay {
  const past: Round[] = []
  while (past.length < n) {
    const me = planMove(plan, past)
    past.push({ me, them: theirMove(d, rival, seed, past) })
  }
  return totals(d, past)
}

/** Every pair of choices from which neither side gains by moving alone. */
export function stablePairs(pay: Table['pay']): Round[] {
  const out: Round[] = []
  pay.forEach((row, me) =>
    row.forEach((c, them) => {
      if (pay.every((r) => r[them][0] <= c[0]) && row.every((x) => (x[1] ?? 0) <= (c[1] ?? 0))) out.push({ me, them })
    }),
  )
  return out
}

/** The option that is strictly better whatever the other side does, or -1. */
export const alwaysBetter = (own: number[][]) =>
  own.findIndex((row, i) => own.every((other, k) => k === i || row.every((v, j) => v > other[j])))

/** Each side in turn gives its best reply, from the learner's `start`, until nothing changes. */
export function chain(d: Pick<Table, 'pay'>, start: number): { who: 'me' | 'them'; move: number }[] {
  const out: { who: 'me' | 'them'; move: number }[] = [{ who: 'me', move: start }]
  let me = start
  let them = -1
  for (let i = 0; i < 12; i++) {
    const t = replyOfThem(d, me)
    if (t === them) break
    them = t
    out.push({ who: 'them', move: them })
    const m = replyOfMe(d, them)
    if (m === me) break
    me = m
    out.push({ who: 'me', move: me })
  }
  return out
}

// ---------- moves: the sides choose in turn, along a small tree ----------

export type Move = { label: string; to: string | null; pay: Pay | null; weight: number | null; pick: boolean }
export type Node = { id: string; who: 'me' | 'them' | 'chance'; text: string; moves: Move[] }
export type MoveTree = { nodes: Node[]; computed: boolean }
export type Step = { node: Node; move: Move }

const nodeOf = (d: MoveTree, id: string) => d.nodes.find((n) => n.id === id)!

/** What a move leads to when the learner and a computed opponent both play well from there. Chance is averaged. */
export function worth(d: MoveTree, m: Move): Pay {
  if (m.pay) return m.pay
  const node = nodeOf(d, m.to!)
  if (node.who === 'chance') {
    const sum = node.moves.reduce((s, x) => s + (x.weight ?? 0), 0)
    const all = node.moves.map((x) => ({ w: (x.weight ?? 0) / sum, v: worth(d, x) }))
    return [all.reduce((s, x) => s + x.w * x.v[0], 0), all.reduce((s, x) => s + x.w * x.v[1], 0)]
  }
  return worth(d, node.moves[best(d, node)])
}

export function best(d: MoveTree, node: Node): number {
  if (node.who === 'them' && !d.computed) return node.moves.findIndex((m) => m.pick)
  return argmax(node.moves.map((m) => worth(d, m)[node.who === 'me' ? 0 : 1]))
}

/** Plays the learner's choices; the other moves are made on the way. `at` is where the learner has to choose. */
export function playTree(d: MoveTree, seed: number, plays: number, choices: number[]): { steps: Step[]; at: Node | null; pay: Pay | null } {
  const steps: Step[] = []
  let node = d.nodes[0]
  let used = 0
  for (;;) {
    let i: number
    if (node.who === 'me') {
      if (used >= choices.length) return { steps, at: node, pay: null }
      i = choices[used++]
    } else if (node.who === 'chance') {
      // One balanced deck across replays, so that playing again meets the other cases too.
      const cards = deck(node.moves.map((m) => m.weight ?? 0), 10, seed)
      i = cards[plays % cards.length]
    } else i = best(d, node)
    const move = node.moves[i] ?? node.moves[0]
    steps.push({ node, move })
    if (move.pay) return { steps, at: null, pay: move.pay }
    node = nodeOf(d, move.to!)
  }
}

/** A pile: each side takes in turn, and the one who takes last wins (1) or loses (0). */
export function pileTree(size: number, takes: number[]): Node[] {
  const nodes: Node[] = []
  for (let n = size; n > 0; n--)
    for (const who of ['me', 'them'] as const)
      nodes.push({
        id: `${who}${n}`,
        who,
        text: n === 1 ? 'נשאר אחד.' : `נשארו ${n}.`,
        moves: takes
          .filter((k) => k <= n)
          .map((k) => ({
            label: k === 1 ? 'לקיחת אחד' : k === 2 ? 'לקיחת שניים' : `לקיחת ${k}`,
            to: k === n ? null : `${who === 'me' ? 'them' : 'me'}${n - k}`,
            pay: k === n ? (who === 'me' ? [1, 0] : [0, 1]) : null,
            weight: null,
            pick: false,
          })),
      })
  return nodes
}

// ---------- offer: a number or a package, and the other side answers ----------

export type Accept =
  /** Accepts when the formula is true. */
  | { k: 'formula'; tree: Tree }
  /** Accepts with the listed chance (percent) for each offer. */
  | { k: 'chance'; odds: [number, number][] }
  /** Opens with a price, gives way exactly as much as the learner, and leaves if the first offer passes `walk`. */
  | { k: 'mirror'; open: number; floor: number; walk: number }

export type Offer = {
  min: number
  max: number
  step: number
  accept: Accept
  /** Something only the other side knows. One offer runs against every value. */
  hidden: { id: string; label: string; values: number[] } | null
  deal: [Tree, Tree]
  none: [Tree, Tree]
  tries: number
}
export type Answer = { ok: boolean; pay: Pay }

const envOf = (d: Offer, x: number, v: number) => ({ x, ...(d.hidden ? { [d.hidden.id]: v } : {}) })
const payOf = (trees: [Tree, Tree], env: Record<string, number>): Pay => [evaluate(trees[0], env), evaluate(trees[1], env)]

export const offersOf = (d: Offer): number[] =>
  d.accept.k === 'chance'
    ? d.accept.odds.map((o) => o[0])
    : Array.from({ length: Math.floor((d.max - d.min) / d.step + 1e-9) + 1 }, (_, i) => +(d.min + i * d.step).toFixed(6))

export function answerTo(d: Offer, x: number, v: number, seed: number, at: number): Answer {
  const env = envOf(d, x, v)
  const a = d.accept
  const ok =
    a.k === 'formula' ? !!evaluate(a.tree, env) : a.k === 'chance' && rand(seed, 200 + at) * 100 < (a.odds.find((o) => o[0] === x)?.[1] ?? 0)
  return { ok, pay: payOf(ok ? d.deal : d.none, env) }
}

/** One offer against every hidden value, or its average result by the listed chances. */
export function averageOf(d: Offer, x: number) {
  if (d.accept.k === 'chance') {
    const p = (d.accept.odds.find((o) => o[0] === x)?.[1] ?? 0) / 100
    const yes = payOf(d.deal, { x })
    const no = payOf(d.none, { x })
    return { n: 100, yes: p * 100, whenYes: p ? yes : null, all: [p * yes[0] + (1 - p) * no[0], p * yes[1] + (1 - p) * no[1]] as Pay }
  }
  const all = (d.hidden?.values ?? [0]).map((v) => answerTo(d, x, v, 0, 0))
  const mean = (xs: Answer[]): Pay => [xs.reduce((s, r) => s + r.pay[0], 0) / xs.length, xs.reduce((s, r) => s + r.pay[1], 0) / xs.length]
  const yes = all.filter((r) => r.ok)
  return { n: all.length, yes: yes.length, whenYes: yes.length ? mean(yes) : null, all: mean(all) }
}

/** The offers with the highest average for the learner, and that average. */
export function bestOffers(d: Offer): { offers: number[]; value: number } {
  const all = offersOf(d).map((x) => ({ x, v: averageOf(d, x).all[0] }))
  const value = Math.max(...all.map((a) => a.v))
  return { offers: all.filter((a) => value - a.v < 1e-9).map((a) => a.x), value }
}

export type Talk = { mine: number; theirs: number }
export type TalkEnd = { end: 'deal'; price: number } | { end: 'walked' | 'left' | 'over' } | null

/** The mirroring opponent: `moves` are the learner's offers, or 'accept' and 'leave'. */
export function playTalk(d: Offer, moves: (number | string)[]): { talk: Talk[]; standing: number; end: TalkEnd } {
  const a = d.accept as Extract<Accept, { k: 'mirror' }>
  const dir = a.open > a.floor ? 1 : -1 // 1: the learner's offers go up toward the price asked
  const talk: Talk[] = []
  let standing = a.open
  let prev: number | null = null
  for (const m of moves) {
    if (m === 'leave') return { talk, standing, end: { end: 'left' } }
    if (m === 'accept') return { talk, standing, end: { end: 'deal', price: standing } }
    const x = m as number
    if (prev === null && (a.walk - x) * dir > 0) return { talk: [{ mine: x, theirs: standing }], standing, end: { end: 'walked' } }
    if (prev === null && (x - standing) * dir >= 0) return { talk: [{ mine: x, theirs: standing }], standing, end: { end: 'deal', price: standing } }
    if (prev !== null) {
      const next: number = standing - Math.max(0, (x - prev) * dir) * dir
      standing = (next - a.floor) * dir < 0 ? a.floor : next
    }
    // Only what beats the best offer so far counts, so going back and up again earns nothing.
    prev = prev === null ? x : dir > 0 ? Math.max(prev, x) : Math.min(prev, x)
    talk.push({ mine: x, theirs: standing })
    // The two offers met or crossed: they settle halfway.
    if ((x - standing) * dir >= 0) return { talk, standing, end: { end: 'deal', price: (x + standing) / 2 } }
  }
  return { talk, standing, end: talk.length >= d.tries ? { end: 'over' } : null }
}

/** Where the mirroring opponent ends when both sides keep giving way by the same amount, or null when it leaves. */
export function priceFrom(d: Offer, first: number): number | null {
  const a = d.accept as Extract<Accept, { k: 'mirror' }>
  const dir = a.open > a.floor ? 1 : -1
  if ((a.walk - first) * dir > 0) return null
  if ((first - a.open) * dir >= 0) return a.open
  const mid = (first + a.open) / 2
  return (mid - a.floor) * dir < 0 ? a.floor : mid
}

export const dealPay = (d: Offer, price: number | null): Pay => payOf(price === null ? d.none : d.deal, { x: price ?? 0 })

// ---------- a package of several issues ----------

export type Issue = { label: string; levels: { label: string; pay: Pay }[] }
export type Pack = { issues: Issue[]; need: number; tries: number; none: Pay }

export const packPay = (d: Pack, levels: number[]): Pay => [
  d.issues.reduce((s, q, i) => s + q.levels[levels[i]].pay[0], 0),
  d.issues.reduce((s, q, i) => s + q.levels[levels[i]].pay[1], 0),
]

/** The package that is best for the learner among those the other side accepts. */
export function bestPack(d: Pack): { levels: number[]; pay: Pay } | null {
  let found: { levels: number[]; pay: Pay } | null = null
  const go = (levels: number[]) => {
    if (levels.length === d.issues.length) {
      const pay = packPay(d, levels)
      if (pay[1] >= d.need && (!found || pay[0] > found.pay[0] || (pay[0] === found.pay[0] && pay[1] > found.pay[1]))) found = { levels, pay }
      return
    }
    d.issues[levels.length].levels.forEach((_, i) => go([...levels, i]))
  }
  go([])
  return found
}
