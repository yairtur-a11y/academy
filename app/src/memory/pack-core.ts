// Package ה, step 3: personal packs. After a weekly review, the session may prepare 0 to 6 follow-up items for
// a target the learner is working on. They come back as one file, `academy-pack` version 1, which is checked
// twice: when it is made (scripts/pack.mjs, against the built course: the same checks as interludes.md,
// including that it never repeats a quiz or review question), and here, when it is imported (shape, course,
// target version, duplicates and expiry). An imported pack only adds candidates to package ד's interlude at
// its own point, within its own daily limits: no new screens, no more interludes, and learning never waits
// for it. Every change is kept in a history, and any pack can be rolled back.
import type { InterludeItem, InterludePlan } from './interlude-core.ts'

export const PACK_SCHEMA = 'academy-pack'
export const PACK_VERSION = 1
export const MAX_ITEMS = 6
/** A pack is meant for the weeks after its review: never more than 8 weeks. */
export const MAX_DAYS = 56

export type Pack = {
  schema: typeof PACK_SCHEMA
  version: typeof PACK_VERSION
  id: string
  course: string
  target: { id: string; version: number }
  /** The run id of the weekly review that asked for it. */
  review: string
  created: string
  validUntil: string
  /** Why, in one short sentence, without the learner's own words. */
  reason: string
  /** Set by scripts/pack.mjs after its checks against the built course. */
  checked: string
  items: InterludeItem[]
}

export type PackStatus = 'active' | 'replaced' | 'rolled-back'
export type PackEntry = { pack: Pack; status: PackStatus; at: string; replaced?: string }
export type HistoryEntry = { at: string; action: 'import' | 'replace' | 'rollback' | 'restore'; pack: string }
export type PackState = { packs: Record<string, PackEntry>; history: HistoryEntry[] }
export const emptyPacks = (): PackState => ({ packs: {}, history: [] })

const ID = /^[a-z0-9][a-z0-9.-]{2,63}$/
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0
const time = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v))
const only = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).every((k) => keys.includes(k))

function itemProblem(it: unknown, target: string): string | null {
  if (!isRecord(it)) return 'an item is not an object'
  if (!only(it, ['id', 'purpose', 'family', 'intro', 'task', 'prompt', 'answer', 'explanation', 'hint', 'followUp'])) return 'an item has an unknown field'
  if (typeof it.id !== 'string' || !it.id.startsWith(`${target}.`) || !/^[a-z0-9.-]+$/.test(it.id)) return `an item id must start with ${target}.`
  if (it.purpose !== 'retry' && it.purpose !== 'teach') return 'purpose must be retry or teach'
  if (typeof it.family !== 'string' || !/^[a-z][a-z0-9-]*$/.test(it.family)) return 'family must look like noun-preposition'
  for (const k of ['intro', 'task', 'prompt', 'explanation']) if (!text(it[k])) return `${k} must be text`
  if ('hint' in it && (it.purpose === 'retry' || !text(it.hint))) return 'a hint only in a teach item'
  const a = it.answer
  if (!isRecord(a)) return 'answer must be an object'
  if (a.kind === 'typed') {
    if (!only(a, ['kind', 'accept']) || !Array.isArray(a.accept) || !a.accept.length || !a.accept.every(text)) return 'a typed answer needs accept'
  } else if (a.kind === 'open') {
    if (!only(a, ['kind', 'model', 'rubric']) || !text(a.model) || !Array.isArray(a.rubric) || a.rubric.length < 2 || a.rubric.length > 5 || !a.rubric.every(text))
      return 'an open answer needs a model and 2 to 5 checks'
  } else return 'answer kind must be typed or open'
  if ('followUp' in it) {
    const f = it.followUp
    if (!isRecord(f) || !only(f, ['question', 'prompt', 'accept', 'answer']) || !text(f.question) || !text(f.answer)) return 'a bad followUp'
  }
  return null
}

export type Check = { ok: true; pack: Pack } | { ok: false; why: string }

