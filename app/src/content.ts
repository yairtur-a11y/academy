import type { Timeline } from './screens/timeline-core.ts'
import catalogRaw from './content/catalog.json'
import type { InterludePlan } from './memory/interlude-core.ts'
import type { Exam } from './practice/exam-core.ts'
import type { Sequence } from './memory/socratic-core.ts'
import type { Reinforce } from './practice/reinforce-core.ts'
import { openCourseProgress } from './storage/progress'

type Threshold = { name: string; at: number; pct: number }

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; depth: number; text: string }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'clause'; text: string }
  | { t: 'ol' | 'ul'; items: string[] }
  | { t: 'table'; head: string[]; rows: string[][]; align: (string | null)[] }
  | { t: 'details'; summary: string; blocks: Block[] }
  /** "**לזכור** · …": what to take from a chapter, with its summary table. `filled`: the rows filled so far, in a table that grows from chapter to chapter. */
  | { t: 'keep'; text: string; table?: Extract<Block, { t: 'table' }>; filled?: number }
  /** A quick choice in "נסה עכשיו". */
  | { t: 'pick'; options: string[]; answer: number }
  /** pictures in the explanation (lesson/Pictures.tsx). In a path, null is "go on to the next question" */
  | { t: 'states'; on: string; off: string; rows: { marks: boolean[]; text: string; note: string }[] }
  | { t: 'links'; rows: { text: string; from: string[]; to: string[]; links: [number, number][]; note: string }[] }
  | { t: 'path'; steps: { ask: string; yes: string | null; no: string | null }[] }
  /** `best`: whether my number, and theirs, is the best one against what the other side chose */
  | { t: 'payoff'; names: string[]; mark: 'me' | 'them' | 'both' | 'stable'; mine: string[]; theirs: string[]; rows: { pay: number[]; best: boolean[] }[][] }
  /** decisions from the last to the first */
  | { t: 'turns'; steps: { who: string; ask: string; options: { text: string; pay: number; note: string; best: boolean }[] }[] }
  /** The least one side takes (`from`) and the most the other gives (`to`), with the place of each on the line in percent. */
  | { t: 'range'; rows: { text: string; note: string; from: Threshold; to: Threshold; says: string }[] }
  /** From one number to another. `at` and `width` are the place of each bar in percent, and `zero` the place of zero. */
  | { t: 'bridge'; zero: number; rows: { kind: 'start' | 'minus' | 'plus' | 'total'; text: string; n: number; at: number; width: number }[] }
  | { t: 'parts'; total: string; rows: { text: string; sum: number; parts: { name: string; n: number; colour: number; width: number }[] }[] }
  /** `size`: how tall a bar is, in percent of the tallest */
  | { t: 'timing'; periods: string[]; rows: { text: string; sum: number; cells: { n: number; size: number }[] }[] }
  /** Periods on one line of time. `line`: the place of the end that decides, in percent */
  | { t: 'deadlines'; unit: string; rows: { text: string; from: number; to: number; at: number; width: number; decides: boolean }[]; line: number | null; says: string }
  /** `fresh`: a line that was not in the drawing before it */
  | { t: 'structure'; marked: boolean; rows: { text: string; note: string; levels: { name: string; lines: string[] }[][]; edges: { from: string; to: string; kind: 'holds' | 'owes'; label: string; says: string; fresh: boolean }[] }[] }
  | { t: 'curve'; x: string; y: string; left: number; right: number; top: number; rows: { name: string; points: number[][] }[]; ticks: number[]; says: string[] }
  | { t: 'wording'; rows: { text: string; english: boolean; pieces: { text: string; differs: boolean }[]; note: string }[] }
  | { t: 'tool'; kind: ToolKind; id: string; data: unknown }

export type ToolKind = 'evidence' | 'roles' | 'fix' | 'order' | 'compare' | 'case' | 'simulate' | 'read' | 'effect' | 'game' | 'argument'

export type Option = { id: string; label: string; text: string }

/** A table cell. Blank cells hold the right value: 'T'/'F' in a truth table, the text to type in a fill table. */
/** `choices`: a blank answered by tapping one of these options instead of typing (the right one is `v`). */
export type TableCell = { text: string; blank: boolean; v?: string; choices?: string[] }

