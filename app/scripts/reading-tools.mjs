// Two learning tools with their own small formats (docs/authoring-guide.md):
//   ```read   — open several documents, answer a question, and point at the rows that support the answer.
//   ```effect — an event, a prediction for each row, and what really changed.
// `t` holds what the converter already has: { blocksFrom, splitAt, fields, fail }.

const bare = (s) => s.replace(/\*\*/g, '').trim()
const LEVELS = { 'מודרכת': 'guided', 'רגילה': 'regular', 'מבדק': 'check' }
const LINE = ['דרגה', 'תשובות', 'חסר', 'מיומנות', 'ראיה', 'גם', 'תשובה', 'מסמכים אחרים']
const READ_FIELDS = [...LINE, 'רמז', 'הסבר', 'תשובת מופת', 'בדיקה עצמית']

export function parseRead(src, where, t) {
  const fail = (m) => t.fail(where, `read: ${m}`)
  const [intro, sections] = t.splitAt(t.blocksFrom(src), 2)
  const [prompt, g] = t.fields(intro, READ_FIELDS, LINE)
  const list = (f) => (f?.text ?? '').split('/').map((s) => s.trim()).filter(Boolean)
  const level = LEVELS[g['דרגה']?.text ?? 'רגילה']
  if (!level) fail(`"דרגה:" should be ${Object.keys(LEVELS).join(' / ')}`)
  const answers = list(g['תשובות'])
  if (answers.length < 2) fail('"תשובות:" needs at least two answers, separated by " / "')
  const absent = list(g['מסמכים אחרים'])

  const docs = []
  const raw = []
  let writing = null
  for (const s of sections) {
    const doc = s.heading.match(/^מסמך:\s*(.+)$/)
    if (doc) {
      const table = s.blocks.find((b) => b.t === 'table')
      const items = s.blocks.find((b) => b.t === 'ul')
      if (!table && !items) fail(`document "${doc[1]}" needs a table or a list`)
      const rows = table ? table.rows : (items?.items ?? []).map((x) => [x])
      docs.push({ title: doc[1].trim(), note: s.blocks.filter((b) => b !== table && b !== items), head: table ? table.head : null, rows })
      if (table && table.head.length > 4) fail(`document "${doc[1]}" has more than three value columns, too wide for a phone`)
    } else if (s.heading.startsWith('שאלה')) raw.push(s)
    else if (s.heading === 'כתיבה') {
      const [ask, f] = t.fields(s.blocks, READ_FIELDS, LINE)
      const criteria = (f['בדיקה עצמית']?.blocks ?? []).filter((b) => b.t === 'ul').flatMap((b) => b.items)
      if (!ask.length || !f['תשובת מופת']?.blocks.length || !criteria.length) fail('"## כתיבה" needs an instruction, "תשובת מופת:" and "בדיקה עצמית:"')
      writing = { prompt: ask, model: f['תשובת מופת']?.blocks ?? [], criteria }
    } else fail(`unknown part "${s.heading}" (use מסמך, שאלה, כתיבה)`)
  }
  if (!docs.length) fail('needs at least one "## מסמך: …"')
  if (new Set(docs.map((d) => d.title)).size !== docs.length) fail('two documents have the same name')
  if (!raw.length) fail('needs at least one "## שאלה"')

  // "רווח והפסד > רווח תפעולי; מאזן > מזומן" → row keys "0:7", "1:0". A list row is named by its bold start.
  const refs = (f, q) =>
    (f?.text ?? '').split(';').map((x) => x.trim()).filter(Boolean).flatMap((x) => {
      const [d, r] = x.split('>').map((s) => bare(s))
      const di = docs.findIndex((k) => k.title === d)
      const name = (row) => bare(row[0].match(/^\*\*(.+?)\*\*/)?.[1] ?? row[0]).replace(/[.:]$/, '')
      const hits = (docs[di]?.rows ?? []).flatMap((row, i) => (r && name(row) === r.replace(/[.:]$/, '') ? [i] : []))
      if (hits.length !== 1) fail(`"${q}": "${x}" should name one document and one row in it (found ${hits.length})`)
      return hits.length === 1 ? [`${di}:${hits[0]}`] : []
    })
  const questions = raw.map((s) => {
    const title = s.heading.replace(/^שאלה\s*\d*\s*[:-]?\s*/, '')
    const [body, f] = t.fields(s.blocks, READ_FIELDS, LINE)
    const accept = list(f['תשובה'])
    if (!accept.length || accept.some((a) => !answers.includes(a))) fail(`"${s.heading}": "תשובה:" should be one or more of the answers`)
    const missing = f['חסר']?.text ?? null
    if (missing && !absent.includes(missing)) fail(`"${s.heading}": "חסר:" should be one of "מסמכים אחרים:"`)
    const key = refs(f['ראיה'], s.heading)
    const also = refs(f['גם'], s.heading)
    if (!key.length && !missing) fail(`"${s.heading}" needs "ראיה:", or "חסר:" when the answer is in another document`)
    if (level === 'guided' && !f['רמז']) fail(`"${s.heading}": a guided reading needs "רמז:"`)
    if (!f['הסבר']?.blocks.length) fail(`"${s.heading}": missing "הסבר:"`)
    return { prompt: title ? [{ t: 'p', text: `**${title}**` }, ...body] : body, accept, key, also, missing, hint: f['רמז']?.blocks ?? [], skill: f['מיומנות']?.text ?? '', explain: f['הסבר']?.blocks ?? [] }
  })
  return { prompt, level, answers, absent, docs, questions, writing }
}

