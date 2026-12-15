import { useSyncExternalStore } from 'react'

// Stored as one object for all courses: display settings, plus learning progress per course.
// The first version kept a single course under 'logic-course:progress'; it is read once and left in place.
const KEY = 'academy:progress'
const LEGACY_KEY = 'logic-course:progress'
const LEGACY_COURSE = 'logic'

export type QuizResult = { last: number; best: number; attempts: number; total: number }

/** Learning progress in one course. */
export type CourseProgress = {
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
  /** Personal note per lesson. */
  notes: Record<string, string>
  /**
   * Spaced review: Leitner box, next due date (YYYY-MM-DD) and times reviewed, per item.
   * Items are question ids, "term:<term>" for a saved concept, or "sec:<lessonId>:<index>" for a saved section.
   */
  srs: Record<string, { box: number; due: string; n?: number }>
  /** Items the learner added to review with "שמור לחזרה". */
  saved: string[]
  /** Summary written from memory, per lesson. */
  summaries: Record<string, string>
  /** State of each interactive tool in the lessons, by tool id. */
  tools: Record<string, unknown>
  /** When this course's progress last changed on this device (ISO time), for syncing between devices. */
  touched: string
  /** When the learner last cleared this course ("התחלה מחדש"); older progress on any device is dropped when syncing. */
  resetAt: string
}

export type Settings = {
  textSize: 0 | 1 | 2 | 3
  font: 'rubik' | 'system' | 'heebo' | 'frank'
  spacing: 'normal' | 'relaxed'
  theme: 'system' | 'light' | 'dark'
  /** Questions per spaced-review session. */
  reviewSize: 5 | 10 | 20
  /** Link glossary terms inside explanations. */
  termLinks: boolean
  /** How a lesson is laid out: false = one continuous scroll per part, true = cards turned one topic at a time. */
  cards: boolean
  /** How it looks: false = the regular steel-blue interface, true = the quiet paper "book" look. Independent of cards. */
  bookLook: boolean
  bookPaper: 'warm' | 'white' | 'sepia' | 'night'
  bookFont: 'david' | 'times' | 'frank'
  /** Text size on a computer, in px; a phone shows it a little smaller. */
  bookSize: number
  bookLeading: 1.5 | 1.8 | 2.1
  /** Widest reading column, in px. */
  bookWidth: 520 | 610 | 720
}

/** What the screens see: the open course's progress together with the settings. */
export type Progress = CourseProgress & Settings

type Stored = {
  schemaVersion: 2
  settings: Settings
  /** The course opened last, for "continue where you left off". */
  lastCourse: string | null
  courses: Record<string, CourseProgress>
}

export const DEFAULT_SETTINGS: Settings = {
  textSize: 1,
  font: 'rubik',
  spacing: 'normal',
  theme: 'system',
  reviewSize: 10,
  termLinks: true,
  cards: false,
  bookLook: false,
  bookPaper: 'warm',
  bookFont: 'david',
  bookSize: 24,
  bookLeading: 1.8,
  bookWidth: 610,
}
const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]

const emptyCourse = (): CourseProgress => ({
  active: null,
  completed: [],
  choices: {},
  tries: {},
  submitted: {},
  quiz: {},
  writing: {},
  criteria: {},
  notes: {},
  srs: {},
  saved: [],
  summaries: {},
  tools: {},
  touched: '',
  resetAt: '',
})
const COURSE_KEYS = Object.keys(emptyCourse()) as (keyof CourseProgress)[]

const emptyStored = (): Stored => ({ schemaVersion: 2, settings: { ...DEFAULT_SETTINGS }, lastCourse: null, courses: {} })

function pick<T>(data: Record<string, unknown>, keys: (keyof T)[]): Partial<T> {
  return Object.fromEntries(keys.filter((k) => (k as string) in data).map((k) => [k, data[k as string]])) as Partial<T>
}

/** A first-version save (one course, settings mixed in) as the stored shape. */
function fromLegacy(data: Record<string, unknown>): Stored {
  return {
    schemaVersion: 2,
    settings: { ...DEFAULT_SETTINGS, ...pick<Settings>(data, SETTING_KEYS) },
    lastCourse: LEGACY_COURSE,
    courses: { [LEGACY_COURSE]: { ...emptyCourse(), ...pick<CourseProgress>(data, COURSE_KEYS) } },
  }
}

