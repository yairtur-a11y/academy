// Converts every course under ../../courses (the single source of truth) into
// src/content/courses/<id>.json, plus src/content/catalog.json listing the courses.
// Fails the build on any content error.
//
//   node scripts/build-content.mjs

import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { errors, fail, openCourse, warnings } from './errors.mjs'
import { stripBold, LETTERS, blocksFrom, parseOptions, splitAt } from './markdown.mjs'
import { prepareTools } from './lesson-tools.mjs'
import { checkBaseline, checkExercise, checkWriting, ruleBroken } from './quality.mjs'
import { proofValue } from './proof.mjs'
import { examIdeas } from './exam-ideas.mjs'
import { chapterCards, takeChapters } from './chapters.mjs'
import { compileReinforce, NOT_MARKED, takeMarks } from './reinforce.mjs'
import { parseTimeline } from './timeline.mjs'
import { compilePlan } from './pathways.mjs'
import { compileInterludes } from './interludes.mjs'
import { compileSocratic } from './socratic.mjs'
import { standsOut } from './option-length.mjs'
import { searchCourse } from './search-index.mjs'
import { buildTanakh } from './tanakh.mjs'

const here = dirname(fileURLToPath(import.meta.url))
// courses/<id>/course.md (title, status), syllabus.md (unit titles), glossary.md, lessons/*.md
const COURSES_DIR = resolve(here, '..', '..', 'courses')
const LEVELS = ['בסיסי', 'בינוני', 'מאתגר']
const OUT_DIR = resolve(here, '..', 'src', 'content')
// ---------- Course structure ----------

