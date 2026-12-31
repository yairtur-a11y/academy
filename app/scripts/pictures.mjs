/**
 * Pictures inside an explanation (docs/authoring-guide.md, "ציורים בהסבר"). They show, and ask nothing.
 *
 *   ```states   which situations a claim allows: a row of squares, "x" is marked and "-" is empty
 *   ```links    who is connected to whom
 *   ```path     what to check, in order: yes/no questions, each with one answer that ends the path
 *   ```payoff   a table of results for two sides, with the best number of each side marked, and the stable cells
 *   ```turns    decisions one after the other, from the last to the first, with what each one gives whoever decides
 *   ```range    the least one side takes and the most the other gives, on one line: is there a sum both agree to
 *   ```bridge   how one number becomes another: what is taken off and added on the way, and what is left at each stop
 *   ```parts    what a sum is made of: one bar for each sum, all on the same scale
 *   ```timing   two lines over the same periods: when a profit is recorded, and when the money moves
 *   ```deadlines  periods that run side by side on one line of time, and which end decides
 *   ```structure  who holds whom, and who owes whom, one row under the other
 *   ```curve    how much each side gets at every price: where it does not change, where it jumps, where two sides meet
 *   ```wording  two wordings of one clause, with the words that differ marked
 *
 * In payoff and turns the best number is worked out here, and in range the range itself, never written by the author.
 * In deadlines the end that decides, in curve the flat parts, and in wording the words that differ are worked out here too.
 * In bridge, parts and timing the totals are worked out here, and a total the author wrote must be the same.
 *
 * Each returns its block, or a string that says what is wrong.
 */
const lines = (src) => src.split('\n').map((l) => l.trim()).filter(Boolean)

/** "- first line" and the lines under it, up to the next item. */
function items(list) {
  const out = []
  for (const l of list) {
    if (l.startsWith('- ')) out.push([l.slice(2).trim()])
    else if (out.length) out.at(-1).push(l)
    else return null
  }
  return out
}

function states(src) {
  const [first = '', ...rest] = lines(src)
  const legend = first.match(/^סימון:\s*(.+?)\s*,\s*(.+)$/)
  if (!legend) return 'states: the first line is "סימון: <what a marked square is>, <what an empty one is>"'
  const rows = items(rest)?.map(([head, ...note]) => {
    const m = head.match(/^\[([x-]{2,7})\]\s+(.+)$/)
    return m && { marks: [...m[1]].map((c) => c === 'x'), text: m[2], note: note.join(' ') }
  })
  if (!rows?.length || !rows.every(Boolean)) return 'states: each row is "- [xx-] text", with 2-7 squares'
  return { t: 'states', on: legend[1], off: legend[2], rows }
}

function links(src) {
  const rows = items(lines(src))?.map(([text, ...rest]) => {
    const pairs = rest.filter((l) => !l.startsWith('= ')).map((l) => l.split(/:(.*)/).slice(0, 2).map((x) => x.trim())) // only the first colon: a name can be a time, 10:00
    const to = [...new Set(pairs.flatMap(([, t = '']) => t.split(',').map((x) => x.trim()).filter(Boolean)))]
    return {
      text,
      from: pairs.map(([f]) => f),
      to,
      links: pairs.flatMap(([, t = ''], i) => t.split(',').map((x) => to.indexOf(x.trim())).filter((j) => j >= 0).map((j) => [i, j])),
      note: rest.filter((l) => l.startsWith('= ')).map((l) => l.slice(2)).join(' '),
    }
  })
  if (!rows?.length) return 'links: each drawing is "- text", and under it lines of "who: what, what"'
  for (const r of rows) {
    if (!r.links.length || r.from.length > 3 || r.to.length > 3) return `links: "${r.text}" needs a link, and at most 3 on each side`
    const long = [...r.from, ...r.to].find((x) => x.length > 9)
    if (long) return `links: a name has at most 9 characters, to fit on a phone: "${long}"`
  }
  return { t: 'links', rows }
}

