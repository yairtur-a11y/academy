// Optional pathways for a course (December 2026 upgrade, package ב): courses/<id>/pathways.md.
//
// One ```academy-plan code block holding JSON; text outside the block is notes for authors.
//   aliases  a stable id for an existing practice question (source = the id the converter gives it today)
//   items    extra material, each { id, role, task, prompt, answer, explanation }, all non-empty text.
//            role: 'teach' | 'practice' may be offered at a slot; 'reserved' is a held-back later check
//            and is never offered at a slot, never put among the lesson's questions or review questions.
//   slots    where items may be offered: { lesson, at: 'example-practice', pool: [item ids] },
//            between the worked example and the practice of a practice lesson, one slot per lesson.
//            The pool is the set of candidates, not an order.
//
// The plan is checked in full and returned unchanged as course.pathways. It changes nothing else in
// the course: lessons, questions, ids, grading and the catalog stay exactly as built. Answers are model
// answers for authors and later packages, not keys for automatic grading.
// Pure and synchronous: no file access, no side effects on import. build-content.mjs reads the file
// and reports a thrown error as a content error, before any output is written.

const ROOT_KEYS = ['aliases', 'items', 'slots']
const ALIAS_KEYS = ['id', 'source']
const ITEM_KEYS = ['id', 'role', 'task', 'prompt', 'answer', 'explanation']
const SLOT_KEYS = ['lesson', 'at', 'pool']
const ROLES = new Set(['teach', 'practice', 'reserved'])
const OFFERED = new Set(['teach', 'practice'])
const TRANSITIONS = new Set(['example-practice'])
/** Written by the author: a lowercase Latin letter first, at least two dot-separated parts. Never made from position. */
const ID = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/

class PlanError extends Error {}
const fail = (where, msg) => {
  throw new PlanError(`pathways.md › ${where}: ${msg}`)
}

/** The single academy-plan block. A file without one, or with several, is an error. */
function planBlock(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  for (let i = 0; i < lines.length; i++) {
    if (!/^```academy-plan[ \t]*$/.test(lines[i])) continue
    const end = lines.findIndex((l, j) => j > i && /^```[ \t]*$/.test(l))
    if (end < 0) fail(`line ${i + 1}`, 'the academy-plan block is not closed')
    blocks.push({ line: i + 1, text: lines.slice(i + 1, end).join('\n') })
    i = end
  }
  if (blocks.length !== 1) fail('file', `expected exactly one academy-plan block, found ${blocks.length}`)
  try {
    return JSON.parse(blocks[0].text)
  } catch (e) {
    fail(`line ${blocks[0].line}`, `the block is not valid JSON (${e.message})`)
  }
}

const isRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
function exactKeys(v, keys, where) {
  if (!isRecord(v)) fail(where, 'must be an object')
  const extra = Object.keys(v).filter((k) => !keys.includes(k))
  const missing = keys.filter((k) => !(k in v))
  if (extra.length) fail(where, `unexpected field ${extra.join(', ')}`)
  if (missing.length) fail(where, `missing field ${missing.join(', ')}`)
}

