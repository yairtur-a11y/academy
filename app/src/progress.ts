import { useSyncExternalStore } from 'react'

const KEY = 'logic-course:progress'

export type QuizResult = { last: number; best: number; attempts: number; total: number }

export type Progress = {
  schemaVersion: 1
  /** Lesson the learner is in the middle of, and the step they were on. */
  active: { lessonId: string; step: number } | null
  completed: string[]
  /** Selected option per quiz question id, for the current quiz attempt. */
  choices: Record<string, string>
  /** Options tried, in order, per practice question id (at most two). */
  tries: Record<string, string[]>
  /** Quiz lessons whose current attempt has been submitted. */
  submitted: Record<string, boolean>
  quiz: Record<string, QuizResult>
  /** Free text written for each lesson's transfer task. */
  writing: Record<string, string>
  /** Self-check criteria ticked per lesson. */
  criteria: Record<string, boolean[]>
  textSize: 0 | 1 | 2
}

const empty = (): Progress => ({
  schemaVersion: 1,
  active: null,
  completed: [],
  choices: {},
  tries: {},
  submitted: {},
  quiz: {},
  writing: {},
  criteria: {},
  textSize: 1,
})

let storageProblem: string | null = null

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const data = JSON.parse(raw)
    if (data?.schemaVersion !== 1) throw new Error('unknown schema')
    return { ...empty(), ...data }
  } catch {
    storageProblem = 'לא הצלחנו לקרוא את ההתקדמות השמורה. אפשר להמשיך ללמוד, וההתקדמות תישמר מעכשיו.'
    return empty()
  }
}

let state: Progress = load()
const listeners = new Set<() => void>()

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    if (storageProblem?.startsWith('השמירה')) storageProblem = null
  } catch {
    storageProblem = 'השמירה במכשיר נכשלה. אפשר להמשיך ללמוד, אבל ייתכן שההתקדמות לא תישמר.'
  }
}

export function update(fn: (p: Progress) => Progress) {
  state = fn(state)
  save()
  listeners.forEach((l) => l())
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

export const getStorageProblem = () => storageProblem
export const dismissStorageProblem = () => {
  storageProblem = null
  listeners.forEach((l) => l())
}

// ---------- actions ----------

export const setActive = (lessonId: string, step: number) =>
  update((p) => ({ ...p, active: { lessonId, step } }))

export const choose = (qid: string, optionId: string) =>
  update((p) => ({ ...p, choices: { ...p.choices, [qid]: optionId } }))

export const MAX_TRIES = 2

/** Practice question outcome: still open, answered right, or missed twice. */
export function practiceState(tries: string[], answerId: string) {
  const solved = tries[tries.length - 1] === answerId
  const failed = !solved && tries.length >= MAX_TRIES
  return { solved, failed, done: solved || failed }
}

/** Records a practice answer. Ignored once the question is settled or for an option already tried. */
export function tryAnswer(qid: string, optionId: string, answerId: string) {
  update((p) => {
    const tries = p.tries[qid] ?? []
    if (practiceState(tries, answerId).done || tries.includes(optionId)) return p
    return { ...p, tries: { ...p.tries, [qid]: [...tries, optionId] } }
  })
}

export function submitQuiz(lessonId: string, score: number, total: number) {
  update((p) => {
    const prev = p.quiz[lessonId]
    return {
      ...p,
      submitted: { ...p.submitted, [lessonId]: true },
      quiz: {
        ...p.quiz,
        [lessonId]: { last: score, best: Math.max(score, prev?.best ?? 0), attempts: (prev?.attempts ?? 0) + 1, total },
      },
    }
  })
}

export function newQuizAttempt(lessonId: string, questionIds: string[]) {
  update((p) => {
    const choices = { ...p.choices }
    questionIds.forEach((id) => delete choices[id])
    return { ...p, choices, submitted: { ...p.submitted, [lessonId]: false } }
  })
}

export const setWriting = (lessonId: string, text: string) =>
  update((p) => ({ ...p, writing: { ...p.writing, [lessonId]: text } }))

export function toggleCriterion(lessonId: string, i: number, count: number) {
  update((p) => {
    const list = [...(p.criteria[lessonId] ?? Array(count).fill(false))]
    list[i] = !list[i]
    return { ...p, criteria: { ...p.criteria, [lessonId]: list } }
  })
}

export function completeLesson(lessonId: string) {
  update((p) => ({
    ...p,
    completed: p.completed.includes(lessonId) ? p.completed : [...p.completed, lessonId],
    active: p.active?.lessonId === lessonId ? null : p.active,
  }))
}

// ---------- backup ----------
// Home-screen apps keep data per device and iOS can clear it, so the learner can save a copy.

export async function exportProgress() {
  const date = new Date().toISOString().slice(0, 10)
  const file = new File([JSON.stringify(state, null, 1)], `logic-course-backup-${date}.json`, {
    type: 'application/json',
  })
  // On iPhone the share sheet offers "Save to Files"; elsewhere fall back to a download.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'גיבוי התקדמות' })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Returns an error message, or null when the backup was restored. */
export async function importProgress(file: File): Promise<string | null> {
  try {
    const data = JSON.parse(await file.text())
    if (data?.schemaVersion !== 1 || !Array.isArray(data.completed)) return 'הקובץ אינו גיבוי של הקורס.'
    update(() => ({ ...empty(), ...data }))
    return null
  } catch {
    return 'לא הצלחנו לקרוא את הקובץ.'
  }
}

export const setTextSize =(s: 0 | 1 | 2) => update((p) => ({ ...p, textSize: s }))