export { acceptedValues, normalizeCell } from './lesson/table-core.ts'
export { continuePoint, isLook } from './lesson/continue-core.ts'

export type Question = {
  id: string
  /** 'choice': pick one option. 'truthTable': set blank cells to true/false. 'fillTable': type values into blank cells. */
  type: 'choice' | 'truthTable' | 'fillTable'
  /** Skill tag ("**מיומנות** · …"): questions with the same skill stand in for each other in review. */
  skill?: string
  /** A harder question ("**רמה** · מתקדמת"). Without it the question is a basic one. */
  advanced?: true
  prompt: Block[]
  options: Option[]
  /** Choice: the option id. Truth table: the blanks in order, e.g. "TFTT". Fill table: normalized values joined by "|". */
  answerId: string
  feedback: Record<string, string>
  principle: string
  table?: { head: string[]; rows: TableCell[][] }
  /** Text shown after the table. */
  after?: Block[]
}

/** True once a quiz answer is complete: an option, or a table with no empty cells. */
export const isAnswered = (q: Question, choice: string | undefined) => {
  if (!choice) return false
  if (q.type === 'truthTable') return !choice.includes('-')
  if (q.type === 'fillTable') return choice.split('|').every((v) => v !== '')
  return true
}

export type Lesson = {
  id: string
  unitId: string
  number: number
  title: string
  /** Optional English subtitle, shown only inside the lesson (under the Hebrew name). Empty when there is none. */
  subtitle?: string
  minutes: number
  /** 1 = בסיסי, 2 = בינוני, 3 = מאתגר */
  level: 1 | 2 | 3
  objective: string
  /** Optional items that follow the objective sentence, one per line. */
  objectiveList?: string[]
  mode: 'practice' | 'check'
  opening: Block[]
  recall: { prompt: Block[]; answer: Block[] } | null
  explain: { heading: string; blocks: Block[] }[]
  example: { subtitle: string; blocks: Block[]; enrichment: { summary: string; blocks: Block[] } | null } | null
  caseText: Block[]
  /** Quiz: how to go on by the result ("**המלצה להתקדמות** · …" after the last question's feedback). */
  advice?: Block[]
  practiceIntro: Block[]
  questions: Question[]
  transfer?: { prompt: Block[]; solution: Block[]; criteria: string[] } | null
  summary: string[]
  enrichments: { title: string; blocks: Block[] }[]
  /** Book mode: the explanation's "###" sections grouped into cards, when the course sets it by hand (book-cards.md). */
  /** Glossary terms that mean something else in this lesson ("**לא מונח** · …"), so they are not linked. */
  notTerms?: string[]
  /** The names of the chapters of the explanation, one for each of bookCards ("**פרק** · …"). */
  chapters?: string[]
  bookCards?: { s: number; from: number; to: number }[][]
  /** Prompt for the summary written from memory; empty means the default prompt. */
  summaryPrompt: string
  /** Parallel questions used only in spaced review. */
  reviewQuestions: Question[]
}

export type GlossaryEntry = {
  term: string
  en: string
  lesson: number
  lessonId: string
  blocks: Block[]
  /** Other lessons the term appears in. */
  appearsIn: string[]
}

export type Unit = {
  id: string
  number: number
  title: string
  finalTask: string
  /** Optional note shown under the unit in the syllabus. */
  note: string
  lessonIds: string[]
}

type Course = {
  schemaVersion: number
  units: Unit[]
  lessons: Lesson[]
  glossary: GlossaryEntry[]
  interludes?: InterludePlan
  /** Package י: every plan of the course, when it has more than one (the first is also `interludes`). */
  interludePlans?: InterludePlan[]
  socratic?: Sequence[]
  timeline?: Timeline
  exams?: Exam[]
  reinforce?: Reinforce[]
}
const plansIn = (c: Course): InterludePlan[] => c.interludePlans ?? (c.interludes ? [c.interludes] : [])

export const APP_NAME = 'האקדמיה של יאיר'

// ---------- courses ----------
// catalog.json lists every course; each course's content is its own chunk, loaded when opened.

