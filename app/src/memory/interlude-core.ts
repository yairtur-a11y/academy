// Interludes: which short exercise, if any, to offer between a lesson's worked example and its practice
// (December 2026 upgrade, package ד). Pure rules: no storage, no React. interlude.ts reads the learning memory
// (package ג2), calls decide(), and records the offer in the same transaction that checks the daily limit.
//
// The evidence is only what the learning memory recorded with a verified target: answers to the course's
// own questions mapped in interludes.md (sources, multiple choice) and answers to the interludes themselves.
// A choice answer shows the choice, not the reasoning: no rule here treats it as the ability to explain.
//
//   the latest scored evidence                         offer
//   wrong, then right after the feedback (one task)    'retry': a new case without help, in a later session
//   two wrong answers                                  'teach': a case with an optional hint
//   right without help                                 nothing: the regular review will come back to it
//   a retry answered wrong                             'teach'
//   anything else, unclear, or nothing                 nothing: the lesson goes on as it is
//
// At most one interlude per course per day and two per day in all, on this device; one per target per day.
// Only an interlude actually shown counts. An interlude shown and not finished is shown again, not counted again.
import { newId, project, type MemoryEvent } from './memory-core.ts'

export type TypedAnswer = { kind: 'typed'; accept: string[] }
export type OpenAnswer = { kind: 'open'; model: string; rubric: string[] }
export type InterludeItem = {
  id: string
  purpose: 'retry' | 'teach'
  family: string
  intro: string
  task: string
  prompt: string
  answer: TypedAnswer | OpenAnswer
  explanation: string
  hint?: string
  followUp?: { question: string; prompt?: string; accept?: string[]; answer: string }
}
export type InterludePlan = {
  point: { lesson: string; at: 'example-practice' }
  target: { id: string; version: number }
  sources: { question: string; family: string; lesson: string }[]
  items: InterludeItem[]
}

export const PER_COURSE = 1
export const PER_DAY = 2
/** One calendar for every device, so a day means the same everywhere, across daylight saving and new year. */
export const ZONE = 'Asia/Jerusalem'
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
/** The calendar day of a moment, in ZONE, as a day number (days since 1970-01-01). */
export function dayOf(at: string): number {
  const [y, m, d] = fmt.format(new Date(at)).split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86400000
}

/** The verified target of a source question or an interlude item of the plan; null for anything else. */
export function targetIn(plan: InterludePlan, item: string) {
  const src = plan.sources.find((s) => s.question === item)
  const it = plan.items.find((x) => x.id === item)
  const family = src?.family ?? it?.family
  return family ? { target: plan.target.id, version: plan.target.version, family } : null
}

/** A typed answer as checked: no surrounding spaces or final full stop, single spaces, any letter case. */
export const normalizeTyped = (s: string) =>
  s
    .trim()
    .replace(/[.!]+$/, '')
    .replace(/\s+/g, ' ')
    .replace(/[’‘]/g, "'")
    .toLowerCase()
export const typedRight = (accept: string[], given: string) => accept.some((a) => normalizeTyped(a) === normalizeTyped(given))

export type Evidence = {
  attempt: string
  item: string
  kind: 'source' | 'interlude'
  purpose: 'retry' | 'teach' | null
  state: 'independent' | 'guided' | 'unscored' | 'skipped' | 'pending'
  outcome: 'right' | 'wrong' | null
  session: string
  device: string
  mode: string
  /** When the attempt ended (its answer or skip), or began, for one still open. */
  at: string
  day: number
}

/**
 * The evidence for the plan's target in one course and reset, oldest first. Empty and paused when the
 * memory is not ready (off, a restore, a course paused after a restore): then nothing is offered.
 */
