// Interludes for a course (December 2026 upgrade, package ד): courses/<id>/interludes.md.
//
// A short exercise the app may offer at one approved point of one lesson: when the learner moves from the
// worked example to the practice. Which exercise, if any, depends on earlier answers to existing questions
// of the course (the sources), as the learning memory recorded them (app/src/memory/interlude.ts decides).
//
// One or more ```academy-interludes code blocks, each holding one plan as JSON; text outside the blocks is notes
// for authors. Package י: a course may have several plans, each with its own point, target, sources and items.
// Across the plans a target, a source question and an item id each appear once, so every answer is evidence
// for one target at most. The app offers at most one interlude a day per course and two in all (interlude-core).
//
// Each plan:
//   point    { lesson, at: 'example-practice' }: a practice lesson with a worked example and questions.
//   target   { id, version }: what the sources and the items practise. A new version is a new target: no
//            evidence carries over to it.
//   sources  [{ question, family }]: multiple-choice questions of earlier lessons whose answers are evidence
//            for the target. Only single-answer choice questions: a table's overall score says nothing
//            about one of its rows.
//   items    [{ id, purpose, family, intro, task, prompt, answer, explanation, hint?, followUp? }]
//            purpose 'retry': a new case without visible help (so no hint), after a right answer that came
//            only after feedback. 'teach': after two wrong answers; may have a hint.
//            answer { kind: 'typed', accept: [...] }: one short answer, checked after trimming and ignoring
//            letter case; or { kind: 'open', model, rubric: [...] }: written for oneself, never read by the
//            app, compared with a model answer and a self-check list.
//            followUp { question, prompt?, accept?, answer }: a further question; with accept, the learner may
//            type an answer and it is checked; its written answer is revealed on request. It scores nothing.
//
// Checked in full against the built course; returned as course.interludePlans (in file order), with each
// source's lesson, and the first plan also as course.interludes, as before package י.
// Nothing else in the course changes. Pure and synchronous, like pathways.mjs.

const ROOT_KEYS = ['point', 'target', 'sources', 'items']
const ITEM_KEYS = ['id', 'purpose', 'family', 'intro', 'task', 'prompt', 'answer', 'explanation']
const ITEM_OPTIONAL = ['hint', 'followUp']
const PURPOSES = new Set(['retry', 'teach'])
const ID = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/
const FAMILY = /^[a-z][a-z0-9-]*$/

class InterludeError extends Error {}
const fail = (where, msg) => {
  throw new InterludeError(`interludes.md › ${where}: ${msg}`)
}

function blocks(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const found = []
  for (let i = 0; i < lines.length; i++) {
    if (!/^```academy-interludes[ \t]*$/.test(lines[i])) continue
    const end = lines.findIndex((l, j) => j > i && /^```[ \t]*$/.test(l))
    if (end < 0) fail(`line ${i + 1}`, 'the academy-interludes block is not closed')
    found.push({ line: i + 1, text: lines.slice(i + 1, end).join('\n') })
    i = end
  }
  if (!found.length) fail('file', 'expected at least one academy-interludes block, found 0')
  return found.map((b) => {
    try {
      return { line: b.line, plan: JSON.parse(b.text) }
    } catch (e) {
      fail(`line ${b.line}`, `the block is not valid JSON (${e.message})`)
    }
  })
}

