// Converts every course under ../../courses (the single source of truth) into
// src/content/courses/<id>.json, plus src/content/catalog.json listing the courses.
// Fails the build on any content error.
//
//   node scripts/build-content.mjs

import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmTable } from 'micromark-extension-gfm-table'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { proofValue } from './proof.mjs'
import { examIdeas } from './exam-ideas.mjs'
import { compileReinforce, NOT_MARKED, takeMarks } from './reinforce.mjs'
import { parseEffect, parseRead } from './reading-tools.mjs'
import { parseGame } from './game-tool.mjs'
import { parseArgument } from './argument.mjs'
import { parseTimeline } from './timeline.mjs'
import { compilePlan } from './pathways.mjs'
import { compileInterludes } from './interludes.mjs'
import { compileSocratic } from './socratic.mjs'
import { standsOut } from './option-length.mjs'
import { searchCourse } from './search-index.mjs'

const here = dirname(fileURLToPath(import.meta.url))
// courses/<id>/course.md (title, status), syllabus.md (unit titles), glossary.md, lessons/*.md
const COURSES_DIR = resolve(here, '..', '..', 'courses')
const LEVELS = ['בסיסי', 'בינוני', 'מאתגר']
const OUT_DIR = resolve(here, '..', 'src', 'content')
const errors = []
let currentCourse = ''
const fail = (where, msg) => errors.push(`${currentCourse ? currentCourse + ' › ' : ''}${where}: ${msg}`)
// Something older lessons may still lack: reported, and the build goes on (see the quality ratchet below).
const warnings = []
const warn = (where, msg) => warnings.push(`${currentCourse ? currentCourse + ' › ' : ''}${where}: ${msg}`)

// ---------- The quality ratchet (docs/teaching-standard.md) ----------
// A rule of the standard that older lessons still break lists those lessons in courses/quality-baseline.json.
// A listed lesson gets a warning until it is fixed. Any other lesson, new or rewritten, fails the build.
// Once a listed lesson meets the rule, the build fails until it is taken off the list, so a fixed lesson
// can't slip back by mistake. The list can only shrink: quality only goes up.
const BASELINE_FILE = resolve(COURSES_DIR, 'quality-baseline.json')
const baseline = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : {}
const broken = new Map() // rule -> the "course:lesson" keys that break it in this build
function ruleBroken(rule, where, msg) {
  const key = `${currentCourse}:${where.split(' › ')[1]}`
  if (!broken.has(rule)) broken.set(rule, new Set())
  broken.get(rule).add(key)
  if (baseline[rule]?.lessons?.includes(key)) warn(where, msg)
  else fail(where, `${msg}. Required in every new or rewritten lesson (docs/teaching-standard.md)`)
}
function checkBaseline() {
  for (const [rule, { lessons = [] }] of Object.entries(baseline))
    for (const key of lessons)
      if (!broken.get(rule)?.has(key))
        fail('quality-baseline.json', `${key} now meets "${rule}" (or no longer exists): take it off the list`)
}