export function evidence(events: MemoryEvent[], plan: InterludePlan, scope: { course: string; resetAt: string; ready: boolean }) {
  const view = project({ schema: 1, events }, { ...scope, target: plan.target.id, version: plan.target.version })
  if (view.state === 'paused') return { paused: true, list: [] as Evidence[] }
  const byAttempt = new Map<string, MemoryEvent[]>()
  for (const e of events) if (e.kind !== 'erase') byAttempt.set(e.attempt, [...(byAttempt.get(e.attempt) ?? []), e])
  const list: Evidence[] = []
  for (const a of view.attempts) {
    if (a.state === 'conflict' || a.state === 'incomplete') continue
    const g = byAttempt.get(a.id) ?? []
    const offer = g.find((e) => e.kind === 'offer')
    const end = g.find((e) => e.kind === 'answer' || e.kind === 'skip')
    if (!offer || offer.kind === 'erase') continue
    const at = (end ?? offer).at
    const item = plan.items.find((x) => x.id === a.item)
    const source = plan.sources.some((s) => s.question === a.item)
    if (!item && !source) continue
    list.push({
      attempt: a.id,
      item: a.item,
      kind: item ? 'interlude' : 'source',
      purpose: item?.purpose ?? null,
      state: a.state as Evidence['state'],
      outcome: a.outcome,
      session: a.session,
      device: offer.device,
      mode: offer.mode,
      at,
      day: dayOf(at),
    })
  }
  list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.attempt < b.attempt ? -1 : 1))
  return { paused: false, list }
}

/**
 * Two right answers without help to source questions, on different questions, families and sessions, at
 * least 7 days apart, with nothing wrong or helped since the first, and a clean first day. Only a sign that
 * spacing the review could be considered: the choice was right, the reasoning was not assessed.
 */
export function spacedChoice(list: Evidence[], plan: InterludePlan): boolean {
  const scored = list.filter((e) => e.state === 'independent' || e.state === 'guided')
  const family = (q: string) => plan.sources.find((s) => s.question === q)?.family
  for (let i = 0; i < scored.length; i++) {
    const a = scored[i]
    if (a.kind !== 'source' || a.state !== 'independent' || a.outcome !== 'right') continue
    if (scored.some((e) => e.day === a.day && (e.outcome === 'wrong' || e.state === 'guided'))) continue
    for (let j = i + 1; j < scored.length; j++) {
      const b = scored[j]
      if (b.outcome === 'wrong' || b.state === 'guided') break
      if (b.kind === 'source' && b.day - a.day >= 7 && b.item !== a.item && b.session !== a.session && family(b.item) !== family(a.item))
        return true
    }
  }
  return false
}

/** `epoch`: the course's reset when the offer was made ('' before any): an offer from before a reset is not resumed. */
export type TodayOffer = { course: string; target: string | null; item: string; attempt: string; ended: boolean; day: number; epoch?: string }
export type Decision =
  | { kind: 'none'; why: string; spaced?: boolean }
  | { kind: 'resume'; item: string; attempt: string }
  | { kind: 'offer'; item: string; why: string }

export type DecideInput = {
  plan: InterludePlan
  course: string
  evidence: { paused: boolean; list: Evidence[] }
  /** This device's interlude offers (every course), today and earlier. */
  offers: TodayOffer[]
  session: string
  now: string
  /** A practice question of the point lesson was answered already: the learner is not entering it fresh. */
  started: boolean
  /** A question still open in the lesson's practice already practises the target. */
  covered: boolean
  /** The course's current reset ('' before any): only an offer from it is resumed. */
  epoch?: string
}

