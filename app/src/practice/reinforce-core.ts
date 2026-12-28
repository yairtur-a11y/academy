// The reinforcement lesson after a unit: which ideas the learner should strengthen, why, and what a round changes. Pure
// rules, no React and no storage, so app/tests/reinforce.test.ts runs them on synthetic answers.
//
// What counts: a wrong answer in the unit's test, an idea that the feedback on an open answer named, and a practice
// question that was not right the first time and that nothing later made up for. Test and feedback weigh more: the
// first shows what stayed after the lessons, the second what the learner does with no options to choose from.
//
// Like the practice after an exam, a right answer a moment after the explanation is no proof of memory, so every idea
// that was practised also returns to the spaced review tomorrow (reinforceSkill in progress.ts).
import type { Block, Lesson, Question, Unit } from '../content.ts'
import { byLeastSeen, byLevel, contextRevealsAnswer, hasMet, isReviewOnly, type LastSeen, type Located, type ReviewState } from './review-select.ts'

/** `index` of a section that is the lesson's worked example, and not one of its explanation sections (scripts/reinforce.mjs). */
export const EXAMPLE = -1
/** Blocks `from` to `to` of an explanation section: all of it, or one part with a heading of its own. */
export type TeachingSection = { lesson: string; index: number; from: number; to: number; heading: string }
/** A wide idea can have many marked sections, over many units. A screen lists this many; the others are under one line. */
export const SECTIONS_SHOWN = 5

/**
 * The sections of an idea, for one learner: first those of the lesson where the mistake was, then those of this unit,
 * then the main one and the rest. So an idea that returns in a later unit is explained by what that unit taught.
 */
export function sectionsFor(plan: ReinforceSkill, unit: Pick<Unit, 'lessonIds'>, mistakes: Pick<Mistake, 'lesson'>[]): TeachingSection[] {
  const rank = (s: TeachingSection) => (s.lesson === mistakes[0]?.lesson.id ? 0 : unit.lessonIds.includes(s.lesson) ? 1 : 2)
  return [...plan.sections].sort((a, b) => rank(a) - rank(b))
}

/** A section's text without its "נסה בעצמך" parts: the round has questions of its own right after it. */
export function withoutExercises(blocks: Block[]): Block[] {
  let skip = false
  return blocks.filter((b) => {
    if (b.t === 'h') skip = b.text.startsWith('נסה בעצמך')
    return !skip
  })
}

/** `sections`: the main one first. `focus`: an optional highlight, empty for most ideas. */
export type ReinforceSkill = { label: string; sections: TeachingSection[]; focus: Block[] }
export type Reinforce = { unit: string; skills: ReinforceSkill[] }

/** Ideas in one round, and questions on each. */
export const ROUND_SKILLS = 3
export const SKILL_QUESTIONS = 2

/**
 * What is kept of an idea after a round, or after the learner took it off the list. `quiz` and `feedback` say which
 * evidence was already dealt with: a later attempt at the test, or new feedback, can bring the idea back.
 */
export type SkillRecord = { at: string; ok: boolean; rounds: number; quiz: number; feedback: string[]; off?: true }
export type SkillRecords = Record<string, SkillRecord>

/** Kept in `tools` under this key, one per unit. */
export const reinforceKey = (unit: string) => `reinforce:${unit}`
export function recordsOf(tools: Record<string, unknown>, unit: string): SkillRecords {
  const v = tools[reinforceKey(unit)]
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  return Object.fromEntries(Object.entries(v).filter(([, r]) => r && typeof r === 'object' && typeof r.at === 'string' && Array.isArray(r.feedback)))
}
/** Two devices: for every idea, what was written last. */
export function mergeRecords(a: unknown, b: unknown): SkillRecords {
  const [x, y] = [recordsOf({ [reinforceKey('u')]: a }, 'u'), recordsOf({ [reinforceKey('u')]: b }, 'u')]
  const out = { ...x }
  for (const [k, r] of Object.entries(y)) if (!out[k] || r.at >= out[k].at) out[k] = r
  return out
}

export type Learned = ReviewState & {
  choices: Record<string, string>
  quiz: Record<string, { attempts: number }>
  srs: Record<string, { box: number }>
  tools: Record<string, unknown>
}
/** Feedback on an open answer, as the review channel keeps it. */
export type OpenFeedback = { answer: string; item: string; lesson: string | null; verdict: string; received: string; skills?: string[] }