/** Is this a pack the app may use now, for this course and its interlude plan? */
export function checkPack(raw: unknown, x: { course: string; plan: InterludePlan | null; now: string }): Check {
  const no = (why: string): Check => ({ ok: false, why })
  if (!isRecord(raw)) return no('not a pack file')
  if (raw.schema !== PACK_SCHEMA) return no('not a pack file')
  if (raw.version !== PACK_VERSION) return no(`pack version ${String(raw.version)} is not supported`)
  if (!only(raw, ['schema', 'version', 'id', 'course', 'target', 'review', 'created', 'validUntil', 'reason', 'checked', 'items'])) return no('unknown field')
  if (typeof raw.id !== 'string' || !ID.test(raw.id)) return no('bad id')
  if (raw.course !== x.course) return no('the pack is for another course')
  if (!x.plan) return no('the course has no interludes for a pack to join')
  const t = raw.target
  if (!isRecord(t) || !only(t, ['id', 'version']) || t.id !== x.plan.target.id) return no('the pack is for another target')
  if (t.version !== x.plan.target.version) return no('the target changed since the pack was made')
  if (!text(raw.review) || !text(raw.reason) || !text(raw.checked)) return no('missing review, reason or check')
  if (!time(raw.created) || !time(raw.validUntil)) return no('bad dates')
  const created = Date.parse(raw.created as string)
  const until = Date.parse(raw.validUntil as string)
  if (until <= created || until - created > MAX_DAYS * 86_400_000) return no('validUntil must be after created, within 8 weeks')
  if (created > Date.parse(x.now) + 86_400_000) return no('created in the future')
  if (until <= Date.parse(x.now)) return no('the pack has expired')
  if (!Array.isArray(raw.items) || raw.items.length < 1 || raw.items.length > MAX_ITEMS) return no(`items must list 1 to ${MAX_ITEMS}`)
  const ids = new Set(x.plan.items.map((i) => i.id))
  for (const it of raw.items) {
    const p = itemProblem(it, x.plan.target.id)
    if (p) return no(p)
    const id = (it as InterludeItem).id
    if (ids.has(id)) return no(`item ${id} is used twice`)
    ids.add(id)
  }
  return { ok: true, pack: raw as unknown as Pack }
}

const same = (a: Pack, b: Pack) => JSON.stringify(a) === JSON.stringify(b)

export type ImportResult = { state: PackState; result: 'imported' | 'duplicate' | 'refused'; why?: string }

/** Imports a checked pack. The same file twice changes nothing; another pack with the same id is refused. */
export function importPack(state: PackState, pack: Pack, now: string): ImportResult {
  const old = state.packs[pack.id]
  if (old) {
    if (same(old.pack, pack)) return { state, result: 'duplicate' }
    return { state, result: 'refused', why: 'another pack already has this id' }
  }
  const packs = { ...state.packs }
  const history = [...state.history]
  let replaced: string | undefined
  for (const [id, e] of Object.entries(packs))
    if (e.status === 'active' && e.pack.course === pack.course && e.pack.target.id === pack.target.id) {
      packs[id] = { ...e, status: 'replaced', at: now }
      history.push({ at: now, action: 'replace', pack: id })
      replaced = id
    }
  packs[pack.id] = { pack, status: 'active', at: now, ...(replaced ? { replaced } : {}) }
  history.push({ at: now, action: 'import', pack: pack.id })
  return { state: { packs, history }, result: 'imported' }
}

/** Rolls a pack back; the pack it replaced, if still valid, is active again. Nothing is deleted. */
export function rollbackPack(state: PackState, id: string, now: string): PackState {
  const e = state.packs[id]
  if (!e || e.status !== 'active') return state
  const packs = { ...state.packs, [id]: { ...e, status: 'rolled-back' as const, at: now } }
  const history = [...state.history, { at: now, action: 'rollback' as const, pack: id }]
  const prev = e.replaced ? packs[e.replaced] : undefined
  if (prev && prev.status === 'replaced' && Date.parse(prev.pack.validUntil) > Date.parse(now)) {
    packs[e.replaced!] = { ...prev, status: 'active', at: now }
    history.push({ at: now, action: 'restore', pack: e.replaced! })
  }
  return { packs, history }
}

/** The active, unexpired pack of a course and target, if any. */
export function activePack(state: PackState, course: string, target: { id: string; version: number }, now: string): Pack | null {
  for (const e of Object.values(state.packs))
    if (
      e.status === 'active' &&
      e.pack.course === course &&
      e.pack.target.id === target.id &&
      e.pack.target.version === target.version &&
      Date.parse(e.pack.validUntil) > Date.parse(now)
    )
      return e.pack
  return null
}

/** The interlude plan with an active pack's items first, so they are chosen before the course's own. */
export function withPack(plan: InterludePlan, pack: Pack | null): InterludePlan {
  if (!pack) return plan
  const own = new Set(plan.items.map((i) => i.id))
  return { ...plan, items: [...pack.items.filter((i) => !own.has(i.id)), ...plan.items] }
}

/** Reads a stored state; anything damaged gives an empty state, so learning goes on without packs. */
export function readPackState(raw: string | null): PackState {
  try {
    const v = JSON.parse(raw ?? '')
    if (isRecord(v) && isRecord(v.packs) && Array.isArray(v.history)) return v as unknown as PackState
  } catch {
    /* damaged: start empty */
  }
  return emptyPacks()
}
