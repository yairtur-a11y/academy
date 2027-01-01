// Package ב: optional pathways in the converter (scripts/pathways.mjs, build-content.mjs).
// Every plan here is invented for the tests. The private drafts in December 2026 upgrade are not used.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compilePlan } from '../scripts/pathways.mjs'
import { reviewVersions, type Located, type ReviewState } from '../src/practice/review-select.ts'
import type { Lesson } from '../src/content.ts'

const APP = fileURLToPath(new URL('..', import.meta.url))
const ROOT = join(APP, '..')
const built = (id: string) => JSON.parse(readFileSync(join(APP, 'src/content/courses', `${id}.json`), 'utf8'))
const catalogIds = () => (JSON.parse(readFileSync(join(APP, 'src/content/catalog.json'), 'utf8')) as { id: string }[]).map((c) => c.id)
const wrap = (plan: unknown, notes = '# notes for authors\n\nAnything here is ignored.\n\n') =>
  `${notes}\`\`\`academy-plan\n${JSON.stringify(plan, null, 2)}\n\`\`\`\n`

/** A small plan on english-2 lessons 1-2, original text written for these tests. */
const plan = () => ({
  aliases: [{ id: 'test.alias.one', source: 'u01-l02-q1' }],
  items: [
    {
      id: 'test.agree.teach',
      role: 'teach',
      task: 'Fill in one word.',
      prompt: 'The color of the walls ___ pale green.',
      answer: 'is',
      explanation: 'One color.',
    },
    {
      id: 'test.agree.practice',
      role: 'practice',
      task: 'Fill in one word.',
      prompt: 'The lamps on the shelf ___ new.',
      answer: 'are',
      explanation: 'Several lamps.',
    },
    {
      id: 'test.agree.later',
      role: 'reserved',
      task: 'Fill in one word.',
      prompt: 'The owner of the two boats ___ away this week.',
      answer: 'is',
      explanation: 'One owner.',
    },
  ],
  slots: [
    { lesson: 'u01-l01', at: 'example-practice', pool: ['test.agree.teach'] },
    { lesson: 'u01-l02', at: 'example-practice', pool: ['test.agree.practice'] },
  ],
})
type Plan = ReturnType<typeof plan>

// ---------- unit: the contract ----------

test('no pathways.md: every real course is returned unchanged, and none has a pathways field today', () => {
  for (const id of catalogIds()) {
    const c = built(id)
    assert.equal('pathways' in c, false, `${id} has pathways: active courses must not change in package ב`)
    const before = structuredClone(c)
    assert.equal(compilePlan(c, undefined), c)
    assert.deepEqual(c, before)
  }
  for (const id of readdirSync(join(ROOT, 'courses'), { withFileTypes: true }).filter((d) => d.isDirectory()))
    assert.equal(existsSync(join(ROOT, 'courses', id.name, 'pathways.md')), false, `courses/${id.name}/pathways.md`)
})

test('a valid plan comes back exactly as written, and nothing else in the course changes', () => {
  const c = built('english-2')
  const before = structuredClone(c)
  const out = compilePlan(c, wrap(plan()))
  assert.deepEqual(out, { ...before, pathways: plan() })
  assert.deepEqual(c, before, 'input not mutated')
  // Windows line ends and notes around the block make no difference.
  assert.deepEqual(compilePlan(c, wrap(plan(), 'notes\r\n```js\nconst x = 1\n```\r\n').replace(/\n/g, '\r\n')), out)
})

test('an item may sit in two slots; a review question in a practice lesson may get an alias', () => {
  const p = plan()
  p.slots[1].pool.push('test.agree.teach')
  const c = built('english-2')
  const rq = c.lessons.find((l: Lesson) => l.mode === 'practice' && l.reviewQuestions.length)
  if (rq) p.aliases.push({ id: 'test.alias.review', source: rq.reviewQuestions[0].id })
  assert.doesNotThrow(() => compilePlan(c, wrap(p)))
})

