// Package ה: making a personal pack, in a session, after the items were written and reviewed by the course's
// agents. It checks the draft against the built course with the very checks of interludes.md (scripts/
// interludes.mjs: shape, ids, never a copy of a course question, never the text of a quiz or review
// question), then with the app's own import check (src/memory/pack-core.ts), and stamps it. Nothing is sent.
//
//   node scripts/pack.mjs <draft.json> <out.json>
//
// A draft has every field of a pack but `checked`. Run `npm run content` first, so the built course is current.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { compileInterludes } from './interludes.mjs'
import { checkPack } from '../src/memory/pack-core.ts'

const [, , draftFile, out] = process.argv
const fail = (m) => {
  console.error(m)
  process.exit(1)
}
if (!draftFile || !out) fail('usage: pack.mjs <draft.json> <out.json>')
const draft = JSON.parse(readFileSync(draftFile, 'utf8'))
const course = draft.course
if (typeof course !== 'string' || !/^[a-z0-9-]+$/.test(course)) fail('the draft needs a course')
const root = new URL('..', import.meta.url)
const built = JSON.parse(readFileSync(new URL(`src/content/courses/${course}.json`, root), 'utf8'))
// CRLF or LF, as the checkout has it (a Windows checkout may turn the file to CRLF).
const source = readFileSync(new URL(`../courses/${course}/interludes.md`, root), 'utf8').replace(/\r\n/g, '\n')
// Package י: the file may hold several plans; the pack joins the one of its own target.
const plans = [...source.matchAll(/```academy-interludes\n([\s\S]*?)\n```/g)].map((m) => JSON.parse(m[1]))
if (!plans.length) fail(`courses/${course}/interludes.md has no academy-interludes block`)
const plan = plans.find((p) => p.target?.id === draft.target?.id)
if (!plan) fail(`courses/${course}/interludes.md has no plan for the target ${draft.target?.id}`)
const builtPlan = (built.interludePlans ?? (built.interludes ? [built.interludes] : [])).find((p) => p.target.id === plan.target.id) ?? null

// 1. The course checks, with the pack's items added to the course's plan.
try {
  const merged = { ...plan, items: [...plan.items, ...(draft.items ?? [])] }
  // The other plans too, so the pack's items are checked against all of them (no id used twice).
  const all = plans.map((p) => (p === plan ? merged : p))
  compileInterludes({ units: built.units, lessons: built.lessons }, all.map((p) => '```academy-interludes\n' + JSON.stringify(p) + '\n```\n').join('\n'))
} catch (e) {
  fail(`the items do not pass the course checks: ${e.message}`)
}
// 2. The app's import check, as it will run on the device.
const pack = { ...draft, checked: 'pending' }
const c = checkPack(pack, { course, plan: builtPlan, now: draft.created })
if (!c.ok) fail(`the pack would be refused: ${c.why}`)
// 3. The stamp: a digest of the pack and of the course plan it was checked against.
pack.checked = createHash('sha256').update(JSON.stringify({ ...draft, checked: undefined })).update(JSON.stringify(builtPlan.target)).digest('hex').slice(0, 16)
writeFileSync(out, JSON.stringify(pack, null, 1) + '\n')
console.log(`pack ${pack.id}: ${pack.items.length} items for ${course} ${pack.target.id} v${pack.target.version}, valid until ${pack.validUntil}`)
