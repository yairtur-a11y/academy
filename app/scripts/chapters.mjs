/**
 * The chapters of an explanation (docs/authoring-guide.md, "פרקים"), and the small marks that go with them.
 *
 *   **פרק** · <name>        right under a "###" heading: a chapter opens here, and lasts until the next one
 *   **לזכור** · <text>      ends the chapter: what to take from it. A table right after it belongs to it
 *   - [ ] / - [x]           in "**נסה עכשיו.**": a quick choice. The folded answer opens after it
 */
const CHAPTER = /^\*\*פרק\*\*\s*·\s*(.+)$/
const KEEP = /^\*\*לזכור\*\*\s*·\s*(.+)$/
const CHOICE = /^\[([ x])\]\s+(.+)$/
const TRY = /^\*\*נסה (?:עכשיו|בעצמך)/

/** Turns the marks of a lesson into blocks. Returns the chapters ({ name, sections }) and what is wrong. */
export function takeChapters(lesson) {
  const chapters = []
  const errors = []
  lesson.explain.forEach((s, index) => {
    const where = `section "${s.heading}"`
    const mark = s.blocks[0]?.t === 'p' && s.blocks[0].text.match(CHAPTER)
    if (mark) {
      chapters.push({ name: mark[1].trim(), sections: [index] })
      s.blocks.shift()
    } else if (chapters.length) chapters.at(-1).sections.push(index)
    if (!mark && !index && lesson.explain.some((x) => x.blocks[0]?.t === 'p' && CHAPTER.test(x.blocks[0].text)))
      errors.push(`${where}: the first section opens the first chapter, so it needs "**פרק** · …"`)

    const out = []
    let asking = false // inside "נסה עכשיו", before its answer
    let picks = 0
    for (let i = 0; i < s.blocks.length; i++) {
      const b = s.blocks[i]
      const keep = b.t === 'p' && b.text.match(KEEP)
      if (keep) {
        const table = s.blocks[i + 1]?.t === 'table' ? s.blocks[++i] : null
        out.push({ t: 'keep', text: keep[1].trim(), ...(table ? { table } : {}) })
        continue
      }
      if (b.t === 'p' && TRY.test(b.text)) asking = true
      if (b.t === 'h') asking = false
      const items = b.t === 'ul' ? b.items.map((it) => it.match(CHOICE)) : []
      if (items.some(Boolean)) {
        const right = items.flatMap((m, k) => (m?.[1] === 'x' ? [k] : []))
        if (!items.every(Boolean) || items.length < 2 || right.length !== 1) errors.push(`${where}: a quick choice has two options or more, all "[ ]" and one "[x]"`)
        if (!asking) errors.push(`${where}: a quick choice belongs in "**נסה עכשיו.**"`)
        out.push({ t: 'pick', options: items.map((m) => m?.[2].trim() ?? ''), answer: right[0] ?? 0 })
        picks++
        continue
      }
      if (b.t === 'details' && asking) {
        asking = false
        picks = 0
      }
      out.push(b)
    }
    if (picks) errors.push(`${where}: a quick choice is followed by "<summary>הצג תשובה</summary>"`)
    s.blocks = out
  })
  // The same table in a few chapters, with rows still empty in the first: the screen says how many were filled so far.
  const tables = lesson.explain.flatMap((s) => s.blocks.filter((b) => b.t === 'keep' && b.table))
  const filled = (b) => b.table.rows.filter((r) => r.length < 2 || r.slice(1).some(Boolean)).length
  for (const b of tables)
    if (tables.some((x) => x.table.head.join('|') === b.table.head.join('|') && filled(x) < x.table.rows.length)) b.filled = filled(b)

  const keeps = (sections) => sections.flatMap((i) => lesson.explain[i].blocks.filter((b) => b.t === 'keep')).length
  for (const c of chapters) {
    if (keeps(c.sections) !== 1 || lesson.explain[c.sections.at(-1)].blocks.at(-1)?.t !== 'keep') errors.push(`chapter "${c.name}": ends with one "**לזכור** · …"`)
    if (c.name.length > 24) errors.push(`chapter "${c.name}": the name has at most 24 characters, to fit in the bar of a phone`)
  }
  if (!chapters.length && keeps(lesson.explain.map((_, i) => i))) errors.push('"**לזכור**" ends a chapter, and this lesson has no "**פרק** · …"')
  if (chapters.length === 1) errors.push('a lesson with chapters has two or more')
  if (/\*\*(?:פרק|לזכור)\*\*\s*·/.test(JSON.stringify(lesson))) errors.push('"**פרק**" works only right under a "###" heading of the explanation, and "**לזכור**" only in the explanation')
  return { chapters, errors }
}

/** The same chapters as cards of the paged view, once the sections are final. */
export const chapterCards = (lesson, chapters) => chapters.map((c) => c.sections.map((s) => ({ s, from: 0, to: lesson.explain[s].blocks.length })))
