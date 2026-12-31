// Which lesson the learner goes on with. Kept without the course content, so the tests can run it.

type Place = { active: { lessonId: string; step: number } | null; completed: string[] }

/** The first lesson not done, in the order of the course. */
const firstOpen = <L extends { id: string }>(index: L[], p: Place) => index.find((l) => !p.completed.includes(l.id))

/**
 * Opening a lesson only to look: a lesson that was already done, or the first screen of one further on. It does not
 * change the lesson the learner is in, nor the place in it. Going on to its second screen starts it.
 */
export const isLook = (index: { id: string }[], p: Place, lessonId: string, step: number): boolean =>
  p.active?.lessonId !== lessonId && firstOpen(index, p)?.id !== lessonId && (step === 0 || p.completed.includes(lessonId))

/** Where to pick a course up: the lesson in progress, otherwise the first one not done. Null when all are done. */
export function continuePoint<L extends { id: string }>(index: L[], p: Place): { lesson: L; step: number; inProgress: boolean } | null {
  const active = p.active && index.find((l) => l.id === p.active!.lessonId)
  const next = firstOpen(index, p)
  // A lesson further on that was saved at its first screen was only looked at (saved before isLook).
  if (active && !p.completed.includes(active.id) && (p.active!.step > 0 || active === next)) return { lesson: active, step: p.active!.step, inProgress: true }
  return next ? { lesson: next, step: 0, inProgress: false } : null
}
