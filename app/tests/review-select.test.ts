// Spaced review: which parallel questions may be shown (package א).
// Runs on the built course content (npm test builds it first).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Lesson } from '../src/content.ts'
import {
  assignShows,
  basicItems,
  byLeastSeen,
  byLevel,
  contextRevealsAnswer,
  isShared,
  reviewContext,
  reviewVersions,
  type Located,
  type ReviewState,
} from '../src/practice/review-select.ts'

const COURSES = ['english-2', 'mergers-acquisitions', 'logic'] as const

function load(id: string) {
  const c = JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8')) as {
    lessons: Lesson[]
  }
  const all: Located[] = c.lessons.flatMap((lesson) =>
    [...lesson.questions, ...lesson.reviewQuestions].map((question) => ({ lesson, question })),
  )
  const index = new Map(all.map((x) => [x.question.id, x]))
  return { lessons: c.lessons, all, find: (id: string) => index.get(id) }
}

type Course = ReturnType<typeof load>
/** Goes round the versions, so a scan reaches each of them. */
const pickVersion = (versions: string[], n: number) => (versions.length ? versions[n % versions.length] : null)
const empty = (): ReviewState => ({ completed: [], tries: {}, submitted: {} })

/** Completes the given lessons the way the app does: quizzes submitted, practice answered right. */
function doneWith(c: Course, numbers: number[]): ReviewState {
  const s = empty()
  for (const l of c.lessons.filter((l) => numbers.includes(l.number))) {
    s.completed.push(l.id)
    if (l.mode === 'check') s.submitted[l.id] = true
    else for (const q of l.questions) s.tries[q.id] = [q.answerId]
  }
  return s
}

/** The rotation before the fix: every question with the same skill, from anywhere in the course. */
function oldVersions(c: Course, key: string) {
  const q = c.find(key)!.question
  if (!q.skill) return [key]
  return [key, ...c.all.filter((x) => x.question.skill === q.skill && x.question.id !== key).map((x) => x.question.id)]
}

/** Independent statement of the rule, written apart from review-select.ts. */
function allowedByRule(x: Located, s: ReviewState) {
  const quiz = x.lesson.mode === 'check'
  if (quiz) return s.submitted[x.lesson.id] === true
  const dedicated = x.lesson.reviewQuestions.some((q) => q.id === x.question.id)
  const t = s.tries[x.question.id] ?? []
  const answered = t.length > 0 && (t[t.length - 1] === x.question.answerId || t.length >= 2)
  return s.completed.includes(x.lesson.id) || (!dedicated && answered)
}

// ---------- the four pairs named in the roadmap: fails before, passes after ----------

for (const [course, key, leak, upTo] of [
  ['english-2', 'u01-l02-q2', 'u01-l04-q4', 2],
  ['mergers-acquisitions', 'u01-l04-q3', 'u01-l07-q6', 4],
] as const) {
  test(`${course}: lesson ${upTo} review no longer shows the later quiz ${leak}`, () => {
    const c = load(course)
    const s = doneWith(
      c,
      c.lessons.filter((l) => l.number <= upTo).map((l) => l.number),
    )
    // Before: some round of the item's review showed the unsubmitted quiz question.
    const old = oldVersions(c, key)
    assert.ok(old.some((_, n) => pickVersion(old, n) === leak))
    // After: that quiz is closed in every round.
    const v = reviewVersions(key, c.find, c.all, s)
    assert.ok(!v.includes(leak))
    for (let n = 0; n < Math.max(12, v.length); n++) assert.notEqual(pickVersion(v, n), leak)
    // Once the quiz is submitted, it may take part, unless its case contains its answer.
    // (M&A 7-6: the right sum, "2 מיליון דולר", also appears in the case as a fact, so it stays out.)
    s.submitted[c.find(leak)!.lesson.id] = true
    assert.equal(reviewVersions(key, c.find, c.all, s).includes(leak), !contextRevealsAnswer(c.find(leak)!))
  })
}

// ---------- scan: every item, every round, many progress states, all courses ----------

