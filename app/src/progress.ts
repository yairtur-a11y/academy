import { useSyncExternalStore } from 'react'
import { isKnownProgressFile } from './sync-core'
import { mergeRecords, nextRecord, recordsOf, reinforceKey } from './reinforce-core.ts'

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
  /** 'system' and 'heebo' are no longer offered (28.12.2026) and are shown as Rubik; old devices and backups may hold them. */
  font: 'rubik' | 'system' | 'heebo' | 'frank'
  /** No longer offered or used (28.12.2026); kept so that saved progress and backups stay as they are. */
  spacing: 'normal' | 'relaxed'
  theme: 'system' | 'light' | 'dark'
  /** Questions per spaced-review session. */
  reviewSize: 5 | 10 | 20
  /** No longer offered or used (28.12.2026): glossary terms are always linked. */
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

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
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
/** The progress text as this tab last read or wrote it: another tab's save shows up as a difference. */
let onDisk: string | null = null
/** A save failed since the last good one: memory holds progress that storage does not. */
let unsaved = false
/**
 * Saved progress this version could not read, and the key of its exact copy. With no copy (storage full),
 * nothing is written over it until the learner saves it to a file (exportUnreadable). The sync may go on:
 * it merges, never deletes progress online, and its result is held in memory, not written over this text.
 */
let unreadable: { text: string; copy: string | null } | null = null
const UNREADABLE_KEY = 'academy:progress-unreadable'
/**
 * The browser refused to read the saved progress at all (storage blocked or failing). Nothing is known
 * about what is saved, so it is not a new, empty install: nothing is written until the app is opened again.
 */
let inaccessible = false
const writesBlocked = () => inaccessible || (!!unreadable && !unreadable.copy)

/**
 * Present while a restore writes the progress and the learning memory together (backup.ts, package ג3),
 * and kept when one could not be finished. Meanwhile no tab saves progress or syncs: what this tab
 * changes waits in memory, and is saved once the restore is done.
 */
const JOURNAL_KEY = 'academy:restore-journal'
function restoreHeld(): boolean {
  try {
    return localStorage.getItem(JOURNAL_KEY) !== null
  } catch {
    return true
  }
}

/** Keeps an exact copy of unreadable progress under its own key. An earlier copy is never overwritten. */
function keepUnreadable(text: string): string | null {
  for (let i = 1; i <= 20; i++) {
    const key = i === 1 ? UNREADABLE_KEY : `${UNREADABLE_KEY}-${i}`
    try {
      const there = localStorage.getItem(key)
      if (there === text) return key
      if (there !== null) continue
      localStorage.setItem(key, text)
      return localStorage.getItem(key) === text ? key : null
    } catch {
      return null
    }
  }
  return null
}

const INACCESSIBLE =
  'לא הצלחנו לגשת להתקדמות השמורה במכשיר. ייתכן שהדפדפן חוסם כרגע את האחסון, למשל בגלישה פרטית. ההתקדמות השמורה לא נמחקה, ולא נשנה אותה. אפשר ללמוד, אבל מה שתלמד עכשיו לא יישמר במכשיר. כדי לנסות שוב, סגור את האפליקציה ופתח אותה מחדש.'

function inaccessibleStart(): Stored {
  inaccessible = true
  onDisk = null
  storageProblem = INACCESSIBLE
  return emptyStored()
}

function unreadableStart(text: string): Stored {
  const copy = keepUnreadable(text)
  unreadable = { text, copy }
  onDisk = text
  storageProblem = copy
    ? 'לא הצלחנו לקרוא את ההתקדמות השמורה. שמרנו עותק שלה במכשיר, ואפשר לשמור אותו לקובץ בהגדרות. אפשר להמשיך ללמוד, וההתקדמות תישמר מעכשיו.'
    : 'לא הצלחנו לקרוא את ההתקדמות השמורה, ואין במכשיר מקום לשמור עותק שלה. כדי שלא תימחק, התקדמות חדשה לא תישמר עד שתשמור את הנתונים לקובץ בהגדרות.'
  return emptyStored()
}

/** Rubik became the default font on 15.12.2026. A save from before then that still has the old default,
 *  the device font, moves to Rubik once; a font chosen later in the settings is kept. */
const RUBIK_KEY = 'academy:font-rubik'
function withRubik(s: Stored): Stored {
  if (localStorage.getItem(RUBIK_KEY)) return s
  localStorage.setItem(RUBIK_KEY, '1')
  if (s.settings.font !== 'system') return s
  const moved = { ...s, settings: { ...s.settings, font: 'rubik' as const } }
  const text = JSON.stringify(moved)
  localStorage.setItem(KEY, text)
  onDisk = text
  return moved
}