const isLegacy = (data: unknown): data is Record<string, unknown> =>
  (data as { schemaVersion?: number })?.schemaVersion === 1 && Array.isArray((data as { completed?: unknown }).completed)
const isStored = (data: unknown): data is Stored =>
  (data as { schemaVersion?: number })?.schemaVersion === 2 && typeof (data as Stored).courses === 'object'

/** Fills in anything missing from a stored object (older or hand-edited backups). */
const normalize = (data: Stored): Stored => ({
  ...emptyStored(),
  ...data,
  settings: splitBook({ ...DEFAULT_SETTINGS, ...data.settings }, data.settings),
  courses: data.courses ?? {},
})

/** Until 15.12.2026 one switch, "book", set both the cards and the paper look. A save from then keeps both. */
function splitBook(s: Settings, raw: unknown): Settings {
  const old = (raw ?? {}) as Partial<Settings> & { book?: boolean }
  if (old.book === undefined) return s
  return {
    ...s,
    cards: 'cards' in old ? !!old.cards : old.book,
    bookLook: 'bookLook' in old ? !!old.bookLook : old.book,
  }
}

let storageProblem: string | null = null

/** Rubik became the default font on 15.12.2026. A save from before then that still has the old default,
 *  the device font, moves to Rubik once; a font chosen later in the settings is kept. */
const RUBIK_KEY = 'academy:font-rubik'
function withRubik(s: Stored): Stored {
  if (localStorage.getItem(RUBIK_KEY)) return s
  localStorage.setItem(RUBIK_KEY, '1')
  if (s.settings.font !== 'system') return s
  const moved = { ...s, settings: { ...s.settings, font: 'rubik' as const } }
  localStorage.setItem(KEY, JSON.stringify(moved))
  return moved
}

function load(): Stored {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const data = JSON.parse(raw)
      if (!isStored(data)) throw new Error('unknown schema')
      return withRubik(normalize(data))
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (!legacy) return emptyStored()
    const data = JSON.parse(legacy)
    if (!isLegacy(data)) throw new Error('unknown schema')
    const migrated = fromLegacy(data)
    localStorage.setItem(KEY, JSON.stringify(migrated))
    return migrated
  } catch {
    storageProblem = 'לא הצלחנו לקרוא את ההתקדמות השמורה. אפשר להמשיך ללמוד, וההתקדמות תישמר מעכשיו.'
    return emptyStored()
  }
}

let stored: Stored = load()
/** The course whose progress the screens see; set when a course is opened. */
let current: string | null = null
const listeners = new Set<() => void>()

function makeView(): Progress {
  const c = current ? stored.courses[current] : undefined
  return { ...emptyCourse(), ...c, ...stored.settings }
}
let view: Progress = makeView()

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(stored))
    if (storageProblem?.startsWith('השמירה')) storageProblem = null
  } catch {
    storageProblem = 'השמירה במכשיר נכשלה. אפשר להמשיך ללמוד, אבל ייתכן שההתקדמות לא תישמר.'
  }
}

function commit(next: Stored) {
  stored = next
  view = makeView()
  save()
  listeners.forEach((l) => l())
}

/** Changes the open course's progress or the settings. */
export function update(fn: (p: Progress) => Progress) {
  const next = fn(view)
  if (next === view) return
  const data = next as unknown as Record<string, unknown>
  commit({
    ...stored,
    settings: { ...stored.settings, ...pick<Settings>(data, SETTING_KEYS) },
    courses: current
      ? {
          ...stored.courses,
          [current]: { ...emptyCourse(), ...pick<CourseProgress>(data, COURSE_KEYS), touched: new Date().toISOString() },
        }
      : stored.courses,
  })
}

/** Points progress at a course. Called by loadCourse. */
export function openCourseProgress(id: string) {
  current = id
  commit({ ...stored, lastCourse: id })
}

export const lastCourseId = () => stored.lastCourse
export const currentCourseId = () => current
/** The lesson open in the current course, if any. */
export const activeLessonId = () => view.active?.lessonId ?? null

