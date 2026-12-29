// Package ו: Socratic sequences inside a lesson, pure. The steps are written and reviewed in advance
// (courses/<id>/socratic.md, scripts/socratic.mjs): the app never interprets an open answer. Three kinds of
// check, never mixed up:
//   checked here  - a choice, a typed word or a number: the app knows the right answer;
//   self-check    - an open answer: the learner compares it with a model answer and a rubric, and the app
//                   records only that it was written (unscored), never a grade;
//   reviewed later - professional feedback on open answers between sessions (package ה), only with permission.
import type { MemoryEvent } from './memory-core.ts'
import { normalizeTyped } from './interlude-core.ts'

export type Option = { id: string; text: string; valid: boolean; feedback: string; next?: string }
type Common = { id: string; prompt: string; change?: string; hints?: string[]; next?: string }
export type Step =
  | (Common & { kind: 'choice'; options: Option[]; explanation?: string })
  | (Common & { kind: 'typed'; accept: string[]; explanation: string; wrongNext?: string })
  | (Common & { kind: 'number'; answer: number; tolerance?: number; unit?: string; explanation: string; wrongNext?: string })
  | (Common & { kind: 'open'; model: string; rubric: string[]; alternatives?: { text: string; when: string }[]; escalate?: string })
  | (Common & { kind: 'reveal'; answer: string })
export type At = { explain: true } | { question: string; on: 'right' | 'done' } | { question: string; on: 'wrong'; option: string }
export type Sequence = {
  id: string
  lesson: string
  at: At
  purpose: 'predict' | 'reason' | 'step' | 'assumption' | 'counter' | 'whatif' | 'transfer' | 'recommend'
  intro: string
  target?: { id: string; version: number; family: string }
  /** Shown once: after it was finished or skipped, never again (default true). */
  once?: boolean
  steps: Step[]
}

/** What the learner did in one sequence. Kept in the course progress: no written text, only choices. */
export type SeqState = {
  step: string // the current step, or 'end'
  /** Per step: the option chosen, 'right'/'wrong' for a typed or number answer, 'self' for an open one, 'seen'. */
  answers: Record<string, string>
  /** Per step: how many hints were opened. */
  hints: Record<string, number>
  /** Per open step: the rubric lines the learner ticked. */
  self: Record<string, number[]>
  skipped?: boolean
}
export const fresh = (seq: Sequence): SeqState => ({ step: seq.steps[0].id, answers: {}, hints: {}, self: {} })
/** A saved state whose current step was since taken out of the sequence counts as ended, so its card is never empty. */
export const stillThere = (seq: Sequence, s: SeqState | undefined): SeqState | undefined =>
  s && s.step !== 'end' && !seq.steps.some((x) => x.id === s.step) ? { ...s, step: 'end' } : s
export const finished = (s: SeqState | undefined) => !!s && (s.step === 'end' || !!s.skipped)

/** Does the sequence open now, given the tries on its question (practice: up to two)? */
export function opensAt(seq: Sequence, tries: string[], answerId: string): boolean {
  const at = seq.at
  if ('explain' in at) return true
  const solved = tries.includes(answerId)
  const done = solved || tries.length >= 2
  if (at.on === 'right') return solved
  if (at.on === 'done') return done
  return 'option' in at && tries[0] === at.option // after the first wrong try with that option; stays once opened
}

/**
 * At most one sequence per question, so a question never brings a chain of follow-ups: a step back after
 * the expected wrong try wins (the learner then answered with its help), then one after a right answer,
 * then one for any ending.
 */
export function chooseAfter(seqs: Sequence[], question: string, tries: string[], answerId: string): Sequence | null {
  const here = seqs.filter((s) => 'question' in s.at && s.at.question === question && opensAt(s, tries, answerId))
  const rank = (s: Sequence) => ('on' in s.at ? { wrong: 0, right: 1, done: 2 }[s.at.on] : 3)
  return here.sort((a, b) => rank(a) - rank(b))[0] ?? null
}

/**
 * The options of a choice step in the order they are shown: mixed by a fixed key of the sequence and step, so
 * the right one is not always where the author wrote it (usually first), and the order is the same every time
 * the learner comes back. The written order stays the source: ids and feedback do not change.
 */
