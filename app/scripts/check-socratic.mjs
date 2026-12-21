// Checks one file of Socratic sequences against the built course, without writing anything: for writing a unit's
// file (courses/<id>/socratic/unit-NN.md) while others are written beside it. Run `npm run content` once first.
//   node scripts/check-socratic.mjs <course> <file>
// Ids are checked against every other socratic file of the course too, so no id is used twice.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileSocratic } from './socratic.mjs'

const [, , course, file] = process.argv
if (!course || !file || !existsSync(file)) {
  console.error('usage: check-socratic.mjs <course> <file>')
  process.exit(1)
}
const app = fileURLToPath(new URL('..', import.meta.url))
const built = JSON.parse(readFileSync(join(app, 'src', 'content', 'courses', `${course}.json`), 'utf8'))
const dir = join(app, '..', 'courses', course)
const others = [join(dir, 'socratic.md'), ...(existsSync(join(dir, 'socratic')) ? readdirSync(join(dir, 'socratic')).filter((f) => f.endsWith('.md')).map((f) => join(dir, 'socratic', f)) : [])]
  .filter((f) => existsSync(f) && resolve(f) !== resolve(file))
try {
  const mine = compileSocratic({ units: built.units, lessons: built.lessons }, readFileSync(file, 'utf8')).socratic
  compileSocratic({ units: built.units, lessons: built.lessons }, [file, ...others].map((f) => readFileSync(f, 'utf8')).join('\n\n'))
  console.log(`ok: ${mine.length} sequences in ${file}`)
} catch (e) {
  console.error(e.message)
  process.exit(1)
}
