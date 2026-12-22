// The name of every course, from the catalog the content build writes, so a new course needs no change in the scripts.
import { existsSync, readFileSync } from 'node:fs'

export function courseNames() {
  const p = new URL('../src/content/catalog.json', import.meta.url)
  if (!existsSync(p)) throw new Error('run `npm run content` first: the course catalog is not built')
  return Object.fromEntries(JSON.parse(readFileSync(p, 'utf8')).map((c) => [c.id, c.title]))
}
