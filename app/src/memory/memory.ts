// The learning memory in the browser (December 2026 upgrade, package ג2): memory-record.ts wired to IndexedDB,
// to the course progress and to the screens. On by default since package ח (memoryEnabled), with no switch in
// the learning path: while turned off, nothing here reads or writes any storage. The course progress is not changed by any of this.
import { useEffect, useRef } from 'react'
import { newId, type Assistance, type Mode } from './memory-core.ts'
import { indexedStore, type MemoryStore } from './memory-db.ts'
import { recorder, type Target, type Task } from './memory-record.ts'
import { currentCourseId, progressIn } from '../storage/progress'

const FLAG = 'academy:memory'
const INSTALL = 'academy:install'
const SESSION = 'academy:session'
/** Present while a restore writes the progress and the memory (backup.ts). */
export const JOURNAL_KEY = 'academy:restore-journal'

/**
 * On by default since package ח (Yair's decision, 21.12.2026: the weekly review needs it). Off only where the
 * learner turned it off in the settings ('off'). Turning it off keeps what was saved. Storage blocked: off.
 */
export function memoryEnabled(): boolean {
  try {
    return localStorage.getItem(FLAG) !== 'off'
  } catch {
    return false
  }
}

export function restoreUnfinished(): boolean {
  try {
    return localStorage.getItem(JOURNAL_KEY) !== null
  } catch {
    return true
  }
}

let store: MemoryStore | null = null
export const memoryStore = () => (store ??= indexedStore())

/** This installation's random id. Never taken from a backup, never part of one. */
export function installId(): string | null {
  try {
    let id = localStorage.getItem(INSTALL)
    if (!id) {
      id = newId()
      localStorage.setItem(INSTALL, id)
      if (localStorage.getItem(INSTALL) !== id) return null
    }
    return id
  } catch {
    return null
  }
}

let tabSession: string | null = null
/** One sitting in this tab; reloading the tab keeps it. */
export function sessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION)
    if (!id) {
      id = newId()
      sessionStorage.setItem(SESSION, id)
    }
    return id
  } catch {
    return (tabSession ??= newId())
  }
}

let targetOf: (course: string, item: string) => Target = () => null
/** Until package ד maps items to verified targets, every target is null: kept, never counted as mastery. */
export const setTargets = (f: typeof targetOf) => void (targetOf = f)
/** More items with targets (package ו: the steps of Socratic sequences), asked when the first map has none. */
const moreTargets: (typeof targetOf)[] = []
export const addTargets = (f: typeof targetOf) => void moreTargets.push(f)
const anyTarget: typeof targetOf = (course, item) => {
  const t = targetOf(course, item)
  if (t) return t
  for (const f of moreTargets) {
    const m = f(course, item)
    if (m) return m
  }
  return null
}

export const memory = recorder({
  enabled: memoryEnabled,
  restoring: restoreUnfinished,
  device: installId,
  session: sessionId,
  epoch: (course) => progressIn(course).resetAt ?? '',
  target: anyTarget,
  store: memoryStore,
})

/**
 * Offers a task when it is shown and returns a function that records its answer. `task` null: not open
 * (already settled). `round` changes for a new attempt at the same task, such as the second try after
 * feedback. Does nothing at all while the memory is off.
 */
export function useAttempt(task: Omit<Task, 'course'> | null, round = 0) {
  const ref = useRef<Promise<string | null> | null>(null)
  const course = currentCourseId()
  const key = task && course ? JSON.stringify([course, task.item, task.mode, task.queue, round]) : null
  useEffect(() => {
    ref.current = null
    if (!key || !memoryEnabled()) return
    const [c, item, mode, queue] = JSON.parse(key) as [string, string, Mode, string | null]
    ref.current = memory.offer({ course: c, item, mode, queue })
  }, [key])
  return (correct: boolean | null, assistance: Assistance) => {
    if (!task || !course || !memoryEnabled()) return
    const pending = ref.current ?? Promise.resolve(null)
    ref.current = null
    void pending.then((attempt) => memory.answer({ task: { ...task, course }, attempt, correct, assistance }))
  }
}

/**
 * A quiz at submission: every answer, saved together in one transaction, each into the attempt its
 * question opened when it was shown (or a new one when that offer was not saved).
 */
export function recordQuiz(results: Record<string, boolean>) {
  const course = currentCourseId()
  if (!course || !memoryEnabled()) return
  void memory.answer(
    ...Object.entries(results).map(([item, correct]) => ({
      task: { course, item, mode: 'quiz' as const, queue: null },
      attempt: null,
      correct,
      assistance: 'none' as const,
    })),
  )
}
