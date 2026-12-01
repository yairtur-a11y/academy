import raw from './content/course.json'

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; depth: number; text: string }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'ol' | 'ul'; items: string[] }
  | { t: 'table'; head: string[]; rows: string[][]; align: (string | null)[] }
  | { t: 'details'; summary: string; blocks: Block[] }

export type Option = { id: string; label: string; text: string }

export type Question = {
  id: string
  prompt: Block[]
  options: Option[]
  answerId: string
  feedback: Record<string, string>
  principle: string
}

export type Lesson = {
  id: string
  unitId: string
  number: number
  title: string
  minutes: number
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
}

export type Unit = {
  id: string
  number: number
  title: string
  finalTask: string
  lessonIds: string[]
}

type Course = { schemaVersion: number; units: Unit[]; lessons: Lesson[] }

export const course = raw as unknown as Course
export const lessons = course.lessons
export const units = course.units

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
