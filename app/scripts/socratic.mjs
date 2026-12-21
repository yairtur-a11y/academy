// Package ו: Socratic sequences, written and reviewed in advance, in an optional file courses/<id>/socratic.md
// (one or more ```academy-socratic``` JSON blocks, each { "sequences": [...] }; package י: also in files
// courses/<id>/socratic/*.md, read after socratic.md in name order, so each unit can keep its own file).
// The converter checks every sequence against the built course and
// writes it to the course JSON as `socratic`. A course without the file is built exactly as before.
//
// A sequence belongs to one practice lesson and opens at one moment:
//   { "question": id, "on": "right" }            after the question was answered right (first or second try)
//   { "question": id, "on": "wrong", "option" }  after a first wrong try with that option, before the second try
//   { "question": id, "on": "done" }             once the question is over, however it went
//   { "explain": true }                          at the top of the explanation, before it is read (a prediction)
// Its steps run forward only (a step's next is a later step or "end"), so it always ends, at most 6 steps.
// Never in a quiz lesson, never the text of a quiz or review question, never a copy of a course question.
import { blocksText, isRecord, plain, strings } from './interludes.mjs'

const ID = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/
const STEP = /^[a-z][a-z0-9-]{0,15}$/
const FAMILY = /^[a-z][a-z0-9-]*$/
const PURPOSES = new Set(['predict', 'reason', 'step', 'assumption', 'counter', 'whatif', 'transfer', 'recommend'])
const KINDS = new Set(['choice', 'typed', 'number', 'open', 'reveal'])

class SocraticError extends Error {}
const fail = (where, msg) => {
  throw new SocraticError(`socratic.md › ${where}: ${msg}`)
}
function block(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const found = []
  for (let i = 0; i < lines.length; i++) {
    if (!/^```academy-socratic[ \t]*$/.test(lines[i])) continue
    const end = lines.findIndex((l, j) => j > i && /^```[ \t]*$/.test(l))
    if (end < 0) fail(`line ${i + 1}`, 'the academy-socratic block is not closed')
    found.push({ line: i + 1, text: lines.slice(i + 1, end).join('\n') })
    i = end
  }
  if (!found.length) fail('file', 'expected at least one academy-socratic block, found 0')
  const sequences = []
  for (const b of found) {
    let v
    try {
      v = JSON.parse(b.text)
    } catch (e) {
      fail(`line ${b.line}`, `the block is not valid JSON (${e.message})`)
    }
    keys(v, ['sequences'], `block at line ${b.line}`)
    if (!Array.isArray(v.sequences) || !v.sequences.length) fail(`block at line ${b.line}`, 'sequences must be a non-empty list')
    sequences.push(...v.sequences)
  }
  return { sequences }
}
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
const list = (v, where, min, max) => {
  if (!Array.isArray(v) || v.length < min || v.length > max) fail(where, `must list ${min} to ${max}`)
  v.forEach((x, i) => text(x, `${where}[${i}]`))
}

const STEP_KEYS = {
  choice: [['id', 'kind', 'prompt', 'options'], ['change', 'hints', 'explanation', 'next']],
  typed: [['id', 'kind', 'prompt', 'accept', 'explanation'], ['change', 'hints', 'next', 'wrongNext']],
  number: [['id', 'kind', 'prompt', 'answer', 'explanation'], ['change', 'hints', 'next', 'wrongNext', 'tolerance', 'unit']],
  open: [['id', 'kind', 'prompt', 'model', 'rubric'], ['change', 'hints', 'next', 'alternatives', 'escalate']],
  reveal: [['id', 'kind', 'prompt', 'answer'], ['change', 'next']],
}

