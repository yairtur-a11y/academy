// The Tanakh (docs/tanakh.md): tanakh/text/<book>.json is the biblical text, and tanakh/books/<book>/ holds what is written about it,
// one file for each chapter and intro.md for the book. Writes src/content/tanakh/. Every mistake stops the build:
// a verse without commentary, a text that changed, a reference, a source or a place that does not exist.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bare, wordsOf } from '../src/tanakh/text-core.ts'
import { BOOKS, hebrewNumber, numberOf } from '../src/tanakh/books-core.ts'

const here = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(here, '..', '..', 'tanakh')
const MAP = resolve(here, '..', 'src', 'assets', 'map')
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))

/** The fingerprint of a book: it changes when one letter or mark of it does. */
const fingerprint = (chapters) => createHash('sha256').update(JSON.stringify(chapters)).digest('hex')

/** All the books, checked against the fingerprints that were kept when the text was brought in. */
export function readText(fail, root = ROOT) {
  const kept = json(join(root, 'text', 'checksums.json'))
  const text = {}
  for (const { id, name } of BOOKS) {
    const path = join(root, 'text', `${id}.json`)
    if (!existsSync(path)) {
      fail(name, 'the text of the book is missing')
      continue
    }
    text[id] = json(path)
    if (fingerprint(text[id]) !== kept[id]?.sha256) fail(name, 'the biblical text is not the one that was kept (tanakh/text/checksums.json)')
  }
  return text
}

// ---------- commentary inside a verse ----------

/**
 * "[words] explanation [words] explanation []": each bracket holds the last words of the next part of the verse, without
 * vowels, and [] is the rest of it. Gives [[how many words of the verse were said, the explanation], …].
 */
export function weave(line, words, fail) {
  const at = words.flatMap((w, i) => bare(w.text || w.written).split(' ').filter(Boolean).map((t) => ({ t, i })))
  const parts = [...line.matchAll(/\[([^\]]*)\]([^[]*)/g)]
  if (!parts.length || line.slice(0, line.indexOf('[')).trim()) return fail('a verse opens with [words of the verse]')
  const out = []
  let from = 0
  for (const [, mark, said] of parts) {
    const want = bare(mark).split(' ').filter(Boolean)
    if (!want.length) from = at.length
    else {
      let k = from
      while (k + want.length <= at.length && !want.every((t, j) => at[k + j].t === t)) k++
      if (k + want.length > at.length) return fail(`the words [${mark}] are not in the verse, or not in this order`)
      from = k + want.length
    }
    out.push([from === at.length ? words.length : at[from - 1].i + 1, said.trim()])
  }
  if (from !== at.length) return fail('the end of the verse is missing: close with []')
  if (!out.some(([, said]) => said)) return fail('the verse has no explanation')
  if (/[{}]|https?:/.test(line)) return fail('links belong in an expansion, not inside a verse')
  return out
}

// ---------- references and sources ----------

const NAMES = BOOKS.map((b) => b.name).sort((a, b) => b.length - a.length)
const NUM = '[א-ת]{1,3}[׳״]?[א-ת]?'
const RANGE = new RegExp(`^(${NUM})(?:-(${NUM}))?$`)

/** "שמות ל״ט, ג׳" or, in the same book, "ב׳, ז׳-ט׳" → { book, chapter, from, to }. Without a verse, the whole chapter. */
export function parseRef(said, home, text) {
  const name = NAMES.find((n) => said.startsWith(n + ' '))
  const book = name ? BOOKS.find((b) => b.name === name).id : home
  const [c, v] = (name ? said.slice(name.length + 1) : said).split(/,\s*/)
  const chapter = numberOf(c ?? '')
  const verses = text[book]?.[chapter - 1]
  if (!verses) return null
  if (v === undefined) return { book, chapter }
  const m = v.match(RANGE)
  const from = m ? numberOf(m[1]) : 0
  const to = m?.[2] ? numberOf(m[2]) : from
  return from >= 1 && to >= from && to <= verses.length ? { book, chapter, from, to } : null
}

const WHO = { שטיינזלץ: 'Steinsaltz', 'רש״י': 'Rashi', 'רשב״ם': 'Rashbam', 'אבן עזרא': 'Ibn_Ezra', 'רמב״ן': 'Ramban', 'רד״ק': 'Radak', ספורנו: 'Sforno' }