// Punctuation and layout (docs/teaching-standard.md, סעיפים 4 ו-7). `x` is any built content: a lesson, a glossary.
function checkWriting(x, where) {
  const text = JSON.stringify(x)
  const inside = text.match(/.{0,40}(?<!\.)\.(\*\*)?״/) ?? text.match(/.{0,40}(?<!\.)\.\)(?!\s?[,.;:?!])/)
  if (inside) ruleBroken('period-inside', where, `the full stop comes after the closing quotation mark or bracket: "${inside[0]}"`)
  // The owner's spelling, 23.12.2026: דו״ח and דו״חות, never דוח.
  const report = text.match(/.{0,30}(?<![א-ת])[ושכמבלה]{0,4}דוח(ות)?(?![א-ת])/)
  if (report) ruleBroken('report-spelling', where, `write דו״ח, not דוח: "${report[0]}"`)
  // A bold word is bold from its first letter: **שמישהו**, not ש**מישהו**.
  const half = text.match(/(?<![א-ת*])[א-ת]{1,3}\*\*(?=[א-ת])[^*]{1,60}\*\*/)
  if (half) ruleBroken('whole-word-bold', where, `a bold word is bold from its first letter: "${half[0]}"`)
  // A reference names the thing: "the second question" alone makes the reader recall which one that was.
  const ordinal = text.match(/.{0,30}השאלה (הראשונה|השנייה|השלישית)(?!,| היא | שואלת|:| \()/)
  if (ordinal) ruleBroken('ordinal-reference', where, `say what the question is, not only its number: "${ordinal[0]}"`)
}
/** An exercise: a quoted sentence ends its paragraph, and in a long paragraph the question starts a new one. */
function checkExercise(blocks, where) {
  for (const b of blocks) {
    if (b.t !== 'p') continue
    const quoted = b.text.match(/״(?:[^״\s]+\s+){4,}[^״]*״\.\s+\S.{0,30}/)
    const asked = b.text.length >= 130 && /[^?.]{8}\.\s+[^.?״]+\?$/.test(b.text) && !/שאל את עצמך|אחר כך/.test(b.text)
    if (quoted || asked) ruleBroken('exercise-one-paragraph', where, `an exercise in one running paragraph: "${(quoted?.[0] ?? b.text).slice(-90)}"`)
  }
}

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
    case 'code':
      // ```evidence, ```case … — an interactive tool, parsed when the lesson is assembled
      // ```clause — contract wording in English, shown left-to-right. Line breaks are joined into one paragraph
      if (n.lang === 'clause') return { t: 'clause', text: n.value.replace(/\s*\n\s*/g, ' ').trim() }
      return TOOL_KINDS.has(n.lang) ? { t: 'tool', kind: n.lang, src: n.value } : null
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

// ---------- Interactive tools: ```evidence, ```roles, ```fix, ```order, ```compare, ```case ----------
// The fence holds Markdown. Paragraphs that start with a known field name and a colon ("הסבר: …")
// begin that field; everything up to the next field belongs to it.

const TOOL_KINDS = new Set(['evidence', 'roles', 'fix', 'order', 'compare', 'case', 'simulate', 'read', 'effect', 'game', 'argument'])
const FIELD_NAMES = ['קביעה', 'תפקידים', 'תיקונים', 'תשובה', 'בדיקה עצמית', 'הסבר', 'סדר גמיש', 'שאלה', 'דיון', 'ניתוח']
const FIELD = new RegExp(`^(${FIELD_NAMES.join('|')}):\\s*([\\s\\S]*)$`)

// One-line fields hold only their own line; what follows them belongs to the main part again.
const LINE_FIELDS = new Set(['קביעה', 'תפקידים', 'תשובה', 'סדר גמיש'])

/** Splits blocks into the main part (outside any field) and the fields: { name: { text, blocks } }. */
function fields(blocks, names = null, lineNames = null) {
  const field = names ? new RegExp(`^(${names.join('|')}):\\s*([\\s\\S]*)$`) : FIELD
  const line = lineNames ? new Set(lineNames) : LINE_FIELDS
  const pre = []
  const out = {}
  let cur = null
  for (const b of blocks) {
    const m = b.t === 'p' ? b.text.replace(/^\*\*([^*]+?):\*\*/, '$1:').match(field) : null
    if (m) {
      const f = (out[m[1]] = { text: m[2].trim(), blocks: m[2].trim() ? [{ t: 'p', text: m[2].trim() }] : [] })
      cur = line.has(m[1]) ? null : f
    } else if (cur) cur.blocks.push(b)
    else pre.push(b)
  }
  return [pre, out]
}

/** "[x] text" list items → { mark, text }. */
const ITEM = /^\[([^\]]*)\]\s*([\s\S]+)$/
function markedItems(list, where) {
  return list.items.map((raw) => {
    const m = raw.match(ITEM)
    if (!m) {
      fail(where, `item should start with [x], [ ] or a role in brackets: "${raw.slice(0, 40)}"`)
      return { mark: '', text: raw }
    }
    return { mark: m[1].trim(), text: m[2].trim() }
  })
}

