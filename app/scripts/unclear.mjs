// The register of what the learner marked "לא ברור": questions, lesson screens and marked text (docs/weekly-review.md, section 5).
// The marks arrive in the answer log. The register, review/unclear.json in the private repository, keeps every one of them with
// what was done about it.
//   node scripts/unclear.mjs <repo>                          takes in new marks and prints what is still open
//   node scripts/unclear.mjs <repo> done <number> "<what>"   closes one of them
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const FILE = ['review', 'unclear.json']
const keyOf = (m) => [m.course, m.q, m.place ?? '', m.quote ?? ''].join('|')

/** The register with the marks of the log added. The same place marked again while it is open is counted there; after it was closed it is a new mark. */
export function takeMarks(marks, entries) {
  const out = marks.map((m) => ({ ...m, at: [...m.at] }))
  const known = new Set(out.flatMap((m) => m.at.map((t) => `${t}|${keyOf(m)}`)))
  const fresh = entries.filter((e) => e?.kind === 'unclear' && typeof e.t === 'string' && typeof e.q === 'string')
  for (const e of fresh.sort((a, b) => (a.t < b.t ? -1 : 1))) {
    const k = keyOf(e)
    if (known.has(`${e.t}|${k}`)) continue
    known.add(`${e.t}|${k}`)
    const open = out.find((m) => !m.done && keyOf(m) === k)
    if (open) open.at.push(e.t)
    else
      out.push({
        n: Math.max(0, ...out.map((m) => m.n)) + 1,
        at: [e.t],
        course: e.course ?? null,
        lesson: e.lesson ?? null,
        ...(e.lessonNo === undefined ? {} : { lessonNo: e.lessonNo }),
        ...(e.lessonTitle ? { lessonTitle: e.lessonTitle } : {}),
        q: e.q,
        ...(e.place ? { place: e.place } : {}),
        ...(e.quote ? { quote: e.quote } : {}),
        done: null,
      })
  }
  return out
}

/** The marks in the register. A damaged file stops the run: writing over it would lose what was done. */
export function readRegister(repo) {
  const p = join(repo, ...FILE)
  if (!existsSync(p)) return []
  const v = JSON.parse(readFileSync(p, 'utf8'))
  if (v?.schema !== 'academy-unclear' || !Array.isArray(v.marks)) throw new Error(`${p}: not the register`)
  return v.marks
}
const writeRegister = (repo, marks) => writeFileSync(join(repo, ...FILE), JSON.stringify({ schema: 'academy-unclear', version: 1, marks }, null, 1) + '\n')

/** Takes the new marks of every log file into the register, and gives back all of it. */
export function updateRegister(repo) {
  const dir = join(repo, 'logs')
  const entries = []
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => /^academy-log-.*\.json$/.test(x)) : []) {
    try {
      const v = JSON.parse(readFileSync(join(dir, f), 'utf8'))
      if (Array.isArray(v?.entries)) entries.push(...v.entries)
    } catch {
      console.error(`logs/${f} could not be read; its marks are missing`)
    }
  }
  const before = readRegister(repo)
  const marks = takeMarks(before, entries)
  if (JSON.stringify(marks) !== JSON.stringify(before)) writeRegister(repo, marks)
  return marks
}

export const lineOf = (m) =>
  `#${m.n} ${m.course} ${m.lessonNo === undefined ? (m.lessonTitle ?? '') : `lesson ${m.lessonNo}`} ${m.q}${m.at.length > 1 ? ` (${m.at.length} times)` : ''}${m.place ? `: ${m.place}` : ''}${m.quote ? ` ״${m.quote}״` : ''}`

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [repo, cmd, n, what] = process.argv.slice(2)
  if (!repo || !existsSync(join(repo, 'review')) || (cmd && (cmd !== 'done' || !what))) {
    console.error('usage: node scripts/unclear.mjs <repo> [done <number> "<what was done>"]')
    process.exit(1)
  }
  let marks = updateRegister(repo)
  if (cmd) {
    if (!marks.some((m) => m.n === Number(n) && !m.done)) {
      console.error(`no open mark #${n}`)
      process.exit(1)
    }
    marks = marks.map((m) => (m.n === Number(n) ? { ...m, done: { at: new Date().toISOString(), what } } : m))
    writeRegister(repo, marks)
  }
  const open = marks.filter((m) => !m.done)
  console.log([`${open.length} open, ${marks.length - open.length} closed`, ...open.map(lineOf)].join('\n'))
}
