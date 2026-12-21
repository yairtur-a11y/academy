// Checks one file of Socratic sequences, or of interlude plans, against the built course, without writing
// anything: for writing a unit's file (courses/<id>/socratic/unit-NN.md, courses/<id>/interludes/unit-NN.md)
// while others are written beside it. Run `npm run content` once first.
//   node scripts/check-socratic.mjs <course> <file>
// Ids are checked against every other file of the same kind in the course too, so nothing is used twice.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileSocratic } from './socratic.mjs'
import { compileInterludes } from './interludes.mjs'

const [, , course, file] = process.argv
if (!course || !file || !existsSync(file)) {
  console.error('usage: check-socratic.mjs <course> <file>')
  process.exit(1)
}
const app = fileURLToPath(new URL('..', import.meta.url))
const built = JSON.parse(readFileSync(join(app, 'src', 'content', 'courses', `${course}.json`), 'utf8'))
const dir = join(app, '..', 'courses', course)
const raw = readFileSync(file, 'utf8')
const kind = /```academy-interludes/.test(raw) ? 'interludes' : 'socratic'
const others = [join(dir, `${kind}.md`), ...(existsSync(join(dir, kind)) ? readdirSync(join(dir, kind)).filter((f) => f.endsWith('.md')).map((f) => join(dir, kind, f)) : [])]
  .filter((f) => existsSync(f) && resolve(f) !== resolve(file))
const course0 = { units: built.units, lessons: built.lessons }
try {
  const joined = [file, ...others].map((f) => readFileSync(f, 'utf8')).join('\n\n')
  if (kind === 'socratic') {
    const mine = compileSocratic(course0, raw).socratic
    compileSocratic(course0, joined)
    console.log(`ok: ${mine.length} sequences in ${file}`)
  } else {
    const mine = compileInterludes(course0, raw).interludePlans
    compileInterludes(course0, joined)
    console.log(`ok: ${mine.length} interlude plans in ${file}`)
  }
} catch (e) {
  console.error(e.message)
  process.exit(1)
}
