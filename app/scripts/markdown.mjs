// Lesson Markdown as a simple tree of blocks, and lists of options (א׳, ב׳…).
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmTable } from 'micromark-extension-gfm-table'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { fail } from './errors.mjs'
import { PICTURES } from './pictures.mjs'

const TOOL_KINDS = new Set(['evidence', 'roles', 'fix', 'order', 'compare', 'case', 'simulate', 'read', 'effect', 'game', 'argument'])

// ---------- Markdown -> simple block tree ----------

export function inline(nodes) {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return n.value
        case 'strong':
          return `**${inline(n.children)}**`
        case 'emphasis':
        case 'link':
        case 'delete':
          return inline(n.children)
        case 'inlineCode':
          // `formula` stays marked so the app can show it as an isolated left-to-right run
          return '`' + n.value + '`'
        case 'break':
          return '\n'
        default:
          return ''
      }
    })
    .join('')
}

const listItemText = (item) =>
  item.children.map((c) => (c.type === 'paragraph' ? inline(c.children) : '')).join(' ').trim()

/** Turn mdast children into a token stream, splitting raw <details> html into open/close tokens. */
export function tokens(children) {
  const out = []
  for (const n of children) {
    if (n.type === 'html') {
      const re = /<\/details>|<details>\s*(?:<summary>([\s\S]*?)<\/summary>)?/g
      let m
      while ((m = re.exec(n.value))) {
        if (m[0] === '</details>') out.push({ k: 'close' })
        else out.push({ k: 'open', summary: (m[1] ?? '').trim() })
      }
      continue
    }
    out.push({ k: 'node', n })
  }
  return out
}

export function toBlock(n, headingShift) {
  switch (n.type) {
    case 'heading':
      return { t: 'h', depth: n.depth + headingShift, text: inline(n.children).trim() }
    case 'paragraph':
      return { t: 'p', text: inline(n.children).trim() }
    case 'blockquote':
      return { t: 'quote', blocks: n.children.map((c) => toBlock(c, headingShift)).filter(Boolean) }
    case 'list':
      return { t: n.ordered ? 'ol' : 'ul', items: n.children.map(listItemText) }
    case 'table': {
      const [head, ...rows] = n.children.map((r) => r.children.map((c) => inline(c.children).trim()))
      return { t: 'table', head, rows, align: n.align ?? [] }
    }
    case 'code':
      // ```evidence, ```case … — an interactive tool, parsed when the lesson is assembled
      // ```clause — contract wording in English, shown left-to-right. Line breaks are joined into one paragraph
      if (n.lang === 'clause') return { t: 'clause', text: n.value.replace(/\s*\n\s*/g, ' ').trim() }
      // ```states, ```links, ```path, ```payoff, ```turns, ```range, ```bridge, ```parts, ```timing — a picture inside the explanation (pictures.mjs)
      if (Object.hasOwn(PICTURES, n.lang ?? '')) {
        const pic = PICTURES[n.lang](n.value)
        if (typeof pic !== 'string') return pic
        fail('a picture', pic)
        return null
      }
      return TOOL_KINDS.has(n.lang) ? { t: 'tool', kind: n.lang, src: n.value } : null
    case 'thematicBreak':
      return null
    default:
      return null
  }
}

export function blocksFrom(md, headingShift = 0) {
  const tree = fromMarkdown(md, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] })
  const root = []
  const stack = [root]
  for (const tok of tokens(tree.children)) {
    const top = stack[stack.length - 1]
    if (tok.k === 'open') {
      const d = { t: 'details', summary: tok.summary, blocks: [] }
      top.push(d)
      stack.push(d.blocks)
    } else if (tok.k === 'close') {
      if (stack.length > 1) stack.pop()
    } else {
      const b = toBlock(tok.n, headingShift)
      if (b) top.push(b)
    }
  }
  return root
}

/** Split a block list at headings of the given depth. Returns [preamble, [{heading, blocks}]]. */
export function splitAt(blocks, depth) {
  const pre = []
  const sections = []
  for (const b of blocks) {
    if (b.t === 'h' && b.depth === depth) sections.push({ heading: b.text, blocks: [] })
    else (sections.length ? sections[sections.length - 1].blocks : pre).push(b)
  }
  return [pre, sections]
}

export const LETTERS = { 'א': 'a', 'ב': 'b', 'ג': 'c', 'ד': 'd', 'ה': 'e' }
export const stripBold = (s) => s.replace(/\*\*/g, '').trim()

export function parseOptions(items, where) {
  return items.map((raw, i) => {
    const m = raw.match(/^([א-ה])[׳']\.\s*([\s\S]*)$/)
    if (!m) {
      fail(where, `option ${i + 1} has no Hebrew letter label: "${raw.slice(0, 40)}"`)
      return { id: String(i), label: '?', text: raw }
    }
    return { id: LETTERS[m[1]], label: `${m[1]}׳`, text: m[2].trim() }
  })
}