const SIDES = { 'נכס': 'asset', 'התחייבות': 'owed', 'הון': 'owed', 'מידע': 'info' }

export function parseEffect(src, where, t) {
  const fail = (m) => t.fail(where, `effect: ${m}`)
  const rows = []
  let unit = ''
  const rest = []
  for (const line of src.split('\n')) {
    const m = line.trim().match(/^(שורה|יחידה):\s*(.+)$/)
    if (!m) rest.push(line)
    else if (m[1] === 'יחידה') unit = m[2].trim()
    else {
      const [id, label, side, start] = m[2].split('|').map((s) => s.trim())
      if (!/^[A-Za-z_]\w*$/.test(id ?? '') || rows.some((r) => r.id === id)) fail(`row name "${id}" should be English letters, once`)
      if (!label || !SIDES[side] || !Number.isFinite(Number(start || NaN))) fail(`row "${id}" needs "name | תווית | ${Object.keys(SIDES).join(' or ')} | number"`)
      rows.push({ id, label, side: SIDES[side], start: Number(start) })
    }
  }
  if (rows.length < 2) fail('needs at least two "שורה:" lines')
  const [prompt, sections] = t.splitAt(t.blocksFrom(rest.join('\n')), 2)
  const now = Object.fromEntries(rows.map((r) => [r.id, r.start]))
  // Assets = what is owed + equity, before the first event and after each one.
  const checkBalance = (at) => {
    const sum = (side) => rows.filter((r) => r.side === side).reduce((n, r) => n + now[r.id], 0)
    if (Math.abs(sum('asset') - sum('owed')) > 1e-6) fail(`${at}: assets are ${sum('asset')}, but debts and equity are ${sum('owed')}`)
  }
  checkBalance('at the start')
  const events = sections.map((s) => {
    const [text, f] = t.fields(s.blocks, ['שינוי', 'חיזוי', 'הסבר'], ['שינוי', 'חיזוי'])
    const change = {}
    for (const part of (f['שינוי']?.text ?? '').split(',')) {
      const m = part.trim().match(/^([A-Za-z_]\w*)\s*([+-]\d+(?:\.\d+)?)$/)
      if (!m || !(m[1] in now)) fail(`"${s.heading}": "שינוי:" should look like "cash +100, equity +100" with row names that exist`)
      else change[m[1]] = Number(m[2])
    }
    const ask = f['חיזוי'] ? f['חיזוי'].text.split(',').map((x) => x.trim()) : rows.map((r) => r.id)
    for (const a of ask) if (!(a in now)) fail(`"${s.heading}": "חיזוי:" names "${a}", which is not a row`)
    if (ask.length > 4) fail(`"${s.heading}": at most four rows to predict (use "חיזוי:")`)
    if (!f['הסבר']?.blocks.length) fail(`"${s.heading}": missing "הסבר:"`)
    for (const [id, d] of Object.entries(change)) now[id] += d
    checkBalance(`after "${s.heading}"`)
    return { title: s.heading.replace(/^אירוע\s*\d*\s*[:-]?\s*/, ''), text, change, ask, explain: f['הסבר']?.blocks ?? [] }
  })
  if (!events.length) fail('needs at least one "## אירוע"')
  return { prompt, unit, rows, events }
}