function states(c: Course): [string, ReviewState][] {
  const nums = c.lessons.map((l) => l.number)
  const out: [string, ReviewState][] = []
  for (const cut of [2, 5, 10, Math.ceil(nums.length / 2), nums.length]) {
    const upTo = nums.filter((n) => n <= cut)
    out.push([`in order to ${cut}`, doneWith(c, upTo)])
    // Skipped lessons: every third lesson left out, while a later lesson is open.
    out.push([`skipping to ${cut}`, doneWith(c, upTo.filter((n) => n % 3 !== 0))])
    // A quiz answered but not submitted, and a quiz opened again for another attempt.
    const open = doneWith(c, upTo)
    for (const l of c.lessons.filter((l) => l.mode === 'check' && l.number <= cut)) {
      if (l.number % 2) open.submitted[l.id] = false
      else delete open.submitted[l.id]
    }
    out.push([`quizzes open to ${cut}`, open])
    // Practice answered (including tables, wrong twice) without completing the lesson.
    const answered = empty()
    for (const l of c.lessons.filter((l) => l.number <= cut && l.mode !== 'check'))
      for (const q of l.questions) answered.tries[q.id] = q.type === 'choice' ? ['x', 'y'] : ['TFTF', 'FFFF']
    out.push([`answered only to ${cut}`, answered])
  }
  out.push(['after reset', empty()])
  return out
}

for (const course of COURSES) {
  test(`${course}: no forbidden question in any review round`, () => {
    const c = load(course)
    let rounds = 0
    let oldForbidden = 0
    for (const [name, s] of states(c)) {
      for (const own of c.all.filter((x) => x.question.skill)) {
        const key = own.question.id
        const v = reviewVersions(key, c.find, c.all, s)
        const old = oldVersions(c, key)
        for (let n = 0; n < 6; n++) {
          const shown = pickVersion(v, n)
          rounds++
          const was = pickVersion(old, n)!
          if (was !== key && !allowedByRule(c.find(was)!, s)) oldForbidden++
          if (shown === null) {
            assert.ok(own.lesson.mode === 'check' && s.submitted[own.lesson.id] !== true, `${name}: ${key} skipped`)
            continue
          }
          if (shown === key) {
            assert.ok(own.lesson.mode !== 'check' || s.submitted[own.lesson.id] === true, `${name}: ${key} open quiz shown`)
            continue
          }
          const x = c.find(shown)!
          assert.equal(x.question.skill, own.question.skill)
          assert.ok(allowedByRule(x, s), `${name}: ${key} round ${n} showed ${shown}`)
          assert.ok(!contextRevealsAnswer(x), `${name}: ${shown} context shows its answer`)
        }
      }
    }
    if (course !== 'logic') assert.ok(oldForbidden > 0, 'the scan reaches cases the old rotation got wrong')
    assert.ok(rounds > 0 || course === 'logic')
  })
}

// ---------- single rules ----------

test('a practice question answered in a lesson not completed may take part; its lesson-mates may not', () => {
  const c = load('english-2')
  const a = c.all.find((x) => x.lesson.number === 3 && x.lesson.mode !== 'check' && x.question.skill)!
  const mate = c.all.find(
    (x) => x.question.skill === a.question.skill && x.lesson.number > 3 && x.lesson.mode !== 'check' && x.question.id !== a.question.id,
  )
  const s = doneWith(c, [1, 2])
  s.tries[a.question.id] = [a.question.answerId]
  const from = c.all.find((x) => x.question.skill === a.question.skill && x.question.id !== a.question.id && x.lesson.number <= 2)
  if (from) assert.ok(reviewVersions(from.question.id, c.find, c.all, s).includes(a.question.id))
  if (mate) assert.ok(!reviewVersions(a.question.id, c.find, c.all, s).includes(mate.question.id))
})