function load(): Stored {
  let raw: string | null
  let legacy: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    if (!raw) legacy = localStorage.getItem(LEGACY_KEY)
  } catch {
    // Not the same as nothing saved: an empty start would later be saved over whatever is there.
    return inaccessibleStart()
  }
  if (raw) {
    let data: unknown
    try {
      data = JSON.parse(raw)
    } catch {
      return unreadableStart(raw)
    }
    // Kept as it is until a copy exists: the first save would otherwise write an empty progress over it.
    if (!isStored(data) || !isRecord(data.courses)) return unreadableStart(raw)
    onDisk = raw
    try {
      return withRubik(normalize(data))
    } catch {
      return normalize(data)
    }
  }
  try {
    if (!legacy) return emptyStored()
    const data = JSON.parse(legacy)
    if (!isLegacy(data)) throw new Error('unknown schema')
    const migrated = fromLegacy(data)
    const text = JSON.stringify(migrated)
    localStorage.setItem(KEY, text)
    onDisk = text
    return migrated
  } catch {
    // The first version's key is never written, so what is there stays for a later version to read.
    storageProblem = 'לא הצלחנו לקרוא את ההתקדמות השמורה. אפשר להמשיך ללמוד, וההתקדמות תישמר מעכשיו.'
    return emptyStored()
  }
}

let stored: Stored = load()
// A restore that main.tsx could not finish safely: nothing is saved or synced until the learner decides.
if (!inaccessible && restoreHeld())
  storageProblem =
    'שחזור מגיבוי לא הושלם, ולא הצלחנו לסיים אותו בבטחה. כדי שלא יאבד מידע, ההתקדמות לא תישמר ולא תסונכרן עד שתטפל בזה בהגדרות, במסך ״סנכרון וגיבוי״.'
/** The course whose progress the screens see; set when a course is opened. */
let current: string | null = null
const listeners = new Set<() => void>()

function makeView(): Progress {
  const c = current ? stored.courses[current] : undefined
  return { ...emptyCourse(), ...c, ...stored.settings }
}
let view: Progress = makeView()

function save() {
  if (writesBlocked() || restoreHeld()) {
    unsaved = true
    return
  }
  const text = JSON.stringify(stored)
  try {
    localStorage.setItem(KEY, text)
    // Read back: a storage that reports success and keeps the old text has not saved anything.
    if (localStorage.getItem(KEY) !== text) throw new Error('not saved')
    onDisk = text
    unsaved = false
    if (storageProblem?.startsWith('השמירה')) storageProblem = null
  } catch {
    unsaved = true
    storageProblem = 'השמירה במכשיר נכשלה. אפשר להמשיך ללמוד, אבל ייתכן שההתקדמות לא תישמר.'
  }
}

/**
 * Takes in what another tab saved since this tab last read or wrote (package ג3). Every change starts here,
 * so a tab never saves its older copy over another tab's newer save. With nothing unsaved here, the saved
 * progress is taken as it is; with progress here that could not be saved, the two are merged course by
 * course, as the sync merges two devices. Text this tab cannot read is copied exactly first.
 * Reading and then writing in one go is not a lock: two tabs saving in the very same instant are rare,
 * and the merge on the next change keeps both.
 * While a restore journal exists, what is saved may still be rolled back: nothing is taken in until it is
 * gone (the storage event of its removal brings this tab up to date). Returns true when something changed.
 */