export function shownOrder<T extends { id: string; valid?: boolean }>(seq: string, step: string, options: T[]): T[] {
  const hash = (t: string) => {
    let h = 0x811c9dc5
    for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193)
    // A final mix, so keys that differ only at the end do not land in neighbouring places.
    h ^= h >>> 15
    h = Math.imul(h, 0x2c1b3c6d)
    h ^= h >>> 12
    return h >>> 0
  }
  const key = (id: string) => hash(`${seq}:${step}:${id}`)
  const mixed = [...options].sort((a, b) => key(a.id) - key(b.id) || (a.id < b.id ? -1 : 1))
  // With one right option, its place is drawn evenly from all the places by the step's own key (sorting by keys
  // alone left it first or last far more often than in the middle); the others keep their mixed order.
  const right = mixed.filter((o) => o.valid === true)
  if (right.length !== 1 || mixed.length < 2) return mixed
  const rest = mixed.filter((o) => o !== right[0])
  rest.splice(hash(`${seq}:${step}`) % mixed.length, 0, right[0])
  return rest
}

/** A number as people type it: 1,000,000 / ₪1,000,000 / 12.5% / 3.5 מיליון. */
export function parseNumber(raw: string): number | null {
  let t = raw.trim().replace(/[₪$€,\s%]/g, '').replace(/[״"']/g, '')
  let scale = 1
  if (/מיליון$|m$/i.test(t)) {
    scale = 1e6
    t = t.replace(/מיליון$|m$/i, '')
  } else if (/אלף$|k$/i.test(t)) {
    scale = 1e3
    t = t.replace(/אלף$|k$/i, '')
  }
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null
  return Number(t) * scale
}

/** What a unit or an answer is counted in: dollars, shekels or a percentage; null when it does not say. */
export function unitKind(text: string): 'usd' | 'ils' | 'pct' | null {
  if (/%|אחוז/.test(text)) return 'pct'
  if (/₪|שקל|ש״ח|ש"ח|\bils\b|\bnis\b/i.test(text)) return 'ils'
  if (/\$|דולר|\bdollars?\b|\busd\b/i.test(text)) return 'usd'
  return null
}
const scaleOf = (text: string) => (/מיליון|million|\bm\b|\dm\b/i.test(text) ? 1e6 : /אלף|thousand|\bk\b|\dk\b/i.test(text) ? 1e3 : 1)

/**
 * An answer whose unit does not fit the step's: another currency or a percentage ("10 שקלים", "10%" when the
 * step counts millions of dollars), or the currency without the scale ("10 דולר" for "מיליון דולר").
 * The answer is then neither right nor wrong: the learner is asked to write it in the step's unit.
 */
export function unitClash(answer: string, unit?: string): boolean {
  if (!unit) return false
  const want = unitKind(unit)
  const got = unitKind(answer)
  if (got && got !== want) return true
  const scale = scaleOf(unit)
  if (got && scale > 1 && scaleOf(answer) === 1) {
    const n = parseNumber(answer.replace(/[^\d.,-]/g, ''))
    return n !== null && Math.abs(n) < scale
  }
  return false
}

export type Graded = { right: boolean | null; feedback?: string; clash?: boolean }
/**
 * The number an answer gives, in the step's unit. Words of the unit itself are ignored, so "10 מיליון דולר"
 * and "10" both mean 10 when the unit is "מיליון דולר", while "10 מיליון" still means ten million when the
 * unit is plain dollars.
 */
export function numberIn(answer: string, unit?: string): number | null {
  const words = /\s*(דולרים|דולר|שקלים|שקל|ש״ח|ש"ח|dollars?|usd)\s*$/i
  let a = answer.trim()
  if (unit) a = a.split(unit.trim()).join(' ').trim()
  a = a.replace(words, '').trim()
  if (unit && unitKind(unit) === 'pct') a = a.replace(/\s*(אחוזים|אחוז|%)$/, '')
  const n = parseNumber(a)
  if (n === null || !unit) return n
  const scale = /מיליון|\bm\b|million/i.test(unit) ? 1e6 : /אלף|\bk\b|thousand/i.test(unit) ? 1e3 : 1
  // An answer written in full (10,000,000 or "10 מיליון") is brought to the unit's scale.
  return scale > 1 && Math.abs(n) >= scale ? n / scale : n
}

export function grade(step: Step, answer: string): Graded {
  switch (step.kind) {
    case 'choice': {
      const o = step.options.find((x) => x.id === answer)
      return o ? { right: o.valid, feedback: o.feedback } : { right: false }
    }
    case 'typed':
      return { right: step.accept.some((a) => normalizeTyped(a) === normalizeTyped(answer)) }
    case 'number': {
      if (unitClash(answer, step.unit)) return { right: null, clash: true, feedback: `כתוב את התשובה ב${step.unit}, בלי יחידה אחרת. למשל: 10.` }
      const fits = (n: number | null) => n !== null && Math.abs(n - step.answer) <= (step.tolerance ?? 0)
      // "1400" for "אלף ש״ח" is already in the step's unit, though numberIn reads a number that large as written in
      // full. An answer that names a currency without the scale ("1400 ש״ח") is not read that way.
      const bare = !(unitKind(answer) && scaleOf(answer) === 1)
      return { right: fits(numberIn(answer, step.unit)) || (bare && fits(numberIn(answer.replace(step.unit ?? '', '')))) }
    }
    default:
      return { right: null } // open and reveal: not checked here
  }
}

/** Where the sequence goes after this step: the option's own branch, the wrong branch, the step's next, the step after. */
export function nextOf(seq: Sequence, step: Step, answer: string, right: boolean | null): string {
  let to: string | undefined
  if (step.kind === 'choice') to = step.options.find((o) => o.id === answer)?.next
  if (to === undefined && right === false && (step.kind === 'typed' || step.kind === 'number')) to = step.wrongNext
  to ??= step.next
  if (to !== undefined) return to
  const i = seq.steps.findIndex((s) => s.id === step.id)
  return seq.steps[i + 1]?.id ?? 'end'
}

/** Where a saved answer leads: the step after it, or 'end'. */
export function nextAfter(seq: Sequence, step: Step, answer: string): string {
  const right = answer === 'right' ? true : answer === 'wrong' ? false : step.kind === 'choice' ? (step.options.find((o) => o.id === answer)?.valid ?? null) : null
  return nextOf(seq, step, answer, right)
}

/** The steps still to be asked from this one on, itself included, when each choice is answered right. */
export function pathFrom(seq: Sequence, id: string): Step[] {
  const out: Step[] = []
  let step = seq.steps.find((s) => s.id === id)
  while (step && !out.includes(step)) {
    out.push(step)
    const to: string = nextAfter(seq, step, step.kind === 'choice' ? (step.options.find((o) => o.valid)?.id ?? '') : 'right')
    step = seq.steps.find((s) => s.id === to)
  }
  return out
}

/** The facts of a prompt apart from its question, when it ends with one; otherwise all of it is the question. */
export function caseAndQuestion(text: string): { given: string | null; question: string } {
  const parts = text.split(/\n\s*\n/)
  const last = parts.at(-1) ?? ''
  if (parts.length < 2 || !last.includes('?')) return { given: null, question: text }
  return { given: parts.slice(0, -1).join('\n\n'), question: last }
}

/** Steps whose answer is evidence: checked here and tied to a target. Predictions and open answers never are. */
export const scored = (seq: Sequence, step: Step) => seq.purpose !== 'predict' && (step.kind === 'choice' || step.kind === 'typed' || step.kind === 'number')

/** The memory item of a step: the sequence and the step, never confused with a lesson question. */
export const itemOf = (seq: Sequence, step: Step) => `${seq.id}:${step.id}`

/**
 * The events of one course since its latest reset ("התחלה מחדש"), without erased attempts: what the learner
 * did before a reset, or what was taken back, says nothing about the course as it is now.
 */
export function liveEvents(events: MemoryEvent[], course: string, resetAt: string): MemoryEvent[] {
  const mine = events.filter((e) => e.course === course && e.epoch === resetAt)
  const erased = new Set(mine.filter((e) => e.kind === 'erase').map((e) => e.attempt))
  return mine.filter((e) => e.kind !== 'erase' && !erased.has(e.attempt))
}

/**
 * Using the pedagogical memory: a reasoning probe after a right answer is left out when the learner already
 * gave the right reason on their own, for the same target, in another session in the last 60 days. Without
 * memory (or without a target) the probe is shown: it is short and can always be skipped.
 */
export function alreadyReasoned(events: MemoryEvent[], seq: Sequence, session: string, now: string): boolean {
  if (seq.purpose !== 'reason' || !seq.target) return false
  const t = seq.target
  const limit = Date.parse(now) - 60 * 86_400_000
  return events.some(
    (e) =>
      e.kind === 'answer' &&
      e.target === t.id &&
      e.version === t.version &&
      e.family === t.family &&
      e.outcome === 'right' &&
      e.assistance === 'none' &&
      e.session !== session &&
      Date.parse(e.at) >= limit,
  )
}