test('table questions: one wrong try is not settled, two tries are', () => {
  const c = load('english-2')
  const t = c.all.find((x) => x.question.type !== 'choice' && x.question.skill && x.lesson.number > 2 && x.lesson.mode !== 'check')!
  const own = c.all.find((x) => x.question.skill === t.question.skill && x.lesson.id !== t.lesson.id)!
  const s = empty()
  s.completed.push(own.lesson.id)
  if (own.lesson.mode === 'check') s.submitted[own.lesson.id] = true
  s.tries[t.question.id] = ['wrong']
  assert.ok(!reviewVersions(own.question.id, c.find, c.all, s).includes(t.question.id))
  s.tries[t.question.id] = ['wrong', 'still wrong']
  assert.ok(reviewVersions(own.question.id, c.find, c.all, s).includes(t.question.id))
})

test('a dedicated review question waits for its lesson to be completed', () => {
  const c = load('english-2')
  const r = c.all.find((x) => x.lesson.reviewQuestions.some((q) => q.id === x.question.id) && x.question.skill)!
  const own = c.all.find((x) => x.question.skill === r.question.skill && x.question.id !== r.question.id && x.lesson.mode !== 'check')!
  const s = empty()
  s.tries[own.question.id] = [own.question.answerId]
  s.tries[r.question.id] = [r.question.answerId] // a dedicated question has no tries in the app; ignored anyway
  assert.ok(!reviewVersions(own.question.id, c.find, c.all, s).includes(r.question.id))
  s.completed.push(r.lesson.id)
  if (r.lesson.mode === 'check') s.submitted[r.lesson.id] = true
  const v = reviewVersions(own.question.id, c.find, c.all, s)
  assert.ok(v.includes(r.question.id))
  // Dedicated review questions come first.
  assert.equal(c.find(v[1])!.lesson.reviewQuestions.some((q) => q.id === v[1]), true)
})

test('quiz retry: the due quiz question is skipped until the new attempt is submitted', () => {
  const c = load('english-2')
  const q = c.all.find((x) => x.lesson.mode === 'check' && x.question.skill)!
  const s = doneWith(c, [q.lesson.number])
  assert.deepEqual(reviewVersions(q.question.id, c.find, c.all, s).slice(0, 1), [q.question.id])
  s.submitted[q.lesson.id] = false // newQuizAttempt
  assert.deepEqual(reviewVersions(q.question.id, c.find, c.all, s), [])
  assert.equal(pickVersion([], 3), null)
})

test('after a reset only the due question itself is shown', () => {
  const c = load('mergers-acquisitions')
  const own = c.all.find((x) => x.question.skill && x.lesson.mode !== 'check')!
  assert.deepEqual(reviewVersions(own.question.id, c.find, c.all, empty()), [own.question.id])
})

test('the switch turns parallel questions off; the due question stays', () => {
  const c = load('english-2')
  const s = doneWith(c, c.lessons.map((l) => l.number))
  const key = 'u01-l02-q2'
  assert.ok(reviewVersions(key, c.find, c.all, s).length > 1)
  assert.deepEqual(reviewVersions(key, c.find, c.all, s, { alternates: false }), [key])
})

test('another course is never drawn from, even with the same skill name', () => {
  const a = load('english-2')
  const b = load('logic')
  const s = doneWith(a, a.lessons.map((l) => l.number))
  const bIds = new Set(b.all.map((x) => x.question.id).filter((id) => !a.find(id)))
  for (const own of a.all.filter((x) => x.question.skill))
    for (const id of reviewVersions(own.question.id, a.find, a.all, s)) assert.ok(!bIds.has(id))
})

test('unknown key is skipped', () => {
  const c = load('english-2')
  assert.deepEqual(reviewVersions('no-such-question', c.find, c.all, empty()), [])
})

// ---------- what is shown with the question ----------

