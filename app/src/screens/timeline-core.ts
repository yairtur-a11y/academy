// The course timeline (courses/<id>/timeline.md), without the screen: who is on it, and what the learner may see yet.
// A person appears once one of their lessons is done, so nothing about the timeline itself is saved.

export type RelationKind = 'studied' | 'influenced' | 'disagrees' | 'answers' | 'contrast'
/** `verb` is as the author wrote it ("חולקת על", "הושפע מ"), so it fits the person. */
export type Relation = { kind: RelationKind; verb: string; to: string; about: string }
export type Person = {
  name: string
  years: string
  era: string
  label: string
  branches: string[]
  question: string
  claim: string
  note: string
  /** Lesson ids, in the order of the course. */
  lessons: string[]
  relations: Relation[]
}
export type Timeline = { eras: string[]; people: Person[] }

export const isMet = (p: Person, completed: string[]) => p.lessons.some((id) => completed.includes(id))

export type Row = { era: string; items: ({ person: Person } | { hidden: number })[] }

/** The list for the screen: people met so far, and a count, without names, where others will come. */
export function rows(t: Timeline, completed: string[], branch: string | null): Row[] {
  return t.eras
    .map((era): Row => {
      const items: Row['items'] = []
      for (const person of t.people.filter((x) => x.era === era)) {
        if (isMet(person, completed)) {
          if (!branch || person.branches.includes(branch)) items.push({ person })
          continue
        }
        if (branch) continue
        const last = items.at(-1)
        if (last && 'hidden' in last) last.hidden++
        else items.push({ hidden: 1 })
      }
      return { era, items }
    })
    .filter((r) => r.items.length)
}

/** Branches that have someone to show, in the order they first appear. */
export const branchesMet = (t: Timeline, completed: string[]) => [
  ...new Set(t.people.filter((p) => isMet(p, completed)).flatMap((p) => p.branches)),
]

export type Link = { to: string; text: string; about: string; contrast: boolean }

/** Everyone tied to a person, from both sides, as sentences. People not met yet are only counted. */
export function linksOf(t: Timeline, name: string, completed: string[]): { links: Link[]; hidden: number } {
  const all = t.people.flatMap((p) =>
    p.relations.flatMap((r): Link[] => {
      const contrast = r.kind === 'contrast'
      if (p.name === name) return [{ to: r.to, text: join(r.verb, r.to), about: r.about, contrast }]
      if (r.to !== name) return []
      // A comparison reads the same from both sides. The other kinds keep their direction.
      return [{ to: p.name, text: contrast ? join(r.verb, p.name) : `${p.name} ${join(r.verb, name)}`, about: r.about, contrast }]
    }),
  )
  const met = new Set(t.people.filter((p) => isMet(p, completed)).map((p) => p.name))
  const links = all.filter((l) => met.has(l.to))
  return { links, hidden: all.length - links.length }
}

/** "הושפע מ" and "עונה ל" are written together with the name; "חולק על" is not. */
export const join = (verb: string, name: string) => (/(^|\s)[מל]$/.test(verb) ? verb + name : `${verb} ${name}`)

/** The year a life starts, for checking the order; null when the text gives no year. Before the common era is negative. */
export function startYear(years: string): number | null {
  const century = years.match(/המאה ה-(\d+)/)
  const n = century ? (Number(century[1]) - 1) * 100 : Number(years.match(/\d+/)?.[0] ?? NaN)
  if (!Number.isFinite(n)) return null
  return /לפנה/.test(years) ? -(century ? n + 100 : n) : n
}