const isChecked = (mark) => /^[xX✓✔]$/.test(mark)
const lastList = (blocks) => {
  for (let i = blocks.length - 1; i >= 0; i--) if (blocks[i].t === 'ul' || blocks[i].t === 'ol') return i
  return -1
}

function parseEvidence(blocks, where) {
  const [pre, f] = fields(blocks)
  const li = lastList(pre)
  if (li < 0) return fail(where, 'evidence: no list of sentences')
  const items = markedItems(pre[li], where).map((it) => ({ text: it.text, ok: isChecked(it.mark) }))
  if (!f['קביעה']?.text) fail(where, 'evidence: missing "קביעה:"')
  if (items.length < 2) fail(where, 'evidence: needs at least two sentences')
  if (!items.some((it) => it.ok)) fail(where, 'evidence: mark the supporting sentences with [x]')
  if (!f['הסבר']?.blocks.length) fail(where, 'evidence: missing "הסבר:"')
  return { prompt: pre.filter((_, i) => i !== li), claim: f['קביעה']?.text ?? '', items, explain: f['הסבר']?.blocks ?? [] }
}

function parseRoles(blocks, where) {
  const [pre, f] = fields(blocks)
  const roles = (f['תפקידים']?.text ?? '').split(/[,،·]/).map((s) => s.trim()).filter(Boolean)
  if (roles.length < 2) fail(where, 'roles: "תפקידים:" needs at least two roles, separated by commas')
  const li = lastList(pre)
  if (li < 0) return fail(where, 'roles: no list of sentences')
  const items = markedItems(pre[li], where).map((it) => ({ text: it.text, role: it.mark }))
  for (const it of items) if (!roles.includes(it.role)) fail(where, `roles: "${it.role}" is not one of the roles`)
  if (!f['הסבר']?.blocks.length) fail(where, 'roles: missing "הסבר:"')
  return { prompt: pre.filter((_, i) => i !== li), roles, items, explain: f['הסבר']?.blocks ?? [] }
}

