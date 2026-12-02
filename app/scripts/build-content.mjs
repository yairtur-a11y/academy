// Converts every course under ../../courses (the single source of truth) into
// src/content/courses/<id>.json, plus src/content/catalog.json listing the courses.
// Fails the build on any content error.
//
//   node scripts/build-content.mjs

import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmTable } from 'micromark-extension-gfm-table'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'

const here = dirname(fileURLToPath(import.meta.url))
// courses/<id>/course.md (title, status), syllabus.md (unit titles), glossary.md, lessons/*.md
const COURSES_DIR = resolve(here, '..', '..', 'courses')
const LEVELS = ['בסיסי', 'בינוני', 'מאתגר']
const OUT_DIR = resolve(here, '..', 'src', 'content')
const errors = []
let currentCourse = ''
const fail = (where, msg) => errors.push(`${currentCourse ? currentCourse + ' › ' : ''}${where}: ${msg}`)

// ---------- Markdown -> simple block tree ----------

function inline(nodes) {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return n.value
        case 'strong':
          return `**${inline(n.children)}**`
        case 'emphasis':
        case 'link':
        case 'delete':
          return inline(n.children)
        case 'inlineCode':
          // `formula` stays marked so the app can show it as an isolated left-to-right run
          return '`' + n.value + '`'
        case 'break':
          return '\n'
        default:
          return ''
      }
    })
    .join('')
}

const listItemText = (item) =>
  item.children.map((c) => (c.type === 'paragraph' ? inline(c.children) : '')).join(' ').trim()

/** Turn mdast children into a token stream, splitting raw <details> html into open/close tokens. */
function tokens(children) {
  const out = []
  for (const n of children) {
    if (n.type === 'html') {
      const re = /<\/details>|<details>\s*(?:<summary>([\s\S]*?)<\/summary>)?/g
      let m
      while ((m = re.exec(n.value))) {
        if (m[0] === '</details>') out.push({ k: 'close' })
        else out.push({ k: 'open', summary: (m[1] ?? '').trim() })
      }
      continue
    }
    out.push({ k: 'node', n })
  }
  return out
}

function toBlock(n, headingShift) {
  switch (n.type) {
    case 'heading':
      return { t: 'h', depth: n.depth + headingShift, text: inline(n.children).trim() }
    case 'paragraph':
      return { t: 'p', text: inline(n.children).trim() }
    case 'blockquote':
      return { t: 'quote', blocks: n.children.map((c) => toBlock(c, headingShift)).filter(Boolean) }
    case 'list':
      return { t: n.ordered ? 'ol' : 'ul', items: n.children.map(listItemText) }
    case 'table': {
      const [head, ...rows] = n.children.map((r) => r.children.map((c) => inline(c.children).trim()))
      return { t: 'table', head, rows, align: n.align ?? [] }
    }
    case 'thematicBreak':
      return null
    default:
      return null
  }
}

function blocksFrom(md, headingShift = 0) {
  const tree = fromMarkdown(md, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] })
  const root = []
  const stack = [root]
  for (const tok of tokens(tree.children)) {
    const top = stack[stack.length - 1]
    if (tok.k === 'open') {
      const d = { t: 'details', summary: tok.summary, blocks: [] }
      top.push(d)
      stack.push(d.blocks)
    } else if (tok.k === 'close') {
      if (stack.length > 1) stack.pop()
    } else {
      const b = toBlock(tok.n, headingShift)
      if (b) top.push(b)
    }
  }
  return root
}

/** Split a block list at headings of the given depth. Returns [preamble, [{heading, blocks}]]. */
function splitAt(blocks, depth) {
  const pre = []
  const sections = []
  for (const b of blocks) {
    if (b.t === 'h' && b.depth === depth) sections.push({ heading: b.text, blocks: [] })
    else (sections.length ? sections[sections.length - 1].blocks : pre).push(b)
  }
  return [pre, sections]
}

// ---------- Course structure ----------

const LETTERS = { 'א': 'a', 'ב': 'b', 'ג': 'c', 'ד': 'd', 'ה': 'e' }
const stripBold = (s) => s.replace(/\*\*/g, '').trim()

