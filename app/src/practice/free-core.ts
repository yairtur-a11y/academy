// Free practice (the owner, 26.12.2026): the learner chooses what to practise and when, and gets questions at random.
// It stands beside the spaced review, which chooses by date. Pure rules, no React and no storage (tests/free.test.ts).
//
// What a round may ask: only what was already learned (hasMet), so every lesson that is completed adds its questions. A
// later lesson stays closed (the owner, 26.12.2026): without its explanation an answer is a guess, and it uses up the
// lesson's own questions. A quiz that was not handed in stays closed too.
import { basicIn, contextRevealsAnswer, hasMet, isShared, type LastSeen, type Located, type ReviewState } from './review-select.ts'

export const ROUND_SIZES = [5, 10, 20] as const

export type FreeState = ReviewState & { srs: Record<string, unknown> }

/** `scope`: a unit's id, a lesson's id, or '' for the whole course. `advanced`: only the advanced questions. */
export function freePool(all: Iterable<Located>, s: FreeState, scope: string, advanced = false): Located[] {
  return [...all].filter(
    (x) =>
      (!scope || x.lesson.id === scope || x.lesson.unitId === scope) &&
      (!advanced || !!x.question.advanced) &&
      hasMet(x, s) &&
      !contextRevealsAnswer(x),
  )
}

/** Never shown to the learner, as far as this device and the saved progress know. */
export const isNewTo = (x: Located, s: FreeState, seen: LastSeen) =>
  !seen(x.question.id) &&
  !s.srs[x.question.id] &&
  isShared(x)

/**
 * What a mistake brings back to the daily review: the course's questions on the idea, and the one to show when none of
 * them is in the review yet. A bank question is never a review item itself, so a question of its lesson stands for it.
 */
export function toReview(x: Located, course: Iterable<Located>): { ids: string[]; show: string } {
  const { skill, id } = x.question
  const same = skill ? [...course].filter((y) => y.question.skill === skill) : []
  const near = same.filter((y) => y.lesson.id === x.lesson.id)
  const stand = x.bank ? (near.find(isShared) ?? near[0]) : x
  return { ids: same.length ? same.map((y) => y.question.id) : [id], show: stand?.question.id ?? id }
}

/**
 * The questions of a round: the new ones first, then by the day last seen, the oldest first. Among equals the choice is
 * random. About a third are basic (basicIn), and a level that runs out is filled from the other.
 * The order on screen is mixed again, so the new questions do not all come at the start.
 */
export function freeRound(pool: Located[], s: FreeState, seen: LastSeen, size: number, random: () => number = Math.random): string[] {
  const day = (x: Located) => (isNewTo(x, s, seen) ? '' : seen(x.question.id).slice(0, 10) || '0')
  const sorted = shuffle(pool, random)
    .map((x) => ({ id: x.question.id, day: day(x), advanced: !!x.question.advanced }))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
  const hard = sorted.filter((x) => x.advanced)
  const basic = sorted.filter((x) => !x.advanced).slice(0, Math.max(basicIn(size), size - hard.length))
  return shuffle([...basic, ...hard.slice(0, size - basic.length)], random).map((x) => x.id)
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