const OPTION_ITEM = /^\*\*([א-ה])[׳']\.\*\*\s*([\s\S]*)$/

function parseFix(blocks, where) {
  const [pre, f] = fields(blocks)
  const li = lastList(pre)
  if (li < 0) return fail(where, 'fix: no list of lines')
  const items = markedItems(pre[li], where).map((it) => ({ text: it.text, wrong: isChecked(it.mark) }))
  if (!items.some((it) => it.wrong)) fail(where, 'fix: mark the wrong line with [x]')
  const optList = f['תיקונים']?.blocks.find((b) => b.t === 'ul')
  const options = optList ? parseOptions(optList.items, where) : null
  let answerId = null
  if (options) {
    const m = (f['תשובה']?.text ?? '').match(/^([א-ה])/)
    answerId = m ? LETTERS[m[1]] : null
    if (!answerId || !options.some((o) => o.id === answerId)) fail(where, 'fix: "תשובה:" should name one of the fixes (א׳, ב׳ …)')
  }
  const criteria = f['בדיקה עצמית']?.blocks.filter((b) => b.t === 'ul').flatMap((b) => b.items) ?? []
  if (!options && !criteria.length) fail(where, 'fix: give "תיקונים:" with an answer, or "בדיקה עצמית:" for a written fix')
  if (!f['הסבר']?.blocks.length) fail(where, 'fix: missing "הסבר:"')
  const explain = f['הסבר']?.blocks ?? []
  // With fixes to choose from, the explanation gives each fix its own item ("- **א׳.** …"), so the learner
  // sees at once which explanation belongs to which fix. Text before the list is shown above it, the rest below.
  let intro = []
  let why = null
  let after = explain
  if (options) {
    const wi = explain.findIndex((b) => b.t === 'ul' && b.items.every((it) => OPTION_ITEM.test(it)))
    // Required in every course (one paragraph per option, shown by OptionWhy). Older lessons that still have one
    // running paragraph are listed in courses/quality-baseline.json, and are shown as they are until fixed.
    if (wi < 0) {
      ruleBroken('fix-option-items', where, 'fix: "הסבר:" needs one item per fix ("- **א׳.** …")')
    } else {
      why = {}
      for (const it of explain[wi].items) {
        const m = it.match(OPTION_ITEM)
        why[LETTERS[m[1]]] = m[2].trim()
      }
      for (const o of options) if (!why[o.id]) fail(where, `fix: "הסבר:" has no item for ${o.label}`)
      intro = explain.slice(0, wi)
      after = explain.slice(wi + 1)
    }
  }
  return { prompt: pre.filter((_, i) => i !== li), items, options, answerId, criteria, intro, why, explain: after }
}

function parseOrder(blocks, where) {
  const [pre, f] = fields(blocks)
  const li = lastList(pre)
  if (li < 0) return fail(where, 'order: no list of cards')
  const items = pre[li].items
  if (items.length < 3) fail(where, 'order: needs at least three cards')
  // "סדר גמיש: 3 אחרי 1, 4 אחרי 2" — only these constraints count; otherwise the listed order is the answer.
  const after = f['סדר גמיש']
    ? [...f['סדר גמיש'].text.matchAll(/(\d+)\s*אחרי\s*(\d+)/g)].map((m) => [Number(m[1]) - 1, Number(m[2]) - 1])
    : null
  if (after && (!after.length || after.some(([a, b]) => !items[a] || !items[b])))
    fail(where, 'order: "סדר גמיש:" should list pairs like "3 אחרי 1" with card numbers that exist')
  if (!f['הסבר']?.blocks.length) fail(where, 'order: missing "הסבר:"')
  return { prompt: pre.filter((_, i) => i !== li), items, after, explain: f['הסבר']?.blocks ?? [] }
}

function parseCompare(blocks, where) {
  const [pre, f] = fields(blocks)
  const ti = pre.findIndex((b) => b.t === 'table')
  if (ti < 0) return fail(where, 'compare: no table')
  const t = pre[ti]
  if (t.head.length < 3) fail(where, 'compare: the table needs a criteria column and at least two options')
  if (f['שאלה'] && !f['הסבר']) fail(where, 'compare: a "שאלה:" needs a "הסבר:" to reveal')
  return {
    prompt: pre.filter((_, i) => i !== ti),
    head: t.head,
    rows: t.rows,
    question: f['שאלה']?.blocks ?? [],
    explain: f['הסבר']?.blocks ?? [],
  }
}

/** A staged case: "## שלב …" sections, optional "## ומה אם …" with "### variant" parts, and "## ניתוח". */
function parseCase(blocks, where) {
  const [intro, sections] = splitAt(blocks, 2)
  const steps = []
  let summary = []
  for (const s of sections) {
    if (s.heading.startsWith('שלב')) {
      const [facts, f] = fields(s.blocks)
      const q = f['שאלה']
      const optList = q?.blocks.find((b) => b.t === 'ul')
      const options = optList ? parseOptions(optList.items, where) : null
      let answerId = null
      if (options && f['תשובה']) {
        const m = f['תשובה'].text.match(/^([א-ה])/)
        answerId = m ? LETTERS[m[1]] : null
        if (!answerId) fail(where, 'case: "תשובה:" should be a letter (א׳, ב׳ …)')
      }
      if (!q) fail(where, `case: "${s.heading}" has no "שאלה:"`)
      if (!f['דיון']?.blocks.length) fail(where, `case: "${s.heading}" has no "דיון:"`)
      steps.push({
        kind: 'stage',
        title: s.heading.replace(/^שלב\s*[\d]*\s*[:—-]?\s*/, ''),
        facts: steps.length === 0 ? [...intro, ...facts] : facts,
        question: q ? q.blocks.filter((b) => b !== optList) : [],
        options,
        answerId,
        discussion: f['דיון']?.blocks ?? [],
      })
    } else if (s.heading.startsWith('ומה אם')) {
      const [lead, parts] = splitAt(s.blocks, 3)
      const variants = parts.map((v) => {
        const [facts, f] = fields(v.blocks)
        if (!f['ניתוח']?.blocks.length) fail(where, `case: variant "${v.heading}" has no "ניתוח:"`)
        return { label: v.heading, facts, analysis: f['ניתוח']?.blocks ?? [] }
      })
      if (variants.length < 2) fail(where, 'case: "ומה אם" needs at least two "### variant" parts')
      steps.push({ kind: 'whatif', title: s.heading.replace(/^ומה אם\s*[:—-]?\s*/, ''), prompt: lead, variants })
    } else if (s.heading.startsWith('ניתוח')) summary = s.blocks
    else fail(where, `case: unknown part "${s.heading}" (use שלב, ומה אם, ניתוח)`)
  }
  if (!steps.some((s) => s.kind === 'stage')) fail(where, 'case: needs at least one "## שלב"')
  return { steps, summary }
}

// ---------- ```simulate: sliders and results computed from a small, closed formula language ----------
// Lines in the fence:
//   קלט: id | label | unit | min..max | step | start
//   ביניים: id = formula
//   תוצאה: id = formula | label | unit
//   פס: id, id, …            (optional: a stacked bar of these results)
// Everything else is Markdown: a prompt, and the fields "שאלה:" (predict first) and "הסבר:".
// Formulas allow numbers, ids, + - * / ( ), comparisons, and min, max, abs, round, if(cond, a, b).
// They are compiled here into a small tree; the app only evaluates the tree, never code.

const SIM_FUNCS = { min: [1, Infinity], max: [1, Infinity], abs: [1, 1], round: [1, 2], if: [3, 3] }

function compileFormula(src, known, where) {
  const toks = []
  const re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|[-+*/(),<>]))/y
  let i = 0
  const s = src.trim()
  while (i < s.length) {
    re.lastIndex = i
    const m = re.exec(s)
    if (!m || m[0].length === 0) throw new Error(`unexpected "${s.slice(i, i + 8)}"`)
    toks.push(m[1] ? { num: Number(m[1]) } : m[2] ? { id: m[2] } : { op: m[3] })
    i = re.lastIndex
    while (i < s.length && /\s/.test(s[i])) i++
  }
  let p = 0
  const peek = () => toks[p]
  const isOp = (o) => peek()?.op === o
  const expect = (o) => {
    if (!isOp(o)) throw new Error(`expected "${o}"`)
    p++
  }
  const cmp = () => {
    let a = add()
    while (peek() && ['<', '>', '<=', '>=', '==', '!='].includes(peek().op)) {
      const op = toks[p++].op
      a = { op, a, b: add() }
    }
    return a
  }
  const add = () => {
    let a = mul()
    while (isOp('+') || isOp('-')) {
      const op = toks[p++].op
      a = { op, a, b: mul() }
    }
    return a
  }
  const mul = () => {
    let a = unary()
    while (isOp('*') || isOp('/')) {
      const op = toks[p++].op
      a = { op, a, b: unary() }
    }
    return a
  }
  const unary = () => {
    if (isOp('-')) {
      p++
      return { op: 'neg', a: unary() }
    }
    return atom()
  }
  const atom = () => {
    const t = toks[p++]
    if (!t) throw new Error('formula ends too early')
    if (t.num !== undefined) return { n: t.num }
    if (t.op === '(') {
      const e = cmp()
      expect(')')
      return e
    }
    if (t.id) {
      if (isOp('(')) {
        const arity = SIM_FUNCS[t.id]
        if (!arity) throw new Error(`unknown function "${t.id}"`)
        p++
        const args = [cmp()]
        while (isOp(',')) {
          p++
          args.push(cmp())
        }
        expect(')')
        if (args.length < arity[0] || args.length > arity[1]) throw new Error(`${t.id}() takes ${arity[0]}–${arity[1]} arguments`)
        return { f: t.id, args }
      }
      if (!known.has(t.id)) throw new Error(`unknown name "${t.id}" (define it earlier)`)
      return { v: t.id }
    }
    throw new Error(`unexpected "${t.op}"`)
  }
  try {
    const tree = cmp()
    if (p !== toks.length) throw new Error(`unexpected "${toks[p].op ?? toks[p].id ?? toks[p].num}"`)
    return tree
  } catch (e) {
    fail(where, `formula "${src}": ${e.message}`)
    return { n: 0 }
  }
}

