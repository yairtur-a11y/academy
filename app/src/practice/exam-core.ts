// Exams (courses/<id>/exams/*.md): the time limit, the score and the lessons to go back to, with no screen and no
// storage, so they can be tested alone. Exam.tsx shows them, and progress.ts keeps the state.
import type { Block, Question } from '../content'

export type SittingId = 'a' | 'b'
export const SITTING_LABEL: Record<SittingId, string> = { a: 'מועד א׳', b: 'מועד ב׳' }
export const PASS = 80

/**
 * An exam question also names the lesson it checks: one for the whole question, or one per blank of a table.
 * `ideas` does the same for the practice label (its `skill`) each answer checks; '' when none fits. Never shown.
 */
export type ClosedQuestion = Question & { lessons: number[]; ideas: string[] }
/** A written answer. Each line of `criteria` is one thing to look for in it, and weighs the same in the score. */
export type WritingQuestion = { id: string; type: 'writing'; prompt: Block[]; solution: Block[]; criteria: string[]; lessons: number[]; ideas: string[] }
export type ExamQuestion = ClosedQuestion | WritingQuestion
export type ExamPart = { title: string; points: number; intro: Block[]; questions: ExamQuestion[] }
export type Exam = {
  id: string
  title: string
  /** The syllabus shows the exam after this unit. */
  afterUnit: number
  minutes: number
  /** The lessons it covers, first and last. */
  from: number
  to: number
  prep: Block[]
  samples: ClosedQuestion[]
  sittings: { id: SittingId; parts: ExamPart[] }[]
}

/**
 * One sitting as saved in progress.tools under examKey(id): when it began, and when it was handed in with its
 * score. The answers sit in progress.choices by question id, as in a quiz. An exam has two sittings at most,
 * so what is saved cannot grow.
 */
export type SittingState = { start: string; end?: string; score?: number }
export type ExamState = Partial<Record<SittingId, SittingState>>
export const examKey = (id: string) => `exam:${id}`

export const examState = (tools: Record<string, unknown>, id: string): ExamState => (tools[examKey(id)] as ExamState | undefined) ?? {}

/** The sitting being taken now, if any. */
export const openSitting = (s: ExamState): SittingId | null => (s.b && !s.b.end ? 'b' : s.a && !s.a.end ? 'a' : null)
/** The sitting that can be started: the second one opens after the first is handed in. Null when none is left. */
export const nextSitting = (s: ExamState): SittingId | null => (!s.a ? 'a' : s.a.end && !s.b ? 'b' : null)

/** The clock keeps running when the app is closed, as in an exam room. */
export const deadline = (start: string, minutes: number) => Date.parse(start) + minutes * 60_000
/** Seconds left. A device clock moved back never gives more than the whole time. */
export const secondsLeft = (start: string, minutes: number, now: number) =>
  Math.min(minutes * 60, Math.max(0, Math.ceil((deadline(start, minutes) - now) / 1000)))
/** True when the time ran out, and the sitting was not handed in by the learner. */
export const ranOut = (s: SittingState, minutes: number) => !!s.end && Date.parse(s.end) >= deadline(s.start, minutes)
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const hasWriting = (parts: ExamPart[]) => parts.some((x) => x.questions.some((q) => q.type === 'writing'))

/**
 * What a written answer earned, line by line. The weekly review decides (`met`: the lines it found in the answer);
 * until it comes, the lines the learner ticked count, and before that nothing is known (null). An empty answer has none.
 */
export function writingMarks(q: WritingQuestion, text: string | undefined, met?: number[], ticks?: boolean[]): { marks: boolean[] | null; final: boolean } {
  if (!text?.trim()) return { marks: q.criteria.map(() => false), final: true }
  if (met) return { marks: q.criteria.map((_, i) => met.includes(i)), final: true }
  return { marks: ticks ? q.criteria.map((_, i) => !!ticks[i]) : null, final: false }
}

export type ExamResult = {
  score: number
  /** The points the score is out of: 100, or less while a part is still unchecked. */
  max: number
  /** `right` is null while the part has an answer nobody checked yet. */
  parts: { title: string; points: number; right: number | null; total: number }[]
  /** Lessons with a mistake, the most mistakes first. */
  lessons: { number: number; missed: number }[]
}

/**
 * The score out of 100. In a part every answer weighs the same: a choice question is one answer, and a table has
 * one per blank. `marks` says which answers of a question are right, or null when it was not checked yet: then its
 * whole part is left out of the score.
 */
export function gradeExam(parts: ExamPart[], marks: (q: ExamQuestion) => boolean[] | null): ExamResult {
  const missed = new Map<number, number>()
  const graded = parts.map((part) => {
    let right = 0
    let total = 0
    if (part.questions.some((q) => !marks(q))) return { title: part.title, points: part.points, right: null, total }
    for (const q of part.questions)
      marks(q)!.forEach((ok, i) => {
        total++
        const lesson = q.lessons[q.lessons.length > 1 ? i : 0]
        if (ok) right++
        else missed.set(lesson, (missed.get(lesson) ?? 0) + 1)
      })
    return { title: part.title, points: part.points, right, total }
  })
  return {
    score: Math.round(graded.reduce((n, g) => n + (g.total ? (g.points * (g.right ?? 0)) / g.total : 0), 0)),
    max: graded.reduce((n, g) => n + (g.right === null ? 0 : g.points), 0),
    parts: graded,
    lessons: [...missed].map(([number, n]) => ({ number, missed: n })).sort((x, y) => y.missed - x.missed || x.number - y.number),
  }
}