export function compileSocratic(course, raw) {
  if (raw === undefined) return course
  const plan = block(raw)
  keys(plan, ['sequences'], 'root')
  if (!Array.isArray(plan.sequences) || !plan.sequences.length) fail('sequences', 'must be a non-empty list')
  const lessons = course.lessons
  const kept = lessons.flatMap((l) => [
    ...(l.mode === 'check' ? l.questions : []).map((q) => ({ id: q.id, t: plain(blocksText(q.prompt)) })),
    ...l.reviewQuestions.map((q) => ({ id: q.id, t: plain(blocksText(q.prompt)) })),
  ])
  const prompts = lessons.flatMap((l) => [...l.questions, ...l.reviewQuestions].map((q) => ({ id: q.id, t: plain(blocksText(q.prompt)) })))
  const ids = new Set()
  const moments = new Set()

  for (const [i, seq] of plan.sequences.entries()) {
    const where = `sequences[${i}]${isRecord(seq) && typeof seq.id === 'string' ? ` (${seq.id})` : ''}`
    keys(seq, ['id', 'lesson', 'at', 'purpose', 'intro', 'steps'], where, ['target', 'once'])
    if (typeof seq.id !== 'string' || !ID.test(seq.id)) fail(where, 'id must look like en.head.why')
    if (ids.has(seq.id)) fail(where, 'id is used twice')
    ids.add(seq.id)
    if (!PURPOSES.has(seq.purpose)) fail(where, `purpose must be one of ${[...PURPOSES].join(', ')}`)
    text(seq.intro, `${where} intro`)
    const lesson = lessons.find((l) => l.id === seq.lesson)
    if (!lesson) fail(where, `no such lesson ${seq.lesson}`)
    if (lesson.mode !== 'practice') fail(where, 'only in a practice lesson, never in a quiz')

    // The moment.
    const at = seq.at
    if (isRecord(at) && 'explain' in at) {
      keys(at, ['explain'], `${where} at`)
      if (at.explain !== true) fail(`${where} at`, 'explain must be true')
      if (seq.purpose !== 'predict') fail(where, 'a sequence before the explanation is a prediction')
    } else {
      keys(at, ['question', 'on'], `${where} at`, ['option'])
      const q = lesson.questions.find((x) => x.id === at.question)
      if (!q) fail(`${where} at`, `no practice question ${at.question} in ${lesson.id}`)
      if (q.type !== 'choice') fail(`${where} at`, 'only after a choice question')
      if (!['right', 'wrong', 'done'].includes(at.on)) fail(`${where} at`, 'on must be right, wrong or done')
      if (at.on === 'wrong') {
        if (!q.options.some((o) => o.id === at.option)) fail(`${where} at`, `no option ${at.option}`)
        if (at.option === q.answerId) fail(`${where} at`, 'the option of a wrong try cannot be the answer')
      } else if ('option' in at) fail(`${where} at`, 'option only with on: wrong')
    }
    const moment = JSON.stringify(seq.at)
    if (moments.has(moment)) fail(where, 'two sequences at the same moment')
    moments.add(moment)

    if ('target' in seq) {
      keys(seq.target, ['id', 'version', 'family'], `${where} target`)
      if (!ID.test(String(seq.target.id))) fail(`${where} target`, 'id must look like en.head')
      if (!Number.isSafeInteger(seq.target.version) || seq.target.version < 1) fail(`${where} target`, 'version must be a whole number from 1')
      if (!FAMILY.test(String(seq.target.family))) fail(`${where} target`, 'family must look like reason')
    }
    if ('once' in seq && typeof seq.once !== 'boolean') fail(where, 'once must be true or false')

    // The steps: forward only, every reference to a later step, every branch with its feedback.
    if (!Array.isArray(seq.steps) || seq.steps.length < 1 || seq.steps.length > 6) fail(where, 'steps must list 1 to 6')
    const order = new Map()
    seq.steps.forEach((s, j) => {
      if (!isRecord(s) || typeof s.id !== 'string' || !STEP.test(s.id)) fail(`${where} steps[${j}]`, 'id must look like s1')
      if (order.has(s.id)) fail(`${where} steps[${j}]`, 'step id used twice')
      order.set(s.id, j)
    })
    const forward = (ref, j, w) => {
      if (ref === 'end') return
      if (!order.has(ref)) fail(w, `no step ${ref}`)
      if (order.get(ref) <= j) fail(w, 'a step can only lead to a later step (no loops)')
    }
    seq.steps.forEach((s, j) => {
      const w = `${where} steps[${j}] (${s.id})`
      if (!KINDS.has(s.kind)) fail(w, `kind must be one of ${[...KINDS].join(', ')}`)
      const [req, opt] = STEP_KEYS[s.kind]
      keys(s, req, w, opt)
      text(s.prompt, `${w} prompt`)
      if ('change' in s) text(s.change, `${w} change`)
      if ('explanation' in s) text(s.explanation, `${w} explanation`)
      if ('hints' in s) list(s.hints, `${w} hints`, 1, 3)
      if ('next' in s) forward(s.next, j, `${w} next`)
      if ('wrongNext' in s) forward(s.wrongNext, j, `${w} wrongNext`)
      if (s.kind === 'choice') {
        if (!Array.isArray(s.options) || s.options.length < 2 || s.options.length > 5) fail(w, 'options must list 2 to 5')
        const oids = new Set()
        s.options.forEach((o, k) => {
          const ow = `${w} options[${k}]`
          keys(o, ['id', 'text', 'valid', 'feedback'], ow, ['next'])
          if (typeof o.id !== 'string' || !/^[a-z]$/.test(o.id) || oids.has(o.id)) fail(ow, 'id must be one letter, once')
          oids.add(o.id)
          text(o.text, `${ow} text`)
          text(o.feedback, `${ow} feedback`)
          if (typeof o.valid !== 'boolean') fail(ow, 'valid must be true or false')
          if ('next' in o) forward(o.next, j, `${ow} next`)
        })
        if (!s.options.some((o) => o.valid)) fail(w, 'at least one option must be valid')
      } else if (s.kind === 'typed') list(s.accept, `${w} accept`, 1, 8)
      else if (s.kind === 'number') {
        if (typeof s.answer !== 'number' || !Number.isFinite(s.answer)) fail(w, 'answer must be a number')
        if ('tolerance' in s && (typeof s.tolerance !== 'number' || s.tolerance < 0)) fail(w, 'tolerance must be a number from 0')
        if ('unit' in s) text(s.unit, `${w} unit`)
      } else if (s.kind === 'open') {
        text(s.model, `${w} model`)
        list(s.rubric, `${w} rubric`, 2, 6)
        if ('escalate' in s) text(s.escalate, `${w} escalate`)
        if ('alternatives' in s) {
          if (!Array.isArray(s.alternatives) || s.alternatives.length < 1 || s.alternatives.length > 4) fail(w, 'alternatives must list 1 to 4')
          s.alternatives.forEach((a, k) => {
            keys(a, ['text', 'when'], `${w} alternatives[${k}]`)
            text(a.text, `${w} alternatives[${k}] text`)
            text(a.when, `${w} alternatives[${k}] when`)
          })
        }
      } else if (s.kind === 'reveal') text(s.answer, `${w} answer`)
      if (seq.purpose === 'predict' && s.kind !== 'reveal' && s.kind !== 'choice') fail(w, 'a prediction is a choice or a reveal, never scored')

      const own = plain(s.prompt)
      const same = prompts.find((q) => q.t === own || (own.length >= 12 && q.t.includes(own)))
      if (same) fail(w, `the prompt repeats question ${same.id}`)
    })
    for (const s of strings(seq)) {
      const t = plain(s)
      const leak = kept.find((k) => k.t.length >= 12 && t.includes(k.t))
      if (leak) fail(where, `repeats the text of ${leak.id}, which is kept for checking`)
    }
  }
  return { ...course, socratic: plan.sequences }
}