test('context: quiz keeps its case, or only the lines the question is about; practice drops the worked example unless the question points at it', () => {
  for (const course of COURSES) {
    const c = load(course)
    for (const x of c.all) {
      const ctx = reviewContext(x)
      if (ctx?.lines) {
        assert.ok(x.lesson.mode === 'check' && ctx.blocks.length > 0, x.question.id)
        const listed = JSON.stringify(x.lesson.caseText)
        for (const b of ctx.blocks) assert.ok(b.t === 'p' && listed.includes(JSON.stringify(b.text.replace(/^\d+\. /, ''))), x.question.id)
      } else if (x.lesson.mode === 'check' && !ctx) assert.ok(!x.lesson.caseText.length || /שור(ה|ות) \d/.test(JSON.stringify(x.question)), x.question.id)
      else if (x.lesson.mode === 'check') assert.equal(ctx?.blocks ?? [], x.lesson.caseText.length ? x.lesson.caseText : [])
      else if (ctx) assert.equal(ctx.blocks, x.lesson.example!.blocks)
    }
  }
  // A practice question that does not point at the worked example no longer gets it in review.
  const c = load('english-2')
  const x = c.all.find((x) => x.lesson.mode !== 'check' && x.lesson.example?.blocks.length && x.question.skill)!
  assert.equal(reviewContext(x), null)
})

test('context: a question about numbered lines gets just those lines, and none it already quotes', () => {
  const c = load('english-2')
  const numbers = (id: string) => reviewContext(c.find(id)!)?.blocks.map((b) => (b.t === 'p' ? Number(b.text.split('.')[0]) : null))
  assert.deepEqual(numbers('u01-l04-q1'), [1, 2, 4, 5])
  assert.deepEqual(numbers('u01-l04-q3'), [6])
  assert.deepEqual(numbers('u01-l04-q7'), [12, 13, 15])
  assert.equal(reviewContext(c.find('u01-l04-q8')!), null)
})

test('a question whose shown case contains its answer never stands in for another', () => {
  let found = 0
  for (const course of COURSES) {
    const c = load(course)
    const s = doneWith(c, c.lessons.map((l) => l.number))
    for (const x of c.all.filter((x) => contextRevealsAnswer(x))) {
      found++
      for (const own of c.all.filter((y) => y.question.skill && y.question.skill === x.question.skill && y !== x))
        assert.ok(!reviewVersions(own.question.id, c.find, c.all, s).includes(x.question.id))
    }
  }
  assert.ok(found > 0, 'the content has at least one such case, so the rule is exercised')
})

// ---------- which version comes first, and that nothing repeats in a session ----------

test('the version not seen for the longest comes first; right after the lesson, not the due question itself', () => {
  const at: Record<string, string> = { own: '2026-12-20T10:00:00.000Z', mate: '2026-12-20T10:05:00.000Z', older: '2026-12-01T08:00:00.000Z', used: '2026-12-22T08:00:00.000Z' }
  const fresh = new Set(['new1', 'used'])
  const order = (v: string[]) => byLeastSeen(v, (id) => at[id] ?? '', (id) => fresh.has(id))
  assert.deepEqual(order(['own', 'used', 'new1', 'mate', 'older', 'unrecorded']), ['new1', 'unrecorded', 'older', 'mate', 'own', 'used'])
  assert.deepEqual(order(['own']), ['own'])
})

test('a session shows each question once, and an item left without one makes an earlier item move', () => {
  assert.deepEqual(Object.fromEntries(assignShows([
    { key: 'a', versions: ['x', 'a'] },
    { key: 'b', versions: ['x', 'b'] },
    { key: 'x', versions: ['x'] },
  ])), { a: 'a', b: 'b', x: 'x' })
})

for (const course of ['english-2', 'mergers-acquisitions', 'philosophy', 'financial-statements', 'game-theory', 'logic']) {
  test(`${course}: with everything due, every item gets a question and none is shown twice`, () => {
    const c = load(course)
    const s = doneWith(c, c.lessons.map((l) => l.number))
    const keys = c.lessons.flatMap((l) => l.questions.map((q) => q.id))
    const shows = assignShows(keys.map((key) => ({ key, versions: byLeastSeen(reviewVersions(key, c.find, c.all, s), () => '', () => false) })))
    const shown = [...shows.values()]
    assert.ok(shown.every(Boolean))
    assert.equal(new Set(shown).size, keys.length)
  })
}

