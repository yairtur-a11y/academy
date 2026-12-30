// Keeps the code tidy: a file, an export or a style that nothing uses stops the publishing.
// Unused variables inside a file are caught by TypeScript (noUnusedLocals).
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(app, 'src')

function filesIn(dir: string, kind: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'content' ? [] : filesIn(path, kind)
    return kind.test(entry.name) ? [path] : []
  })
}

const read = (path: string) => readFileSync(path, 'utf8')
const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const name = (path: string) => relative(app, path).replaceAll('\\', '/')

const code = new Map(filesIn(src, /\.tsx?$/).map(path => [path, withoutComments(read(path))]))
const styles = filesIn(join(src, 'styles'), /\.css$/)
const scripts = filesIn(join(app, 'scripts'), /\.mjs$/).map(path => withoutComments(read(path)))

/** The files that a file imports, also when it loads them later with import(). */
function importsOf(path: string, text: string) {
  return [...text.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].flatMap(([, target]) => {
    const base = resolve(dirname(path), target)
    return [base, `${base}.ts`, `${base}.tsx`].filter(file => existsSync(file) && statSync(file).isFile())
  })
}

test('every code file and every style file is loaded by the app or by a script', () => {
  const seen = new Set<string>()
  const queue = [join(src, 'main.tsx')]
  for (const file of filesIn(join(app, 'scripts'), /\.mjs$/)) queue.push(...importsOf(file, read(file)))
  while (queue.length) {
    const path = queue.pop()!
    if (seen.has(path)) continue
    seen.add(path)
    queue.push(...importsOf(path, code.get(path) ?? read(path)))
  }
  assert.deepEqual([...code.keys(), ...styles].filter(path => !seen.has(path)).map(name), [])
})

test('every export is used in the app or in a script', () => {
  const words = new Map<string, number>()
  for (const text of [...code.values(), ...scripts]) {
    for (const [word] of text.matchAll(/[A-Za-z_$][\w$]*/g)) words.set(word, (words.get(word) ?? 0) + 1)
  }
  const unused: string[] = []
  for (const [path, text] of code) {
    const found = text.matchAll(/^export (?:async )?(?:const|let|function|class|type|interface|enum) ([A-Za-z_$][\w$]*)/gm)
    for (const [, word] of found) if (words.get(word) === 1) unused.push(`${name(path)}: ${word}`)
  }
  assert.deepEqual(unused, [])
})

test('every style class is used on a screen', () => {
  const drawings = filesIn(join(src, 'assets'), /\.svg$/).map(read) // the parts of the owl that move
  const text = [...code.values(), ...scripts, ...drawings, read(join(app, 'index.html'))].join('\n')
  const words = new Set(text.match(/[A-Za-z][\w-]*/g))
  // Classes that are built in the code, such as `level-${n}`: the part before the ${ is enough.
  const starts = [...text.matchAll(/([A-Za-z][\w-]*-)\$\{/g)].map(match => match[1])
  const unused = new Set<string>()
  for (const path of styles) {
    const css = withoutComments(read(path)).replace(/\{[^{}]*\}/g, '{}')
    for (const [, word] of css.matchAll(/\.([A-Za-z][\w-]*)/g)) {
      if (!words.has(word) && !starts.some(start => word.startsWith(start))) unused.add(`${name(path)}: .${word}`)
    }
  }
  assert.deepEqual([...unused], [])
})