export const isRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
function keys(v, required, where, optional = []) {
  if (!isRecord(v)) fail(where, 'must be an object')
  const extra = Object.keys(v).filter((k) => !required.includes(k) && !optional.includes(k))
  const missing = required.filter((k) => !(k in v))
  if (extra.length) fail(where, `unexpected field ${extra.join(', ')}`)
  if (missing.length) fail(where, `missing field ${missing.join(', ')}`)
}
const text = (v, where) => {
  if (typeof v !== 'string' || !v.trim()) fail(where, 'must be non-empty text')
}
/** For the leak check: letters and digits only, lower case, single spaces. */
export const plain = (t) =>
  String(t)
    .toLowerCase()
    .replace(/[*_`"'״׳“”‘’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
/** The words of a question's prompt: the text of its blocks and table cells, without the block structure. */
export function blocksText(v) {
  const out = []
  const walk = (x) => {
    if (Array.isArray(x)) x.forEach(walk)
    else if (isRecord(x))
      for (const [k, y] of Object.entries(x)) {
        if (k !== 'text' && k !== 'v') walk(y)
        else if (typeof y === 'string') out.push(y)
      }
  }
  walk(v)
  return out.join(' ')
}
export function* strings(v) {
  if (typeof v === 'string') yield v
  else if (Array.isArray(v)) for (const x of v) yield* strings(x)
  else if (isRecord(v)) for (const x of Object.values(v)) yield* strings(x)
}

export function compileInterludes(course, raw) {
  if (raw === undefined) return course
  const found = blocks(raw)
  const plans = found.map(({ plan, line }) => {
    try {
      return compilePlan(course, plan)
    } catch (e) {
      if (found.length > 1 && e instanceof InterludeError) throw new InterludeError(e.message.replace('interludes.md ›', `interludes.md › block at line ${line} ›`))
      throw e
    }
  })
  // Across plans: one target, one source question and one item id each appear once.
  const targets = new Set()
  const sources = new Set()
  const items = new Set()
  for (const p of plans) {
    if (targets.has(p.target.id)) fail(`target ${p.target.id}`, 'two plans have the same target')
    targets.add(p.target.id)
    for (const s of p.sources) {
      if (sources.has(s.question)) fail(`sources (${s.question})`, 'the question is a source of two plans: its answer would be evidence for two targets')
      sources.add(s.question)
    }
    for (const it of p.items) {
      if (items.has(it.id)) fail(`items (${it.id})`, 'id is used in two plans')
      items.add(it.id)
    }
  }
  return { ...course, interludes: plans[0], interludePlans: plans }
}

function compilePlan(course, plan) {
  keys(plan, ROOT_KEYS, 'root')
  const lessons = course.lessons
  const at = (id) => lessons.findIndex((l) => l.id === id)

  // The point.
  keys(plan.point, ['lesson', 'at'], 'point')
  const p = at(plan.point.lesson)
  if (p < 0) fail(`point (${plan.point.lesson})`, 'no such lesson')
  if (plan.point.at !== 'example-practice') fail(`point (${plan.point.lesson})`, 'at must be example-practice')
  const lesson = lessons[p]
  if (lesson.mode !== 'practice') fail(`point (${lesson.id})`, 'only a practice lesson, never a quiz')
  if (!lesson.example || !lesson.questions.length) fail(`point (${lesson.id})`, 'the lesson needs a worked example and practice questions')

  keys(plan.target, ['id', 'version'], 'target')
  if (typeof plan.target.id !== 'string' || !ID.test(plan.target.id)) fail('target', 'id must look like en.head')
  if (!Number.isSafeInteger(plan.target.version) || plan.target.version < 1) fail('target', 'version must be a whole number from 1')

  // The sources: earlier choice questions, each once.
  if (!Array.isArray(plan.sources) || !plan.sources.length) fail('sources', 'must be a non-empty list')
  const seen = new Set()
  const sources = plan.sources.map((s, i) => {
    const where = `sources[${i}]`
    keys(s, ['question', 'family'], where)
    const l = lessons.find((x) => x.questions.some((q) => q.id === s.question))
    if (!l) fail(`${where} (${s.question})`, 'no such practice or quiz question')
    const q = l.questions.find((x) => x.id === s.question)
    if (q.type !== 'choice') fail(`${where} (${s.question})`, 'only a choice question: a table score is not evidence for one target')
    if (at(l.id) >= p) fail(`${where} (${s.question})`, 'must come from a lesson before the point')
    if (typeof s.family !== 'string' || !FAMILY.test(s.family)) fail(where, 'family must look like noun-preposition')
    if (seen.has(s.question)) fail(`${where} (${s.question})`, 'listed twice')
    seen.add(s.question)
    return { question: s.question, family: s.family, lesson: l.id }
  })

  // Texts the items must never repeat: quiz questions and review questions, which are kept for checking.
  const kept = lessons.flatMap((l) => [
    ...(l.mode === 'check' ? l.questions : []).map((q) => ({ id: q.id, t: plain(blocksText(q.prompt)) })),
    ...l.reviewQuestions.map((q) => ({ id: q.id, t: plain(blocksText(q.prompt)) })),
  ])
  const questionIds = new Set(lessons.flatMap((l) => [...l.questions, ...l.reviewQuestions].map((q) => q.id)))
  const allPrompts = lessons.flatMap((l) => [...l.questions, ...l.reviewQuestions].map((q) => ({ id: q.id, t: plain(blocksText(q.prompt)) })))

  if (!Array.isArray(plan.items) || !plan.items.length) fail('items', 'must be a non-empty list')
  const ids = new Set()
  plan.items.forEach((it, i) => {
    const where = `items[${i}]${isRecord(it) && typeof it.id === 'string' ? ` (${it.id})` : ''}`
    keys(it, ITEM_KEYS, where, ITEM_OPTIONAL)
    if (typeof it.id !== 'string' || !ID.test(it.id) || !it.id.startsWith(plan.target.id + '.'))
      fail(where, `id must start with the target, ${plan.target.id}.`)
    if (ids.has(it.id) || questionIds.has(it.id)) fail(where, 'id is used twice')
    ids.add(it.id)
    if (!PURPOSES.has(it.purpose)) fail(where, 'purpose must be retry or teach')
    if (typeof it.family !== 'string' || !FAMILY.test(it.family)) fail(where, 'family must look like noun-preposition')
    for (const k of ['intro', 'task', 'prompt', 'explanation']) text(it[k], `${where} ${k}`)
    if ('hint' in it) {
      if (it.purpose === 'retry') fail(where, 'a retry is a new try without visible help: no hint')
      text(it.hint, `${where} hint`)
    }
    const a = it.answer
    if (!isRecord(a)) fail(`${where} answer`, 'must be an object')
    if (a.kind === 'typed') {
      keys(a, ['kind', 'accept'], `${where} answer`)
      if (!Array.isArray(a.accept) || !a.accept.length) fail(`${where} answer`, 'accept must be a non-empty list')
      a.accept.forEach((x, j) => text(x, `${where} answer.accept[${j}]`))
    } else if (a.kind === 'open') {
      keys(a, ['kind', 'model', 'rubric'], `${where} answer`)
      text(a.model, `${where} answer.model`)
      if (!Array.isArray(a.rubric) || a.rubric.length < 2 || a.rubric.length > 5) fail(`${where} answer`, 'rubric must list 2 to 5 checks')
      a.rubric.forEach((x, j) => text(x, `${where} answer.rubric[${j}]`))
    } else fail(`${where} answer`, 'kind must be typed or open')
    if ('followUp' in it) {
      keys(it.followUp, ['question', 'answer'], `${where} followUp`, ['prompt', 'accept'])
      for (const k of ['question', 'answer', 'prompt']) if (k in it.followUp) text(it.followUp[k], `${where} followUp.${k}`)
      if ('accept' in it.followUp) {
        if (!('prompt' in it.followUp)) fail(`${where} followUp`, 'accept needs a prompt to type into')
        if (!Array.isArray(it.followUp.accept) || !it.followUp.accept.length) fail(`${where} followUp`, 'accept must be a non-empty list')
        it.followUp.accept.forEach((x, j) => text(x, `${where} followUp.accept[${j}]`))
      }
    }
    // Never a copy of a question of the course, and never the text of a kept check.
    const own = plain(it.prompt)
    const same = allPrompts.find((q) => q.t === own || (own.length >= 12 && q.t.includes(own)))
    if (same) fail(where, `the prompt repeats question ${same.id}`)
    for (const s of strings(it)) {
      const t = plain(s)
      const leak = kept.find((k) => k.t.length >= 12 && t.includes(k.t))
      if (leak) fail(where, `repeats the text of ${leak.id}, which is kept for checking`)
    }
  })
  return { point: plan.point, target: plan.target, sources, items: plan.items }
}