export type Mistake = { question: Question; lesson: Lesson; picked: string; from: 'quiz' | 'practice' }
export type WeakSkill = {
  label: string
  mistakes: Mistake[]
  /** Ids of the open answers whose feedback named the idea. */
  feedback: string[]
  /** Practised before, and not all of it was right. */
  again: boolean
  /** Practised today: it waits for tomorrow, when an answer says more. */
  later: boolean
}

const unitLessons = (unit: Unit, lessons: Lesson[]) => lessons.filter((l) => unit.lessonIds.includes(l.id))

/** The unit is over: its test was handed in, or, when it has none, every lesson was completed. */
export function unitOver(unit: Unit, lessons: Lesson[], s: ReviewState): boolean {
  const own = unitLessons(unit, lessons)
  const tests = own.filter((l) => l.mode === 'check')
  return tests.length ? tests.every((l) => s.submitted[l.id] === true) : own.length > 0 && own.every((l) => s.completed.includes(l.id))
}

export const attemptsIn = (unit: Unit, lessons: Lesson[], p: Pick<Learned, 'quiz'>) =>
  unitLessons(unit, lessons).reduce((n, l) => n + (l.mode === 'check' ? (p.quiz[l.id]?.attempts ?? 0) : 0), 0)

/** The feedback that counts for the unit: the newest on each question, when it named an idea. */
function namedBy(feedback: OpenFeedback[], unit: Unit): OpenFeedback[] {
  const newest = new Map<string, OpenFeedback>()
  for (const f of feedback) {
    // An exam answer has no lesson: its ideas say which unit it belongs to.
    if (f.lesson && !unit.lessonIds.includes(f.lesson)) continue
    const old = newest.get(f.item)
    if (!old || f.received > old.received) newest.set(f.item, f)
  }
  return [...newest.values()].filter((f) => f.verdict !== 'good' && f.skills?.length)
}

/** The ideas to strengthen, the most needed first. `right` marks an answer to a test question; `day` gives the local day of a time. */
export function weakSkills(
  plan: Reinforce,
  unit: Unit,
  lessons: Lesson[],
  p: Learned,
  feedback: OpenFeedback[],
  right: (q: Question, choice: string | undefined) => boolean,
  now: { today: string; day: (iso: string) => string },
): WeakSkill[] {
  if (!unitOver(unit, lessons, p)) return []
  const own = unitLessons(unit, lessons)
  const records = recordsOf(p.tools, unit.id)
  const attempts = attemptsIn(unit, lessons, p)
  const named = namedBy(feedback, unit)
  const found = plan.skills.map((s, order) => {
    const rec = records[s.label]
    const open = !!rec && !rec.ok && !rec.off
    const inTest: Mistake[] = []
    const inPractice: Mistake[] = []
    let rightInTest = false
    for (const lesson of own)
      for (const question of lesson.questions) {
        if (question.skill !== s.label) continue
        if (lesson.mode === 'check') {
          const picked = p.choices[question.id] ?? ''
          if (right(question, picked)) rightInTest = true
          else inTest.push({ question, lesson, picked, from: 'quiz' })
        } else {
          const picked = p.tries[question.id]?.[0]
          // A question that was reviewed since, and answered right, has left the first box.
          if (picked && picked !== question.answerId && !((p.srs[question.id]?.box ?? 0) > 0)) inPractice.push({ question, lesson, picked, from: 'practice' })
        }
      }
    const newTest = !rec || attempts > rec.quiz ? inTest : []
    const newPractice = !rec && !(rightInTest && !inTest.length) ? inPractice : []
    const newFeedback = named.filter((f) => f.skills!.includes(s.label) && !rec?.feedback.includes(f.answer)).map((f) => f.answer)
    const score = 3 * newTest.length + 3 * newFeedback.length + newPractice.length + (open ? 3 : 0)
    if (!score) return null
    return {
      order,
      score,
      skill: {
        label: s.label,
        // The mistake stays in view in a second round too: it is what the round is about.
        mistakes: open ? [...inTest, ...(rightInTest && !inTest.length ? [] : inPractice)] : [...newTest, ...newPractice],
        feedback: open ? named.filter((f) => f.skills!.includes(s.label)).map((f) => f.answer) : newFeedback,
        again: open,
        later: open && !newTest.length && !newFeedback.length && now.day(rec.at) >= now.today,
      },
    }
  })
  return found
    .filter((x) => x !== null)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((x) => x.skill)
}