const GO_ON = 'ממשיכים'
function path(src) {
  const steps = []
  for (const l of lines(src)) {
    const q = l.match(/^\d+\.\s+(.+)$/)
    const a = l.match(/^(כן|לא):\s*(.+)$/)
    if (q) steps.push({ ask: q[1] })
    else if (a && steps.length) steps.at(-1)[a[1] === 'כן' ? 'yes' : 'no'] = a[2] === GO_ON ? null : a[2]
    else return `path: a line is "1. question", "כן: …" or "לא: …", not "${l}"`
  }
  if (steps.length < 2) return 'path: needs at least two questions'
  for (const [i, s] of steps.entries()) {
    if (s.yes === undefined || s.no === undefined) return `path: "${s.ask}" needs both "כן:" and "לא:"`
    const on = [s.yes, s.no].filter((x) => x === null).length
    if (on !== (i < steps.length - 1 ? 1 : 0)) return `path: in "${s.ask}" ${i < steps.length - 1 ? `exactly one answer is "${GO_ON}"` : 'both answers end the path'}`
  }
  return { t: 'path', steps }
}

const NUMBER = /^-?\d+(?:\.\d+)?$/
const cells = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())

function payoff(src) {
  const all = lines(src)
  const field = (k) => all.find((l) => l.startsWith(`${k}: `))?.slice(k.length + 2).trim()
  const names = (field('שמות') ?? '').split('/').map((x) => x.trim())
  const mark = (field('מסמנים') ?? '').split(',').map((x) => x.trim())
  const [head, , ...body] = all.filter((l) => l.startsWith('|')).map(cells)
  if (names.length !== 2 || names.some((n) => !n)) return 'payoff: "שמות:" needs two names, mine and theirs, separated by " / "'
  if (!mark.every((m) => m === 'יציב' || names.includes(m))) return `payoff: "מסמנים:" is ${names.join(' / ')}, both with a comma, or יציב`
  if (!head || head.length < 3 || head.length > 4 || body.length < 2 || body.length > 3 || body.some((r) => r.length !== head.length)) return 'payoff: a table with 2 or 3 options for each side'
  const pay = body.map((r) => r.slice(1).map((c) => c.split(',').map((x) => x.trim())))
  const two = pay[0][0].length === 2
  if (pay.flat().some((c) => c.length !== (two ? 2 : 1) || !c.every((x) => NUMBER.test(x)))) return 'payoff: every cell holds one number, or in every cell two: mine and then theirs'
  const stable = mark.includes('יציב')
  if (!two && (stable || mark.includes(names[1]))) return 'payoff: marking the other side, or the stable cells, needs two numbers in every cell'
  const n = pay.map((r) => r.map((c) => c.map(Number)))
  const rows = n.map((r, i) =>
    r.map((c, j) => ({
      pay: c,
      best: [(stable || mark.includes(names[0])) && c[0] === Math.max(...n.map((q) => q[j][0])), two && (stable || mark.includes(names[1])) && c[1] === Math.max(...n[i].map((q) => q[1]))],
    })),
  )
  return { t: 'payoff', names, mark: stable ? 'stable' : mark.length === 2 ? 'both' : mark[0] === names[0] ? 'me' : 'them', mine: body.map((r) => r[0]), theirs: head.slice(1), rows }
}

function turns(src) {
  const steps = []
  for (const l of lines(src)) {
    const who = l.match(/^\d+\.\s+([^|]+?)\s*\|\s*(.+)$/)
    const option = l.match(/^(.+?):\s*(-?\d+(?:\.\d+)?)(?:\s*\|\s*(.+))?$/)
    if (who) steps.push({ who: who[1], ask: who[2], options: [] })
    else if (option && steps.length) steps.at(-1).options.push({ text: option[1], pay: Number(option[2]), note: option[3] ?? '' })
    else return `turns: a line is "1. who | question" or "option: number | note", not "${l}"`
  }
  if (steps.length < 2 || steps.length > 4) return 'turns: 2 to 4 decisions, from the last to the first'
  for (const s of steps) {
    const pays = s.options.map((o) => o.pay)
    const top = Math.max(...pays)
    if (pays.length < 2 || pays.filter((x) => x === top).length !== 1) return `turns: "${s.ask}" needs two options or more, and one that is the best`
    for (const o of s.options) o.best = o.pay === top
  }
  return { t: 'turns', steps }
}