function refresh(): boolean {
  if (inaccessible || (unreadable && !unreadable.copy) || restoreHeld()) return false
  let now: string | null
  try {
    now = localStorage.getItem(KEY)
  } catch {
    return false
  }
  // Nothing new; or the progress was removed (the site's data cleared): saving puts this tab's copy back.
  if (now === onDisk || now === null) return false
  let data: unknown
  try {
    data = JSON.parse(now)
  } catch {
    data = null
  }
  if (!isStored(data) || !isRecord(data.courses) || !Object.values(data.courses).every(courseIsValid)) {
    const copy = keepUnreadable(now)
    unreadable = { text: now, copy }
    onDisk = now
    storageProblem = copy
      ? 'לשונית אחרת שמרה התקדמות שהגרסה הזו לא מצליחה לקרוא. שמרנו עותק שלה במכשיר, ואפשר לשמור אותו לקובץ בהגדרות.'
      : 'לשונית אחרת שמרה התקדמות שהגרסה הזו לא מצליחה לקרוא, ואין מקום לשמור עותק שלה. כדי שלא תימחק, ההתקדמות בלשונית הזו לא תישמר עד שתשמור את הנתונים לקובץ בהגדרות.'
    return true
  }
  const theirs = normalize(data)
  if (unsaved) {
    // What this tab last read or wrote is the common base: a part only this tab changed keeps this tab's
    // version, a part only the other side changed takes theirs (so a restore there is not undone here), and
    // a part both changed is merged as the sync merges two devices.
    let base: Stored | null = null
    try {
      const b = onDisk === null ? null : (JSON.parse(onDisk) as unknown)
      if (isStored(b) && isRecord(b.courses)) base = normalize(b)
    } catch {
      // no base: merged as two devices
    }
    const courses: Record<string, CourseProgress> = { ...theirs.courses }
    for (const [id, mine] of Object.entries(stored.courses)) {
      const there = courses[id]
      const was = base?.courses[id]
      courses[id] = !there ? mine : !was ? mergeCourse({ ...emptyCourse(), ...there }, { ...emptyCourse(), ...mine }) : threeWay(was, mine, there)
    }
    stored = { ...theirs, settings: stored.settings, courses }
  } else stored = theirs
  onDisk = now
  view = makeView()
  return true
}

function threeWay(base: CourseProgress, mine: CourseProgress, theirs: CourseProgress): CourseProgress {
  const [b, m, t] = [base, mine, theirs].map((c) => ({ ...emptyCourse(), ...c }) as Record<string, unknown>)
  const both = mergeCourse(t as CourseProgress, m as CourseProgress) as Record<string, unknown>
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y)
  const out: Record<string, unknown> = {}
  for (const k of new Set([...Object.keys(m), ...Object.keys(t)]))
    out[k] = same(m[k], b[k]) ? t[k] : same(t[k], b[k]) ? m[k] : both[k]
  return out as CourseProgress
}

function commit(next: Stored) {
  stored = next
  view = makeView()
  save()
  listeners.forEach((l) => l())
}

// Another tab saved, or a restore finished: show it here at once, and save what waited for the restore.
if (typeof addEventListener === 'function')
  addEventListener('storage', (e: StorageEvent) => {
    if (e.storageArea && e.storageArea !== localStorage) return
    if (e.key !== KEY && e.key !== JOURNAL_KEY && e.key !== null) return
    refresh()
    if (unsaved && !restoreHeld()) save()
    view = makeView()
    listeners.forEach((l) => l())
  })