/** Text as it reads: case, spacing, emphasis marks, quote styles and blank lengths do not matter. */
const readable = (t) =>
  t
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[*`]/g, '')
    .replace(/[״“”„"]/g, '"')
    .replace(/[׳‘’`']/g, "'")
    .replace(/_{2,}/g, '___')
    .replace(/\s+/gu, ' ')
    .trim()

/** Every string value inside a value (object values and array items, not keys). */
function* strings(v) {
  if (typeof v === 'string') yield v
  else if (Array.isArray(v)) for (const x of v) yield* strings(x)
  else if (isRecord(v)) for (const x of Object.values(v)) yield* strings(x)
}

/**
 * Checks a course's pathways plan against the built course and returns the course with `pathways`.
 * `raw` is the text of pathways.md, or undefined when the course has none (then the course is returned as is).
 * Throws on any problem, naming the place and the id.
 */
export function compilePlan(course, raw) {
  if (raw === undefined) return course
  if (typeof raw !== 'string') fail('file', 'must be text')
  const plan = planBlock(raw)
  exactKeys(plan, ROOT_KEYS, 'plan')
  for (const k of ROOT_KEYS) if (!Array.isArray(plan[k])) fail(k, 'must be a list')

  // The questions as built today, with the mode of their lesson.
  const existing = new Map()
  for (const l of course.lessons) for (const q of [...l.questions, ...l.reviewQuestions]) existing.set(q.id, l)

  const ids = new Set()
  const claim = (id, where) => {
    if (typeof id !== 'string' || !ID.test(id))
      fail(where, `id ${JSON.stringify(id)} must be written by the author: lowercase Latin, at least two parts joined by dots`)
    if (existing.has(id)) fail(where, `id ${id} is already a question id`)
    if (ids.has(id)) fail(where, `id ${id} is used twice in this course`)
    ids.add(id)
  }

  const aliased = new Set()
  plan.aliases.forEach((a, i) => {
    const where = `aliases[${i}]`
    exactKeys(a, ALIAS_KEYS, where)
    claim(a.id, where)
    const l = existing.get(a.source)
    if (!l) fail(where, `${a.id}: source ${a.source} is not a question in this course`)
    if (l.mode !== 'practice') fail(where, `${a.id}: source ${a.source} is in a quiz lesson; only practice questions get an alias`)
    if (aliased.has(a.source)) fail(where, `${a.id}: source ${a.source} already has an alias`)
    aliased.add(a.source)
  })

  const items = new Map()
  plan.items.forEach((it, i) => {
    const where = `items[${i}]`
    exactKeys(it, ITEM_KEYS, where)
    claim(it.id, where)
    if (!ROLES.has(it.role)) fail(where, `${it.id}: role ${JSON.stringify(it.role)} is not teach, practice or reserved`)
    for (const k of ITEM_KEYS) if (typeof it[k] !== 'string' || !it[k].trim()) fail(where, `${it.id}: ${k} must be non-empty text`)
    items.set(it.id, it)
  })

  // A reserved item stays unseen: its prompt may not appear in the course or in any item that can be offered.
  const reserved = plan.items.filter((it) => it.role === 'reserved')
  const seen = new Map()
  for (const r of reserved) {
    const p = readable(r.prompt)
    if (seen.has(p)) fail(`items › ${r.id}`, `same prompt as reserved item ${seen.get(p)}`)
    seen.set(p, r.id)
  }
  if (reserved.length) {
    const visible = [
      ...[...strings(course)].map((t) => ({ t, from: 'the course' })),
      ...plan.items
        .filter((it) => it.role !== 'reserved')
        .flatMap((it) => ITEM_KEYS.map((k) => ({ t: it[k], from: `item ${it.id}` }))),
    ].map((x) => ({ ...x, t: readable(x.t) }))
    for (const r of reserved) {
      const p = readable(r.prompt)
      const hit = visible.find((x) => x.t.includes(p))
      if (hit) fail(`items › ${r.id}`, `reserved prompt appears in ${hit.from}`)
    }
  }

  const slotted = new Set()
  const offered = new Set()
  plan.slots.forEach((s, i) => {
    const where = `slots[${i}]`
    exactKeys(s, SLOT_KEYS, where)
    const l = course.lessons.find((x) => x.id === s.lesson)
    if (!l) fail(where, `lesson ${s.lesson} is not in this course`)
    if (!TRANSITIONS.has(s.at)) fail(where, `${s.lesson}: transition ${JSON.stringify(s.at)} is not supported (example-practice)`)
    if (l.mode !== 'practice' || !l.example || l.caseText.length || !l.questions.length)
      fail(where, `${s.lesson}: example-practice needs a practice lesson with a worked example and practice questions`)
    if (slotted.has(l.id)) fail(where, `${s.lesson}: one slot per lesson`)
    slotted.add(l.id)
    if (!Array.isArray(s.pool) || !s.pool.length) fail(where, `${s.lesson}: pool must list at least one item`)
    if (new Set(s.pool).size !== s.pool.length) fail(where, `${s.lesson}: an item is listed twice in the pool`)
    for (const id of s.pool) {
      const it = items.get(id)
      if (!it) fail(where, `${s.lesson}: ${id} is not an item${ids.has(id) ? ' (it is an alias; an old question is not offered here)' : ''}`)
      if (!OFFERED.has(it.role)) fail(where, `${s.lesson}: ${id} is reserved and may not be offered at a slot`)
      offered.add(id)
    }
  })
  for (const it of plan.items)
    if (OFFERED.has(it.role) && !offered.has(it.id)) fail(`items › ${it.id}`, 'not offered at any slot')

  return { ...course, pathways: plan }
}