/** Every drawing in one block has the same scale, so a side that moved is seen moving. */
function range(src) {
  const rows = items(lines(src))?.map(([text, ...rest]) => {
    const row = { text, note: rest.filter((l) => l.startsWith('= ')).map((l) => l.slice(2)).join(' ') }
    for (const l of rest.filter((x) => !x.startsWith('= '))) {
      const from = l.match(/^([^:]+):\s*(\d+(?:\.\d+)?) ומעלה$/)
      const to = l.match(/^([^:]+):\s*עד (\d+(?:\.\d+)?)$/)
      if (from && !row.from) row.from = { name: from[1], at: Number(from[2]) }
      else if (to && !row.to) row.to = { name: to[1], at: Number(to[2]) }
      else return null
    }
    return row
  })
  if (!rows?.length || !rows.every((r) => r?.from && r.to && r.from.at !== r.to.at)) return 'range: each drawing is "- text", and under it "who: 70 ומעלה" and "who: עד 100", two different numbers'
  const all = rows.flatMap((r) => [r.from.at, r.to.at])
  const low = Math.min(...all)
  const span = Math.max(...all) - low
  for (const r of rows) {
    // the numbers take the middle of the line, so each one has room beside it on a phone
    for (const side of [r.from, r.to]) side.pct = Math.round(20 + (60 * (side.at - low)) / span)
    const width = Number((r.to.at - r.from.at).toFixed(2))
    r.says = width > 0 ? `יש טווח: בין ${r.from.at} ל-${r.to.at}. הרוחב שלו: ${width}.` : `אין טווח. חסרים ${-width}.`
  }
  return { t: 'range', rows }
}

const AMOUNT = '-?\\d[\\d,]*(?:\\.\\d+)?'
const amount = (s) => Number(s.replaceAll(',', ''))
const round = (n) => Number(n.toFixed(2)) || 0 // and never -0
const sum = (list) => round(list.reduce((a, b) => a + b, 0))

function bridge(src) {
  const rows = []
  let at = 0
  for (const l of lines(src)) {
    const m = l.match(new RegExp(`^([-+=] )?([^:]+?)(?:: (${AMOUNT}))?$`))
    const kind = !m ? null : m[1] === '- ' ? 'minus' : m[1] === '+ ' ? 'plus' : m[1] ? 'total' : 'start'
    if (!kind || (kind === 'start') !== !rows.length || (kind !== 'total' && !m[3])) return `bridge: the first line is "name: number", and after it "- name: number", "+ name: number" or "= name", not "${l}"`
    const n = m[3] ? amount(m[3]) : at
    if ((kind === 'minus' || kind === 'plus') && n <= 0) return `bridge: "${m[2]}" needs a number above zero, and the sign says which way it goes`
    if (kind === 'total' && n !== at) return `bridge: "${m[2]}" is ${at}, not ${n}`
    const before = kind === 'start' || kind === 'total' ? 0 : at
    at = round(kind === 'minus' ? at - n : kind === 'plus' ? at + n : n)
    rows.push({ kind, text: m[2], n, from: Math.min(before, at), to: Math.max(before, at) })
  }
  if (rows.length < 3 || rows.length > 10 || rows.at(-1).kind !== 'total') return 'bridge: 3 to 10 lines, and the last one is "= name"'
  const low = Math.min(...rows.map((r) => r.from))
  const span = Math.max(...rows.map((r) => r.to)) - low
  if (!span) return 'bridge: every number is zero'
  const pct = (x) => round((100 * (x - low)) / span)
  return { t: 'bridge', zero: pct(0), rows: rows.map(({ from, to, ...r }) => ({ ...r, at: pct(from), width: round(pct(to) - pct(from)) })) }
}