/**
 * The questions of one idea in a round: other questions than the mistakes, and as in review the ones not seen for the
 * longest, so questions written for review and never shown come first. An idea with too few of them asks a mistake again.
 */
export function roundQuestions(weak: WeakSkill, all: Iterable<Located>, s: ReviewState, seen: LastSeen): string[] {
  const mistakes = new Set(weak.mistakes.map((m) => m.question.id))
  const pool = [...all].filter((x) => x.question.skill === weak.label && hasMet(x, s) && !contextRevealsAnswer(x))
  const own = new Set(pool.filter(isReviewOnly).map((x) => x.question.id))
  // byLeastSeen keeps its first item, the question that is due, for last. Nothing is due here, so an empty one holds that place.
  const least = byLeastSeen(['', ...pool.map((x) => x.question.id)], seen, (id) => own.has(id)).filter(Boolean)
  // The idea is weak, so the basic questions come before the advanced ones.
  const advanced = new Set(pool.filter((x) => x.question.advanced).map((x) => x.question.id))
  const order = byLevel(least, 0, (id) => advanced.has(id), seen)
  return [...order.filter((id) => !mistakes.has(id)), ...order.filter((id) => mistakes.has(id))].slice(0, SKILL_QUESTIONS)
}

/** One answer in the learner's log, as far as it matters here (log.ts). */
export type LoggedAnswer = { t: string; course: string; q: string; kind: string; skill?: string; answer?: string; correct: boolean }
export type StuckIdea = { course: string; skill: string; since: string; misses: LoggedAnswer[] }
/** An idea that was closed at some time: explained in person, or taken off the list by the learner. */
export type Closed = { course: string; skill: string; at: string }

/**
 * The ideas that need another explanation: practised in a reinforcement lesson, and wrong again on a later day, with no
 * right answer on a day after that. A mistake from before `closed` does not count again. The questions right after an
 * exam say nothing about memory, so they do not count. `misses`: every mistake on the idea, the last eight, oldest first.
 */
export function stuckIdeas(log: LoggedAnswer[], closed: Closed[], day: (iso: string) => string | number): StuckIdea[] {
  const groups = new Map<string, LoggedAnswer[]>()
  for (const e of log) {
    if (!e.skill || e.kind === 'exam-practice') continue
    const k = JSON.stringify([e.course, e.skill])
    groups.set(k, [...(groups.get(k) ?? []), e])
  }
  const out: { again: number; idea: StuckIdea }[] = []
  for (const all of groups.values()) {
    all.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0))
    const lesson = all.find((e) => e.kind === 'reinforce')
    if (!lesson) continue
    const { course, skill } = lesson as LoggedAnswer & { skill: string }
    const until = closed.filter((c) => c.course === course && c.skill === skill).reduce((m, c) => (c.at > m ? c.at : m), '')
    const misses = all.filter((e) => !e.correct)
    const again = misses.filter((e) => day(e.t) > day(lesson.t) && e.t > until)
    const last = again.at(-1)
    if (!last || all.some((e) => e.correct && day(e.t) > day(last.t))) continue
    out.push({ again: again.length, idea: { course, skill, since: lesson.t, misses: misses.slice(-8) } })
  }
  return out.sort((a, b) => b.again - a.again || (a.idea.misses.at(-1)!.t < b.idea.misses.at(-1)!.t ? 1 : -1)).map((x) => x.idea)
}

/** The record after a round on the idea, or after it was taken off the list. */
export function nextRecord(old: SkillRecord | undefined, r: { at: string; ok: boolean; quiz: number; feedback: string[]; off?: true }): SkillRecord {
  return {
    at: r.at,
    ok: r.ok,
    rounds: (old?.rounds ?? 0) + (r.off ? 0 : 1),
    quiz: r.quiz,
    feedback: [...new Set([...(old?.feedback ?? []), ...r.feedback])].slice(-40),
    ...(r.off ? { off: true as const } : {}),
  }
}