export type CourseMeta = {
  id: string
  title: string
  short: string
  kind: string
  description: string
  status: 'published' | 'draft' | 'archived'
  /** The language the course teaches, when not Hebrew ('en'): the owl speaks it. From course.md, "שפת הלימוד". */
  language: 'he' | 'en'
  /** The cover colour on the academy home, like #2f5d50. White text sits on it. */
  lessons: number
  units: number
  /** Every lesson in order, without its content; q, r and s count its questions, review questions and sections. */
  index: (LessonInfo & { q: number; r: number; s: number })[]
  /** The glossary's terms, by name: a term saved for review is counted without loading the course. */
  terms: string[]
  exams: Pick<Exam, 'id' | 'title' | 'from' | 'to' | 'minutes'>[]
}

export type LessonInfo = Pick<Lesson, 'id' | 'number' | 'title' | 'minutes' | 'level' | 'mode'>

/** Draft and archived courses show only in development. Archived progress stays in storage. */
export const catalog = (catalogRaw as CourseMeta[]).filter((c) => c.status === 'published' || import.meta.env.DEV)
export const findCourse = (id: string | undefined) => catalog.find((c) => c.id === id)

const loaders = import.meta.glob<{ default: unknown }>('./content/courses/*.json')
const loaderFor = (id: string) => loaders[`./content/courses/${id}.json`]

// The question bank of each course that has one: {lesson id: questions}. Loaded when the daily or the free practice opens.
const bankLoaders = import.meta.glob<{ default: Record<string, Question[]> }>('./content/bank/*.json')

// The open course. These are live bindings: importers see the new values after loadCourse.
export let courseMeta: CourseMeta = catalog[0]
export let lessons: Lesson[] = []
export let units: Unit[] = []
export let glossary: GlossaryEntry[] = []
/** Null in a course without timeline.md: the screen and its tile don't show. */
export let timeline: Timeline | null = null
/** Empty in a course without exams/. */
export let exams: Exam[] = []
/** What the reinforcement lesson of each unit shows; empty when the course has none yet. */
export let reinforce: Reinforce[] = []
let loadedId: string | null = null
/** Interludes of every course opened so far (package ד, interludes.md): the open course's, and those met before. */
const plans = new Map<string, InterludePlan[]>()
/** Every interlude plan of a course (package י: one per target), in the order of interludes.md. */
export const interludePlans = (course: string | null): InterludePlan[] => (course ? (plans.get(course) ?? []) : [])
/** Socratic sequences (package ו, socratic.md) of every course opened so far, by course. */
const sequences = new Map<string, Sequence[]>()
export const socraticOf = (course: string | null): Sequence[] => (course ? (sequences.get(course) ?? []) : [])
// Answers to a mapped question or interlude are saved with its verified target; anything else with none.
let questionIndex = new Map<string, { lesson: Lesson; question: Question }>()
let bankIndex: Map<string, { lesson: Lesson; question: Question; bank: true }> | null = null
let byId = new Map<string, Lesson>()
let sectionIndex = new Map<string, { lesson: Lesson; section: Lesson['explain'][number] }>()

export const loadedCourseId = () => loadedId

/** Opens a course: loads its content and points progress at it. */
/** A course's interlude plans without opening the course (package ה: importing a personal pack from the settings). */
export async function interludePlansOf(id: string): Promise<InterludePlan[]> {
  if (plans.has(id)) return plans.get(id)!
  const load = findCourse(id) ? loaderFor(id) : undefined
  if (!load) return []
  const c = (await load()).default as Course
  const all = plansIn(c)
  if (all.length) plans.set(id, all)
  return all
}
/** The plan of a course for one target (a pack names its target), or the first plan when none is named. */
export async function interludePlanOf(id: string, target?: string): Promise<InterludePlan | null> {
  const all = await interludePlansOf(id)
  return (target ? all.find((p) => p.target.id === target) : all[0]) ?? null
}

