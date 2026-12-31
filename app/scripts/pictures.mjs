/**
 * Pictures inside an explanation (docs/authoring-guide.md, "ציורים בהסבר"). They show, and ask nothing.
 *
 *   ```states   which situations a claim allows: a row of squares, "x" is marked and "-" is empty
 *   ```links    who is connected to whom
 *   ```path     what to check, in order: yes/no questions, each with one answer that ends the path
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

export const PICTURES = { states, links, path }

/** What a picture says in words, for the search and for the texts Claude reads. Null for any other block. */
export function pictureLines(b) {
  if (b.t === 'states' || b.t === 'links') return b.rows.flatMap((r) => [r.text, r.note]).filter(Boolean)
  if (b.t === 'path') return b.steps.flatMap((s) => [s.ask, s.yes && `כן: ${s.yes}`, s.no && `לא: ${s.no}`]).filter(Boolean)
  return null
}
