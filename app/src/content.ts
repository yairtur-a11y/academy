import raw from './content/course.json'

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

export const course = raw as unknown as Course
export const lessons = course.lessons
export const units = course.units
export const glossary = course.glossary

export const LEVEL_LABEL = { 1: 'בסיסי', 2: 'בינוני', 3: 'מאתגר' } as const

export const getTerm =(term: string) => glossary.find((g) => g.term === term)

/** Key points: the written summary when there is one, otherwise the principles from the questions. */
export function lessonSummary(l: Lesson): string[] {
  if (l.summary.length) return l.summary
  return [...new Set(l.questions.map((q) => q.principle).filter(Boolean))]
}

const questionIndex = new Map(lessons.flatMap((l) => l.questions.map((q) => [q.id, { lesson: l, question: q }] as const)))
export const findQuestion = (qid: string) => questionIndex.get(qid)

const byId = new Map(lessons.map((l) => [l.id, l]))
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