/** Same evaluation as the app (src/Simulator.tsx), used here to check the start values. */
function evalFormula(t, env) {
  if (t.n !== undefined) return t.n
  if (t.v !== undefined) return env[t.v]
  if (t.f) {
    const a = t.args.map((x) => evalFormula(x, env))
    if (t.f === 'if') return a[0] ? a[1] : a[2]
    if (t.f === 'round') return Math.round(a[0] * 10 ** (a[1] ?? 0)) / 10 ** (a[1] ?? 0)
    return t.f === 'abs' ? Math.abs(a[0]) : Math[t.f](...a)
  }
  const x = evalFormula(t.a, env)
  if (t.op === 'neg') return -x
  const y = evalFormula(t.b, env)
  return { '+': x + y, '-': x - y, '*': x * y, '/': x / y, '<': +(x < y), '>': +(x > y), '<=': +(x <= y), '>=': +(x >= y), '==': +(x === y), '!=': +(x !== y) }[t.op]
}

const SIM_LINE = /^(קלט|ביניים|תוצאה|פס):\s*(.+)$/

function parseSimulate(src, where) {
  const known = new Set()
  const inputs = []
  const steps = []
  let bar = null
  const rest = []
  for (const line of src.split('\n')) {
    const m = line.trim().match(SIM_LINE)
    if (!m) {
      rest.push(line)
      continue
    }
    const [, kind, body] = m
    const parts = body.split('|').map((s) => s.trim())
    if (kind === 'קלט') {
      const [id, label, unit, range, step, start] = parts
      const r = (range ?? '').match(/^(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)$/)
      const inp = { id, label, unit: unit ?? '', min: r ? +r[1] : NaN, max: r ? +r[2] : NaN, step: +step, start: +start }
      if (!/^[A-Za-z_]\w*$/.test(id ?? '')) fail(where, `simulate: input name "${id}" should be English letters`)
      if (!label) fail(where, `simulate: input "${id}" has no label`)
      if (!(inp.min < inp.max) || !(inp.step > 0) || !(inp.start >= inp.min && inp.start <= inp.max))
        fail(where, `simulate: input "${id}" needs "min..max | step | start" with start inside the range`)
      if (known.has(id)) fail(where, `simulate: "${id}" is defined twice`)
      known.add(id)
      inputs.push(inp)
    } else if (kind === 'ביניים' || kind === 'תוצאה') {
      const eq = parts[0].match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/)
      if (!eq) {
        fail(where, `simulate: "${kind}:" should look like "name = formula"`)
        continue
      }
      const [, id, formula] = eq
      const tree = compileFormula(formula, known, where)
      if (known.has(id)) fail(where, `simulate: "${id}" is defined twice`)
      known.add(id)
      if (kind === 'תוצאה' && !parts[1]) fail(where, `simulate: result "${id}" has no label`)
      steps.push({ id, tree, show: kind === 'תוצאה', label: parts[1] ?? '', unit: parts[2] ?? '' })
    } else bar = parts[0].split(',').map((s) => s.trim()).filter(Boolean)
  }
  if (!inputs.length) fail(where, 'simulate: needs at least one "קלט:" line')
  if (!steps.some((s) => s.show)) fail(where, 'simulate: needs at least one "תוצאה:" line')
  const results = new Set(steps.filter((s) => s.show).map((s) => s.id))
  if (bar) {
    if (bar.length < 2) fail(where, 'simulate: "פס:" needs at least two results')
    for (const id of bar) if (!results.has(id)) fail(where, `simulate: "פס:" names "${id}", which is not a result`)
  }
  // Check that the start values give finite numbers.
  const env = Object.fromEntries(inputs.map((i) => [i.id, i.start]))
  for (const s of steps) {
    env[s.id] = evalFormula(s.tree, env)
    if (!Number.isFinite(env[s.id])) fail(where, `simulate: "${s.id}" is not a number at the start values`)
  }
  const [pre, f] = fields(blocksFrom(rest.join('\n')))
  if (f['שאלה'] && !f['הסבר']) fail(where, 'simulate: a "שאלה:" needs a "הסבר:" to reveal')
  return { prompt: pre, inputs, steps, bar, question: f['שאלה']?.blocks ?? [], explain: f['הסבר']?.blocks ?? [] }
}