/** One source: "[name](address)", "רש״י א׳, ב׳" on the book itself, or "מילון רקיע". */
function parseSource(said, home, text, fail) {
  const link = said.match(/^\[([^\]]+)\]\((\S+)\)$/)
  if (link) {
    if (!URL.canParse(link[2]) || !link[2].startsWith('https://')) fail(`the address of the source "${link[1]}" is not valid`)
    return { name: link[1], url: link[2] }
  }
  const word = said.match(/^מילון ([א-ת]+)$/)
  if (word) return { name: `המילון המקראי BDB, הערך ״${word[1]}״`, url: `https://www.sefaria.org/BDB,_${encodeURIComponent(word[1])}` }
  const who = Object.keys(WHO).find((n) => said.startsWith(n + ' '))
  const ref = who && parseRef(said.slice(who.length + 1), home, text)
  const english = BOOKS.find((b) => b.id === home).english
  if (!ref?.from) fail(`the source "${said}" is not understood`)
  return { name: `${who} על ${said.slice((who ?? '').length + 1)}`, url: `https://www.sefaria.org/${WHO[who]}_on_${english}.${ref?.chapter}.${ref?.from}` }
}

// ---------- the file of a chapter ----------

const PICTURES = ['world']

/** Lines → blocks: paragraphs, tables, lists, pictures and family trees. Checks the references inside them. */
function parseBlocks(lines, home, text, fail) {
  const blocks = []
  const sources = []
  const says = (t) => {
    for (const [, ref] of t.matchAll(/\{([^}]+)\}/g)) if (!parseRef(ref, home, text)) fail(`there is no such place in the Tanakh: {${ref}}`)
    // A place written without braces would look like a link that does not work, and nobody would check it.
    const open = t.replace(/\{[^}]+\}/g, '').match(new RegExp(`(?:^|[ (])(?:${NAMES.join('|')}) [א-ת]{1,2}[׳״][א-ת]?, [א-ת]{1,2}[׳״]`))
    if (open) fail(`write a biblical reference in braces: {${open[0].trim()}…}`)
    return t
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim()
    if (!l) continue
    const field = l.match(/^(מקורות|טבלה|ציור|אילן):\s*(.+)$/)
    if (field?.[1] === 'מקורות') sources.push(...field[2].split(' · ').map((s) => parseSource(s.trim(), home, text, fail)))
    else if (field?.[1] === 'טבלה') {
      const rows = []
      while (lines[i + 1]?.trim().startsWith('|')) rows.push(lines[++i].trim().slice(1, -1).split('|').map((c) => says(c.trim())))
      if (rows.length < 3 || rows.some((r) => r.length !== rows[0].length)) fail(`the table "${field[2]}" is not whole`)
      blocks.push({ t: 'table', title: field[2], head: rows[0], rows: rows.slice(2) })
    } else if (field?.[1] === 'ציור') {
      const [name, ...title] = field[2].split(' | ')
      if (!PICTURES.includes(name)) fail(`there is no picture "${name}"`)
      blocks.push({ t: 'picture', name, title: title.join(' | ') })
    } else if (field?.[1] === 'אילן') {
      const tree = []
      while (/^\s*- /.test(lines[i + 1] ?? '')) {
        const [, pad, name] = lines[++i].match(/^(\s*)- (.+)$/)
        let at = tree
        for (let d = pad.length / 2; d > 0; d--) at = at.at(-1)?.kids ?? fail(`the tree "${field[2]}" skips a generation at "${name}"`) ?? at
        at.push({ name: says(name), kids: [] })
      }
      if (!tree.length) fail(`the tree "${field[2]}" is empty`)
      blocks.push({ t: 'tree', title: field[2], tree })
    } else if (l.startsWith('|')) fail('a table needs a line before it: "טבלה: its name"')
    else if (l.startsWith('- ')) {
      const last = blocks.at(-1)
      if (last?.t === 'list') last.items.push(says(l.slice(2)))
      else blocks.push({ t: 'list', items: [says(l.slice(2))] })
    } else blocks.push({ t: 'p', text: says(l) })
  }
  return { blocks, ...(sources.length ? { sources } : {}) }
}