function parts(src) {
  const all = lines(src)
  const total = all[0]?.match(/^סכום: (.+)$/)?.[1]
  const rows = items(total ? all.slice(1) : all)?.map(([text, ...rest]) => ({
    text,
    parts: rest.map((l) => l.match(new RegExp(`^([^:]+): (${AMOUNT})$`))).map((m) => m && { name: m[1], n: amount(m[2]) }),
  }))
  const names = [...new Set(rows?.flatMap((r) => r.parts.map((p) => p?.name)))]
  if (!rows?.length || rows.length > 4 || rows.some((r) => !r.parts.length || r.parts.some((p) => !(p?.n > 0)))) return 'parts: 1 to 4 sums, each "- text", and under it its parts, "name: number" above zero'
  if (names.length > 4) return 'parts: up to 4 different names, one colour for each'
  for (const r of rows) r.sum = sum(r.parts.map((p) => p.n))
  const top = Math.max(...rows.map((r) => r.sum))
  for (const r of rows) for (const p of r.parts) Object.assign(p, { colour: names.indexOf(p.name), width: round((100 * p.n) / top) })
  return { t: 'parts', total: total ?? 'סך הכול', rows }
}

function timing(src) {
  const [first = '', ...rest] = lines(src)
  const periods = first.match(/^תקופות: (.+)$/)?.[1].split('/').map((x) => x.trim())
  const rows = rest.map((l) => l.match(/^- ([^:]+): (.+)$/)).map((m) => m && { text: m[1], cells: m[2].split('|').map((x) => x.trim()) })
  if (!periods || periods.length < 2 || periods.length > 5 || periods.some((p) => !p)) return 'timing: the first line is "תקופות: a / b", 2 to 5 of them'
  if (rows.length < 2 || rows.length > 3 || rows.some((r) => r?.cells.length !== periods.length || r.cells.some((c) => !new RegExp(`^${AMOUNT}$`).test(c)))) return 'timing: 2 or 3 lines, "- name: number | number", one number for each period'
  for (const r of rows) r.cells = r.cells.map(amount)
  const top = Math.max(...rows.flatMap((r) => r.cells.map(Math.abs)))
  if (!top) return 'timing: every number is zero'
  return { t: 'timing', periods, rows: rows.map((r) => ({ text: r.text, sum: sum(r.cells), cells: r.cells.map((n) => ({ n, size: round((100 * Math.abs(n)) / top) })) })) }
}

const plain = (s) => s.replaceAll('**', '')
const notes = (list) => list.filter((l) => l.startsWith('= ')).map((l) => l.slice(2)).join(' ')

function deadlines(src) {
  const all = lines(src)
  const unit = all[0]?.match(/^יחידה: (\S+)$/)?.[1]
  const decides = all.map((l) => l.match(/^מכריע: (האחרון|המוקדם) \| (.+)$/)).find(Boolean)
  const list = all.slice(1).filter((l) => !l.startsWith('מכריע: '))
  const rows = list.map((l) => l.match(/^- (.+): (\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?$/)).map((m) => m && { text: m[1], from: Number(m[2]), to: Number(m[3] ?? m[2]) })
  if (!unit) return 'deadlines: the first line is "יחידה: יום"'
  if (all.length - 1 - list.length !== (decides ? 1 : 0)) return 'deadlines: "מכריע: האחרון | what it decides", or "המוקדם"'
  if (rows.length < 2 || rows.length > 6 || rows.some((r) => !r || (r.to < r.from))) return 'deadlines: 2 to 6 lines, "- name: 0-50" for a period or "- name: 35" for one moment'
  const low = Math.min(...rows.map((r) => r.from))
  const span = Math.max(...rows.map((r) => r.to)) - low
  if (!span) return 'deadlines: everything is at the same moment'
  const pct = (x) => round((100 * (x - low)) / span)
  const end = decides && Math[decides[1] === 'האחרון' ? 'max' : 'min'](...rows.map((r) => r.to))
  const by = rows.filter((r) => r.to === end)
  if (by.length > 1) return `deadlines: two lines end at ${end}, so neither decides alone`
  return {
    t: 'deadlines',
    unit,
    rows: rows.map((r) => ({ ...r, at: pct(r.from), width: round(pct(r.to) - pct(r.from)), decides: r === by[0] })),
    line: decides ? pct(end) : null,
    says: decides ? `${decides[2]}: ${unit} ${end}. מכריע: ${plain(by[0].text)}.` : '',
  }
}

/** A name in a box: one line, or two that break at a space. Null when it does not fit on a phone. */
const BOX = 14
function boxed(name) {
  if (name.length <= BOX) return [name]
  const words = name.split(' ')
  for (let i = words.length - 1; i > 0; i--) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    if (two.every((x) => x.length <= BOX)) return two
  }
  return null
}

