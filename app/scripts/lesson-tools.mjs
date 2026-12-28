import { parseEffect, parseRead } from './reading-tools.mjs'
import { parseGame } from './game-tool.mjs'
import { parseArgument } from './argument.mjs'
import { fail } from './errors.mjs'
import { LETTERS, blocksFrom, parseOptions, splitAt } from './markdown.mjs'
import { ruleBroken } from './quality.mjs'

// ---------- Interactive tools: ```evidence, ```roles, ```fix, ```order, ```compare, ```case ----------
// The fence holds Markdown. Paragraphs that start with a known field name and a colon ("הסבר: …")
// begin that field; everything up to the next field belongs to it.

const FIELD_NAMES = ['קביעה', 'תפקידים', 'תיקונים', 'תשובה', 'בדיקה עצמית', 'הסבר', 'סדר גמיש', 'שאלה', 'דיון', 'ניתוח']
const FIELD = new RegExp(`^(${FIELD_NAMES.join('|')}):\\s*([\\s\\S]*)$`)

// One-line fields hold only their own line; what follows them belongs to the main part again.
const LINE_FIELDS = new Set(['קביעה', 'תפקידים', 'תשובה', 'סדר גמיש'])

/** Splits blocks into the main part (outside any field) and the fields: { name: { text, blocks } }. */
export function fields(blocks, names = null, lineNames = null) {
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
export function markedItems(list, where) {
  return list.items.map((raw) => {
    const m = raw.match(ITEM)
    if (!m) {
      fail(where, `item should start with [x], [ ] or a role in brackets: "${raw.slice(0, 40)}"`)
      return { mark: '', text: raw }
    }
    return { mark: m[1].trim(), text: m[2].trim() }
  })
}

export const isChecked = (mark) => /^[xX✓✔]$/.test(mark)
export const lastList = (blocks) => {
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

export function compileFormula(src, known, where) {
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

/** Same evaluation as the app (src/tools/Simulator.tsx), used here to check the start values. */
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
export function prepareTools(blocks, lessonId, counter, where) {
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
