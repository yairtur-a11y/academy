// Recording the learning memory: the rules, with storage and the progress passed in (December 2026 upgrade, package ג2).
// memory.ts wires this to the browser; the tests in app/tests drive it with an in-memory store.
//
// Each task the learner is actually shown gets an attempt, and the attempt records how it ended: answered
// alone, answered after feedback or help, revealed, or skipped. Only ids and outcomes are kept, never the
// text written or the option chosen. While the memory is off nothing here touches any storage. Nothing
// here throws: a failure returns 'unavailable' and the lesson goes on.
import { newId, type Assistance, type MemoryEvent, type Mode } from './memory-core.ts'
import { slotOf, type Alignment, type MemoryStore } from './memory-db.ts'

export type Task = { course: string; item: string; mode: Mode; queue: string | null }
export type Target = { target: string; version: number; family: string } | null
export type Result = 'off' | 'saved' | 'unavailable' | 'ignored'

export type Deps = {
  /** Off by default; checked before anything else. */
  enabled: () => boolean
  /** A restore is writing the progress and the memory: every write here waits for it to finish. */
  restoring: () => boolean
  /** This installation's random id, or null when it cannot be kept. */
  device: () => string | null
  session: () => string
  /** The course's reset ("התחלה מחדש") as known now. */
  epoch: (course: string) => string
  /** A verified target for an item; null until package ד maps one. */
  target: (course: string, item: string) => Target
  store: () => MemoryStore
  now?: () => string
}

export type Answer = {
  task: Task
  /** The attempt from offer(), or null when the offer was not saved: then one is started with the answer. */
  attempt: string | null
  /** Right or wrong by the app's own check; null for a comparison the learner made alone (no score). */
  correct: boolean | null
  /** Help seen before answering. A second try after feedback is 'hint'. Missing is 'unknown', never independent. */
  assistance?: Assistance
  /** Only to send the very same answer again (a retry): the same id and time add nothing. */
  id?: string
  at?: string
}

type Live = Exclude<MemoryEvent, { kind: 'erase' }>
const ends = (e: MemoryEvent) => e.kind === 'answer' || e.kind === 'skip'

/** The attempt still open at a task: offered, not ended and not erased. The latest, if there are several. */
export function openAttempt(found: MemoryEvent[]): Live | null {
  const closed = new Set(found.filter((e) => ends(e) || e.kind === 'erase').map((e) => e.attempt))
  const offers = found.filter((e): e is Live => e.kind === 'offer' && !closed.has(e.attempt))
  return offers.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? 1 : -1))[0] ?? null
}