export function decide(x: DecideInput): Decision {
  const { plan, evidence: ev } = x
  if (ev.paused) return { kind: 'none', why: 'the memory is not ready' }
  const today = dayOf(x.now)
  const todays = x.offers.filter((o) => o.day === today)
  const mine = todays.filter((o) => o.course === x.course && o.target === plan.target.id)
  // Shown today and not finished: the same one again, counted once.
  // Only within the course's current reset: an interlude left open before "התחלה מחדש" is not brought back.
  // The daily limits below still count it: a reset does not give the day new interludes.
  const open = mine.find((o) => !o.ended && (o.epoch ?? '') === (x.epoch ?? ''))
  if (open) return { kind: 'resume', item: open.item, attempt: open.attempt }
  if (x.started) return { kind: 'none', why: 'the practice was started already' }
  if (mine.length) return { kind: 'none', why: 'one per target per day' }
  const attempts = (f: (o: TodayOffer) => boolean) => new Set(todays.filter(f).map((o) => o.attempt)).size
  if (attempts((o) => o.course === x.course) >= PER_COURSE) return { kind: 'none', why: 'the course had its interlude today' }
  if (attempts(() => true) >= PER_DAY) return { kind: 'none', why: 'two interludes today already' }
  if (x.covered) return { kind: 'none', why: 'the lesson practises the target anyway' }

  const scored = ev.list.filter((e) => e.state === 'independent' || e.state === 'guided')
  const last = scored[scored.length - 1]
  const spaced = spacedChoice(ev.list, plan)
  if (!last) return { kind: 'none', why: 'no evidence', spaced }
  let purpose: 'retry' | 'teach' | null = null
  let why = ''
  let family: string | null = null
  if (last.kind === 'interlude') {
    if (last.purpose === 'retry' && last.outcome === 'wrong') {
      purpose = 'teach'
      why = 'the new case was answered wrong'
    }
  } else {
    // The answers to the same question, in the same session, on this device, in practice, in order.
    const run = scored.filter(
      (e) => e.kind === 'source' && e.item === last.item && e.session === last.session && e.device === last.device && e.mode === 'practice',
    )
    const ordered = new Set(run.map((e) => e.at)).size === run.length
    const sourceRun = scored.filter((e) => e.kind === 'source')
    const lastTwo = sourceRun.slice(-2)
    if (last.outcome === 'right' && last.state === 'guided' && ordered && run.length >= 2 && run[run.length - 2].outcome === 'wrong') {
      // A correction after feedback: a new case without visible help, but only in a later session.
      if (last.session === x.session && last.day === today) return { kind: 'none', why: 'the retry waits for a later session', spaced }
      purpose = 'retry'
      why = 'right only after feedback'
      family = plan.sources.find((s) => s.question === last.item)?.family ?? null
    } else if (last.outcome === 'wrong' && lastTwo.length === 2 && lastTwo.every((e) => e.outcome === 'wrong')) {
      purpose = 'teach'
      why = 'two wrong answers'
    }
  }
  if (!purpose) return { kind: 'none', why: last.outcome === 'right' ? 'answered on its own: the review comes back to it' : 'nothing clear to act on', spaced }
  const answered = new Set(ev.list.filter((e) => e.kind === 'interlude' && e.state !== 'skipped' && e.state !== 'pending').map((e) => e.item))
  const candidates = plan.items.filter((it) => it.purpose === purpose && !answered.has(it.id))
  const item = candidates.find((it) => it.family === family) ?? candidates[0]
  if (!item) return { kind: 'none', why: `no ${purpose} item left`, spaced }
  return { kind: 'offer', item: item.id, why }
}

/** This device's interlude offers among `found`, each with whether it was finished (answered or skipped). */
export function offersIn(found: MemoryEvent[]): TodayOffer[] {
  const ended = new Set(found.filter((e) => e.kind === 'answer' || e.kind === 'skip').map((e) => e.attempt))
  return found.flatMap((e) =>
    e.kind === 'offer' && e.mode === 'interlude'
      ? [{ course: e.course, target: e.target, item: e.item, attempt: e.attempt, ended: ended.has(e.attempt), day: dayOf(e.at), epoch: e.epoch }]
      : [],
  )
}

/**
 * Inside the memory transaction that sees this device's interlude events (`found`): the decision, and the
 * offer event to add when an interlude is shown now. Deciding and recording in one transaction keeps the
 * daily limit across tabs.
 */
export function offerIn(found: MemoryEvent[], x: Omit<DecideInput, 'offers'> & { device: string; epoch: string }) {
  const decision = decide({ ...x, offers: offersIn(found.filter((e) => e.device === x.device)) })
  if (decision.kind === 'resume') return { decision, attempt: decision.attempt, add: [] as MemoryEvent[] }
  if (decision.kind !== 'offer') return { decision, attempt: null, add: [] as MemoryEvent[] }
  const t = targetIn(x.plan, decision.item)!
  const attempt = newId()
  const offer: MemoryEvent = {
    id: newId(),
    device: x.device,
    course: x.course,
    epoch: x.epoch,
    at: x.now,
    attempt,
    kind: 'offer',
    session: x.session,
    item: decision.item,
    queue: null,
    target: t.target,
    version: t.version,
    family: t.family,
    mode: 'interlude',
  }
  return { decision, attempt, add: [offer] }
}
