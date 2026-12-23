// An answer that can be picked by its length says nothing about what the learner knows (docs/teaching-standard.md, section 6).

/** What the learner sees: without bold marks and tags. */
const shown = (text) => text.replace(/\*\*|<[^>]+>/g, '').trim().length

/** Is the right option clearly longer than every other one: by more than a fifth, and by at least 10 letters? */
export function standsOut(options, answerId) {
  const others = options.filter((o) => o.id !== answerId).map((o) => shown(o.text))
  const right = options.find((o) => o.id === answerId)
  if (!right || !others.length) return false
  const longest = Math.max(...others)
  return shown(right.text) > longest * 1.2 && shown(right.text) - longest >= 10
}