// ---------- the level of the question ----------

test('a right answer brings an advanced question, a mistake a basic one, and a recent advanced one waits', () => {
  const now = new Date('2026-12-27T10:00:00.000Z')
  const at: Record<string, string> = { hardSeen: '2026-12-20T10:00:00.000Z', hardOld: '2026-12-01T10:00:00.000Z' }
  const order = (box: number) => byLevel(['b1', 'hardSeen', 'hardNew', 'b2', 'hardOld'], box, (id) => id.startsWith('hard'), (id) => at[id] ?? '', now)
  assert.deepEqual(order(1), ['hardNew', 'hardOld', 'b1', 'b2', 'hardSeen'])
  assert.deepEqual(order(0), ['b1', 'b2', 'hardSeen', 'hardNew', 'hardOld'])
  assert.deepEqual(byLevel(['x', 'y'], 3, () => false, () => '', now), ['x', 'y'])
})

test('about a third of a round is basic: every mistake, and then what was right the fewest times', () => {
  const count = (boxes: number[]) => basicItems(boxes).filter(Boolean).length
  assert.equal(count([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]), 3)
  assert.deepEqual(basicItems([4, 1, 3]), [false, true, false])
  assert.deepEqual(basicItems([0, 2, 5, 1, 3, 4]), [true, false, false, true, false, false])
  assert.equal(count([0, 0, 0, 0, 1, 1]), 4)
  assert.deepEqual(basicItems([]), [])
})

// The daily practice draws from the bank too (30.12.2026).
for (const course of ['english-2', 'mergers-acquisitions', 'philosophy', 'financial-statements', 'game-theory', 'logic']) {
  test(`${course}: with the bank, a due question shows a new one of the pool, at both levels, only from learned lessons`, () => {
    const c = load(course)
    const bank = JSON.parse(readFileSync(new URL(`../src/content/bank/${course}.json`, import.meta.url), 'utf8')) as Record<string, Located['question'][]>
    const pool: Located[] = [...c.all, ...c.lessons.flatMap((lesson) => (bank[lesson.id] ?? []).map((question) => ({ lesson, question, bank: true as const })))]
    const index = new Map(pool.map((x) => [x.question.id, x]))
    const learned = c.lessons.filter((l) => l.number >= 1 && l.number <= 12)
    const s = doneWith(c, learned.map((l) => l.number))
    let fromBank = 0
    for (const q of learned.flatMap((l) => l.questions)) {
      const v = reviewVersions(q.id, c.find, pool, s)
      assert.ok(v.every((id) => index.get(id)!.lesson.number <= 12), q.id)
      const least = byLeastSeen(v, () => '', (id) => isShared(index.get(id)))
      for (const box of [0, 1]) {
        const first = index.get(byLevel(least, box, (id) => !!index.get(id)!.question.advanced, () => '')[0])!
        if (v.some((id) => isShared(index.get(id)) && !!index.get(id)!.question.advanced === !!box)) {
          assert.ok(isShared(first), q.id)
          assert.equal(!!first.question.advanced, !!box, q.id)
        }
      }
      if (v.some((id) => index.get(id)!.bank)) fromBank++
    }
    assert.ok(fromBank > 0)
  })
}

// The last lesson of each course whose ideas already have advanced questions.
for (const [course, last] of [['logic', 48], ['english-2', 35], ['game-theory', 27], ['financial-statements', 30], ['philosophy', 37], ['mergers-acquisitions', 104]] as const) {
  test(`${course}: every idea up to lesson ${last} has a basic and an advanced question for review, after its lessons`, () => {
    const c = load(course)
    const upTo = c.lessons.filter((l) => l.number >= 1 && l.number <= last)
    const s = doneWith(c, upTo.map((l) => l.number))
    for (const q of upTo.flatMap((l) => l.questions)) {
      const levels = reviewVersions(q.id, c.find, c.all, s).map((id) => !!c.find(id)!.question.advanced)
      assert.ok(levels.includes(true) && levels.includes(false), q.id)
    }
  })
}