/** Saved progress in any course, open or not. Read it during render under useProgress, which re-renders on changes. */
export const progressIn = (id: string): CourseProgress => ({ ...emptyCourse(), ...stored.courses[id] })

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => view,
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
    const next = [...tries, optionId]
    const s = practiceState(next, answerId)
    let srs = p.srs
    // Once settled, the question joins spaced review: right first time → box 1, otherwise box 0.
    if (s.done && !p.srs[qid]) srs = { ...p.srs, [qid]: schedule(s.solved && next.length === 1 ? 1 : 0) }
    return { ...p, tries: { ...p.tries, [qid]: next }, srs }
  })
}

// ---------- spaced review (Leitner boxes) ----------

/** Days until the next review, by box. */
const INTERVALS = [1, 3, 7, 16, 35]

export function today(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const schedule = (box: number) => {
  const b = Math.max(0, Math.min(box, INTERVALS.length - 1))
  return { box: b, due: today(INTERVALS[b]) }
}

export const dueQuestionIds = (p: Progress) =>
  Object.entries(p.srs)
    .filter(([, s]) => s.due <= today())
    .sort((a, b) => a[1].due.localeCompare(b[1].due) || a[1].box - b[1].box)
    .map(([id]) => id)

export const nextReviewDate = (p: Progress) =>
  Object.values(p.srs)
    .map((s) => s.due)
    .sort()[0] ?? null

/** A review answer moves the item up a box, or back to the first box when wrong. */
export function reviewAnswer(key: string, correct: boolean) {
  update((p) => {
    const prev = p.srs[key]
    const box = prev?.box ?? 0
    return { ...p, srs: { ...p.srs, [key]: { ...schedule(correct ? box + 1 : 0), n: (prev?.n ?? 0) + 1 } } }
  })
}

/** "שמור לחזרה": the item joins the review queue for today, or leaves it when tapped again. */
export function toggleSaved(key: string) {
  update((p) => {
    if (p.saved.includes(key)) {
      const srs = { ...p.srs }
      // A question also reviewed from practice stays in review; a saved-only item leaves with the mark.
      if (key.includes(':')) delete srs[key]
      return { ...p, saved: p.saved.filter((k) => k !== key), srs }
    }
    return { ...p, saved: [...p.saved, key], srs: { ...p.srs, [key]: { box: 0, due: today(), n: p.srs[key]?.n ?? 0 } } }
  })
}

export const setSummary = (lessonId: string, text: string) =>
  update((p) => ({ ...p, summaries: { ...p.summaries, [lessonId]: text } }))

export const setToolState = (toolId: string, state: unknown) =>
  update((p) => ({ ...p, tools: { ...p.tools, [toolId]: state } }))

export const setNote = (lessonId: string, text: string) =>
  update((p) => ({ ...p, notes: { ...p.notes, [lessonId]: text } }))

/** Submits a quiz attempt. `results` maps question id to whether it was answered correctly. */
export function submitQuiz(lessonId: string, score: number, total: number, results: Record<string, boolean> = {}) {
  update((p) => {
    const prev = p.quiz[lessonId]
    const srs = { ...p.srs }
    for (const [qid, ok] of Object.entries(results)) if (!srs[qid]) srs[qid] = schedule(ok ? 1 : 0)
    return {
      ...p,
      srs,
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
  const file = new File([JSON.stringify(stored, null, 1)], `academy-backup-${date}.json`, {
    type: 'application/json',
  })
  await shareFile(file, 'גיבוי התקדמות')
}

/** On iPhone the share sheet offers "Save to Files"; elsewhere the file is downloaded. */
export async function shareFile(file: File, title: string) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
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

/**
 * Restores a backup. Returns an error message, or null when it was restored.
 * A backup from the first version holds the logic course only, so other courses are kept.
 */
export async function importProgress(file: File): Promise<string | null> {
  try {
    const data = JSON.parse(await file.text())
    if (isStored(data)) commit(normalize(data))
    else if (isLegacy(data)) {
      const old = fromLegacy(data)
      commit({ ...stored, settings: old.settings, courses: { ...stored.courses, ...old.courses } })
    } else return 'הקובץ אינו גיבוי של האפליקציה.'
    return null
  } catch {
    return 'לא הצלחנו לקרוא את הקובץ.'
  }
}

export const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
  update((p) => ({ ...p, [key]: value }))

/** Mark a lesson as done or not done, from the syllabus or the lesson itself. */
export function setCompleted(lessonId: string, done: boolean) {
  update((p) => ({
    ...p,
    completed: done ? [...new Set([...p.completed, lessonId])] : p.completed.filter((id) => id !== lessonId),
  }))
}

/** Clears the learning progress in the open course. Settings and other courses are kept. */
export function resetProgress() {
  if (!current) return
  const now = new Date().toISOString()
  commit({ ...stored, courses: { ...stored.courses, [current]: { ...emptyCourse(), touched: now, resetAt: now } } })
}

// ---------- sync between devices ----------
// Each device keeps its own copy. Syncing merges the copy saved online into this one, so nothing
// learned on either device is lost: a lesson done anywhere is done, the device used last decides
// where to continue, and spaced review keeps the item reviewed more times. Settings stay per device.

/** Text fields: the newer device's text, unless it is empty there. */
function mergeText(older: Record<string, string>, newer: Record<string, string>) {
  const out = { ...older }
  for (const [k, v] of Object.entries(newer)) if (v?.trim() || !out[k]?.trim()) out[k] = v
  return out
}

export function mergeCourse(a: CourseProgress, b: CourseProgress): CourseProgress {
  // A course cleared on one device: progress older than the clearing is dropped everywhere.
  const resetAt = [a.resetAt ?? '', b.resetAt ?? ''].sort()[1]
  if (resetAt) {
    if ((a.touched ?? '') < resetAt) a = { ...emptyCourse(), touched: a.touched, resetAt }
    if ((b.touched ?? '') < resetAt) b = { ...emptyCourse(), touched: b.touched, resetAt }
  }
  const [older, newer] = (a.touched ?? '') <= (b.touched ?? '') ? [a, b] : [b, a]
  const tries = { ...older.tries }
  for (const [k, v] of Object.entries(newer.tries)) if ((v?.length ?? 0) >= (tries[k]?.length ?? 0)) tries[k] = v
  const quiz = { ...older.quiz }
  for (const [k, v] of Object.entries(newer.quiz)) {
    const o = quiz[k]
    quiz[k] = !o
      ? v
      : { ...(v.attempts >= o.attempts ? v : o), best: Math.max(v.best, o.best), attempts: Math.max(v.attempts, o.attempts) }
  }
  const srs = { ...older.srs }
  for (const [k, v] of Object.entries(newer.srs)) {
    const o = srs[k]
    if (!o || (v.n ?? 0) > (o.n ?? 0) || ((v.n ?? 0) === (o.n ?? 0) && v.due >= o.due)) srs[k] = v
  }
  const completed = [...new Set([...older.completed, ...newer.completed])]
  // Where to continue: the newer device, unless it has no open lesson and the older one has an open
  // lesson that is not done yet.
  const active =
    newer.active ?? (older.active && !completed.includes(older.active.lessonId) ? older.active : null)
  return {
    active,
    completed,
    choices: { ...older.choices, ...newer.choices },
    tries,
    submitted: { ...older.submitted, ...newer.submitted },
    quiz,
    writing: mergeText(older.writing, newer.writing),
    criteria: { ...older.criteria, ...newer.criteria },
    notes: mergeText(older.notes, newer.notes),
    srs,
    saved: [...new Set([...older.saved, ...newer.saved])],
    summaries: mergeText(older.summaries, newer.summaries),
    tools: { ...older.tools, ...newer.tools },
    touched: newer.touched ?? '',
    resetAt,
  }
}

/** The learning progress to keep online: all courses, without this device's settings. */
export const syncPayload = () => ({ schemaVersion: 2 as const, courses: stored.courses })

/**
 * Merges progress saved online into this device's progress. Returns true when this device's
 * copy changed, so the caller knows the screens were refreshed.
 */
export function mergeRemote(remote: unknown): boolean {
  const courses = (remote as { courses?: Record<string, Partial<CourseProgress>> })?.courses
  if ((remote as { schemaVersion?: number })?.schemaVersion !== 2 || !courses || typeof courses !== 'object') return false
  const merged: Record<string, CourseProgress> = { ...stored.courses }
  for (const [id, rc] of Object.entries(courses)) {
    const r = { ...emptyCourse(), ...rc }
    const l = stored.courses[id]
    merged[id] = l ? mergeCourse({ ...emptyCourse(), ...l }, r) : r
  }
  if (JSON.stringify(merged) === JSON.stringify(stored.courses)) return false
  commit({ ...stored, courses: merged })
  return true
}