const bad: [string, (p: Plan) => void, RegExp][] = [
  ['id made from position', (p) => (p.items[0].id = 'u01-l01-q9'), /items\[0\].*must be written by the author/],
  ['id equal to an existing question', (p) => (p.aliases[0].id = 'u01-l01-q1'), /aliases\[0\]/],
  ['upper case id', (p) => (p.items[0].id = 'Test.agree'), /items\[0\]/],
  ['single-part id', (p) => (p.items[0].id = 'test'), /items\[0\]/],
  ['item id used twice', (p) => (p.items[1].id = p.items[0].id), /used twice/],
  ['alias id equals item id', (p) => (p.aliases[0].id = p.items[0].id), /used twice/],
  ['alias to a missing question', (p) => (p.aliases[0].source = 'u09-l99-q1'), /test\.alias\.one.*not a question/],
  ['alias to a quiz question', (p) => (p.aliases[0].source = 'u01-l04-q1'), /quiz lesson/],
  ['two aliases for one question', (p) => p.aliases.push({ id: 'test.alias.two', source: 'u01-l02-q1' }), /already has an alias/],
  ['unknown role', (p) => (p.items[0].role = 'quiz'), /role/],
  ['blank text', (p) => (p.items[1].answer = '  '), /test\.agree\.practice: answer/],
  ['number instead of text', (p) => ((p.items[1] as Record<string, unknown>).answer = 4), /answer must be non-empty text/],
  ['extra field', (p) => ((p.items[0] as Record<string, unknown>).hint = 'x'), /unexpected field hint/],
  ['missing field', (p) => delete (p.items[0] as Partial<Plan['items'][0]>).explanation, /missing field explanation/],
  ['extra root field', (p) => ((p as Record<string, unknown>).version = 1), /unexpected field version/],
  ['slot on a missing lesson', (p) => (p.slots[0].lesson = 'u09-l99'), /u09-l99 is not in this course/],
  ['slot on a quiz lesson', (p) => (p.slots[0].lesson = 'u01-l04'), /needs a practice lesson/],
  ['unsupported transition', (p) => (p.slots[0].at = 'opening-practice'), /not supported/],
  ['two slots on one lesson', (p) => p.slots.push({ ...p.slots[0], pool: ['test.agree.practice'] }), /one slot per lesson/],
  ['empty pool', (p) => (p.slots[0].pool = []), /at least one/],
  ['item twice in a pool', (p) => p.slots[0].pool.push('test.agree.teach'), /listed twice/],
  ['unknown item in a pool', (p) => p.slots[0].pool.push('test.none'), /test\.none is not an item/],
  ['alias offered at a slot', (p) => p.slots[0].pool.push('test.alias.one'), /it is an alias/],
  ['reserved offered at a slot', (p) => p.slots[0].pool.push('test.agree.later'), /reserved and may not be offered/],
  ['offered item with no slot', (p) => (p.slots[1].pool = ['test.agree.teach']), /test\.agree\.practice.*not offered/],
  // Held-back item copied somewhere the learner can see it.
  ['reserved copied into another item', (p) => (p.items[0].explanation = 'Compare: ' + p.items[2].prompt.toUpperCase()), /appears in item test\.agree\.teach/],
  ['reserved copied into an answer, other spacing and quotes', (p) => (p.items[1].answer = '“The  owner of the two boats _____ away this week.”'), /appears in item test\.agree\.practice/],
  ['reserved copied from the lesson', (p) => (p.items[2].prompt = 'The committee'), /appears in the course/],
  ['two reserved items with one prompt', (p) => p.items.push({ ...p.items[2], id: 'test.agree.later2', prompt: ' the OWNER of the two boats ___ away this week. ' }), /same prompt as reserved/],
]
for (const [name, mutate, message] of bad) {
  test(`rejected, with place and id: ${name}`, () => {
    const p = plan()
    mutate(p)
    assert.throws(() => compilePlan(built('english-2'), wrap(p)), message)
  })
}

for (const [name, raw] of [
  ['empty file', ''],
  ['notes only', '# just notes\n'],
  ['two blocks', wrap(plan()) + wrap(plan())],
  ['block not closed', '```academy-plan\n{"aliases":[],"items":[],"slots":[]}\n'],
  ['broken JSON', '```academy-plan\n{"aliases": [\n```\n'],
  ['JSON list', '```academy-plan\n[]\n```\n'],
] as const) {
  test(`rejected file: ${name}`, () => assert.throws(() => compilePlan(built('english-2'), raw), /pathways\.md › /))
}

