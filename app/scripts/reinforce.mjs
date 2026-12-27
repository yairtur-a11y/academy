/**
 * Reinforcement lessons, built once for all the courses (docs/authoring-guide.md "שיעור חיזוק"). Nothing is written for
 * each unit: a line under the heading of an explanation section says which idea ("**מיומנות** · …") it teaches, and the
 * build puts the sections beside the ideas of every unit. The app picks the ideas a learner needs (reinforce-core.ts).
 *
 *   ### <section>   or   #### <part of a section>
 *   **מלמד** · <idea> | <idea>          the main explanation of the idea: one in the course, shown in full
 *   **מלמד גם** · <idea>                more on it, folded
 * The worked example ("### דוגמה מודרכת") can be marked the same way. *
 * Optional, for an idea that stays hard: a highlight of a few short paragraphs, shown before the section
 * (courses/<id>/reinforce.md: "## <unit id>", "### <idea>", and the text). "## כל היחידות" holds highlights for ideas that
 * return in many units; one written for the unit itself comes before it.
 */

const TAG = /^\*\*(מלמד|מלמד גם)\*\*\s*·\s*(.+)$/

/** Courses whose sections are not marked yet. They have no reinforcement lessons. A course not listed here must mark all. */
export const NOT_MARKED = ['english', 'tools-demo']

/** In place of a section's index: the lesson's worked example (the same number in reinforce-core.ts). */
const EXAMPLE = -1

/** Takes the marks out of a lesson's sections, so they are never shown. Changes `lesson.explain`. */
export function takeMarks(lesson) {
  const marks = []
  const errors = []
  // The worked example can be marked too, for a rule that is taught only there. Its index is EXAMPLE.
  const all = lesson.explain.map((s, index) => [s, index])
  if (lesson.example) all.push([lesson.example, EXAMPLE])
  all.forEach(([s, index]) => {
    const title = s.heading ?? (s.subtitle || 'דוגמה מודרכת')
    const kept = []
    const open = []
    for (const b of s.blocks) {
      const m = b.t === 'p' && b.text.match(TAG)
      if (!m) {
        kept.push(b)
        continue
      }
      // `from` is the first block after the heading that the mark stands under.
      const from = kept.length
      const head = kept[from - 1]
      if (from && head.t !== 'h') errors.push(`${lesson.id} › ${title}: "${m[0]}" must stand right under a heading`)
      for (const label of m[2].split('|')) open.push({ label: label.trim(), lesson: lesson.id, index, from, heading: from ? head.text : title, main: m[1] === 'מלמד' })
    }
    s.blocks = kept
    for (const { main, label, ...at } of open) {
      // A part ends where the next part begins; a mark under the section's own heading covers all of it.
      const next = at.from ? kept.findIndex((b, i) => i >= at.from && b.t === 'h') : -1
      const to = next < 0 ? kept.length : next
      if (to <= at.from) errors.push(`${lesson.id} › ${at.heading}: marked, and empty`)
      marks.push({ label, main, section: { lesson: at.lesson, index: at.index, from: at.from, to, heading: at.heading } })
    }
  })
  if (/\*\*מלמד(?: גם)?\*\*\s*·/.test(JSON.stringify(lesson))) errors.push(`${lesson.id}: "**מלמד**" works only right under the heading of an explanation section or of the worked example`)
  return { marks, errors }
}

const EVERY = 'כל היחידות'

/** The highlights of reinforce.md: unit id -> idea -> blocks. */
function readFocus(blocks, splitAt, units, errors) {
  const out = new Map()
  for (const u of splitAt(blocks, 2)[1]) {
    const id = u.heading.trim()
    if (id !== EVERY && !units.some((x) => x.id === id)) errors.push(`there is no unit "${id}"`)
    if (out.has(id)) errors.push(`${id} appears twice`)
    const ideas = new Map()
    for (const s of splitAt(u.blocks, 3)[1]) {
      const label = s.heading.trim()
      if (ideas.has(label)) errors.push(`${id}: the idea "${label}" appears twice`)
      if (!s.blocks.length) errors.push(`${id} › ${label}: the highlight is empty`)
      ideas.set(label, s.blocks)
    }
    out.set(id, ideas)
  }
  return out
}

export function compileReinforce(focusBlocks, splitAt, { units, lessons, marks }) {
  const errors = []
  const focus = readFocus(focusBlocks ?? [], splitAt, units, errors)
  const asked = new Set(lessons.flatMap((l) => l.questions.map((q) => q.skill)).filter(Boolean))
  const known = new Set([...asked, ...lessons.flatMap((l) => l.reviewQuestions.map((q) => q.skill))])
  for (const label of new Set(marks.map((m) => m.label))) if (!known.has(label)) errors.push(`no question has the idea "${label}"`)
  for (const label of asked) {
    const n = marks.filter((m) => m.label === label && m.main).length
    if (n !== 1) errors.push(`the idea "${label}" needs one section marked "**מלמד**", and has ${n}`)
  }
  for (const label of focus.get(EVERY)?.keys() ?? []) if (!asked.has(label)) errors.push(`${EVERY} › ${label}: no question has this idea`)
  const at = (id) => lessons.findIndex((l) => l.id === id)
  const reinforce = []
  for (const unit of units) {
    const own = lessons.filter((l) => unit.lessonIds.includes(l.id))
    const labels = [...new Set(own.flatMap((l) => l.questions.map((q) => q.skill)).filter(Boolean))]
    if (!labels.length) continue
    // Only what was taught by the end of the unit: a later lesson was not learned yet.
    const last = Math.max(...own.map((l) => at(l.id)))
    const skills = labels.map((label) => {
      const sections = marks
        .filter((m) => m.label === label && at(m.section.lesson) <= last)
        .sort((a, b) => Number(b.main) - Number(a.main))
        .map((m) => m.section)
      if (!sections.length) errors.push(`${unit.id}: the idea "${label}" has no marked section up to the end of the unit`)
      return { label, sections, focus: focus.get(unit.id)?.get(label) ?? focus.get(EVERY)?.get(label) ?? [] }
    })
    for (const label of focus.get(unit.id)?.keys() ?? []) if (!labels.includes(label)) errors.push(`${unit.id} › ${label}: no question of the unit has this idea`)
    reinforce.push({ unit: unit.id, skills })
  }
  return { reinforce, errors }
}