const TOOL_PARSERS = {
  evidence: parseEvidence,
  roles: parseRoles,
  fix: parseFix,
  order: parseOrder,
  compare: parseCompare,
  case: parseCase,
}

const OWN_FORMAT = { read: parseRead, effect: parseEffect, game: parseGame, argument: parseArgument }

/** Parses every tool block in a lesson part and gives it a stable id (lesson id + running number). */
function prepareTools(blocks, lessonId, counter, where) {
  for (const b of blocks) {
    if (b.t === 'tool') {
      counter.n++
      b.id = `${lessonId}-t${counter.n}`
      b.data =
        b.kind === 'simulate'
          ? parseSimulate(b.src, where)
          : OWN_FORMAT[b.kind]
          ? OWN_FORMAT[b.kind](b.src, where, { blocksFrom, splitAt, fields, fail, compile: compileFormula, options: parseOptions })
          : (TOOL_PARSERS[b.kind](blocksFrom(b.src), `${where} › ${b.kind}`) ?? null)
      delete b.src
    } else if (b.blocks) prepareTools(b.blocks, lessonId, counter, where)
  }
}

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
  // Which idea each section teaches ("**מלמד** · …"): for the reinforcement lessons, and never shown in the lesson.
  const taken = takeMarks(lesson)
  for (const m of taken.errors) fail(where, m)
  marksOf.set(lesson, taken.marks)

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
  // heading that begins with that text). A lesson without a line gets the automatic split (app/src/Book.tsx).
  const cardsFile = join(dir, 'book-cards.md')
  if (existsSync(cardsFile)) {
    for (const line of readFileSync(cardsFile, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^-\s*`?([\w-]+)`?:\s*(.+?)\s*(?:\s—\s.*)?$/)
      if (!m) continue
      const l = lessons.find((x) => x.id === m[1])
      if (!l) fail('book-cards.md', `no lesson ${m[1]}`)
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
const RESERVED = new Set(['settings', 'lesson', 'syllabus', 'glossary', 'timeline', 'summaries', 'notes', 'review'])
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
checkBaseline()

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
  catalog.push({ id, ...meta, lessons: lessons.length, units: units.length, index, terms: glossary.map((g) => g.term), exams: exams.map((e) => ({ id: e.id, title: e.title, from: e.from, to: e.to })) })
  console.log(
    `${id}: ${lessons.length} lessons, ${q} questions, ${units.length} units, ${glossary.length} glossary terms${meta.status === 'published' ? '' : ` (${meta.status})`}`,
  )
}
writeFileSync(join(OUT_DIR, 'catalog.json'), JSON.stringify(catalog, null, 1))
writeFileSync(join(OUT_DIR, 'search.json'), JSON.stringify(searchIndex))
console.log(`-> src/content/ (${catalog.length} courses)`)
if (warnings.length) console.log(`To improve (${warnings.length}), see docs/authoring-guide.md:\n- ` + warnings.join('\n- '))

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