function structure(src) {
  const all = lines(src)
  const marked = all[0] === 'מסמנים: מה השתנה'
  const rows = []
  for (const [text, ...rest] of items(marked ? all.slice(1) : all) ?? []) {
    const edges = rest.filter((l) => !l.startsWith('= ')).map((l) => l.match(/^(.+?) ([>~]) ([^:]+?)(?:: (.+))?$/)).map((m) => m && { from: m[1], to: m[3], kind: m[2] === '>' ? 'holds' : 'owes', label: m[4] ?? '' })
    if (!edges.length || !edges.every(Boolean)) return `structure: under "${text}" each line is "who > whom: 60%" for holding, or "who ~ whom: loan" for owing`
    const names = [...new Set(edges.flatMap((e) => [e.from, e.to]))]
    const wide = names.find((n) => !boxed(n)) ?? edges.map((e) => e.label).find((l) => l.length > 9)
    if (wide) return `structure: too long for a phone: "${wide}". A name has two lines of ${BOX} characters, and a label has 9`
    const holds = edges.filter((e) => e.kind === 'holds')
    const level = new Map(names.filter((n) => holds.some((e) => e.from === n || e.to === n)).map((n) => [n, 0]))
    for (let turn = 0; holds.some((e) => level.get(e.to) <= level.get(e.from)); turn++) {
      if (turn > names.length) return `structure: in "${text}" a company holds itself`
      for (const e of holds) level.set(e.to, Math.max(level.get(e.to), level.get(e.from) + 1))
    }
    const inRow = (k) => [...level.values()].filter((v) => v === k).length
    // whoever only lends or owes stands beside the other side, or above it when the row is full
    for (const e of edges) {
      for (const [who, other] of [[e.from, e.to], [e.to, e.from]]) {
        if (level.has(who)) continue
        const k = level.get(other) ?? 0
        level.set(who, inRow(k) < 2 ? k : k ? k - 1 : 1)
      }
    }
    const levels = []
    for (const n of names) (levels[level.get(n)] ??= []).push(n)
    if (levels.length > 4 || levels.some((l) => l.length > 3)) return `structure: "${text}" has at most 4 rows, and 3 names in a row`
    for (const e of edges) {
      const step = Math.abs(level.get(e.from) - level.get(e.to))
      if (step > 1) return `structure: the line from "${e.from}" to "${e.to}" would cross another row`
      if (!step && levels[level.get(e.from)].length > 2) return `structure: "${e.from}" and "${e.to}" are in one row of three, with no room for a line between them`
    }
    for (const e of edges) e.says = `${e.from}, ${e.kind === 'holds' ? 'החזקה' : e.label ? 'קשר' : 'חוב'}: ${e.to}${e.label && ` (${e.label})`}`
    const before = marked && rows.at(-1)
    for (const e of edges) e.fresh = Boolean(before) && !before.edges.some((x) => x.from === e.from && x.to === e.to && x.kind === e.kind && x.label === e.label)
    rows.push({ text, note: notes(rest), levels: levels.map((l) => l.map((name) => ({ name, lines: boxed(name) }))), edges })
  }
  if (!rows.length || rows.length > 3) return 'structure: 1 to 3 drawings, each "- text" and lines under it'
  if (marked && rows.length < 2) return 'structure: marking what changed needs two drawings'
  return { t: 'structure', marked, rows }
}