/** The layer of a chapter on the one map of the Tanakh. */
function parseMap(lines, places, rivers, fail) {
  const map = { base: '', box: [], marks: {}, lines: [], note: '' }
  for (const l of lines.map((x) => x.trim()).filter(Boolean)) {
    const [, key, rest] = l.match(/^(אזור|גבולות|מקום|נהר|קו|הערה):\s*(.+)$/) ?? []
    const cells = rest?.split(' | ') ?? []
    if (key === 'אזור') map.base = { הארץ: 'core', 'האזור כולו': 'wide' }[rest] ?? ''
    else if (key === 'גבולות') map.box = rest.split(' ').map(Number)
    else if (key === 'הערה') map.note = rest
    else if (key === 'מקום') {
      if (!places[map.base]?.some((p) => p.h === cells[0])) fail(`the place "${cells[0]}" is not on the map`)
      map.marks[cells[0]] = cells[1] ?? fail(`the place "${cells[0]}" has no explanation`)
    } else if (key === 'נהר' || key === 'קו') {
      // river: name | colour | label | where the label is (east, north) | what the legend says. line: points | the same.
      const [what, colour, label, at, legend, look] = cells
      const near = at?.split(' ').map(Number)
      if (!/^#[0-9a-f]{6}$/.test(colour ?? '') || !label || !legend || near?.length !== 2 || near.some(Number.isNaN)) fail(`a line on the map needs a colour, a label, its place and a legend: "${what}"`)
      if (key === 'נהר' && !rivers[map.base]?.includes(what)) fail(`the river "${what}" is not on the map`)
      const points = key === 'קו' ? what.split(' ').map((p) => p.split(',').map(Number)) : undefined
      if (points && (points.length < 2 || points.flat().some(Number.isNaN))) fail(`a line on the map needs at least two points: "${what}"`)
      if (look && look !== 'מקווקו' && look !== 'גבול') fail(`a line is "מקווקו" or "גבול", and not "${look}"`)
      const closed = points?.length > 3 && String(points[0]) === String(points.at(-1))
      map.lines.push({ ...(points ? { points } : { river: what }), colour, label, at: near, legend, ...(look ? { dashed: true } : {}), ...(closed ? { still: 'area' } : look === 'גבול' ? { still: 'border' } : {}) })
    } else fail(`this line of the map is not understood: "${l}"`)
  }
  const [w, e, s, n] = map.box
  if (!map.base || map.box.length !== 4 || !(w < e && s < n)) fail('the map needs "אזור" and "גבולות: west east south north"')
  return map
}

const DEPTHS = { מרכזי: 1, רגיל: 2, רשימה: 3 }

/** Splits by headings of one level: what comes before the first, then [{ title, lines }]. */
function split(lines, mark) {
  const parts = [{ title: '', lines: [] }]
  for (const l of lines) {
    if (l.startsWith(mark + ' ')) parts.push({ title: l.slice(mark.length + 1).trim(), lines: [] })
    else parts.at(-1).lines.push(l)
  }
  return [parts[0].lines, parts.slice(1)]
}

const fold = (part, home, text, fail) => {
  const world = part.title.startsWith('העולם שלהם: ')
  const made = parseBlocks(part.lines, home, text, (m) => fail(`"${part.title}": ${m}`))
  if (!made.blocks.length) fail(`"${part.title}" is empty`)
  return { title: part.title, ...(world ? { world } : {}), ...made }
}

export function parseChapter(md, { book, chapter, text, places, rivers }, fail) {
  const verses = text[book][chapter - 1]
  const [top, parts] = split(md.replaceAll('\r\n', '\n').split('\n'), '##')
  const name = `# ${BOOKS.find((b) => b.id === book).name} ${hebrewNumber(chapter)}`
  if (!top.includes(name)) fail(`the first line is "${name}"`)
  const depth = DEPTHS[top.map((l) => l.match(/^עומק:\s*(.+)$/)?.[1]).find(Boolean)]
  if (!depth) fail(`"עומק:" is one of ${Object.keys(DEPTHS).join(', ')}`)
  const out = { depth, sections: [], verses: [] }
  // Only what stands around the verses: the verses themselves are explained by the reader's own commentary.
  const around = top.includes('פסוקים: בלי פירוש')
  let next = 1
  for (const part of parts) {
    const [lead, folds] = split(part.lines, '###')
    if (part.title.startsWith('רקע: ')) out.background = fold({ title: part.title.slice(5), lines: lead }, book, text, fail)
    else if (part.title === 'מפה') out.map = parseMap(lead, places, rivers, (m) => fail(`map: ${m}`))
    else if (part.title === 'זמן') {
      const [, year, says] = lead.join(' ').trim().match(/^(\d+)\s*\|\s*(.+)$/) ?? []
      if (!(year >= 530 && year <= 1280)) fail('"## זמן" holds "year | where the chapter is in time", from 1280 to 530')
      out.time = { year: Number(year), text: says }
    } else {
      const range = part.title.match(/^(\d+)(?:-(\d+))?$/)
      if (!range) {
        fail(`this heading is not understood: "${part.title}"`)
        continue
      }
      const from = Number(range[1])
      const to = Number(range[2] ?? from)
      if (from !== next) fail(`the section ${part.title} does not follow the one before it`)
      const section = { from, to, folds: folds.map((f) => fold(f, book, text, fail)) }
      for (const l of lead.map((x) => x.trim()).filter(Boolean)) {
        const opening = l.match(/^פתיחה:\s*(.+)$/)
        const verse = l.match(/^(\d+)\.\s+(.+)$/)
        if (opening) section.lead = opening[1]
        else if (around) fail(`this chapter has no commentary on verses, and not "${l.slice(0, 40)}"`)
        else if (!verse || Number(verse[1]) !== out.verses.length + 1) fail(`verse ${out.verses.length + 1} was expected, and not "${l.slice(0, 40)}"`)
        else {
          const at = (m) => fail(`verse ${verse[1]}: ${m}`)
          const source = verses[verse[1] - 1]
          out.verses.push((source ? weave(verse[2], wordsOf(source), at) : at('there is no such verse')) ?? [])
        }
      }
      if (!around && to !== out.verses.length) fail(`the section ${part.title} ends at verse ${out.verses.length}`)
      next = to + 1
      out.sections.push(section)
    }
  }
  if (around && next !== verses.length + 1) fail(`the sections cover verses 1-${next - 1}, and the chapter has ${verses.length}`)
  for (let v = out.verses.length + 1; !around && v <= verses.length; v++) fail(`verse ${v} has no commentary`)
  return out
}

/** Reads and checks everything. `write` is where it goes, and without it nothing is written. */
export function buildTanakh(fail, write, root = ROOT) {
  const text = readText((where, m) => fail(`תנ״ך › ${where}`, m), root)
  const places = json(join(MAP, 'places.json'))
  const rivers = Object.fromEntries(['core', 'wide'].map((k) => [k, json(join(MAP, `${k}.json`)).rivers.map((r) => r.n)]))
  const index = {}
  const files = []
  for (const { id, name } of BOOKS) {
    if (!text[id]) continue
    files.push([`text/${id}.json`, text[id]])
    const dir = join(root, 'books', id)
    const written = []
    let intro = false
    for (const file of existsSync(dir) ? readdirSync(dir).sort() : []) {
      const bad = (m) => fail(`תנ״ך › ${name} › ${file}`, m)
      const md = readFileSync(join(dir, file), 'utf8')
      const chapter = Number(file.match(/^(\d+)\.md$/)?.[1])
      if (file === 'intro.md') {
        const [, parts] = split(md.replaceAll('\r\n', '\n').split('\n'), '##')
        if (!parts.length) bad('the introduction has no parts')
        files.push([`intro/${id}.json`, parts.map((p) => fold(p, id, text, bad))])
        intro = true
      } else if (!text[id][chapter - 1]) bad('the file is named for a chapter that is in the book: 01.md')
      else {
        files.push([`chapters/${id}-${chapter}.json`, parseChapter(md, { book: id, chapter, text, places, rivers }, bad)])
        written.push(chapter)
      }
    }
    index[id] = { chapters: text[id].length, written, intro }
  }
  // Pages that go across the books: the kings, the parallel stories and so on. A reference in them always names its book.
  const pages = []
  const extra = join(root, 'pages')
  for (const file of existsSync(extra) ? readdirSync(extra).sort() : []) {
    const bad = (m) => fail(`תנ״ך › pages › ${file}`, m)
    const [top, parts] = split(readFileSync(join(extra, file), 'utf8').replaceAll('\r\n', '\n').split('\n'), '##')
    const [, title, sub] = top.join('\n').match(/^# (.+) \| (.+)$/m) ?? []
    const id = file.match(/^\d+-([a-z-]+)\.md$/)?.[1]
    if (!title || !id || !parts.length) bad('a page is named 1-name.md, and has "# title | a short line" and parts')
    files.push([`pages/${id}.json`, parts.map((p) => fold(p, '', text, bad))])
    pages.push({ id, title, sub })
  }
  if (!write) return index
  for (const d of ['text', 'intro', 'chapters', 'pages']) mkdirSync(join(write, d), { recursive: true })
  writeFileSync(join(write, 'index.json'), JSON.stringify(index))
  writeFileSync(join(write, 'pages.json'), JSON.stringify(pages))
  for (const [path, data] of files) writeFileSync(join(write, path), JSON.stringify(data))
  const n = Object.values(index).reduce((sum, b) => sum + b.written.length, 0)
  console.log(`תנ״ך: ${Object.keys(index).length} books, ${n} chapters with commentary`)
  return index
}
