// ```argument — a map of an argument: which premises support the conclusion together, which are separate reasons,
// and what is left when one of them falls (docs/authoring-guide.md, "מפת טיעון").
// Four modes: בנייה, ביקורת, חופשית, מבדק. The rules are in src/tools/argument-core.ts.
// `t` holds what the converter already has: { blocksFrom, fields, fail, options }.

import { MAX_CLAIMS, above, canPredict, hasCircle, sameSteps } from '../src/tools/argument-core.ts'

const MODES = { 'בנייה': 'build', 'ביקורת': 'critique', 'חופשית': 'free', 'מבדק': 'check' }
const LINE = /^(מצב|\d+|מסקנה|תמיכה|רקע|גם נכון|חיזוי|התנגדות|תוקפת|מענה|מיומנות):\s*(.+)$/
const TEXT = ['הנחה חסרה', 'תשובה', 'משוב', 'הסבר', 'תשובת מופת', 'בדיקה עצמית']
const OPTION_ITEM = /^\*\*([א-ה])[׳']\.\*\*\s*([\s\S]*)$/

export function parseArgument(src, where, t) {
  const fail = (m) => t.fail(where, `argument: ${m}`)
  const claims = []
  const line = {}
  const objections = []
  const rest = []
  for (const l of src.split('\n')) {
    const m = l.trim().match(LINE)
    if (!m) rest.push(l)
    else if (/^\d+$/.test(m[1])) {
      if (claims.some((c) => c.id === m[1])) fail(`claim ${m[1]} is written twice`)
      claims.push({ id: m[1], text: m[2].trim() })
    } else if (m[1] === 'התנגדות') objections.push({ text: m[2].trim(), target: '', reply: '' })
    else if (m[1] === 'תוקפת' || m[1] === 'מענה') {
      const o = objections.at(-1)
      const k = m[1] === 'תוקפת' ? 'target' : 'reply'
      if (!o || o[k]) fail(`"${m[1]}:" should come once after each "התנגדות:"`)
      else o[k] = m[2].trim()
    } else (line[m[1]] ??= []).push(m[2].trim())
  }
  for (const k of ['מצב', 'רקע', 'חיזוי', 'מיומנות']) if ((line[k]?.length ?? 0) > 1) fail(`"${k}:" appears twice`)
  const list = (s) => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  const mode = MODES[line['מצב']?.[0]]
  if (!mode) return fail(`"מצב:" should be ${Object.keys(MODES).join(' / ')}`)
  const [prompt, f] = t.fields(t.blocksFrom(rest.join('\n')), TEXT, ['תשובה'])
  if (!prompt.length) fail('needs an instruction or a question before the fields')
  const explain = f['הסבר']?.blocks ?? []
  const criteria = (f['בדיקה עצמית']?.blocks ?? []).filter((b) => b.t === 'ul').flatMap((b) => b.items)
  const model = f['תשובת מופת']?.blocks ?? []
  const skill = line['מיומנות']?.[0] ?? ''

  if (mode === 'free') {
    if (claims.length || objections.length || Object.keys(line).some((k) => k !== 'מצב' && k !== 'מיומנות')) fail('a free map is written by the learner, so it has no claims of its own')
    if (!model.length || !criteria.length) fail('a free map needs "תשובת מופת:" and "בדיקה עצמית:"')
    return { mode, prompt, skill, explain, criteria, model }
  }
  if (model.length || criteria.length) fail('"תשובת מופת:" and "בדיקה עצמית:" belong to a free map')
  if (!explain.length) fail('missing "הסבר:"')

  // ---------- the claims and what supports what ----------
  const end = line['מסקנה'] ?? []
  if (end.length !== 1) return fail('needs exactly one "מסקנה:"')
  const builds = mode === 'build' || mode === 'check'
  let conclusion = end[0]
  if (!/^\d+$/.test(conclusion)) {
    // The learner has to find it, so it must not stand out from the other sentences.
    if (builds) fail('when the learner builds the map, number the conclusion like the other sentences and write its number: "מסקנה: 3"')
    claims.push({ id: 'C', text: conclusion })
    conclusion = 'C'
  } else if (!claims.some((c) => c.id === conclusion)) return fail(`"מסקנה:" names sentence ${conclusion}, which does not exist`)
  if (claims.length > MAX_CLAIMS) fail(`at most ${MAX_CLAIMS} sentences, and this map has ${claims.length}`)
  const id = (s) => {
    const x = s === 'מסקנה' ? conclusion : s
    if (!claims.some((c) => c.id === x)) fail(`"${s}" is not a sentence in this map`)
    return x
  }
  const step = (s) => {
    const [from, to, more] = s.split('>').map((x) => x.trim())
    if (!from || !to || more !== undefined) return fail(`"${s}" should look like "1 + 2 > מסקנה"`) ?? { from: [], to: conclusion }
    const ids = from.split('+').map((x) => id(x.trim()))
    if (new Set(ids).size !== ids.length || ids.includes(id(to))) fail(`"${s}" uses the same sentence twice`)
    return { from: ids, to: id(to) }
  }
  const steps = (line['תמיכה'] ?? []).map(step)
  const background = list(line['רקע']?.[0]).map(id)
  const check = (map, name) => {
    if (!map.some((s) => s.to === conclusion)) fail(`${name}: nothing supports the conclusion`)
    if (hasCircle(map)) return fail(`${name}: the support goes in a circle`)
    for (const c of claims) {
      const used = map.some((s) => s.to === c.id || s.from.includes(c.id))
      if (background.includes(c.id)) {
        if (used) fail(`${name}: sentence ${c.id} is marked "רקע" but is part of the map`)
      } else if (!used) fail(`${name}: sentence ${c.id} supports nothing. Connect it, or mark it "רקע: ${c.id}"`)
      else if (c.id !== conclusion && !above(map, c.id).has(conclusion)) fail(`${name}: sentence ${c.id} does not lead to the conclusion, so the map has two ends`)
    }
    if (map.some((a, i) => map.some((b, j) => j > i && sameSteps([a], [b])))) fail(`${name}: the same support is written twice`)
  }
  check(steps, '"תמיכה:"')
  const also = (line['גם נכון'] ?? []).map((s) => s.split(';').map((x) => step(x.trim())))
  also.forEach((m) => check(m, '"גם נכון:"'))
  if (also.length && !builds) fail('"גם נכון:" works only when the learner builds the map')

  // ---------- predictions ----------
  const predict = list(line['חיזוי']?.[0]).map(id)
  if (predict.length && !canPredict({ steps })) fail('"חיזוי:" on a map with one group of premises has only one possible outcome, so there is nothing to predict')
  if (predict.some((p) => p === conclusion || background.includes(p))) fail('"חיזוי:" should name premises')

  // ---------- the missing premise ----------
  let missing = null
  if (f['הנחה חסרה']) {
    if (!builds) fail('"הנחה חסרה:" works only when the learner builds the map')
    const ul = f['הנחה חסרה'].blocks.find((b) => b.t === 'ul')
    const options = ul ? t.options(ul.items, where) : []
    const letter = (f['תשובה']?.text ?? '').match(/^([א-ה])/)?.[1]
    const answer = options.find((o) => o.label[0] === letter)
    if (options.length < 2 || !answer) fail('"הנחה חסרה:" needs a list of options, and "תשובה:" that names one of them')
    const why = {}
    for (const it of f['משוב']?.blocks.find((b) => b.t === 'ul')?.items ?? []) {
      const m = it.match(OPTION_ITEM)
      const o = m && options.find((x) => x.label[0] === m[1])
      if (o) why[o.id] = m[2].trim()
      else fail(`"משוב:" has an item that names no option: "${it.slice(0, 30)}"`)
    }
    for (const o of options) if (!why[o.id]) fail(`"משוב:" has no item for ${o.label}`)
    missing = { prompt: f['הנחה חסרה'].blocks.filter((b) => b !== ul), options, answerId: answer?.id ?? null, why }
  } else for (const k of ['תשובה', 'משוב']) if (f[k]) fail(`"${k}:" without "הנחה חסרה:"`)

  // ---------- objections ----------
  if (objections.length && mode !== 'critique') fail('"התנגדות:" works only in a map to criticise')
  if (mode === 'critique' && !objections.length && !predict.length) fail('a map to criticise needs "חיזוי:" or "התנגדות:"')
  const parsed = objections.map((o) => {
    if (!o.target) fail(`the objection "${o.text.slice(0, 30)}" has no "תוקפת:"`)
    if (!o.reply) fail(`the objection "${o.text.slice(0, 30)}" has no "מענה:"`)
    let target = null
    const word = o.target.match(/^מילה\s+([^|]+)\|(.+)$/)
    const move = word ? word[2].trim() : o.target
    if (/^מילה\s/.test(o.target) && !word) fail(`"תוקפת: ${o.target}" should look like "מילה חופש | 1 + 2 > מסקנה"`)
    else if (move.includes('>')) {
      const s = step(move)
      const i = steps.findIndex((x) => sameSteps([x], [s]))
      if (i < 0) fail(`"תוקפת: ${o.target}" is not one of the "תמיכה:" lines`)
      target = word ? { k: 'word', word: word[1].trim(), i } : { k: 'step', i }
    } else if (word) {
      fail(`"תוקפת: ${o.target}" should name the step that the word breaks, after "|"`)
    } else if (o.target) target = { k: 'claim', id: id(o.target) }
    return { text: o.text, target, reply: o.reply }
  })

  return { mode, prompt, claims, conclusion, steps, also, background, predict, missing, objections: parsed, skill, explain }
}