function curve(src) {
  const [first = '', ...rest] = lines(src)
  const axes = first.match(/^צירים: (ה[^/]+) \/ ([^/]+)$/)
  if (!axes) return 'curve: the first line is "צירים: המחיר / what each side gets", and the first of the two begins with ה'
  const rows = rest.map((l) => l.match(/^- ([^:]+): (.+)$/)).map((m) => m && { name: m[1], points: m[2].split('|').map((p) => p.trim().match(new RegExp(`^(${AMOUNT})=(${AMOUNT})$`))?.slice(1).map(amount)) })
  const bad = (p) => p.length < 2 || !p.every(Boolean) || p.flat().some((n) => n < 0) || p.some(([x], i) => i && x < p[i - 1][0])
  if (!rows.length || rows.length > 3 || rows.some((r) => !r || bad(r.points))) return 'curve: 1 to 3 lines, "- name: 0=0 | 10=10 | 40=10", from the lowest to the highest and none below zero. The same place twice is a jump'
  const [left, right] = [rows[0].points[0][0], rows[0].points.at(-1)[0]]
  if (left === right || rows.some((r) => r.points[0][0] !== left || r.points.at(-1)[0] !== right)) return 'curve: all the lines begin at one place and end at one place'
  const top = Math.max(...rows.flatMap((r) => r.points.map((p) => p[1])))
  if (!top) return 'curve: every number is zero'
  const says = []
  const inX = `ב${axes[1].slice(1)}`
  const ticks = new Set([left, right])
  for (const { name, points } of rows) {
    let start = 0
    for (let i = 1; i < points.length; i++) {
      const [[x0, y0], [x, y]] = [points[i - 1], points[i]]
      if (x === x0) {
        says.push(`${name}: קפיצה מ-${y0} ל-${y}, ${inX} של ${x}.`)
        ticks.add(x)
      }
      if (y !== y0) start = i
      else if (points[i + 1]?.[1] !== y && points[start][0] !== x) {
        says.push(`${name}: תמיד ${y}, ${inX} שבין ${points[start][0]} ל-${x}.`)
        ticks.add(points[start][0]).add(x)
      }
    }
  }
  if (rows.length === 2 && !rows.some((r) => r.points.some(([x], i) => i && x === r.points[i - 1][0]))) {
    const at = (points, x) => {
      const i = Math.max(1, points.findIndex((p) => p[0] >= x))
      const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]]
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
    const xs = [...new Set(rows.flatMap((r) => r.points.map((p) => p[0])))].sort((a, b) => a - b)
    const gaps = xs.map((x) => [x, at(rows[0].points, x) - at(rows[1].points, x)])
    let last = null // the last place where the lines were apart
    for (const [i, [x, d]] of gaps.entries()) {
      if (Math.abs(d) < 1e-9) continue
      if (last && last[1] * d < 0 && (last[2] === i - 1 || last[2] === i - 2)) {
        const meet = last[2] === i - 2 ? gaps[i - 1][0] : round(last[0] + ((x - last[0]) * last[1]) / (last[1] - d))
        says.push(`שני הקווים נפגשים ${inX} של ${meet}.`)
        ticks.add(meet)
      }
      last = [x, d, i]
    }
  }
  return { t: 'curve', x: axes[1], y: axes[2], left, right, top, rows, ticks: [...ticks].sort((a, b) => a - b), says }
}