function parseOptions(items, where) {
  return items.map((raw, i) => {
    const m = raw.match(/^([א-ה])[׳']\.\s*([\s\S]*)$/)
    if (!m) {
      fail(where, `option ${i + 1} has no Hebrew letter label: "${raw.slice(0, 40)}"`)
      return { id: String(i), label: '?', text: raw }
    }
    return { id: LETTERS[m[1]], label: `${m[1]}׳`, text: m[2].trim() }
  })
}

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
    } else if (b.t === 'ul') {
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

// Truth-table questions: a table whose cells to fill are written [א] (true) or [ש] (false).
const BLANK = /^\[(א|ש)\]$/
const isTruthTable = (b) => b.t === 'table' && b.rows.some((r) => r.some((c) => BLANK.test(c)))

function parseTruthTable(blocks, where) {
  const idx = blocks.findIndex(isTruthTable)
  const t = blocks[idx]
  const rows = t.rows.map((r) =>
    r.map((c) => {
      const m = c.match(BLANK)
      if (m) return { text: '', blank: true, v: m[1] === 'א' ? 'T' : 'F' }
      return { text: c, blank: false }
    }),
  )
  const answerId = rows.flatMap((r) => r.filter((c) => c.blank).map((c) => c.v)).join('')
  if (!answerId) fail(where, 'truth table has no cells to fill')
  return {
    type: 'truthTable',
    prompt: blocks.slice(0, idx),
    after: blocks.slice(idx + 1),
    table: { head: t.head, rows },
    options: [],
    answerId,
  }
}

/** Feedback for a truth-table question: every paragraph is explanation. */
const tableFeedback = (blocks) => ({
  feedback: {},
  principle: blocks
    .filter((b) => b.t === 'p' && !/^\*\*שאלה \d+\*\*$/.test(b.text))
    .map((b) => b.text)
    .join('\n\n'),
})

/** A question section: prompt blocks, then the options list (or a truth table to fill). */
function parseQuestionBody(blocks, where) {
  if (blocks.some(isTruthTable)) return parseTruthTable(blocks, where)
  const listIdx = blocks.findIndex((b) => b.t === 'ul')
  if (listIdx < 0) {
    fail(where, 'question has no options list')
    return { prompt: blocks, options: [] }
  }
  return { type: 'choice', prompt: blocks.slice(0, listIdx), options: parseOptions(blocks[listIdx].items, where) }
}

const feedbackFor = (body, blocks, where) =>
  body.type === 'truthTable' ? tableFeedback(blocks) : parseFeedback(blocks, where)

/** Split quiz feedback details into per-question groups (#### שאלה N, or **שאלה N** paragraphs). */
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

function parseLesson(title, blocks, unitNo, file) {
  const m = title.match(/^שיעור (\d+)\s*[—-]\s*(.+)$/)
  const number = Number(m[1])
  const id = `u${String(Math.max(unitNo, 1)).padStart(2, '0')}-l${String(number).padStart(2, '0')}`
  const where = `${file} › ${id}`
  const [pre, sections] = splitAt(blocks, 3)

  const lesson = {
    id,
    unitId: `u${String(unitNo).padStart(2, '0')}`,
    number,
    title: m[2].trim(),
    minutes: null,
    /** 1 = בסיסי, 2 = בינוני, 3 = מאתגר */
    level: null,
    objective: '',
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
  }

  for (const b of pre) {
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
    const obj = t.match(/^מטרת השיעור\s*·\s*([\s\S]+)$/)
    if (obj) lesson.objective = obj[1].trim()
  }

  for (const s of sections) {
    const h = s.heading
    if (h.startsWith('פתיחה')) lesson.opening = s.blocks
    else if (h.startsWith('שחזור קצר')) {
      const d = s.blocks.find((b) => b.t === 'details')
      lesson.recall = { prompt: s.blocks.filter((b) => b.t !== 'details'), answer: d ? d.blocks : [] }
    } else if (h.startsWith('דוגמה מודרכת')) {
      const d = s.blocks.find((b) => b.t === 'details')
      const sub = h.split(/\s+—\s+/)[1] ?? ''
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
      if (groups.length !== qs.length) fail(where, `quiz has ${qs.length} questions but ${groups.length} feedback groups`)
      qs.forEach((q, i) => {
        const qWhere = `${where} › ${q.heading}`
        const body = parseQuestionBody(q.blocks, qWhere)
        const fb = groups[i] ? feedbackFor(body, groups[i], qWhere) : {}
        lesson.questions.push({ id: `${id}-q${i + 1}`, ...body, ...fb })
      })
    } else if (h.startsWith('משימת יישום')) lesson.transfer = parseTransfer(s.blocks, where)
    else if (h.startsWith('סיכום')) {
      lesson.summary = s.blocks.filter((b) => b.t === 'ul' || b.t === 'ol').flatMap((b) => b.items)
      if (!lesson.summary.length) fail(where, 'summary section has no bullet list')
    } else if (h.startsWith('העשרה')) {
      lesson.enrichments.push({ title: h.replace(/^העשרה\s*[—-]?\s*/, ''), blocks: s.blocks })
    } else lesson.explain.push({ heading: h, blocks: s.blocks })
  }

  // validation
  if (!lesson.minutes) fail(where, 'missing duration (משך משוער)')
  if (!lesson.level) fail(where, 'missing difficulty (רמת קושי)')
  if (!lesson.objective) fail(where, 'missing objective (מטרת השיעור)')
  if (!lesson.opening.length && !lesson.explain.length) fail(where, 'missing opening (פתיחה)')
  if (lesson.mode === 'practice' && !lesson.explain.length) fail(where, 'missing explanation sections')
  if (lesson.mode === 'check' && !lesson.caseText.length) fail(where, 'quiz missing case (המקרה)')
  if (!lesson.questions.length) fail(where, 'no questions')
  if (!lesson.transfer) fail(where, 'missing transfer task (משימת יישום)')
  for (const q of lesson.questions) {
    if (q.type === 'truthTable') {
      if (!q.principle) fail(q.id, 'truth table has no explanation')
      continue
    }
    const ids = q.options.map((o) => o.id)
    if (q.options.length < 2) fail(q.id, 'fewer than two options')
    if (q.answerId && !ids.includes(q.answerId)) fail(q.id, `answer ${q.answerId} is not an option`)
    for (const o of ids) if (!q.feedback?.[o]) fail(q.id, `option ${o} has no feedback`)
  }
  return lesson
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

const META_KEYS = { 'שם קצר': 'short', 'סוג': 'kind', 'תיאור': 'description', 'מצב': 'status' }
const STATUS = { 'פורסם': 'published', 'טיוטה': 'draft' }

function readMeta(md) {
  const blocks = blocksFrom(md)
  const title = blocks.find((b) => b.t === 'h' && b.depth === 1)?.text ?? ''
  const meta = { title, short: '', kind: '', description: '', status: '' }
  for (const b of blocks) {
    if (b.t !== 'p') continue
    const m = stripBold(b.text).match(/^(.+?)\s*·\s*([\s\S]+)$/)
    if (m && META_KEYS[m[1].trim()]) meta[META_KEYS[m[1].trim()]] = m[2].trim()
  }
  if (!meta.title) fail('course.md', 'missing "# title"')
  if (!meta.short) meta.short = meta.title
  if (!STATUS[meta.status]) fail('course.md', `status (מצב) should be ${Object.keys(STATUS).join(' / ')}`)
  meta.status = STATUS[meta.status] ?? 'draft'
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

  lessons.sort((a, b) => a.number - b.number)
  const seen = new Set()
  for (const l of lessons) {
    if (seen.has(l.id)) fail(l.id, 'duplicate lesson id')
    seen.add(l.id)
    const u = units.find((x) => x.id === l.unitId)
    if (!u) fail(l.id, `unit ${l.unitId} not in syllabus`)
    else u.lessonIds.push(l.id)
  }
  for (const u of units) if (!u.lessonIds.length) fail(u.id, 'unit has no lessons')

  // The glossary is optional: a new course can start without one.
  const glossaryFile = join(dir, 'glossary.md')
  const glossary = existsSync(glossaryFile) ? readGlossary(readFileSync(glossaryFile, 'utf8')) : []
  const terms = new Set()
  for (const g of glossary) {
    if (terms.has(g.term)) fail('glossary.md', `duplicate term "${g.term}"`)
    terms.add(g.term)
    const l = lessons.find((x) => x.number === g.lesson)
    if (!l) fail('glossary.md', `"${g.term}" points to missing lesson ${g.lesson}`)
    else g.lessonId = l.id
  }
  glossary.sort((a, b) => a.term.localeCompare(b.term, 'he'))
  return { meta, units, lessons, glossary }
}

// ---------- Main ----------

// Course ids share the hash routes with app pages (#/<course>/…, #/settings).
const RESERVED = new Set(['settings', 'lesson', 'syllabus', 'glossary', 'summaries', 'notes', 'review'])
const ids = readdirSync(COURSES_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()

const built = []
for (const id of ids) {
  currentCourse = id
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
currentCourse = ''
if (!built.length) fail('courses', 'no courses found')

if (errors.length) {
  console.error(`Content errors (${errors.length}):\n- ` + errors.join('\n- '))
  process.exit(1)
}

rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(join(OUT_DIR, 'courses'), { recursive: true })
const catalog = []
for (const { id, meta, units, lessons, glossary } of built) {
  writeFileSync(join(OUT_DIR, 'courses', `${id}.json`), JSON.stringify({ schemaVersion: 1, units, lessons, glossary }, null, 1))
  const q = lessons.reduce((n, l) => n + l.questions.length, 0)
  // A short lesson list, so the academy home can show progress and the next lesson without loading the course.
  const index = lessons.map((l) => ({ id: l.id, number: l.number, title: l.title, minutes: l.minutes, level: l.level, mode: l.mode }))
  catalog.push({ id, ...meta, lessons: lessons.length, units: units.length, index })
  console.log(
    `${id}: ${lessons.length} lessons, ${q} questions, ${units.length} units, ${glossary.length} glossary terms${meta.status === 'draft' ? ' (draft)' : ''}`,
  )
}
writeFileSync(join(OUT_DIR, 'catalog.json'), JSON.stringify(catalog, null, 1))
console.log(`-> src/content/ (${catalog.length} courses)`)
