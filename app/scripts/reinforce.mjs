/**
 * Reinforcement lessons (courses/<id>/reinforce.md, docs/authoring-guide.md "שיעור חיזוק"): for each unit, what is shown
 * for every idea ("**מיומנות** · …") of its questions. The app picks only the ideas a learner needs (reinforce-core.ts).
 *
 *   ## <unit id>
 *   ### <idea>
 *   **קטע** · <lesson id> · <heading of an explanation section>   (one or more)
 *   the highlight: a few short paragraphs that stand on their own
 */

/** Questions written for review only that an idea needs: two rounds of two, without repeating one. */
export const ROUND_QUESTIONS = 4

const SECTION = /^\*\*קטע\*\*\s*·\s*(\S+)\s*·\s*(.+)$/

export function compileReinforce(blocks, splitAt, { units, lessons }) {
  const errors = []
  const out = []
  const [, unitParts] = splitAt(blocks, 2)
  for (const u of unitParts) {
    const unit = units.find((x) => x.id === u.heading.trim())
    if (!unit) {
      errors.push(`there is no unit "${u.heading}"`)
      continue
    }
    if (out.some((x) => x.unit === unit.id)) errors.push(`${unit.id} appears twice`)
    const own = lessons.filter((l) => unit.lessonIds.includes(l.id))
    const labels = [...new Set(own.flatMap((l) => l.questions.map((q) => q.skill)).filter(Boolean))]
    const skills = splitAt(u.blocks, 3)[1].map((s) => {
      const label = s.heading.trim()
      const where = `${unit.id} › ${label}`
      const sections = []
      const focus = []
      for (const b of s.blocks) {
        const m = b.t === 'p' && b.text.match(SECTION)
        if (!m) {
          focus.push(b)
          continue
        }
        const index = lessons.find((l) => l.id === m[1])?.explain.findIndex((x) => x.heading === m[2].trim()) ?? -1
        if (index < 0) errors.push(`${where}: ${m[1]} has no section "${m[2].trim()}"`)
        else sections.push({ lesson: m[1], index })
      }
      if (!labels.includes(label)) errors.push(`${where}: no question of the unit has this idea`)
      if (!sections.length) errors.push(`${where}: missing "**קטע** · <lesson> · <heading>"`)
      if (!focus.length) errors.push(`${where}: the highlight is empty`)
      const n = lessons.flatMap((l) => l.reviewQuestions).filter((q) => q.skill === label).length
      if (n < ROUND_QUESTIONS) errors.push(`${where}: ${n} review questions, and two rounds need ${ROUND_QUESTIONS}`)
      return { label, sections, focus }
    })
    for (const l of labels) if (!skills.some((s) => s.label === l)) errors.push(`${unit.id}: the idea "${l}" is missing`)
    if (new Set(skills.map((s) => s.label)).size !== skills.length) errors.push(`${unit.id}: an idea appears twice`)
    out.push({ unit: unit.id, skills })
  }
  if (!unitParts.length) errors.push('no unit ("## u01")')
  return { reinforce: out, errors }
}