/** The words both wordings share, in order (the longest common list), so that all the others are the difference. */
function wording(src) {
  const rows = items(lines(src))?.map(([text, ...rest]) => ({ text, words: rest.filter((l) => !l.startsWith('= ')).join(' ').split(/\s+/).filter(Boolean), note: notes(rest) }))
  if (rows?.length !== 2 || rows.some((r) => !r.words.length)) return 'wording: two wordings, each "- name", under it the words, and "= what it means"'
  const [a, b] = rows.map((r) => r.words.map((w) => w.toLowerCase().replace(/[.,;:]+$/, '')))
  const best = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1])
  const shared = [new Set(), new Set()]
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) {
      shared[0].add(i++)
      shared[1].add(j++)
    } else if (best[i + 1][j] >= best[i][j + 1]) i++
    else j++
  }
  if (shared[0].size === a.length && shared[1].size === b.length) return 'wording: the two wordings are the same'
  if (shared[0].size * 2 < Math.min(a.length, b.length)) return 'wording: less than half of the words are shared, so marking the difference does not help'
  return {
    t: 'wording',
    rows: rows.map((r, k) => {
      const pieces = []
      for (const [i, w] of r.words.entries()) {
        const differs = !shared[k].has(i)
        if (pieces.at(-1)?.differs === differs) pieces.at(-1).text += ` ${w}`
        else pieces.push({ text: w, differs })
      }
      return { text: r.text, english: !/[א-ת]/.test(r.words.join('')), pieces, note: r.note }
    }),
  }
}

export const PICTURES = { states, links, path, payoff, turns, range, bridge, parts, timing, deadlines, structure, curve, wording }

/** What a picture says in words, for the search and for the texts Claude reads. Null for any other block. */
export function pictureLines(b) {
  if (b.t === 'states' || b.t === 'links') return b.rows.flatMap((r) => [r.text, r.note]).filter(Boolean)
  if (b.t === 'path') return b.steps.flatMap((s) => [s.ask, s.yes && `כן: ${s.yes}`, s.no && `לא: ${s.no}`]).filter(Boolean)
  if (b.t === 'payoff')
    return b.rows.flatMap((r, i) => r.map((c, j) => `${b.names[0]}: ${b.mine[i]}, ${b.names[1]}: ${b.theirs[j]} - ${c.pay.join(', ')}${b.mark === 'stable' && c.best.every(Boolean) ? ' (יציב)' : ''}`))
  if (b.t === 'range') return b.rows.flatMap((r) => [r.text, `${r.from.name}: ${r.from.at} ומעלה`, `${r.to.name}: עד ${r.to.at}`, r.says, r.note]).filter(Boolean)
  if (b.t === 'bridge') return b.rows.map((r) => `${{ minus: 'פחות ', plus: 'ועוד ' }[r.kind] ?? ''}${r.text}: ${r.n}`)
  if (b.t === 'parts') return b.rows.flatMap((r) => [`${r.text}, ${b.total}: ${r.sum}`, ...r.parts.map((p) => `${p.name}: ${p.n}`)])
  if (b.t === 'timing') return b.rows.flatMap((r) => r.cells.map((c, i) => `${r.text}, ${b.periods[i]}: ${c.n}`))
  if (b.t === 'turns') return b.steps.flatMap((s) => [`${s.who}: ${s.ask}`, ...s.options.map((o) => `${o.text}: ${o.pay}${o.note && `, ${o.note}`}${o.best ? ' (עדיף)' : ''}`)])
  if (b.t === 'deadlines') return [...b.rows.map((r) => `${r.text}: ${b.unit} ${r.from}${r.to === r.from ? '' : ` עד ${b.unit} ${r.to}`}`), b.says].filter(Boolean)
  if (b.t === 'structure') return b.rows.flatMap((r) => [r.text, ...r.edges.map((e) => e.says), r.note]).filter(Boolean)
  if (b.t === 'curve') return [...b.rows.map((r) => `${r.name}, ${b.x} / ${b.y}: ${r.points.map((p) => p.join(' / ')).join(', ')}`), ...b.says]
  if (b.t === 'wording') return b.rows.flatMap((r) => [r.text, r.pieces.map((p) => p.text).join(' '), r.note]).filter(Boolean)
  return null
}