export async function loadCourse(id: string) {
  if (loadedId === id) return
  const meta = findCourse(id)
  const load = loaderFor(id)
  if (!meta || !load) throw new Error(`unknown course ${id}`)
  const c = (await load()).default as Course
  courseMeta = meta
  lessons = c.lessons
  units = c.units
  glossary = c.glossary
  timeline = c.timeline ?? null
  exams = c.exams ?? []
  reinforce = c.reinforce ?? []
  const all = plansIn(c)
  if (all.length) plans.set(id, all)
  else plans.delete(id)
  if (c.socratic) sequences.set(id, c.socratic)
  else sequences.delete(id)
  questionIndex = new Map(
    lessons.flatMap((l) => [...l.questions, ...l.reviewQuestions].map((q) => [q.id, { lesson: l, question: q }] as const)),
  )
  sectionIndex = new Map(
    lessons.flatMap((l) => l.explain.map((s, i) => [`${l.id}:${i}`, { lesson: l, section: s }] as const)),
  )
  byId = new Map(lessons.map((l) => [l.id, l]))
  bankIndex = null
  loadedId = id
  openCourseProgress(id)
}

export const getTerm = (term: string) => glossary.find((g) => g.term === term)

/** Key points: the written summary when there is one, otherwise the principles from the questions. */
export function lessonSummary(l: Lesson): string[] {
  if (l.summary.length) return l.summary
  return [...new Set(l.questions.map((q) => q.principle).filter(Boolean))]
}

export const findQuestion = (qid: string) => questionIndex.get(qid)

/** Every question of the open course, with its lesson. Review picks parallel questions from these (review-select.ts). */
export const courseQuestions = () => questionIndex.values()

/**
 * The bank questions of the open course, for the daily and the free practice (usePool). They stay out of courseQuestions,
 * so the exams and the reinforcement lessons never ask them.
 */
export async function loadBank() {
  const id = loadedId
  if (!bankIndex) {
    const own = lessons
    const bank = (await bankLoaders[`./content/bank/${id}.json`]?.())?.default ?? {}
    // Another course was opened in the meantime.
    if (id !== loadedId) return []
    bankIndex = new Map(own.flatMap((lesson) => (bank[lesson.id] ?? []).map((question) => [question.id, { lesson, question, bank: true as const }] as const)))
  }
  return [...bankIndex.values()]
}
export const findBankQuestion = (qid: string) => bankIndex?.get(qid)

/** An explanation section saved for review: key "<lessonId>:<index>". */
export const findSection = (key: string) => sectionIndex.get(key)

export const getLesson = (id: string) => byId.get(id)
export const getUnit = (id: string) => units.find((u) => u.id === id)

export function nextLessonId(id: string): string | null {
  const i = lessons.findIndex((l) => l.id === id)
  return i >= 0 && i + 1 < lessons.length ? lessons[i + 1].id : null
}

export const isLastInUnit = (l: Lesson) => {
  const u = getUnit(l.unitId)
  return !!u && u.lessonIds[u.lessonIds.length - 1] === l.id
}

/** The steps a lesson is shown in. Optional parts are skipped when the lesson has none. */
export type StepKind = 'opening' | 'explain' | 'example' | 'case' | 'practice' | 'transfer'

export const STEP_LABEL: Record<StepKind, string> = {
  opening: 'פתיחה',
  explain: 'הסבר',
  example: 'דוגמה',
  case: 'המקרה',
  practice: 'תרגול',
  transfer: 'יישום',
}

/**
 * The screens a lesson is paged through. Each question gets its own screen;
 * a quiz adds a submit screen after its last question.
 */
export type Screen =
  | { kind: Exclude<StepKind, 'practice'> }
  | { kind: 'practice'; q: number }
  | { kind: 'submit' }

export function lessonScreens(l: Lesson): Screen[] {
  return lessonSteps(l).flatMap((kind): Screen[] => {
    if (kind !== 'practice') return [{ kind }]
    const qs = l.questions.map((_, q): Screen => ({ kind: 'practice', q }))
    return l.mode === 'check' ? [...qs, { kind: 'submit' }] : qs
  })
}

/** The stepper chip a screen belongs to. */
export const screenStep = (s: Screen): StepKind => (s.kind === 'submit' ? 'practice' : s.kind)

export function lessonSteps(l: Lesson): StepKind[] {
  const s: StepKind[] = []
  if (l.opening.length || l.recall) s.push('opening')
  if (l.explain.length) s.push('explain')
  if (l.example) s.push('example')
  if (l.caseText.length) s.push('case')
  if (l.questions.length) s.push('practice')
  if (l.transfer) s.push('transfer')
  return s
}