test('the same lesson id in two courses is checked against each course on its own', () => {
  // logic and M&A both have u01-l04. A slot there is judged by that course's lesson, not the other's.
  for (const id of ['logic', 'mergers-acquisitions']) {
    const c = built(id)
    const l = c.lessons.find((x: Lesson) => x.id === 'u01-l04')
    const ok = l.mode === 'practice' && !!l.example && !l.caseText.length && l.questions.length > 0
    const p = { aliases: [], items: [{ ...plan().items[0], id: `t.${id}` }], slots: [{ lesson: 'u01-l04', at: 'example-practice', pool: [`t.${id}`] }] }
    if (ok) assert.equal(compilePlan(c, wrap(p)).pathways.slots[0].lesson, 'u01-l04')
    else assert.throws(() => compilePlan(c, wrap(p)))
  }
})

// ---------- held-back items stay out of practice and spaced review ----------

test('the app never reads pathways: no source file mentions it', () => {
  const walk = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'content' ? [] : walk(join(d, e.name))) : [join(d, e.name)]))
  for (const f of walk(join(APP, 'src')).filter((f) => /\.(ts|tsx)$/.test(f)))
    assert.ok(!/pathways/.test(readFileSync(f, 'utf8')), f)
})

test('with a plan, the questions review can draw from are exactly the old ones, and no item ever comes up', () => {
  const c = compilePlan(built('english-2'), wrap(plan()))
  const all: Located[] = c.lessons.flatMap((lesson: Lesson) => [...lesson.questions, ...lesson.reviewQuestions].map((question) => ({ lesson, question })))
  const before = built('english-2').lessons.flatMap((l: Lesson) => [...l.questions, ...l.reviewQuestions].map((q) => q.id))
  assert.deepEqual(all.map((x) => x.question.id), before)
  const items = new Set([...c.pathways.items.map((i: { id: string }) => i.id), ...c.pathways.aliases.map((a: { id: string }) => a.id)])
  const index = new Map(all.map((x) => [x.question.id, x]))
  const s: ReviewState = { completed: c.lessons.map((l: Lesson) => l.id), tries: {}, submitted: Object.fromEntries(c.lessons.map((l: Lesson) => [l.id, true])) }
  for (const x of all) for (const id of reviewVersions(x.question.id, (k) => index.get(k), all, s)) assert.ok(!items.has(id))
  const lessonsText = JSON.stringify(c.lessons)
  for (const it of c.pathways.items) assert.ok(!lessonsText.includes(it.prompt), it.id)
})

// ---------- end to end: the real converter, in an isolated copy ----------

