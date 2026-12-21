// Package ה: personal packs in the browser (rules in pack-core.ts). A pack is a file the learner chooses on
// this device; it is kept in localStorage 'academy:packs', on this device only: never synced, never in a
// backup, never part of the public build. Damaged or missing storage means no packs, and the course's own
// interlude items are used as before.
import { useSyncExternalStore } from 'react'
import { interludePlanOf, interludePlans } from './content'
import type { InterludePlan } from './interlude-core.ts'
import { activePack, checkPack, importPack, readPackState, rollbackPack, withPack, type PackState } from './pack-core.ts'

const KEY = 'academy:packs'
const listeners = new Set<() => void>()
let cache: { raw: string | null; state: PackState } | null = null

function load(): PackState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    raw = null
  }
  if (!cache || cache.raw !== raw) cache = { raw, state: readPackState(raw) }
  return cache.state
}
function store(s: PackState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
    listeners.forEach((f) => f())
    return true
  } catch {
    return false
  }
}

/** Every interlude plan of the course, each with its active personal pack (if any) first. */
export function plansWithPacks(course: string | null): InterludePlan[] {
  if (!course) return []
  const now = new Date().toISOString()
  return interludePlans(course).map((plan) => withPack(plan, activePack(load(), course, plan.target, now)))
}
/** The course's first plan with its pack, as before package י. */
export const planWithPack = (course: string | null): InterludePlan | null => plansWithPacks(course)[0] ?? null

export type ImportOutcome = { ok: boolean; message: string }
/** Imports a pack file chosen on this device. Its course is read from the file and checked. */
export async function importPackText(text: string): Promise<ImportOutcome> {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, message: 'הקובץ אינו קובץ חבילה תקין.' }
  }
  const course = raw && typeof raw === 'object' && typeof (raw as { course?: unknown }).course === 'string' ? (raw as { course: string }).course : ''
  // The pack joins the plan of its own target (package י: a course may have several).
  const t = raw && typeof raw === 'object' ? (raw as { target?: { id?: unknown } }).target : undefined
  const target = t && typeof t === 'object' && typeof t.id === 'string' ? t.id : undefined
  const plan = course ? await interludePlanOf(course, target).catch(() => null) : null
  const now = new Date().toISOString()
  const c = checkPack(raw, { course, plan, now })
  if (!c.ok) return { ok: false, message: `החבילה לא נקלטה: ${c.why}.` }
  const r = importPack(load(), c.pack, now)
  if (r.result === 'duplicate') return { ok: true, message: 'החבילה כבר קיימת. לא השתנה דבר.' }
  if (r.result === 'refused') return { ok: false, message: `החבילה לא נקלטה: ${r.why}.` }
  return store(r.state) ? { ok: true, message: 'החבילה נקלטה. הפריטים שלה יוצעו בתרגיל המשולב של הקורס.' } : { ok: false, message: 'המכשיר לא שמר את החבילה.' }
}

export function rollback(id: string): boolean {
  return store(rollbackPack(load(), id, new Date().toISOString()))
}

const subscribe = (f: () => void) => {
  listeners.add(f)
  const onStorage = (e: StorageEvent) => e.key === KEY && f()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(f)
    window.removeEventListener('storage', onStorage)
  }
}
export const usePacks = () => useSyncExternalStore(subscribe, load)
