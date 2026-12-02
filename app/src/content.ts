import catalogRaw from './content/catalog.json'
import { openCourseProgress, type CourseProgress } from './progress'

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; depth: number; text: string }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'ol' | 'ul'; items: string[] }
  | { t: 'table'; head: string[]; rows: string[][]; align: (string | null)[] }
  | { t: 'details'; summary: string; blocks: Block[] }

export type Option = { id: string; label: string; text: string }

export type TableCell = { text: string; blank: boolean; v?: 'T' | 'F' }

export type Question = {
  id: string
  /** 'choice': pick one option. 'truthTable': fill the blank cells with true/false. */
  type: 'choice' | 'truthTable'
  prompt: Block[]
  options: Option[]
  /** For a choice question the option id; for a truth table the blank cells' values in order, e.g. "TFTT". */
  answerId: string
  feedback: Record<string, string>
  principle: string
  table?: { head: string[]; rows: TableCell[][] }
  /** Text shown after the table. */
  after?: Block[]
}

/** True once a quiz answer is complete: an option, or a truth table with no empty cells. */
export const isAnswered = (q: Question, choice: string | undefined) =>
  !!choice && (q.type !== 'truthTable' || !choice.includes('-'))

export type Lesson = {
  id: string
  unitId: string
  number: number
  title: string
  minutes: number
  /** 1 = בסיסי, 2 = בינוני, 3 = מאתגר */
  level: 1 | 2 | 3
  objective: string
  mode: 'practice' | 'check'
  opening: Block[]
  recall: { prompt: Block[]; answer: Block[] } | null
  explain: { heading: string; blocks: Block[] }[]
  example: { subtitle: string; blocks: Block[]; enrichment: { summary: string; blocks: Block[] } | null } | null
  caseText: Block[]
  practiceIntro: Block[]
  questions: Question[]
  transfer: { prompt: Block[]; solution: Block[]; criteria: string[] }
  summary: string[]
  enrichments: { title: string; blocks: Block[] }[]
}

export type GlossaryEntry = { term: string; en: string; lesson: number; lessonId: string; blocks: Block[] }

export type Unit = {
  id: string
  number: number
  title: string
  finalTask: string
  /** Optional note shown under the unit in the syllabus. */
  note: string
  lessonIds: string[]
}

type Course = { schemaVersion: number; units: Unit[]; lessons: Lesson[]; glossary: GlossaryEntry[] }

export const APP_NAME = 'האקדמיה של יאיר'

// ---------- courses ----------
// catalog.json lists every course; each course's content is its own chunk, loaded when opened.

export type CourseMeta = {
  id: string
  title: string
  short: string
  kind: string
  description: string
  status: 'published' | 'draft'
  lessons: number
  units: number
  /** Every lesson in order, without its content. */
  index: LessonInfo[]
}

export type LessonInfo = Pick<Lesson, 'id' | 'number' | 'title' | 'minutes' | 'level' | 'mode'>

/** Where to pick a course up: the lesson in progress, otherwise the first one not done. Null when all are done. */
export function continuePoint(
  index: LessonInfo[],
  p: Pick<CourseProgress, 'active' | 'completed'>,
): { lesson: LessonInfo; step: number; inProgress: boolean } | null {
  const active = p.active && index.find((l) => l.id === p.active!.lessonId)
  if (active && !p.completed.includes(active.id)) return { lesson: active, step: p.active!.step, inProgress: true }
  const next = index.find((l) => !p.completed.includes(l.id))
  return next ? { lesson: next, step: 0, inProgress: false } : null
}

/** Draft courses show only in development. */
export const catalog = (catalogRaw as CourseMeta[]).filter((c) => c.status === 'published' || import.meta.env.DEV)
export const findCourse = (id: string | undefined) => catalog.find((c) => c.id === id)

const loaders = import.meta.glob<{ default: unknown }>('./content/courses/*.json')
const loaderFor = (id: string) => loaders[`./content/courses/${id}.json`]

// The open course. These are live bindings: importers see the new values after loadCourse.
export let courseMeta: CourseMeta = catalog[0]
export let lessons: Lesson[] = []
export let units: Unit[] = []
export let glossary: GlossaryEntry[] = []
let loadedId: string | null = null
let questionIndex = new Map<string, { lesson: Lesson; question: Question }>()
let byId = new Map<string, Lesson>()

export const loadedCourseId = () => loadedId

/** Opens a course: loads its content and points progress at it. */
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
  questionIndex = new Map(lessons.flatMap((l) => l.questions.map((q) => [q.id, { lesson: l, question: q }] as const)))
  byId = new Map(lessons.map((l) => [l.id, l]))
  loadedId = id
  openCourseProgress(id)
}

export const LEVEL_LABEL = { 1: 'בסיסי', 2: 'בינוני', 3: 'מאתגר' } as const

export const getTerm = (term: string) => glossary.find((g) => g.term === term)

/** Key points: the written summary when there is one, otherwise the principles from the questions. */
export function lessonSummary(l: Lesson): string[] {
  if (l.summary.length) return l.summary
  return [...new Set(l.questions.map((q) => q.principle).filter(Boolean))]
}

export const findQuestion = (qid: string) => questionIndex.get(qid)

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
  s.push('transfer')
  return s
}
