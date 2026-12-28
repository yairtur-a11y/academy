// courses/<id>/timeline.md: people in the order they lived, and how they are tied to each other
// (docs/authoring-guide.md, "timeline.md"). "## " is a period, "### name · years · שיעורים 1, 4" is a person,
// and under it one "**field** · value" on each line. Every mistake is returned with its message.

import { startYear } from '../src/screens/timeline-core.ts'

const FIELDS = { 'תווית': 'label', 'ענף': 'branches', 'שאלה': 'question', 'טענה': 'claim', 'הערה': 'note', 'קשר': 'relation' }
const VERBS = {
  'למד אצל': 'studied', 'למדה אצל': 'studied',
  'הושפע מ': 'influenced', 'הושפעה מ': 'influenced',
  'חולק על': 'disagrees', 'חולקת על': 'disagrees',
  'עונה ל': 'answers',
  'ניגוד ל': 'contrast',
}

export function parseTimeline(md, lessons) {
  const errors = []
  const fail = (m) => void errors.push(m)
  const eras = []
  const people = []
  let person = null
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || /^#\s/.test(line)) continue
    const era = line.match(/^##\s+(.+)$/)
    if (era) {
      if (eras.includes(era[1])) fail(`the period "${era[1]}" is written twice`)
      eras.push(era[1])
      person = null
      continue
    }
    const head = line.match(/^###\s+(.+)$/)
    if (head) {
      const m = head[1].match(/^(.+?)\s+·\s+(.+?)\s+·\s+שיעור(?:ים)?\s+(\d+(?:\s*,\s*\d+)*)$/)
      if (!m) {
        fail(`"${head[1]}" should look like "### שם · שנים · שיעורים 1, 4"`)
        person = null
        continue
      }
      if (!eras.length) fail(`"${m[1]}" comes before the first period ("## …")`)
      if (people.some((p) => p.name === m[1])) fail(`"${m[1]}" is written twice`)
      const ids = [...new Set(m[3].split(',').map(Number))].sort((a, b) => a - b).flatMap((n) => {
        const l = lessons.find((x) => x.number === n)
        if (!l) fail(`"${m[1]}" points to missing lesson ${n}`)
        return l ? [l.id] : []
      })
      person = { name: m[1], years: m[2], era: eras.at(-1) ?? '', label: '', branches: [], question: '', claim: '', note: '', lessons: ids, relations: [] }
      people.push(person)
      continue
    }
    if (!person) continue // text before the first person explains the file to its author
    const f = line.match(/^\*\*(.+?)\*\*\s*·\s*(.+)$/)
    const key = f && FIELDS[f[1]]
    if (!key) fail(`"${person.name}": "${line.slice(0, 40)}" is not one of the fields ${Object.keys(FIELDS).join(', ')}`)
    else if (key === 'relation') {
      const [verb, to, about = '', more] = f[2].split('|').map((x) => x.trim())
      if (!VERBS[verb] || !to || more !== undefined) fail(`"${person.name}": "${f[2]}" should look like "חולק על | שם | על מה", with one of ${Object.keys(VERBS).join(', ')}`)
      else person.relations.push({ kind: VERBS[verb], verb, to, about })
    } else if (person[key].length) fail(`"${person.name}": "${f[1]}" is written twice`)
    else person[key] = key === 'branches' ? f[2].split(',').map((x) => x.trim()).filter(Boolean) : f[2].trim()
  }
  if (!people.length) fail('no people in the file')
  for (const e of eras) if (!people.some((p) => p.era === e)) fail(`the period "${e}" has no people`)
  let before = null
  for (const p of people) {
    if (!p.question && !p.note) fail(`"${p.name}" needs "שאלה" or "הערה"`)
    for (const r of p.relations) {
      if (r.to === p.name) fail(`"${p.name}" is tied to itself`)
      else if (!people.some((x) => x.name === r.to)) fail(`"${p.name}" is tied to "${r.to}", who is not in the file. Write it in "הערה"`)
    }
    const y = startYear(p.years)
    if (y === null) fail(`"${p.name}": no year in "${p.years}"`)
    else {
      if (before && y < before.y) fail(`"${p.name}" comes after "${before.name}", who was born later`)
      before = { y, name: p.name }
    }
  }
  return { errors, timeline: { eras, people } }
}
