// Interludes in the browser (December 2026 upgrade, package ד): interlude-core.ts wired to the learning memory.
// Off while the memory is off (the default) or the learner turned interludes off; turning them off keeps
// everything saved. Nothing here blocks a lesson: when anything fails, the lesson goes on as it is.
import type { Lesson } from './content'
import { plansWithPacks } from './packs'
import { evidence, offerIn, targetIn, type Decision, type InterludeItem, type InterludePlan } from './interlude-core.ts'
import { installId, memory, memoryEnabled, memoryStore, restoreUnfinished, sessionId, setTargets } from './memory'
import { currentCourseId, practiceState, progressIn, type Progress } from './progress'
import { evidenceUncertain } from './evidence-sync.ts'

// The memory records each answer with the skill it is evidence for: the course's interlude plan says which.
// Set here, when the lessons load, and not in content.ts, which the older test harnesses load on its own.
setTargets((course, item) => {
  // Package י: the sources and items of the plans never overlap, so at most one plan knows the item.
  for (const plan of plansWithPacks(course)) {
    const t = targetIn(plan, item)
    if (t) return t
  }
  return null
})

const SWITCH = 'academy:interludes'

/** On while the memory is on, unless the learner turned interludes off. */
export function interludesOn(): boolean {
  try {
    return memoryEnabled() && localStorage.getItem(SWITCH) !== 'off'
  } catch {
    return false
  }
}
export function setInterludes(on: boolean) {
  try {
    if (on) localStorage.removeItem(SWITCH)
    else localStorage.setItem(SWITCH, 'off')
  } catch {
    // stays as it was
  }
}

export type Offered = { course: string; attempt: string; item: InterludeItem }

/** For the tests and the handoff: why the last decision was taken. Never shown, never saved. */
export let lastDecision: Decision | null = null

/**
 * Called when the learner moves from the worked example to the practice by the next button: the interlude
 * to show there now, or null to go on. Records the offer in the same transaction that checks today's limit,
 * so the limit holds across tabs; an interlude shown before and not finished comes back with its attempt.
 */
export async function interludeAt(lesson: Lesson, p: Progress): Promise<Offered | null> {
  lastDecision = null
  const course = currentCourseId()
  if (!course || !interludesOn() || restoreUnfinished() || lesson.mode !== 'practice') return null
  // Package י: every plan whose point is this lesson, in file order. The first one that shows something wins;
  // the daily limits are checked inside each decision, so a second plan never adds a second interlude today.
  for (const plan of plansWithPacks(course).filter((x) => x.point.lesson === lesson.id)) {
    const o = await atPlan(course, plan, lesson, p)
    if (o) return o
  }
  return null
}

async function atPlan(course: string, plan: InterludePlan, lesson: Lesson, p: Progress): Promise<Offered | null> {
  try {
    const started = lesson.questions.some((q) => (p.tries[q.id]?.length ?? 0) > 0)
    const covered = lesson.questions.some((q) => !practiceState(p.tries[q.id] ?? [], q.answerId).done && !!targetIn(plan, q.id))
    const read = await memory.read(course)
    // Checked again after the wait: a reset or a restore since then means no interlude now.
    if (!read.ready || read.resetAt !== (progressIn(course).resetAt ?? '') || restoreUnfinished()) return null
    // Package ג4: the synced data was found not to be what it should be. No choice based on it until it is.
    if (evidenceUncertain()) return null
    const ev = evidence(read.events, plan, { course, resetAt: read.resetAt, ready: true })
    const device = installId()
    if (!device) return null
    const session = sessionId()
    const now = new Date().toISOString()
    let decision: Decision = { kind: 'none', why: 'not decided' }
    let attempt: string | null = null
    await memoryStore().change(
      { where: (e) => e.kind !== 'erase' && e.mode === 'interlude' && e.device === device },
      (found) => {
        const r = offerIn(found, { plan, course, evidence: ev, session, now, started, covered, device, epoch: read.resetAt })
        decision = r.decision
        attempt = r.attempt
        return { add: r.add }
      },
    )
    lastDecision = decision
    const d = decision as Decision
    if (d.kind === 'none' || !attempt) return null
    const item = plan.items.find((x) => x.id === d.item)
    return item ? { course, attempt, item } : null
  } catch {
    // Not saved, not readable: no interlude in this move, and the lesson goes on.
    return null
  }
}

const task = (o: Offered) => ({ course: o.course, item: o.item.id, mode: 'interlude' as const, queue: null })
/** The hint was opened: help, so the answer that follows is not independent. */
export const interludeHelp = (o: Offered) => void memory.mark(o.attempt, 'help')
/** The answer: right or wrong for a typed answer, null for an open answer compared by the learner alone. */
export const interludeAnswer = (o: Offered, correct: boolean | null, helped: boolean) =>
  void memory.answer({ task: task(o), attempt: o.attempt, correct, assistance: helped ? 'hint' : 'none' })
/** Skipped on purpose: no effect on anything but this interlude. */
export const interludeSkip = (o: Offered) => void memory.mark(o.attempt, 'skip')
