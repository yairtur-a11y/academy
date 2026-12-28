// The short practice after an exam: which ideas to practise, and which question to show for each. Pure rules, no React
// and no storage, so app/tests/exam-practice.test.ts runs them on synthetic answers.
//
// It is not the spaced review: a right answer a moment after reading the explanation shows nothing about memory. So a
// practised idea goes back to the first box and is due tomorrow (practiseIdea in progress.ts), nothing is written to the
// learning memory, and the log has a kind of its own ('exam-practice').
import type { ExamPart, ExamQuestion } from './exam-core.ts'
import { byLeastSeen, byLevel, contextRevealsAnswer, hasMet, isReviewOnly, type LastSeen, type Located, type ReviewState } from './review-select.ts'

export const ROUND = 3

/** What happened to one scored answer: right, wrong, or left empty. */
export type Outcome = 'right' | 'wrong' | 'empty'
export type WeakIdea = { idea: string; wrong: number; empty: number }

/**
 * The ideas behind the answers that were not right: wrong answers first, the most mistakes first, and an answer left
 * empty only after them, since it may say that the time ran out and not that the idea is unclear. A written answer
 * (null) is left out: a choice question does not practise writing, and the results already name its lesson.
 */
export function weakIdeas(parts: ExamPart[], outcomes: (q: ExamQuestion) => Outcome[] | null): WeakIdea[] {
  const found = new Map<string, WeakIdea>()
  for (const q of parts.flatMap((x) => x.questions))
    outcomes(q)?.forEach((o, i) => {
      const idea = q.ideas[q.ideas.length > 1 ? i : 0]
      if (o === 'right' || !idea) return
      const w = found.get(idea) ?? { idea, wrong: 0, empty: 0 }
      found.set(idea, { ...w, [o]: w[o] + 1 })
    })
  // The sort is stable: ideas with the same numbers stay in the order of the exam.
  return [...found.values()].sort((a, b) => b.wrong - a.wrong || b.empty - a.empty)
}

export type RoundItem = { idea: string; show: string; wrong: boolean }

/**
 * One round: up to three ideas that were not practised yet, each with one question. As in review, the question is one
 * the learner may already meet, and the one not seen for the longest, so a question written for review comes first.
 * An idea with no such question is passed over: the lesson in the results is what helps there.
 */
export function practiceRound(weak: WeakIdea[], practised: string[], all: Iterable<Located>, s: ReviewState, seen: LastSeen): RoundItem[] {
  const pool = [...all]
  const out: RoundItem[] = []
  for (const w of weak) {
    if (out.length === ROUND) break
    if (practised.includes(w.idea)) continue
    const open = pool.filter((x) => x.question.skill === w.idea && hasMet(x, s) && !contextRevealsAnswer(x))
    const reviewOnly = new Set(open.filter(isReviewOnly).map((x) => x.question.id))
    const ids = open.map((x) => x.question.id)
    // The idea was just missed, so a basic question comes before an advanced one.
    const advanced = new Set(open.filter((x) => x.question.advanced).map((x) => x.question.id))
    const [show] = byLevel(byLeastSeen(ids, seen, (id) => reviewOnly.has(id)), 0, (id) => advanced.has(id), seen)
    if (show) out.push({ idea: w.idea, show, wrong: w.wrong > 0 })
  }
  return out
}

/** The ideas practised after each sitting are kept in `tools` under this key, apart from the sittings themselves. */
export const practiceKey = (exam: string) => `examPractice:${exam}`
export function practisedIdeas(tools: Record<string, unknown>, exam: string, sitting: string): string[] {
  const list = (tools[practiceKey(exam)] as Record<string, unknown> | undefined)?.[sitting]
  return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []
}
