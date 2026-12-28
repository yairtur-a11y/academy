// Package י: several interlude plans per course, Socratic sequences in several files, and the coverage report.
// Synthetic plans built from the English course; nothing personal.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileInterludes } from '../scripts/interludes.mjs'
import { compileSocratic } from '../scripts/socratic.mjs'
import { coverage, readSkills } from '../scripts/coverage.mjs'
import { decide, dayOf, type InterludePlan } from '../src/memory/interlude-core.ts'

const built = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
const EN = built('english-2')
const plan: InterludePlan = EN.interludes
const source = (p: InterludePlan) => ({ ...p, sources: p.sources.map(({ question, family }) => ({ question, family })) })
const blockOf = (p: unknown) => '```academy-interludes\n' + JSON.stringify(p) + '\n```\n'

/** A second plan: another target, its own items, and a source question the first plan does not use. */
function second(): InterludePlan {
  const p = EN.lessons.findIndex((l: { id: string }) => l.id === plan.point.lesson)
  const used = new Set(plan.sources.map((s) => s.question))
  const q = EN.lessons
    .slice(0, p)
    .flatMap((l: { questions: { id: string; type: string }[] }) => l.questions)
    .find((x: { id: string; type: string }) => x.type === 'choice' && !used.has(x.id))
  const target = { id: 'en.second', version: 1 }
  return {
    ...plan,
    target,
    sources: [{ question: q.id, family: 'second-family', lesson: '' }],
    items: plan.items.map((it) => ({ ...it, id: it.id.replace(plan.target.id, target.id) })),
  }
}

test('interludes.md may hold several plans; each target, source and item appears once across them', () => {
  const two = compileInterludes({ units: EN.units, lessons: EN.lessons }, blockOf(source(plan)) + '\n' + blockOf(source(second())))
  assert.equal(two.interludePlans.length, 2)
  assert.deepEqual(two.interludes, two.interludePlans[0], 'the first plan stays course.interludes')
  assert.equal(two.interludePlans[1].target.id, 'en.second')
  assert.throws(() => compileInterludes({ units: EN.units, lessons: EN.lessons }, blockOf(source(plan)) + blockOf(source(plan))), /same target/)
  const sameSource = { ...source(second()), sources: source(plan).sources }
  assert.throws(() => compileInterludes({ units: EN.units, lessons: EN.lessons }, blockOf(source(plan)) + blockOf(sameSource)), /source of two plans/)
  const sameItem = { ...source(second()), items: plan.items.map((it) => ({ ...it, id: `en.second.${it.id.split('.').pop()}` })) }
  sameItem.items[0] = { ...sameItem.items[0], id: 'en.second.x' }
  assert.doesNotThrow(() => compileInterludes({ units: EN.units, lessons: EN.lessons }, blockOf(source(plan)) + blockOf(sameItem)))
})

test('two plans at one point still give one interlude a day for the course', () => {
  const now = '2027-03-10T10:00:00.000Z'
  const today = dayOf(now)
  const shown = { course: 'english-2', target: plan.target.id, item: plan.items[0].id, attempt: 'a1', ended: true, day: today }
  const base = { course: 'english-2', evidence: { paused: false, list: [] }, session: 's', now, started: false, covered: false, offers: [shown] }
  const d = decide({ ...base, plan: second() })
  assert.equal(d.kind, 'none')
  assert.match((d as { why: string }).why, /course had its interlude/)
})

test('Socratic sequences may come in several blocks (several files joined by the build)', () => {
  const LOGIC = built('logic')
  const raw = readFileSync(new URL('../../courses/logic/socratic.md', import.meta.url), 'utf8')
  const all = compileSocratic({ units: LOGIC.units, lessons: LOGIC.lessons }, raw).socratic
  const m = raw.replace(/\r\n?/g, '\n').match(/```academy-socratic\n([\s\S]*?)\n```/)!
  const seqs = JSON.parse(m[1]).sequences
  const split = '```academy-socratic\n' + JSON.stringify({ sequences: seqs.slice(0, 2) }) + '\n```\n\n```academy-socratic\n' + JSON.stringify({ sequences: seqs.slice(2) }) + '\n```\n'
  assert.deepEqual(compileSocratic({ units: LOGIC.units, lessons: LOGIC.lessons }, split).socratic, all)
  const twice = '```academy-socratic\n' + JSON.stringify({ sequences: seqs.slice(0, 1) }) + '\n```\n' + '```academy-socratic\n' + JSON.stringify({ sequences: seqs.slice(0, 1) }) + '\n```\n'
  assert.throws(() => compileSocratic({ units: LOGIC.units, lessons: LOGIC.lessons }, twice), /used twice/)
})

test('a skill map is checked, and the coverage report counts what each skill has', () => {
  const block = (v: unknown) => '```academy-skills\n' + JSON.stringify(v) + '\n```\n'
  assert.throws(() => readSkills('nothing', 'x'), /no academy-skills block/)
  assert.throws(() => readSkills(block({ skills: [{ id: 'x.a', title: 't', lessons: ['l'], central: 'yes' }] }), 'x'), /central/)
  assert.throws(() => readSkills(block({ skills: [{ id: 'x.a', title: 't', lessons: ['l'], central: true, extra: 1 }] }), 'x'), /unexpected/)
  const r = coverage('logic')
  assert.equal(r.course, 'logic')
  assert.ok(r.practice >= 40)
  assert.equal(r.units.reduce((n: number, u: { practice: number }) => n + u.practice, 0), r.practice)
})
