// Package ו: Socratic sequences in the browser. The rules are in socratic-core.ts; here they meet the course,
// the progress and the learning memory.
//
// What is kept where:
//   progress.tools['socratic:<id>'] - the step reached, the options chosen and hints opened (no text): it
//                                      syncs with the rest of the progress, so a sequence resumes anywhere;
//   localStorage 'academy:drafts'     - what the learner wrote in an open step, on this device only: never
//                                      synced, never in a backup, never in the memory, and cleared after 30 days;
//   the learning memory (if on)       - one attempt per scored step, with the help seen; open steps 'unscored'.
import { useEffect, useRef, useState } from 'react'
import { socraticOf } from './content'
import { addTargets, memory, memoryEnabled, memoryStore, sessionId } from './memory'
import { currentCourseId, setToolState, useProgress } from './progress'
import { alreadyReasoned, chooseAfter, finished, itemOf, type SeqState, type Sequence, type Step } from './socratic-core.ts'

// The steps of a sequence with a target are evidence for it; anything else is kept with no target.
addTargets((course, item) => {
  const i = item.lastIndexOf(':')
  if (i < 0) return null
  const seq = socraticOf(course).find((s) => s.id === item.slice(0, i))
  return seq?.target ? { target: seq.target.id, version: seq.target.version, family: seq.target.family } : null
})

const key = (seq: Sequence) => `socratic:${seq.id}`

/** The sequences of a lesson in the open course. */
export function lessonSequences(lessonId: string): Sequence[] {
  return socraticOf(currentCourseId()).filter((s) => s.lesson === lessonId)
}

export function useSeqState(seq: Sequence): [SeqState | undefined, (s: SeqState) => void] {
  const p = useProgress()
  return [p.tools[key(seq)] as SeqState | undefined, (s) => setToolState(key(seq), s)]
}

/**
 * Leaves out a "why" probe the learner already answered right on their own in another sitting (when the
 * memory is on). Until the memory answers, and whenever it cannot, the probe is shown.
 */
export function useAlreadyReasoned(seq: Sequence | undefined): boolean {
  const [found, setFound] = useState<string | null>(null)
  const course = currentCourseId()
  useEffect(() => {
    if (!seq || !course || seq.purpose !== 'reason' || !seq.target || !memoryEnabled()) return
    let live = true
    memoryStore()
      .all(course)
      .then((events) => {
        if (live && alreadyReasoned(events, seq, sessionId(), new Date().toISOString())) setFound(`${course}/${seq.id}`)
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [seq, course])
  return !!seq && found === `${course}/${seq.id}`
}

export const isFinished = finished

/**
 * After the first wrong try, a step back for that option is open and unfinished: the explanation of the wrong
 * option waits, since it would answer the step back for the learner. It shows once the step ends or is skipped.
 */
export function useStepBackPending(lessonId: string | null, question: string, tries: string[], answerId: string): boolean {
  const p = useProgress()
  if (!lessonId || tries.length !== 1 || tries[0] === answerId) return false
  const seq = chooseAfter(lessonSequences(lessonId), question, tries, answerId)
  if (!seq || !('on' in seq.at) || seq.at.on !== 'wrong') return false
  return !finished(p.tools[key(seq)] as SeqState | undefined)
}

/**
 * The memory attempt of one step, offered while the step is on screen and not answered. Every step is
 * offered (an open step too, so a skip or a revealed model answer is kept); only checked steps score.
 * Does nothing while the memory is off.
 */
export function useStepAttempt(seq: Sequence, step: Step | undefined, open: boolean) {
  const ref = useRef<Promise<string | null> | null>(null)
  const course = currentCourseId()
  const item = step ? itemOf(seq, step) : null
  useEffect(() => {
    ref.current = null
    if (!open || !item || !course || !memoryEnabled()) return
    ref.current = memory.offer({ course, item, mode: 'practice', queue: null })
  }, [open, item, course])
  const task = () => (course && item ? { course, item, mode: 'practice' as const, queue: null } : null)
  return {
    answer(correct: boolean | null, hints: number) {
      const t = task()
      if (!t || !memoryEnabled()) return
      const pending = ref.current ?? Promise.resolve(null)
      ref.current = null
      void pending.then((attempt) => memory.answer({ task: t, attempt, correct, assistance: hints > 0 ? 'hint' : 'none' }))
    },
    mark(kind: 'help' | 'reveal' | 'skip') {
      if (!memoryEnabled() || !ref.current) return
      const pending = ref.current
      if (kind !== 'help') ref.current = null
      void pending.then((attempt) => memory.mark(attempt, kind))
    },
  }
}

// ---------- Drafts: on this device only ----------

const DRAFTS = 'academy:drafts'
const KEEP = 30 * 86_400_000
type Drafts = Record<string, { text: string; at: number }>
function readDrafts(): Drafts {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Drafts
    return d && typeof d === 'object' && !Array.isArray(d) ? d : {}
  } catch {
    return {}
  }
}
export function draftOf(id: string): string {
  const d = readDrafts()[id]
  return d && typeof d.text === 'string' && Date.now() - d.at < KEEP ? d.text : ''
}
/** Saves a draft; false when the device would not keep it (the text then stays only on the screen). */
export function saveDraft(id: string, text: string): boolean {
  try {
    const d = readDrafts()
    const now = Date.now()
    for (const [k, v] of Object.entries(d)) if (!v || now - v.at >= KEEP) delete d[k]
    if (text.trim()) d[id] = { text, at: now }
    else delete d[id]
    localStorage.setItem(DRAFTS, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}
