// The search index of the whole academy: src/content/search.json, loaded only when the search opens.
// It holds what a lesson teaches (opening, explanation, worked example, enrichment) and the glossaries.
// Questions, exams, learning tools and hidden answers stay out, so a search never gives an answer away.

import { pictureLines } from './pictures.mjs'

const plain = (s) => (s ?? '').replace(/==(?:(?:תנאי|תוצאה): )?|\*\*|`/g, '').replace(/\s+/g, ' ').trim()

/** Is this folded block teaching ("להעמקה") and not an answer to a question? */
const isTeaching = (b) => /^להעמקה/.test(b.summary)

function textOf(blocks) {
  return (blocks ?? []).flatMap((b) => {
    switch (b.t) {
      case 'p':
      case 'h':
      case 'clause':
      case 'keep':
        return [plain(b.text)]
      case 'quote':
        return textOf(b.blocks)
      case 'ol':
      case 'ul':
        return b.items.map(plain)
      case 'table':
        return [b.head, ...b.rows].map((r) => r.map(plain).filter(Boolean).join(' · '))
      case 'details':
        return isTeaching(b) ? [plain(b.summary), ...textOf(b.blocks)] : []
      default:
        return (pictureLines(b) ?? []).map(plain)
    }
  }).filter(Boolean)
}

/** A place in a lesson: the screen number, the explanation section (-1 when there is none), its heading and its text. */
function placesOf(l) {
  const places = []
  let step = 0
  const add = (sec, heading, lines) => lines.length && places.push([step, sec, plain(heading), lines.join('\n')])
  if (l.opening.length || l.recall) {
    add(-1, '', textOf(l.opening))
    step++
  }
  if (l.explain.length) {
    l.explain.forEach((s, i) => add(i, s.heading, textOf(s.blocks)))
    for (const e of l.enrichments) add(-1, e.title, textOf(e.blocks))
    step++
  }
  if (l.example) add(-1, l.example.subtitle, textOf(l.example.blocks))
  return places
}

export function searchCourse({ id, lessons, glossary }) {
  return {
    id,
    lessons: lessons.map((l) => ({ id: l.id, n: l.number, title: plain(l.title), sub: plain(l.subtitle), places: placesOf(l) })),
    terms: glossary.map((g) => ({ term: plain(g.term), en: plain(g.en), text: textOf(g.blocks).join('\n') })),
  }
}