test('converter: add a plan, reject a bad one without touching the output, remove it and get the original back', () => {
  // In the system temp folder, not inside app/: the project sits in OneDrive, which would sync every copied file
  // and then ask about hundreds of deletions. The copy has no node_modules, so a small hook looks packages up
  // from app/ instead. Not a link to node_modules: the recursive delete at the end must never reach the real one.
  const tmp = mkdtempSync(join(tmpdir(), 'academy-pathways-'))
  try {
    mkdirSync(join(tmp, 'app'), { recursive: true })
    const hook = join(tmp, 'packages-from-app.mjs')
    writeFileSync(
      hook,
      `import { registerHooks } from 'node:module'
const parentURL = ${JSON.stringify(pathToFileURL(join(APP, 'package.json')).href)}
const inCopy = (url) => url?.includes('/academy-pathways-')
registerHooks({
  resolve: (name, context, next) =>
    next(name, /^(\\.|\\/|node:|file:)/.test(name) || !inCopy(context.parentURL) ? context : { ...context, parentURL }),
})
`,
    )
    cpSync(join(ROOT, 'courses'), join(tmp, 'courses'), { recursive: true })
    cpSync(join(APP, 'scripts'), join(tmp, 'app', 'scripts'), { recursive: true })
    // The converter shares these rules with the screen: paragraphs (proofreading), and the games with their formulas.
    for (const f of ['ui/paragraphs.ts', 'tools/game-core.ts', 'tools/argument-core.ts', 'screens/timeline-core.ts', 'tools/formula.ts']) cpSync(join(APP, 'src', f), join(tmp, 'app', 'src', f))
    // And the Tanakh: its text and commentary, the words and the names it shares with the screen, and the places on its map.
    cpSync(join(ROOT, 'tanakh'), join(tmp, 'tanakh'), { recursive: true })
    for (const f of ['tanakh/text-core.ts', 'tanakh/books-core.ts', 'assets/map/places.json', 'assets/map/core.json', 'assets/map/wide.json']) cpSync(join(APP, 'src', f), join(tmp, 'app', 'src', f))
    const out = join(tmp, 'app', 'src', 'content')
    const build = () => execFileSync(process.execPath, ['--import', pathToFileURL(hook).href, join(tmp, 'app', 'scripts', 'build-content.mjs')], { cwd: join(tmp, 'app'), stdio: 'pipe' })
    const snapshot = () =>
      Object.fromEntries(
        ['catalog.json', ...readdirSync(join(out, 'courses')).map((f) => `courses/${f}`)].map((f) => [f, readFileSync(join(out, f), 'utf8')]),
      )

    build()
    let original = snapshot()
    // Same output as the real build of the same sources.
    for (const [f, text] of Object.entries(original)) assert.equal(text, readFileSync(join(APP, 'src', 'content', f), 'utf8'), f)

    const planFile = join(tmp, 'courses', 'english-2', 'pathways.md')
    writeFileSync(planFile, wrap(plan()))
    build()
    let withPlan = snapshot()
    for (const f of Object.keys(original)) {
      if (f === 'courses/english-2.json') {
        const { pathways, ...rest } = JSON.parse(withPlan[f])
        assert.deepEqual(pathways, plan())
        assert.deepEqual(rest, JSON.parse(original[f]))
      } else assert.equal(withPlan[f], original[f], `${f} changed`)
    }

    // Every course was compared, with the plan and without it. The five builds that follow need only the course of the
    // plan and a small one beside it. (The list of older lessons names courses that are not here any more.)
    for (const d of readdirSync(join(tmp, 'courses'), { withFileTypes: true }))
      if (d.isDirectory() && d.name !== 'english-2' && d.name !== 'tools-demo') rmSync(join(tmp, 'courses', d.name), { recursive: true })
    const baseline = join(tmp, 'courses', 'quality-baseline.json')
    const rules = JSON.parse(readFileSync(baseline, 'utf8')) as Record<string, { lessons?: string[] }>
    for (const r of Object.values(rules)) r.lessons = r.lessons?.filter((k) => /^(english-2|tools-demo):/.test(k))
    writeFileSync(baseline, JSON.stringify(rules))
    const small = (all: Record<string, string>) => Object.fromEntries(Object.entries(all).filter(([f]) => /(english-2|tools-demo)\.json$/.test(f)))
    build()
    assert.deepEqual(small(snapshot()), small(withPlan))
    original = small(original)
    withPlan = snapshot()

    for (const broken of [
      (p: Plan) => (p.slots[0].lesson = 'u09-l99'),
      (p: Plan) => p.slots[0].pool.push('test.agree.later'),
      (p: Plan) => (p.items[0].explanation = p.items[2].prompt),
    ]) {
      const p = plan()
      broken(p)
      writeFileSync(planFile, wrap(p))
      let failed: { status?: number; stderr?: Buffer } | null = null
      try {
        build()
      } catch (e) {
        failed = e as { status?: number; stderr?: Buffer }
      }
      assert.ok(failed && failed.status !== 0, 'the build must fail')
      assert.match(String(failed!.stderr), /english-2 › pathways\.md: pathways\.md › /)
      assert.deepEqual(snapshot(), withPlan, 'a failed build leaves the previous output in place')
    }

    rmSync(planFile)
    build()
    assert.deepEqual(small(snapshot()), original)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