/** Feedback block list -> { answerId, feedback: {optionId: text}, principle } */
function parseFeedback(blocks, where) {
  let answerId = null
  const feedback = {}
  const principle = []
  for (const b of blocks) {
    if (b.t === 'p') {
      const m = stripBold(b.text).match(/^תשובה נכונה\s*[—-]\s*([א-ה])/)
      if (m) answerId = LETTERS[m[1]]
      else if (/^\*\*שאלה \d+\*\*$/.test(b.text)) continue
      else principle.push(b.text)
    } else if (b.t === 'quote') {
      // Example lines ("> sentence") after the option list belong to the principle text.
      for (const x of b.blocks) if (x.t === 'p') principle.push(x.text)
    } else if (b.t === 'ul') {
      // A list after the principle line ("העיקרון:") is part of the principle: one case per item.
      if (principle.length && !b.items.some((item) => /^\*\*[א-ה][׳']\.\*\*/.test(item))) {
        for (const item of b.items) principle.push(`- ${item.trim()}`)
        continue
      }
      for (const item of b.items) {
        const m = item.match(/^\*\*([א-ה])[׳']\.\*\*\s*([\s\S]*)$/)
        if (m) feedback[LETTERS[m[1]]] = m[2].trim()
        else fail(where, `feedback item without option label: "${item.slice(0, 40)}"`)
      }
    }
  }
  if (!answerId) fail(where, 'no correct answer line (תשובה נכונה — …)')
  return { answerId, feedback, principle: principle.join('\n\n') }
}

// Tables to fill: cells the learner fills are written in square brackets with the right value.
// All blanks א or ש → a truth table (tap to toggle). Anything else → a fill table (type a value).
const BLANK = /^\[([^\]]+)\]$/
const CHOICE = /^\{(.+)\}$/

/** A fixed shuffle, so the right option isn't always first and the order is the same on every build. */
function shuffle(list, seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0
    const j = h % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const isFillTable = (b) => b.t === 'table' && b.rows.some((r) => r.some((c) => BLANK.test(c)))

/** Same rule as normalizeCell in app/src/content.ts: numbers compare by value, text ignores case and spacing. */
function normalizeCell(v) {
  const s = String(v)
    .trim()
    .replace(/[\s,₪$€£%]/g, '')
    .replace(/[−–]/g, '-')
    .replace(/[’‘`]/g, "'")
    .replace(/[.!?]+$/, '')
  if (/^-?\d+(\.\d+)?$/.test(s)) return String(Number(s))
  return s.toLowerCase()
}

function parseTableQuestion(blocks, where) {
  const idx = blocks.findIndex(isFillTable)
  const t = blocks[idx]
  // Only one table can be filled. A second one would be shown as raw text ("[{a / b}]"), with no way to answer it.
  if (blocks.slice(idx + 1).some(isFillTable)) fail(where, 'a question can have only one table to fill')
  const values = t.rows.flatMap((r) => r.map((c) => c.match(BLANK)?.[1].trim()).filter((v) => v !== undefined))
  const truth = values.every((v) => v === 'א' || v === 'ש')
  let n = 0
  const rows = t.rows.map((r) =>
    r.map((c) => {
      const m = c.match(BLANK)
      if (!m) return { text: c, blank: false }
      const v = m[1].trim()
      if (truth) return { text: '', blank: true, v: v === 'א' ? 'T' : 'F' }
      // A choice cell: [{right / wrong / wrong}]. The first option is the right one; the app shows them shuffled.
      const ch = v.match(CHOICE)
      if (!ch) return { text: '', blank: true, v }
      const opts = ch[1].split(' / ').map((o) => o.trim())
      if (opts.length < 2) fail(where, `a choice cell needs at least two options: ${v}`)
      if (new Set(opts.map(normalizeCell)).size !== opts.length) fail(where, `a choice cell repeats an option: ${v}`)
      return { text: '', blank: true, v: opts[0], choices: shuffle(opts, `${where}:${n++}`) }
    }),
  )
  const right = rows.flatMap((r) => r.filter((c) => c.blank).map((c) => c.v))
  if (!truth && right.some((v) => v.includes('|'))) fail(where, 'a value to fill cannot contain "|"')
  const answerId = truth ? values.map((v) => (v === 'א' ? 'T' : 'F')).join('') : right.map(normalizeCell).join('|')
  return {
    type: truth ? 'truthTable' : 'fillTable',
    prompt: blocks.slice(0, idx),
    after: blocks.slice(idx + 1),
    table: { head: t.head, rows },
    options: [],
    answerId,
  }
}

/** Feedback for a table question: every paragraph is explanation, and so is each example line of a quote. */
const tableFeedback = (blocks) => ({
  feedback: {},
  principle: blocks
    .flatMap((b) =>
      b.t === 'quote' ? b.blocks : b.t === 'ul' ? b.items.map((item) => ({ t: 'p', text: `- ${item.trim()}` })) : [b],
    )
    .filter((b) => b.t === 'p' && !/^\*\*שאלה \d+\*\*$/.test(b.text))
    .map((b) => b.text)
    .join('\n\n'),
})

// "**מיומנות** · היפוך תנאי" inside a question links it to parallel review questions.
const SKILL = /^\*\*מיומנות\*\*\s*·\s*(.+)$/
// "**רמה** · מתקדמת" marks a harder question: review shows it once the idea was answered right (review-select.ts).
const HARD = /^\*\*רמה\*\*\s*·\s*(.+)$/

/** A question section: prompt blocks, then the options list (or a table to fill). */
function parseQuestionBody(raw, where) {
  const skillBlock = raw.find((b) => b.t === 'p' && SKILL.test(b.text))
  const skill = skillBlock ? skillBlock.text.match(SKILL)[1].trim() : ''
  const hardBlock = raw.find((b) => b.t === 'p' && HARD.test(b.text))
  if (hardBlock && hardBlock.text.match(HARD)[1].trim() !== 'מתקדמת') fail(where, 'the only level to write is "**רמה** · מתקדמת". A question without the line is a basic one')
  if (hardBlock && !skill) fail(where, 'an advanced question needs "**מיומנות** · …"')
  const level = hardBlock ? { advanced: true } : {}
  const blocks = raw.filter((b) => b !== skillBlock && b !== hardBlock)
  if (blocks.some(isFillTable)) return { ...parseTableQuestion(blocks, where), skill, ...level }
  const listIdx = blocks.findIndex((b) => b.t === 'ul')
  if (listIdx < 0) {
    fail(where, 'question has no options list')
    return { prompt: blocks, options: [], skill, ...level }
  }
  return { type: 'choice', prompt: blocks.slice(0, listIdx), options: parseOptions(blocks[listIdx].items, where), skill, ...level }
}

const feedbackFor = (body, blocks, where) =>
  body.type === 'choice' ? parseFeedback(blocks, where) : tableFeedback(blocks)

/** Split quiz feedback details into per-question groups (#### שאלה N, or **שאלה N** paragraphs). */
const ADVICE = /^\*\*המלצה להתקדמות\*\*\s*·\s*/

function splitQuizFeedback(blocks) {
  const groups = []
  for (const b of blocks) {
    const isHead =
      (b.t === 'h' && /^שאלה \d+/.test(b.text)) || (b.t === 'p' && /^\*\*שאלה \d+\*\*$/.test(b.text))
    if (isHead) groups.push([])
    else if (groups.length) groups[groups.length - 1].push(b)
  }
  return groups
}

function parseTransfer(blocks, where) {
  const details = blocks.find((b) => b.t === 'details')
  const prompt = blocks.filter((b) => b.t !== 'details')
  if (!details) {
    fail(where, 'transfer task has no solution')
    return { prompt, solution: [], criteria: [] }
  }
  const idx = details.blocks.findIndex((b) => b.t === 'p' && stripBold(b.text).startsWith('בדיקה עצמית'))
  const solution = idx < 0 ? details.blocks : details.blocks.slice(0, idx)
  const after = idx < 0 ? [] : details.blocks.slice(idx + 1)
  const criteria = after.filter((b) => b.t === 'ul').flatMap((b) => b.items)
  if (!criteria.length) fail(where, 'transfer task has no self-check criteria')
  return { prompt, solution, criteria }
}

/** What every question needs, in a lesson or in an exam. */
function checkQuestion(q, where) {
  checkExercise(q.prompt, where)
  if (q.type !== 'choice') {
    if (!q.principle) fail(q.id, 'table question has no explanation')
    return
  }
  const ids = q.options.map((o) => o.id)
  if (q.options.length < 2) fail(q.id, 'fewer than two options')
  if (q.answerId && !ids.includes(q.answerId)) fail(q.id, `answer ${q.answerId} is not an option`)
  for (const o of ids) if (!q.feedback?.[o]) fail(q.id, `option ${o} has no feedback`)
  if (standsOut(q.options, q.answerId)) ruleBroken('option-length', where, `${q.id}: the right option is much longer than the others`)
}

// ---------- Exams: exams/<id>.md (docs/authoring-guide.md, "מבחן") ----------
// The file name is the exam's id. Answers are saved by question id, so an exam already taken keeps its order.

const EXAM_LESSONS = /^\*\*שיעורים\*\*\s*·\s*([\d,\s]+)$/

function parseExam(id, md, lessons, units) {
  const where = `exams/${id}.md`
  const [pre, sections] = splitAt(blocksFrom(md), 2)
  const title = pre.find((b) => b.t === 'h' && b.depth === 1)?.text ?? ''
  if (!title) fail(where, 'missing "# title"')
  const field = (name) => pre.filter((b) => b.t === 'p').flatMap((b) => stripBold(b.text).split('\n')).map((t) => t.trim().match(new RegExp(`^${name}\\s*·\\s*(.+)$`))?.[1]).find(Boolean) ?? ''
  const range = field('שיעורים').match(/^(\d+)-(\d+)$/)
  if (!range) fail(where, 'missing the lessons it covers (**שיעורים** · 1-14)')
  const exam = { id, title, afterUnit: Number(field('אחרי יחידה')), minutes: Number(field('זמן').match(/^\d+/)?.[0]), from: Number(range?.[1]), to: Number(range?.[2]), prep: [], samples: [], sittings: [] }
  if (!exam.minutes) fail(where, 'missing the time in minutes (**זמן** · 25 דקות)')
  if (!units.some((u) => u.number === exam.afterUnit)) fail(where, 'missing or unknown unit (**אחרי יחידה** · 3)')
  const covered = lessons.filter((l) => l.number >= exam.from && l.number <= exam.to)
  const known = new Set(covered.map((l) => l.number))
  const knownIdeas = new Set(covered.flatMap((l) => l.questions.map((q) => q.skill)).filter(Boolean))

  const question = (q0, qid, scored = true) => {
    const at = `${where} › ${qid}`
    const ideaLine = q0.blocks.find((b) => b.t === 'p' && SKILL.test(b.text))
    const q = { ...q0, blocks: q0.blocks.filter((b) => b !== ideaLine) }
    const ideasFor = (answers) => {
      if (!scored && !ideaLine) return []
      const { ideas, problem } = examIdeas(ideaLine?.text.match(SKILL)[1], answers, knownIdeas)
      if (problem) fail(at, problem)
      return ideas
    }
    const line = q.blocks.find((b) => b.t === 'p' && EXAM_LESSONS.test(b.text))
    const details = q.blocks.find((b) => b.t === 'details')
    // A written question: its <details> holds a model answer and then "**בדיקה עצמית**" with the lines to look for.
    if (details?.blocks.some((b) => b.t === 'p' && stripBold(b.text).startsWith('בדיקה עצמית'))) {
      const { prompt, solution, criteria } = parseTransfer(q.blocks.filter((b) => b !== line), at)
      const own = line ? line.text.match(EXAM_LESSONS)[1].split(',').map(Number) : []
      if (criteria.length > 10) fail(at, 'a written question has at most 10 lines to check')
      if (!solution.length) fail(at, 'a written question needs a model answer')
      if (own.length !== 1 && own.length !== criteria.length) fail(at, `"**שיעורים** ·" needs one lesson, or one for each of the ${criteria.length} lines to check`)
      for (const n of own) if (!known.has(n)) fail(at, `lesson ${n} is not one the exam covers`)
      checkExercise(prompt, at)
      return { id: qid, type: 'writing', prompt, solution, criteria, lessons: own, ideas: ideasFor(criteria.length) }
    }
    const body = parseQuestionBody(q.blocks.filter((b) => b !== details && b !== line), at)
    const out = { id: qid, ...body, ...(details ? feedbackFor(body, details.blocks, at) : (fail(at, 'no feedback'), {})) }
    out.lessons = line ? line.text.match(EXAM_LESSONS)[1].split(',').map(Number) : []
    const blanks = out.table ? out.table.rows.flat().filter((c) => c.blank).length : 1
    if (out.lessons.length !== 1 && out.lessons.length !== blanks) fail(at, `"**שיעורים** ·" needs one lesson, or one for each of the ${blanks} blanks`)
    for (const n of out.lessons) if (!known.has(n)) fail(at, `lesson ${n} is not one the exam covers`)
    out.ideas = ideasFor(blanks)
    checkQuestion(out, at)
    return out
  }
  for (const s of sections) {
    if (s.heading === 'הכנה') exam.prep = s.blocks
    else if (s.heading === 'שאלות לדוגמה') exam.samples = splitAt(s.blocks, 4)[1].map((q, i) => question(q, `exam-${id}-s${i + 1}`, false))
    else if (/^מועד [אב]׳$/.test(s.heading)) {
      const sid = s.heading.includes('א') ? 'a' : 'b'
      let n = 0
      const parts = splitAt(s.blocks, 3)[1].map((part) => {
        const m = part.heading.match(/^(.+?)\s*·\s*(\d+) נקודות$/)
        if (!m) fail(where, `a part heading should be "### שם החלק · 40 נקודות": "${part.heading}"`)
        const [intro, qs] = splitAt(part.blocks, 4)
        return { title: m?.[1] ?? part.heading, points: Number(m?.[2]), intro, questions: qs.map((q) => question(q, `exam-${id}-${sid}-q${++n}`)) }
      })
      for (const x of parts) if (new Set(x.questions.map((q) => q.type === 'writing')).size > 1) fail(where, `"${x.title}": written questions go in a part of their own`)
      const sum = parts.reduce((t, x) => t + x.points, 0)
      if (sum !== 100) fail(where, `${s.heading}: the parts add up to ${sum} points, not 100`)
      exam.sittings.push({ id: sid, parts })
    } else fail(where, `unknown section "${s.heading}"`)
  }
  if (exam.samples.some((q) => q.type === 'writing')) fail(where, 'a sample question cannot be a written one')
  if (!exam.prep.length) fail(where, 'missing "## הכנה"')
  if (exam.sittings.map((s) => s.id).join('') !== 'ab') fail(where, 'an exam has two sittings, "## מועד א׳" and "## מועד ב׳", in this order')
  else {
    // The two sittings are the same exam with other questions: the same parts, points and number of answers.
    const shape = (s) => JSON.stringify(s.parts.map((x) => [x.title, x.points, x.questions.map((q) => q.criteria?.length ?? q.table?.rows.flat().filter((c) => c.blank).length ?? 1)]))
    if (shape(exam.sittings[0]) !== shape(exam.sittings[1])) fail(where, 'the two sittings differ in parts, points or number of answers')
  }
  checkWriting(exam, where)
  return exam
}

/** The marks taken out of each lesson (reinforce.mjs). */
const marksOf = new Map()

function parseLesson(title, blocks, unitNo, file) {
  const m = title.match(/^שיעור (\d+)\s*[—-]\s*(.+)$/)
  const number = Number(m[1])
  // An optional English subtitle after " | ": "## שיעור 6 - הרגלים בעבר ובהווה | Used to · Be used to".
  // The Hebrew name shows everywhere; the subtitle only inside the lesson.
  const [name, subtitle = ''] = m[2].split(/\s+\|\s+/)
  const idPrefix = `u${String(Math.max(unitNo, 1)).padStart(2, '0')}-l`
  const defaultId = idPrefix + String(number).padStart(2, '0')
  const [pre, sections] = splitAt(blocks, 3)
  // A renumbered lesson can keep its saved progress and existing URLs.
  const savedId = pre
    .filter((block) => block.t === 'p')
    .map((block) => stripBold(block.text).match(/^מזהה שיעור קיים\s*·\s*(.*)$/))
    .find(Boolean)?.[1]?.trim()
  if (savedId !== undefined && !new RegExp(`^${idPrefix}\\d{2,}$`).test(savedId)) {
    fail(`${file} › ${defaultId}`, 'existing lesson id must belong to the same unit')
  }
  const id = savedId || defaultId
  const where = `${file} › ${id}`

  const lesson = {
    id,
    unitId: `u${String(unitNo).padStart(2, '0')}`,
    number,
    title: name.trim(),
    subtitle: subtitle.trim(),
    minutes: null,
    /** 1 = בסיסי, 2 = בינוני, 3 = מאתגר */
    level: null,
    objective: '',
    /** Items of a list written right after the objective line, each shown on its own line. */
    objectiveList: [],
    mode: 'practice',
    opening: [],
    recall: null,
    explain: [],
    example: null,
    caseText: [],
    practiceIntro: [],
    questions: [],
    transfer: null,
    /** Key points from a "### סיכום" section; the app falls back to the question principles. */
    summary: [],
    /** Optional "### העשרה — title" cards, e.g. logical notation. */
    enrichments: [],
    /** Prompt for writing a summary from memory, from the paragraphs in "### סיכום". */
    summaryPrompt: '',
    /** "### שאלות חזרה": shown only in spaced review, as parallel versions of questions with the same skill. */
    reviewQuestions: [],
  }

  for (const [bi, b] of pre.entries()) {
    if (b.t !== 'p') continue
    const t = stripBold(b.text)
    const dur = t.match(/^משך משוער\s*·\s*(\d+)/)
    if (dur) lesson.minutes = Number(dur[1])
    const lvl = t.match(/^רמת קושי\s*·\s*(\S+)/)
    if (lvl) {
      const i = LEVELS.indexOf(lvl[1])
      if (i < 0) fail(where, `unknown difficulty "${lvl[1]}" (use ${LEVELS.join(' / ')})`)
      else lesson.level = i + 1
    }
    const other = t.match(/^לא מונח\s*·\s*(.+)$/)
    if (other) lesson.notTerms = other[1].split(',').map((x) => x.trim())
    const obj = t.match(/^מטרת השיעור\s*·\s*([\s\S]+)$/)
    if (obj) {
      lesson.objective = obj[1].trim()
      const next = pre[bi + 1]
      if (next && (next.t === 'ol' || next.t === 'ul')) lesson.objectiveList = next.items
    }
  }

  for (const s of sections) {
    const h = s.heading
    if (h.startsWith('פתיחה')) lesson.opening = s.blocks
    else if (h.startsWith('שחזור קצר')) {
      const d = s.blocks.find((b) => b.t === 'details')
      lesson.recall = { prompt: s.blocks.filter((b) => b.t !== 'details'), answer: d ? d.blocks : [] }
    } else if (h.startsWith('דוגמה מודרכת')) {
      const d = s.blocks.find((b) => b.t === 'details')
      const sub = h.match(/^דוגמה מודרכת\s+[—-]\s+(.+)$/)?.[1] ?? ''
      lesson.example = {
        subtitle: sub,
        blocks: s.blocks.filter((b) => b.t !== 'details'),
        enrichment: d ? { summary: d.summary.replace(/^העשרה אופציונלית\s*[—-]\s*/, ''), blocks: d.blocks } : null,
      }
    } else if (h.startsWith('המקרה')) lesson.caseText = s.blocks
    else if (h.startsWith('תרגול')) {
      const [intro, qs] = splitAt(s.blocks, 4)
      lesson.practiceIntro = intro
      qs.forEach((q, i) => {
        const qWhere = `${where} › ${q.heading}`
        const fbDetails = q.blocks.find((b) => b.t === 'details')
        const body = parseQuestionBody(q.blocks.filter((b) => b.t !== 'details'), qWhere)
        const fb = fbDetails ? feedbackFor(body, fbDetails.blocks, qWhere) : (fail(qWhere, 'no feedback'), {})
        lesson.questions.push({ id: `${id}-q${i + 1}`, ...body, ...fb })
      })
    } else if (h.startsWith('שאלות המבדק')) {
      lesson.mode = 'check'
      const nonDetails = s.blocks.filter((b) => b.t !== 'details')
      const [intro, qs] = splitAt(nonDetails, 4)
      lesson.practiceIntro = intro
      const fbDetails = s.blocks.find((b) => b.t === 'details')
      const groups = fbDetails ? splitQuizFeedback(fbDetails.blocks) : []
      // The advice after the last question is about the whole quiz: it is shown apart from that question's feedback.
      const end = groups.at(-1) ?? []
      const at = end.findIndex((b) => b.t === 'p' && ADVICE.test(b.text))
      if (at >= 0) {
        const [first, ...rest] = end.splice(at)
        lesson.advice = [{ ...first, text: first.text.replace(ADVICE, '') }, ...rest]
      }
      if (groups.length !== qs.length) fail(where, `quiz has ${qs.length} questions but ${groups.length} feedback groups`)
      qs.forEach((q, i) => {
        const qWhere = `${where} › ${q.heading}`
        const body = parseQuestionBody(q.blocks, qWhere)
        const fb = groups[i] ? feedbackFor(body, groups[i], qWhere) : {}
        lesson.questions.push({ id: `${id}-q${i + 1}`, ...body, ...fb })
      })
    } else if (h.startsWith('שאלות חזרה')) {
      const [, qs] = splitAt(s.blocks, 4)
      qs.forEach((q, i) => {
        const qWhere = `${where} › ${h} › ${q.heading}`
        const fbDetails = q.blocks.find((b) => b.t === 'details')
        const body = parseQuestionBody(q.blocks.filter((b) => b.t !== 'details'), qWhere)
        const fb = fbDetails ? feedbackFor(body, fbDetails.blocks, qWhere) : (fail(qWhere, 'no feedback'), {})
        if (!body.skill) fail(qWhere, 'a review question needs "**מיומנות** · …"')
        lesson.reviewQuestions.push({ id: `${id}-r${i + 1}`, ...body, ...fb })
      })
    } else if (h.startsWith('משימת יישום')) lesson.transfer = parseTransfer(s.blocks, where)
    else if (h.startsWith('סיכום')) {
      lesson.summary = s.blocks.filter((b) => b.t === 'ul' || b.t === 'ol').flatMap((b) => b.items)
      lesson.summaryPrompt = s.blocks.filter((b) => b.t === 'p').map((b) => b.text).join(' ')
      if (!lesson.summary.length) fail(where, 'summary section has no bullet list')
    } else if (h.startsWith('העשרה')) {
      lesson.enrichments.push({ title: h.replace(/^העשרה\s*[—-]?\s*/, ''), blocks: s.blocks })
    } else lesson.explain.push({ heading: h, blocks: s.blocks })
  }
  // Chapters, what to remember from each, and quick choices (chapters.mjs).
  const found = takeChapters(lesson)
  for (const m of found.errors) fail(where, m)

  // Which idea each section teaches ("**מלמד** · …"): for the reinforcement lessons, and never shown in the lesson.
  const taken = takeMarks(lesson)
  for (const m of taken.errors) fail(where, m)
  marksOf.set(lesson, taken.marks)
  if (found.chapters.length) {
    lesson.chapters = found.chapters.map((c) => c.name)
    lesson.bookCards = chapterCards(lesson, found.chapters)
  }

  const counter = { n: 0 }
  for (const part of [lesson.opening, lesson.caseText, lesson.example?.blocks ?? [], ...lesson.explain.map((s) => s.blocks), ...lesson.enrichments.map((e) => e.blocks)])
    prepareTools(part, id, counter, where)

  // validation
  if (!lesson.minutes) fail(where, 'missing duration (משך משוער)')
  if (!lesson.level) fail(where, 'missing difficulty (רמת קושי)')
  if (!lesson.objective) fail(where, 'missing objective (מטרת השיעור)')
  if (!lesson.opening.length && !lesson.explain.length) fail(where, 'missing opening (פתיחה)')
  if (lesson.mode === 'practice' && !lesson.explain.length) fail(where, 'missing explanation sections')
  if (lesson.mode === 'practice' && lesson.caseText.length) fail(where, 'only a quiz has a section that starts with "המקרה": it is shown as the case of the quiz, out of its place. Rename it')
  // The heading of an explanation section is short; its conclusion is in the text (docs/teaching-standard.md, סעיף 3).
  const words = (h) => h.split(/\s+/).filter((w) => /[א-תA-Za-z0-9]/.test(w)).length
  const heads = lesson.explain.flatMap((s) => [s.heading, ...s.blocks.filter((b) => b.t === 'h').map((b) => b.text)])
  const long = heads.find((h) => words(h) > 8)
  if (long) ruleBroken('long-heading', where, `a section heading has at most 8 words: "${long}"`)
  if (lesson.mode === 'check' && !lesson.caseText.length) fail(where, 'quiz missing case (המקרה)')
  if (!lesson.questions.length) fail(where, 'no questions')
  // The transfer task (משימת יישום) is optional: a course may leave it out.
  for (const q of [...lesson.questions, ...lesson.reviewQuestions]) checkQuestion(q, where)
  checkWriting(lesson, where)
  for (const bs of [lesson.opening, lesson.example?.blocks ?? [], ...lesson.explain.map((s) => s.blocks)])
    checkExercise(bs.filter((b) => b.t === 'p' && /^\*\*נסה (עכשיו|בעצמך)/.test(b.text)), where)
  return lesson
}

// ---------- Question bank: bank/*.md (docs/authoring-guide.md, "מאגר שאלות") ----------
// "## שיעור 3", and under it "#### שאלה 1". Asked only in free practice, so it is built apart from the course.
// The id comes from the question's place in its lesson, and the answers are saved by it: new questions go at the end.

function parseBank(dir, lessons) {
  const bank = {}
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md')).sort())
    for (const s of splitAt(blocksFrom(readFileSync(join(dir, file), 'utf8')), 2)[1]) {
      const where = `bank/${file} › ${s.heading}`
      const l = lessons.find((x) => x.number === Number(s.heading.match(/^שיעור (\d+)$/)?.[1] ?? NaN))
      if (!l || bank[l.id]) {
        fail(where, l ? 'the lesson already has bank questions' : 'the heading should be "## שיעור 3", with a lesson of the course')
        continue
      }
      // A mistake brings the idea back to the daily review as a question of this same lesson.
      const ideas = new Set([...l.questions, ...l.reviewQuestions].map((q) => q.skill))
      bank[l.id] = splitAt(s.blocks, 4)[1].map((q, i) => {
        const at = `${where} › ${q.heading}`
        const details = q.blocks.find((b) => b.t === 'details')
        const body = parseQuestionBody(q.blocks.filter((b) => b !== details), at)
        const out = { id: `${l.id}-b${i + 1}`, ...body, ...(details ? feedbackFor(body, details.blocks, at) : (fail(at, 'no feedback'), {})) }
        if (!ideas.has(out.skill)) fail(at, `the lesson has no question with the idea "${out.skill}"`)
        checkQuestion(out, at)
        return out
      })
      checkWriting(bank[l.id], where)
    }
  return bank
}

// ---------- Unit metadata from syllabus.md ----------

function readUnits(syllabusMd) {
  const blocks = blocksFrom(syllabusMd)
  const table = blocks.find((b) => b.t === 'table' && b.head[0] === 'יחידה')
  if (!table) throw new Error('unit table not found in syllabus.md')
  return table.rows.map((r) => {
    const m = r[0].match(/^(\d+)\.\s*(.+)$/)
    // optional 4th column: a note shown under the unit, e.g. a recommended prerequisite
    return {
      id: `u${m[1].padStart(2, '0')}`,
      number: Number(m[1]),
      title: m[2].trim(),
      finalTask: r[2],
      note: r[3] ?? '',
      lessonIds: [],
    }
  })
}

// ---------- Glossary ----------
// glossary.md: "## term (english) · שיעור N" followed by the definition.

function readGlossary(md) {
  const [, sections] = splitAt(blocksFrom(md), 2)
  return sections.map((s) => {
    const m = s.heading.match(/^(.+?)\s*\((.+?)\)\s*·\s*שיעור\s*(\d+)$/)
    if (!m) {
      fail('glossary.md', `heading should be "מונח (english) · שיעור N": "${s.heading}"`)
      return null
    }
    if (!s.blocks.length) fail('glossary.md', `"${m[1]}" has no definition`)
    return { term: m[1].trim(), en: m[2].trim(), lesson: Number(m[3]), blocks: s.blocks }
  }).filter(Boolean)
}

// ---------- course.md ----------
// "# Title" followed by "**key** · value" lines, like the lesson header.

const META_KEYS = { 'שם קצר': 'short', 'סוג': 'kind', 'תיאור': 'description', 'מצב': 'status', 'שפת הלימוד': 'language' }
// The language being taught, when it is not Hebrew: the owl then speaks it. Absent = Hebrew.
const LANGUAGES = { 'עברית': 'he', 'אנגלית': 'en' }
// archived: an older edition, hidden from the home screen; its saved progress stays on the device
const STATUS = { 'פורסם': 'published', 'טיוטה': 'draft', 'ארכיון': 'archived' }

function readMeta(md) {
  const blocks = blocksFrom(md)
  const title = blocks.find((b) => b.t === 'h' && b.depth === 1)?.text ?? ''
  const meta = { title, short: '', kind: '', description: '', status: '', language: 'עברית' }
  for (const b of blocks) {
    if (b.t !== 'p') continue
    const m = stripBold(b.text).match(/^(.+?)\s*·\s*([\s\S]+)$/)
    if (m && META_KEYS[m[1].trim()]) meta[META_KEYS[m[1].trim()]] = m[2].trim()
  }
  if (!meta.title) fail('course.md', 'missing "# title"')
  if (!meta.short) meta.short = meta.title
  if (!STATUS[meta.status]) fail('course.md', `status (מצב) should be ${Object.keys(STATUS).join(' / ')}`)
  meta.status = STATUS[meta.status] ?? 'draft'
  if (!LANGUAGES[meta.language]) fail('course.md', `language (שפת הלימוד) should be ${Object.keys(LANGUAGES).join(' / ')}`)
  meta.language = LANGUAGES[meta.language] ?? 'he'
  return meta
}

// ---------- One course ----------

function buildCourse(dir) {
  const lessonsDir = join(dir, 'lessons')
  const meta = readMeta(readFileSync(join(dir, 'course.md'), 'utf8'))
  const lessonFiles = readdirSync(lessonsDir)
    .filter((f) => /^(lesson-00|unit-\d\d)-.*\.md$/.test(f))
    .sort()
  const units = readUnits(readFileSync(join(dir, 'syllabus.md'), 'utf8'))
  const lessons = []

  for (const file of lessonFiles) {
    const md = readFileSync(join(lessonsDir, file), 'utf8')
    const isIntro = file.startsWith('lesson-00')
    // The unit comes from the file name (unit-09-… → 9), so units can have any number of lessons.
    const unitNo = isIntro ? 0 : Number(file.match(/^unit-(\d\d)/)[1])
    // The intro file uses one heading level higher than the unit files.
    const blocks = blocksFrom(md, isIntro ? 1 : 0)
    const [, h2] = splitAt(blocks, 2)
    for (const s of h2) {
      if (!/^שיעור \d+/.test(s.heading)) continue
      lessons.push(parseLesson(s.heading, s.blocks, unitNo, file))
    }
  }

  lessons.sort((a, b) => a.unitId.localeCompare(b.unitId) || a.number - b.number)
  const seen = new Set()
  for (const l of lessons) {
    if (seen.has(l.id)) fail(l.id, 'duplicate lesson id')
    seen.add(l.id)
    const u = units.find((x) => x.id === l.unitId)
    if (!u) fail(l.id, `unit ${l.unitId} not in syllabus`)
    else u.lessonIds.push(l.id)
  }
  for (const u of units) if (!u.lessonIds.length) fail(u.id, 'unit has no lessons')

  // Book mode: optional hand-made split of an explanation into cards (courses/<id>/book-cards.md), one line per lesson:
  //   - u05-l20: 1+2 | 3 | 4 | 5 — why
  // Numbers are the lesson's "###" sections in order, "|" starts a new card, "+" keeps sections on one card.
  // A section can be cut at one of its "####" headings: "1 | 1@3. כשמשהו" (the second card starts at the
  // heading that begins with that text). A lesson without a line gets the automatic split (app/src/lesson/Book.tsx).
  const cardsFile = join(dir, 'book-cards.md')
  if (existsSync(cardsFile)) {
    for (const line of readFileSync(cardsFile, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^-\s*`?([\w-]+)`?:\s*(.+?)\s*(?:\s—\s.*)?$/)
      if (!m) continue
      const l = lessons.find((x) => x.id === m[1])
      if (!l) fail('book-cards.md', `no lesson ${m[1]}`)
      if (l?.chapters) fail('book-cards.md', `${m[1]} is divided by its chapters: take its line out`)
      const cards = m[2].split('|').map((c) =>
        c.split('+').map((item) => {
          const [n, at] = item.trim().split('@')
          const s = Number(n) - 1
          const blocks = l.explain[s]?.blocks ?? []
          const from = at ? blocks.findIndex((b) => b.t === 'h' && b.text.trim().startsWith(at.trim())) : 0
          if (from < 0) fail('book-cards.md', `${m[1]}: no heading "${at}" in section ${n}`)
          return { s, from, to: blocks.length }
        }),
      )
      const flat = cards.flat()
      flat.forEach((x, i) => {
        if (flat[i + 1]?.s === x.s) x.to = flat[i + 1].from
      })
      const order = [...new Set(flat.map((x) => x.s))]
      if (order.length !== l.explain.length || order.some((n, i) => n !== i) || flat.some((x) => x.from >= x.to))
        fail('book-cards.md', `${m[1]}: every section 1-${l.explain.length} in order, each piece non-empty`)
      l.bookCards = cards
    }
  }

  // The glossary is optional: a new course can start without one.
  const glossaryFile = join(dir, 'glossary.md')
  const glossary = existsSync(glossaryFile) ? readGlossary(readFileSync(glossaryFile, 'utf8')) : []
  checkWriting(glossary, 'glossary.md › glossary')
  const terms = new Set()
  for (const g of glossary) {
    if (terms.has(g.term)) fail('glossary.md', `duplicate term "${g.term}"`)
    terms.add(g.term)
    const l = lessons.find((x) => x.number === g.lesson)
    if (!l) fail('glossary.md', `"${g.term}" points to missing lesson ${g.lesson}`)
    else g.lessonId = l.id
  }
  glossary.sort((a, b) => a.term.localeCompare(b.term, 'he'))

  // Every lesson a term appears in, besides the one that introduces it (for the term sheet).
  const lessonText = new Map(lessons.map((l) => [l.id, JSON.stringify([l.opening, l.explain, l.example, l.caseText, l.enrichments])]))
  // Same matching as the app (Text.tsx): the definite article may appear inside a multi-word term, Latin in any case.
  for (const g of glossary) {
    const re = new RegExp(`(^|[^א-תA-Za-z])[והבלמשכ]{0,2}${g.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ (?=[א-ת])/g, ' ה?')}${/[A-Za-z]$/.test(g.term) ? 's?' : ''}(?![א-תA-Za-z])`, 'i')
    g.appearsIn = lessons.filter((l) => l.id !== g.lessonId && re.test(lessonText.get(l.id))).map((l) => l.id)
  }

  // Parallel review questions must share a skill with a question learners actually practise.
  const skills = new Set(lessons.flatMap((l) => l.questions.map((q) => q.skill).filter(Boolean)))
  for (const l of lessons)
    for (const q of l.reviewQuestions)
      if (q.skill && !skills.has(q.skill)) fail(q.id, `no practice question has the skill "${q.skill}"`)
  // Optional pathways (pathways.md, see pathways.mjs): checked against the built course, kept apart from the lessons.
  let pathways
  const planFile = join(dir, 'pathways.md')
  if (existsSync(planFile)) {
    try {
      pathways = compilePlan({ schemaVersion: 1, units, lessons, glossary }, readFileSync(planFile, 'utf8')).pathways
    } catch (e) {
      fail('pathways.md', e.message)
    }
  }
  // Optional interludes (interludes.md, see interludes.mjs, package ד): checked against the built course.
  let interludes
  let interludePlans
  const interludeFile = join(dir, 'interludes.md')
  // Package י: more plans may sit in courses/<id>/interludes/*.md, one file per unit, read after interludes.md.
  const interludeDir = join(dir, 'interludes')
  const interludeFiles = [
    ...(existsSync(interludeFile) ? [interludeFile] : []),
    ...(existsSync(interludeDir) ? readdirSync(interludeDir).filter((f) => f.endsWith('.md')).sort().map((f) => join(interludeDir, f)) : []),
  ]
  if (interludeFiles.length) {
    try {
      ;({ interludes, interludePlans } = compileInterludes({ units, lessons }, interludeFiles.map((f) => readFileSync(f, 'utf8')).join('\n\n')))
    } catch (e) {
      fail('interludes.md', e.message)
    }
  }
  // Optional Socratic sequences (socratic.md, see socratic.mjs, package ו).
  let socratic
  const socraticFile = join(dir, 'socratic.md')
  // Package י: more sequences may sit in courses/<id>/socratic/*.md, one file per unit, read after socratic.md.
  const socraticDir = join(dir, 'socratic')
  const socraticFiles = [
    ...(existsSync(socraticFile) ? [socraticFile] : []),
    ...(existsSync(socraticDir) ? readdirSync(socraticDir).filter((f) => f.endsWith('.md')).sort().map((f) => join(socraticDir, f)) : []),
  ]
  if (socraticFiles.length) {
    try {
      socratic = compileSocratic({ units, lessons }, socraticFiles.map((f) => readFileSync(f, 'utf8')).join('\n\n')).socratic
    } catch (e) {
      fail('socratic.md', e.message)
    }
  }
  // Optional timeline (timeline.md, see timeline.mjs): people in the order they lived.
  let timeline
  const timelineFile = join(dir, 'timeline.md')
  if (existsSync(timelineFile)) {
    const read = parseTimeline(readFileSync(timelineFile, 'utf8'), lessons)
    for (const m of read.errors) fail('timeline.md', m)
    timeline = read.timeline
  }
  // Optional exams (exams/<id>.md).
  const examDir = join(dir, 'exams')
  const exams = existsSync(examDir)
    ? readdirSync(examDir).filter((f) => /^[a-z][a-z0-9-]*\.md$/.test(f)).sort().map((f) => parseExam(f.slice(0, -3), readFileSync(join(examDir, f), 'utf8'), lessons, units)).sort((a, b) => a.afterUnit - b.afterUnit)
    : []
  // Reinforcement lessons, from the marks in the lessons and the optional highlights of reinforce.md (see reinforce.mjs).
  let reinforce
  const reinforceFile = join(dir, 'reinforce.md')
  if (!NOT_MARKED.includes(basename(dir))) {
    const read = compileReinforce(existsSync(reinforceFile) ? blocksFrom(readFileSync(reinforceFile, 'utf8')) : null, splitAt, { units, lessons, marks: lessons.flatMap((l) => marksOf.get(l)) })
    for (const m of read.errors) fail(`${basename(dir)} › reinforcement`, m)
    reinforce = read.reinforce
    checkWriting(reinforce, 'reinforce.md › reinforce')
  }
  if (interludePlans ?? interludes) checkWriting(interludePlans ?? interludes, 'interludes.md › interludes')
  if (socratic) checkWriting(socratic, 'socratic.md › socratic')

  const bankDir = join(dir, 'bank')
  const bank = existsSync(bankDir) ? parseBank(bankDir, lessons) : undefined

  return { meta, units, lessons, glossary, pathways, interludes, interludePlans, socratic, timeline, exams, reinforce, bank }
}

// ---------- Main ----------

// Course ids share the hash routes with app pages (#/<course>/…, #/settings).
const RESERVED = new Set(['courses', 'practice', 'feedback', 'search', 'settings', 'lesson', 'syllabus', 'glossary', 'timeline', 'summaries', 'notes', 'review'])
const ids = readdirSync(COURSES_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()

const built = []
for (const id of ids) {
  openCourse(id)
  if (!/^[a-z][a-z0-9-]*$/.test(id)) fail('folder', 'course folder names are lowercase English, digits and dashes')
  if (RESERVED.has(id)) fail('folder', `"${id}" is reserved for an app page`)
  if (!existsSync(join(COURSES_DIR, id, 'course.md'))) {
    fail('folder', 'missing course.md')
    continue
  }
  try {
    built.push({ id, ...buildCourse(join(COURSES_DIR, id)) })
  } catch (e) {
    fail('build', e.message)
  }
}
openCourse('')
if (!built.length) fail('courses', 'no courses found')
checkBaseline()
buildTanakh(fail) // checked here, and written below, after the old files are removed

if (errors.length) {
  console.error(`Content errors (${errors.length}):\n- ` + errors.join('\n- '))
  process.exit(1)
}

rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(join(OUT_DIR, 'courses'), { recursive: true })
mkdirSync(join(OUT_DIR, 'bank'), { recursive: true })
const catalog = []
// The text the search looks in, for every published course (search-index.mjs).
const searchIndex = []
for (const { id, meta, units, lessons, glossary, pathways, interludes, interludePlans, socratic, timeline, exams, reinforce, bank } of built) {
  // A course without pathways.md, interludes.md or socratic.md is written exactly as before: no empty field.
  const course = {
    schemaVersion: 1,
    units,
    lessons,
    glossary,
    ...(pathways ? { pathways } : {}),
    ...(interludes ? { interludes } : {}),
    // Package י: every plan, the first one also as interludes above (older code and tests read that one).
    ...(interludePlans && interludePlans.length > 1 ? { interludePlans } : {}),
    ...(socratic ? { socratic } : {}),
    ...(timeline ? { timeline } : {}),
    ...(exams.length ? { exams } : {}),
    ...(reinforce ? { reinforce } : {}),
  }
  writeFileSync(join(OUT_DIR, 'courses', `${id}.json`), JSON.stringify(course, null, 1))
  if (bank) writeFileSync(join(OUT_DIR, 'bank', `${id}.json`), JSON.stringify(bank))
  const q = lessons.reduce((n, l) => n + l.questions.length, 0)
  // A short lesson list, so the academy home can show progress and the next lesson without loading the course.
  const index = lessons.map((l) => ({ id: l.id, number: l.number, title: l.title, subtitle: l.subtitle, minutes: l.minutes, level: l.level, mode: l.mode, q: l.questions.length, r: l.reviewQuestions.length, s: l.explain.length }))
  if (meta.status === 'published') searchIndex.push(searchCourse({ id, lessons, glossary }))
  catalog.push({ id, ...meta, lessons: lessons.length, units: units.length, index, terms: glossary.map((g) => g.term), exams: exams.map((e) => ({ id: e.id, title: e.title, from: e.from, to: e.to, minutes: e.minutes })) })
  console.log(
    `${id}: ${lessons.length} lessons, ${q} questions, ${units.length} units, ${glossary.length} glossary terms${meta.status === 'published' ? '' : ` (${meta.status})`}`,
  )
}
writeFileSync(join(OUT_DIR, 'catalog.json'), JSON.stringify(catalog, null, 1))
writeFileSync(join(OUT_DIR, 'search.json'), JSON.stringify(searchIndex))
console.log(`-> src/content/ (${catalog.length} courses)`)
if (warnings.length) console.log(`To improve (${warnings.length}), see docs/authoring-guide.md:\n- ` + warnings.join('\n- '))

buildTanakh(fail, join(OUT_DIR, 'tanakh'))

// Proofreading: English words that merge across punctuation in a Hebrew sentence (see proof.mjs).
const proof = []
for (const { id, lessons, glossary, interludes, socratic, timeline, exams, reinforce, bank } of built) {
  const report = (path, ex) => proof.push(`${id} ${path}: …${ex}…`)
  for (const l of lessons) proofValue(l, l.id, report)
  proofValue(glossary, 'glossary', report)
  if (interludes) proofValue(interludes.items, 'interludes', report)
  if (socratic) proofValue(socratic, 'socratic', report)
  if (timeline) proofValue(timeline, 'timeline', report)
  if (exams.length) proofValue(exams, 'exams', report)
  if (reinforce) proofValue(reinforce, 'reinforce', report)
  if (bank) proofValue(bank, 'bank', report)
}
// A failed check stops the build, so text like this never reaches the app.
if (proof.length) {
  console.error(`\nProofreading (${proof.length}): two English words with only punctuation between them read as one run.\nSeparate them with a Hebrew word (docs/authoring-guide.md):\n- ` + proof.join('\n- '))
  process.exit(1)
}