/** Changes the open course's progress or the settings. */
export function update(fn: (p: Progress) => Progress) {
  refresh()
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
  refresh()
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

/**
 * An item answered right in the last box has been remembered over about two months, and leaves review.
 * It keeps its place with a date that never comes, so the saved structure, the sync between devices and
 * older versions of the app read it as they always did.
 */
const RETIRED = '9999-12-31'
export const isRetired = (s: { due: string }) => s.due === RETIRED

export const dueQuestionIds = (p: Pick<Progress, 'srs'>) =>
  Object.entries(p.srs)
    .filter(([, s]) => s.due <= today())
    .sort((a, b) => a[1].due.localeCompare(b[1].due) || a[1].box - b[1].box)
    .map(([id]) => id)

export const nextReviewDate = (p: Progress) =>
  Object.values(p.srs)
    .filter((s) => !isRetired(s))
    .map((s) => s.due)
    .sort()[0] ?? null

/** A review answer moves the item up a box, out of review after the last box, or back to the first box when wrong. */
export function reviewAnswer(key: string, correct: boolean) {
  update((p) => {
    const prev = p.srs[key]
    const box = prev?.box ?? 0
    const last = INTERVALS.length - 1
    const next = correct && box >= last ? { box: last, due: RETIRED } : schedule(correct ? box + 1 : 0)
    return { ...p, srs: { ...p.srs, [key]: { ...next, n: (prev?.n ?? 0) + 1 } } }
  })
}

/**
 * Words misspelled in an answer whose form was right: each returns as a short spelling question of its own,
 * under "spell:<question id>:<word>". A word misspelled again goes back to the first box.
 */
export function addSpellings(qid: string, words: string[]) {
  if (!words.length) return
  update((p) => {
    const srs = { ...p.srs }
    for (const word of words) {
      const known = Object.keys(srs).find((k) => k.startsWith('spell:') && k.endsWith(`:${word}`))
      srs[known ?? `spell:${qid}:${word}`] = known ? { ...srs[known], ...schedule(0) } : schedule(1)
    }
    return { ...p, srs }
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

/** The saved progress with settings, as a backup holds it (backup.ts adds the learning memory to it). */
export function backupProgress(): unknown {
  refresh()
  return JSON.parse(JSON.stringify(stored))
}

export async function exportProgress() {
  refresh()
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

// ---------- restoring a backup (December 2026 upgrade, package ג1) ----------
// A backup is read and checked in full before anything changes. Courses in the backup replace the same
// courses on this device; courses that are not in it stay as they are. Settings are restored only when the
// backup has them (a backup saved from this screen does; a copy of the progress file online does not).
// The result is written to storage and read back before the screens or the sync see it: if storage is
// full, nothing changes on this device and nothing new is synced.

const oneOf =
  (...values: unknown[]) =>
  (v: unknown) =>
    values.includes(v)
const isBool = (v: unknown) => typeof v === 'boolean'
/** Every value each setting has ever had (checked against the history of this file on 21.12.2026). */
const SETTING_CHECKS: Record<string, (v: unknown) => boolean> = {
  textSize: oneOf(0, 1, 2, 3),
  font: oneOf('rubik', 'system', 'heebo', 'frank'),
  spacing: oneOf('normal', 'relaxed'),
  theme: oneOf('system', 'light', 'dark'),
  reviewSize: oneOf(5, 10, 20),
  termLinks: isBool,
  cards: isBool,
  bookLook: isBool,
  bookPaper: oneOf('warm', 'white', 'sepia', 'night'),
  bookFont: oneOf('david', 'times', 'frank'),
  bookSize: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 10 && v <= 60,
  bookLeading: oneOf(1.5, 1.8, 2.1),
  bookWidth: oneOf(520, 610, 720),
  /** The single switch before 15.12.2026; splitBook turns it into cards and bookLook. */
  book: isBool,
}
/** One course, by the same check the sync uses for the progress file online (package א). */
const courseIsValid = (c: unknown) => isKnownProgressFile({ schemaVersion: 2, courses: { c } })

/** What a backup will change, worked out before anything is written. */
export type RestorePlan = {
  /** 2: saved from this screen, or the progress file online. 1: the first version, logic only. */
  version: 1 | 2
  /** Courses whose progress the backup replaces. May be empty: an empty backup is not a damaged one. */
  courses: Record<string, CourseProgress>
  /** The settings after the restore, or null when the backup has none and the current ones stay. */
  settings: Settings | null
  /** Courses in the backup from before a reset known here ("התחלה מחדש"): not restored, and the learner is told. */
  skipped: string[]
  /** The saved progress the plan was made against. If it changed since, applyBackup writes nothing. */
  base: string | null
}
export type BackupRead = { ok: true; plan: RestorePlan } | { ok: false; error: string }

const UNCHANGED = 'ההתקדמות במכשיר לא השתנתה.'
const NO_ACCESS = `לא הצלחנו לגשת להתקדמות השמורה במכשיר, ולכן לא שחזרנו דבר. סגור את האפליקציה, פתח אותה מחדש ונסה שוב. ${UNCHANGED}`

/**
 * Takes in progress that another tab saved since this tab last read or wrote it, so a restore is planned on
 * what is saved now. Returns an error when that is not safe: this tab has progress it could not save, or
 * the saved progress cannot be read.
 */
function catchUp(): string | null {
  let now: string | null
  try {
    now = localStorage.getItem(KEY)
  } catch {
    return NO_ACCESS
  }
  if (now === onDisk) return null
  if (unsaved || unreadable)
    return `ההתקדמות השמורה השתנתה בלשונית אחרת, ובלשונית הזו יש התקדמות שעוד לא נשמרה. כדי לא לאבד אף אחת מהן, לא שחזרנו דבר. סגור את הלשונית הזו ופתח את האפליקציה מחדש. ${UNCHANGED}`
  let data: unknown
  try {
    data = now === null ? null : JSON.parse(now)
  } catch {
    data = null
  }
  if (!isStored(data) || !isRecord(data.courses) || !Object.values(data.courses).every(courseIsValid))
    return `ההתקדמות השמורה השתנתה בלשונית אחרת, ולא הצלחנו לקרוא אותה. לא שחזרנו דבר. פתח את האפליקציה מחדש. ${UNCHANGED}`
  stored = normalize(data)
  onDisk = now
  view = makeView()
  listeners.forEach((l) => l())
  return null
}

/**
 * The plan, without courses that would erase progress or undo a reset known on this device. A course in the
 * backup from before the reset here (its own reset is older) stays as it is here: an old backup does not
 * bring back what the learner cleared. Judged by the reset, not by `touched`, so a device clock that ran
 * ahead does not count as newer.
 */
function makePlan(version: 1 | 2, found: Record<string, CourseProgress>, settings: Settings | null): RestorePlan {
  const courses: Record<string, CourseProgress> = {}
  const skipped: string[] = []
  for (const [id, c] of Object.entries(found)) {
    // A course opened but not studied when the backup was saved would only erase progress here.
    if (!hasProgress(c)) continue
    const resetHere = stored.courses[id]?.resetAt ?? ''
    if (resetHere && (c.resetAt ?? '') < resetHere) skipped.push(id)
    else courses[id] = c
  }
  return { version, courses, settings, skipped, base: onDisk }
}

/** Reads and checks a backup without changing anything. `title` names a course in the message. */
export async function readBackup(file: File, title: (id: string) => string = (id) => id): Promise<BackupRead> {
  let data: unknown
  try {
    data = JSON.parse(await file.text())
  } catch {
    return { ok: false, error: `לא הצלחנו לקרוא את הקובץ. ${UNCHANGED}` }
  }
  if (inaccessible) return { ok: false, error: NO_ACCESS }
  const behind = catchUp()
  if (behind) return { ok: false, error: behind }
  const damaged = (where?: string) => ({
    ok: false as const,
    error: `הגיבוי פגום${where ? `, ב${where}` : ''}, ולכן לא שחזרנו ממנו דבר. ${UNCHANGED}`,
  })
  const badSetting = (s: Record<string, unknown>, known: (k: string) => boolean) =>
    Object.entries(s).some(([k, v]) => known(k) && !SETTING_CHECKS[k](v))

  if (isRecord(data) && data.schemaVersion === 2) {
    // The stored shape (settings, lastCourse, courses), or the progress file online (courses only).
    if (Object.keys(data).some((k) => !['schemaVersion', 'settings', 'lastCourse', 'courses'].includes(k)))
      return { ok: false, error: `הגיבוי נוצר בגרסה חדשה יותר של האפליקציה. ${UNCHANGED}` }
    if (!isRecord(data.courses)) return damaged()
    if (data.lastCourse !== undefined && data.lastCourse !== null && typeof data.lastCourse !== 'string')
      return damaged()
    const s = data.settings
    if (s !== undefined && (!isRecord(s) || Object.keys(s).some((k) => !Object.hasOwn(SETTING_CHECKS, k))))
      return damaged('הגדרות התצוגה')
    if (s && badSetting(s, () => true)) return damaged('הגדרות התצוגה')
    const courses: Record<string, CourseProgress> = {}
    for (const [id, c] of Object.entries(data.courses)) {
      if (!courseIsValid(c)) return damaged(`קורס ״${title(id)}״`)
      courses[id] = { ...emptyCourse(), ...(c as Partial<CourseProgress>) }
    }
    const settings = s ? splitBook({ ...stored.settings, ...(s as Partial<Settings>) }, s) : null
    return { ok: true, plan: makePlan(2, courses, settings) }
  }
  if (isLegacy(data)) {
    // Fields the first version had and dropped later (such as "checked") are left out, as before.
    const course = pick<CourseProgress>(data, COURSE_KEYS)
    if (!courseIsValid(course)) return damaged(`קורס ״${title(LEGACY_COURSE)}״`)
    if (badSetting(data, (k) => Object.hasOwn(SETTING_CHECKS, k))) return damaged('הגדרות התצוגה')
    const old = { ...pick<Settings>(data, SETTING_KEYS) }
    const courses = { [LEGACY_COURSE]: { ...emptyCourse(), ...course } }
    return { ok: true, plan: makePlan(1, courses, splitBook({ ...stored.settings, ...old }, data)) }
  }
  if (isRecord(data) && typeof data.schemaVersion === 'number' && data.schemaVersion > 2)
    return { ok: false, error: `הגיבוי נוצר בגרסה חדשה יותר של האפליקציה. ${UNCHANGED}` }
  return { ok: false, error: `הקובץ אינו גיבוי של האפליקציה. ${UNCHANGED}` }
}

/** The settings now, to tell whether a backup changes them. */
export const currentSettings = () => stored.settings

/** Courses on this device that have progress and are not in the backup: the restore keeps them. */
export const coursesKept = (plan: RestorePlan) =>
  Object.keys(stored.courses).filter(
    (id) => !(id in plan.courses) && !plan.skipped.includes(id) && hasProgress(stored.courses[id]),
  )
const hasProgress = (c: CourseProgress) =>
  JSON.stringify({ ...emptyCourse(), ...c, touched: '', resetAt: '' }) !== JSON.stringify(emptyCourse())

/** Writes a checked backup. Returns an error message, or null when it was restored and saved. */
/** Why a checked restore cannot be written now, or null when it can. */
function cannotApply(plan: RestorePlan): string | null {
  if (inaccessible) return NO_ACCESS
  if (writesBlocked())
    return `ההתקדמות השמורה במכשיר פגומה, ואין מקום לשמור עותק שלה. כדי שלא תימחק, לא שחזרנו דבר. שמור אותה לקובץ בהגדרות, ואז נסה שוב. ${UNCHANGED}`
  // Another tab saved, or this tab changed, after the plan was shown: the learner confirmed something else.
  let now: string | null
  try {
    now = localStorage.getItem(KEY)
  } catch {
    return NO_ACCESS
  }
  if (onDisk !== plan.base || now !== plan.base)
    return `ההתקדמות השתנתה בזמן שאישרת את השחזור, למשל בלשונית אחרת. כדי לא למחוק את השינוי, לא שחזרנו דבר. בחר שוב את קובץ הגיבוי. ${UNCHANGED}`
  return null
}
const RESTORE_BUSY = `שחזור אחר עוד לא הסתיים, אולי בלשונית אחרת. לא שחזרנו דבר. נסה שוב בעוד רגע. ${UNCHANGED}`
const planned = (plan: RestorePlan): Stored => ({
  ...stored,
  settings: plan.settings ?? stored.settings,
  courses: { ...stored.courses, ...plan.courses },
})

/**
 * For a restore that also writes the learning memory (backup.ts, package ג3): the saved progress before it
 * and the exact text it will write, checked as applyBackup checks them; or why it cannot be written.
 */
export function prepareApply(plan: RestorePlan): { before: string | null; after: string } | string {
  if (restoreHeld()) return RESTORE_BUSY
  return cannotApply(plan) ?? { before: plan.base, after: JSON.stringify(planned(plan)) }
}

/**
 * Writes a checked backup. Returns an error message, or null when it was restored and saved. `prepared`
 * is the text from prepareApply, written as it is while backup.ts holds the restore journal: then only the
 * disk is written, and the screens and the sync keep the progress as it was until finishRestore, since a
 * restore can still be rolled back after this write.
 */
export function applyBackup(plan: RestorePlan, prepared?: string): string | null {
  if (prepared === undefined && restoreHeld()) return RESTORE_BUSY
  const why = cannotApply(plan)
  if (why) return why
  const next: Stored = prepared === undefined ? planned(plan) : normalize(JSON.parse(prepared) as Stored)
  const text = prepared ?? JSON.stringify(next)
  let before: string | null = null
  try {
    before = localStorage.getItem(KEY)
    localStorage.setItem(KEY, text)
    if (localStorage.getItem(KEY) !== text) throw new Error('not saved')
  } catch {
    // Storage full or refused. Put back what was there, in case a part was written; memory is untouched.
    try {
      if (before !== null && localStorage.getItem(KEY) !== before) localStorage.setItem(KEY, before)
    } catch {
      // Nothing more to do: the screens and the sync still have the progress as it was.
    }
    return `לא הצלחנו לשמור את השחזור במכשיר, אולי כי אין בו מספיק מקום. לא שחזרנו דבר, ו${UNCHANGED}`
  }
  if (prepared === undefined) adopt(next, text)
  return null
}

/** This tab now holds exactly what was restored and saved. */
function adopt(next: Stored, text: string) {
  stored = next
  onDisk = text
  unsaved = false
  view = makeView()
  if (storageProblem?.startsWith('השמירה')) storageProblem = null
  listeners.forEach((l) => l())
}

/**
 * After a restore through the journal is committed and the journal is gone: shows the restored progress
 * and lets the sync go on. Returns false when the restore is not finished, or what is saved is not `after`
 * (then this tab takes in what is saved, as from another tab).
 */
export function finishRestore(after: string): boolean {
  if (restoreHeld()) return false
  let now: string | null = null
  try {
    now = localStorage.getItem(KEY)
  } catch {
    // treated as not saved
  }
  if (now !== after) {
    if (refresh()) listeners.forEach((l) => l())
    return false
  }
  adopt(normalize(JSON.parse(after) as Stored), after)
  return true
}

// ---------- saved progress that could not be read ----------

/** The unreadable progress text, from this session or the copy kept earlier, or null. */
export function unreadableText(): string | null {
  if (unreadable) return unreadable.text
  try {
    return localStorage.getItem(UNREADABLE_KEY)
  } catch {
    return null
  }
}
/** True when the saved progress could not be read at all this session: nothing is saved until the app opens again. */
export const progressInaccessible = () => inaccessible
/** True while nothing may be written over unreadable progress (no copy could be kept). */
export const progressWritable = () => !writesBlocked()

/** Saves the unreadable progress to a file, exactly as it was, so it can be recovered elsewhere. */
export async function exportUnreadable() {
  const text = unreadableText()
  if (text === null) return
  const date = new Date().toISOString().slice(0, 10)
  await shareFile(new File([text], `academy-unreadable-${date}.txt`, { type: 'text/plain' }), 'התקדמות שלא נקראה')
}

/** After the learner saved it to a file: new progress may be saved over it again. */
export function releaseUnreadable() {
  if (!unreadable) return
  unreadable = { ...unreadable, copy: 'file' }
  storageProblem = null
  save()
  listeners.forEach((l) => l())
}

/**
 * Restores a backup: reads, checks, then writes. Returns an error message, or null when it was restored.
 * Courses that are not in the backup are kept; a first-version backup holds the logic course only.
 */
export async function importProgress(file: File): Promise<string | null> {
  const read = await readBackup(file)
  return read.ok ? applyBackup(read.plan) : read.error
}

/** The learner's explanation for courses an old backup does not restore. */
export const skippedNote = (ids: string[], title: (id: string) => string, done = false) =>
  `${done ? 'לא שחזרנו' : 'לא נשחזר'} את ${ids.map((id) => `״${title(id)}״`).join(', ')}, כי התחלת ${ids.length > 1 ? 'אותם' : 'אותו'} מחדש אחרי שהגיבוי נשמר. גיבוי ישן לא מבטל התחלה מחדש.`

export const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
  update((p) => ({ ...p, [key]: value }))

/** Mark a lesson as done or not done, from the syllabus or the lesson itself. */
export function setCompleted(lessonId: string, done: boolean) {
  update((p) => ({
    ...p,
    completed: done ? [...new Set([...p.completed, lessonId])] : p.completed.filter((id) => id !== lessonId),
  }))
}

/** Clears the learning progress in one course, by default the open one. Settings and other courses are kept. */
export function resetProgress(course = current) {
  if (!course) return
  refresh()
  const now = new Date().toISOString()
  commit({ ...stored, courses: { ...stored.courses, [course]: { ...emptyCourse(), touched: now, resetAt: now } } })
}

// ---------- exams ----------
// A sitting is kept in `tools` under "exam:<id>" (exam-core.ts), so the saved structure stays as it is.

type SavedSittings = Record<string, { start: string; end?: string; score?: number }>
const sittings = (p: Pick<CourseProgress, 'tools'>, exam: string) => (p.tools[`exam:${exam}`] ?? {}) as SavedSittings

/** Starts the clock of a sitting. A sitting that already began keeps its clock. */
export const startSitting = (exam: string, sitting: 'a' | 'b') =>
  update((p) => {
    const s = sittings(p, exam)
    return s[sitting] ? p : { ...p, tools: { ...p.tools, [`exam:${exam}`]: { ...s, [sitting]: { start: new Date().toISOString() } } } }
  })

/** Hands a sitting in. False when it was handed in before, so its answers are logged once. */
export function submitSitting(exam: string, sitting: 'a' | 'b', end: string, score: number): boolean {
  let handed = false
  update((p) => {
    const s = sittings(p, exam)
    if (!s[sitting] || s[sitting].end) return p
    handed = true
    return { ...p, tools: { ...p.tools, [`exam:${exam}`]: { ...s, [sitting]: { ...s[sitting], end, score } } } }
  })
  return handed
}

/**
 * An idea that was practised right after its explanation starts its review again tomorrow: one of its questions goes
 * to the first box, and the others that are due wait for tomorrow too, so it is not asked again today.
 */
function backTomorrow(old: CourseProgress['srs'], ids: string[], show: string) {
  const srs = { ...old }
  const mine = ids.filter((id) => srs[id]).sort((a, b) => srs[a].due.localeCompare(srs[b].due))
  const back = mine[0] ?? show
  for (const id of mine) if (srs[id].due <= today()) srs[id] = { ...srs[id], due: today(1), n: (srs[id].n ?? 0) + 1 }
  srs[back] = { ...schedule(0), n: (old[back]?.n ?? 0) + 1 }
  return srs
}

/** A mistake in free practice: the idea returns to the daily review tomorrow. A right answer there changes nothing. */
export const missedInFree = (ids: string[], show: string) => update((p) => ({ ...p, srs: backTomorrow(p.srs, ids, show) }))

/** One idea of a reinforcement lesson was practised: `ids` are the course's questions on it, `show` one that was asked. */
export function reinforceSkill(unit: string, label: string, ids: string[], show: string, r: { ok: boolean; quiz: number; feedback: string[] }) {
  update((p) => {
    const saved = recordsOf(p.tools, unit)
    const rec = nextRecord(saved[label], { ...r, at: new Date().toISOString() })
    return { ...p, srs: backTomorrow(p.srs, ids, show), tools: { ...p.tools, [reinforceKey(unit)]: { ...saved, [label]: rec } } }
  })
}

/** The learner took an idea off the list. It comes back only with new evidence. */
export function skipSkill(unit: string, label: string, r: { quiz: number; feedback: string[] }) {
  update((p) => {
    const saved = recordsOf(p.tools, unit)
    const rec = nextRecord(saved[label], { ...r, ok: false, off: true, at: new Date().toISOString() })
    return { ...p, tools: { ...p.tools, [reinforceKey(unit)]: { ...saved, [label]: rec } } }
  })
}

/**
 * An idea practised right after an exam starts its review cycle again: it is due tomorrow in the first box, also when
 * the answer was right. `ids` are the questions of the idea and `show` is the one practised. Of the idea's items in
 * review the one due soonest goes back; the others keep their box, but one waiting for today moves to tomorrow, so
 * an answer given minutes after the practice does not count as remembering. An idea with no item yet joins with `show`.
 * The count goes up, so the sync does not bring back the old date from another device.
 */
export function practiseIdea(exam: string, sitting: 'a' | 'b', idea: string, ids: string[], show: string) {
  update((p) => {
    const key = `examPractice:${exam}`
    const saved = (p.tools[key] ?? {}) as Record<string, string[]>
    if (saved[sitting]?.includes(idea)) return p
    return { ...p, srs: backTomorrow(p.srs, ids, show), tools: { ...p.tools, [key]: { ...saved, [sitting]: [...(saved[sitting] ?? []), idea] } } }
  })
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

/**
 * Tools: the newer device's state, with two exceptions. An exam keeps the sittings of both, and of one sitting the copy
 * handed in first. The ideas practised after an exam are joined, so an idea practised on either device is not offered again.
 */
function mergeTools(older: Record<string, unknown>, newer: Record<string, unknown>) {
  const out = { ...older, ...newer }
  for (const k of Object.keys(out)) {
    if (k.startsWith('reinforce:') && older[k] && newer[k]) out[k] = mergeRecords(older[k], newer[k])
    if (k.startsWith('examPractice:') && older[k] && newer[k]) {
      const [a, b] = [older[k] as Record<string, unknown>, newer[k] as Record<string, unknown>]
      const list = (v: unknown) => (Array.isArray(v) ? v : [])
      out[k] = Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((id) => [id, [...new Set([...list(a[id]), ...list(b[id])])]]))
    }
    if (!k.startsWith('exam:') || !older[k] || !newer[k]) continue
    const [a, b] = [older[k] as SavedSittings, newer[k] as SavedSittings]
    const both = { ...a, ...b }
    for (const id of Object.keys(both)) {
      if (!a[id] || !b[id]) continue
      const key = (s: SavedSittings[string]) => s.end ?? '9999'
      both[id] = key(a[id]) < key(b[id]) || (key(a[id]) === key(b[id]) && a[id].start < b[id].start) ? a[id] : b[id]
    }
    out[k] = both
  }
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
    tools: mergeTools(older.tools, newer.tools),
    touched: newer.touched ?? '',
    resetAt,
  }
}

/**
 * The learning progress to keep online: all courses, without this device's settings. Null (nothing is sent)
 * while this device does not know for sure what it holds: the saved progress could not be read, could not
 * be copied, or a restore is unfinished. The progress online is then left as it is.
 */
export function syncPayload() {
  // What is sent is what is saved now, also if another tab saved it a moment ago.
  if (refresh()) listeners.forEach((l) => l())
  return writesBlocked() || restoreHeld() ? null : { schemaVersion: 2 as const, courses: stored.courses }
}

/**
 * Merges progress saved online into this device's progress. Returns true when this device's
 * copy changed, so the caller knows the screens were refreshed.
 */
export function mergeRemote(remote: unknown): boolean {
  if (!isKnownProgressFile(remote)) return false
  // During a restore the sync waits: syncPayload holds the upload, and nothing is merged.
  if (restoreHeld()) return false
  refresh()
  const courses = remote.courses as Record<string, Partial<CourseProgress>>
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