export function recorder(d: Deps) {
  const now = d.now ?? (() => new Date().toISOString())

  /** A new offer for a task, holding the context its other events will share. */
  function newOffer(task: Task, device: string, at: string): Live {
    const t = d.target(task.course, task.item)
    return {
      id: newId(),
      device,
      course: task.course,
      epoch: d.epoch(task.course),
      at,
      attempt: newId(),
      kind: 'offer',
      session: d.session(),
      item: task.item,
      queue: task.mode === 'review' ? task.queue : null,
      target: t?.target ?? null,
      version: t?.version ?? null,
      family: t?.family ?? null,
      mode: task.mode,
    }
  }
  /** Another event of the same attempt: the attempt's own context, even if the course was reset since. */
  const follow = (offer: Live, kind: Live['kind'], at: string, extra: object = {}, id = newId()) =>
    ({ ...offer, id, kind, at, ...extra }) as MemoryEvent

  async function run<T>(fn: (store: MemoryStore, device: string) => Promise<T>): Promise<T | 'off' | 'unavailable'> {
    try {
      if (!d.enabled()) return 'off'
      if (d.restoring()) return 'unavailable'
      const device = d.device()
      if (!device) return 'unavailable'
      return await fn(d.store(), device)
    } catch {
      return 'unavailable'
    }
  }

  /** The events that end the given attempts; throws when anything does not fit, and then nothing is saved. */
  function endings(found: MemoryEvent[], answers: Answer[], device: string): MemoryEvent[] {
    const out: MemoryEvent[] = []
    const used = new Set<string>()
    for (const a of answers) {
      if (a.correct !== null && typeof a.correct !== 'boolean') throw new Error('bad result')
      const at = a.at ?? now()
      const probe = newOffer(a.task, device, at)
      let start: Live | null
      if (a.attempt) {
        start = (found.find((e) => e.kind === 'offer' && e.attempt === a.attempt) as Live | undefined) ?? null
        if (!start) throw new Error('unknown attempt')
      } else start = openAttempt(found.filter((e) => e.kind !== 'erase' && slotOf(e) === slotOf(probe)))
      const first = start ?? probe
      if (first.course !== a.task.course || first.item !== a.task.item || first.mode !== a.task.mode) throw new Error('another task')
      if (first.mode === 'review' && first.queue !== a.task.queue) throw new Error('another queue')
      if (used.has(first.attempt)) throw new Error('one attempt, two answers')
      used.add(first.attempt)
      if (!start) out.push(probe)
      const fields = {
        outcome: a.correct === null ? 'unscored' : a.correct ? 'right' : 'wrong',
        source: a.correct === null ? 'self' : 'local',
        assistance: a.assistance ?? 'unknown',
      }
      out.push(follow(first, 'answer', at, fields, a.id))
    }
    if (new Set(out.map((e) => e.id)).size !== out.length) throw new Error('one id, two events')
    return out
  }

  return {
    /**
     * The task is shown: returns its open attempt, or starts one. Showing it again (a reload, a second
     * render, a second tab on this device) finds the same attempt, so it is never counted twice.
     */
    async offer(task: Task): Promise<string | null> {
      let attempt: string | null = null
      await run(async (s, device) => {
        const probe = newOffer(task, device, now())
        await s.change({ slots: [slotOf(probe)] }, (found) => {
          const open = openAttempt(found)
          attempt = open?.attempt ?? probe.attempt
          return { add: open ? [] : [probe] }
        })
      })
      return attempt
    },

    /**
     * Records answers in one transaction: a quiz is saved whole or not at all. An attempt another tab
     * already ended gets a second ending, which marks it a conflict that scores nothing.
     */
    async answer(...answers: Answer[]): Promise<Result> {
      if (!answers.length) return 'ignored'
      return run(async (s, device) => {
        const slots = answers.map((a) => slotOf(newOffer(a.task, device, now())))
        const attempts = answers.map((a) => a.attempt).filter((x): x is string => !!x)
        await s.change({ slots, attempts }, (found) => ({ add: endings(found, answers, device) }))
        return 'saved' as const
      })
    },

    /** Help, a revealed solution or an explicit skip, in an open attempt. Closing the screen is not a skip. */
    async mark(attempt: string | null, kind: 'help' | 'reveal' | 'skip'): Promise<Result> {
      if (!attempt) return 'ignored'
      return run(async (s) => {
        await s.change({ attempts: [attempt] }, (found) => {
          const o = found.find((e): e is Live => e.kind === 'offer')
          if (!o) throw new Error('no such attempt')
          if (found.some(ends)) throw new Error('already ended')
          return { add: [follow(o, kind, now())] }
        })
        return 'saved' as const
      })
    },

    /** Takes an attempt out of what package ד reads. An event too, so every copy of the memory learns it. */
    async erase(attempt: string): Promise<Result> {
      return run(async (s, device) => {
        await s.change({ attempts: [attempt] }, (found) => {
          const o = found.find((e) => e.kind === 'offer') as Live | undefined
          if (!o) throw new Error('no such attempt')
          return { add: [{ id: newId(), device, course: o.course, epoch: o.epoch, at: now(), attempt, kind: 'erase' }] }
        })
        return 'saved' as const
      })
    },

    /**
     * What package ד reads for one course. Not ready while the memory is off, a restore is unfinished, the
     * course is paused after a restore, or the memory cannot be read: then the regular lesson goes on.
     */
    async read(course: string): Promise<{ ready: boolean; resetAt: string; events: MemoryEvent[] }> {
      const resetAt = d.epoch(course)
      try {
        if (!d.enabled() || d.restoring()) return { ready: false, resetAt, events: [] }
        const s = d.store()
        const [events, alignment] = await Promise.all([s.all(course), s.alignment()])
        return { ready: !(alignment as Alignment)[course]?.paused, resetAt, events }
      } catch {
        return { ready: false, resetAt, events: [] }
      }
    },

    /** Package ד, or the learner, confirms the memory fits the course again after a restore. */
    async resume(course: string): Promise<Result> {
      return run(async (s) => {
        await s.change({}, (_, alignment) => {
          const next = { ...alignment }
          delete next[course]
          return { add: [], alignment: next }
        })
        return 'saved' as const
      })
    },
  }
}
