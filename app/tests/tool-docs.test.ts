// A tool is finished only when an author can find it, copy it and see it work: a row in the tables that say which
// tool fits which difficulty, its syntax in the guide, and an example in the demo course (docs/learning-tools.md).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PICTURES } from '../scripts/pictures.mjs'

const root = resolve(fileURLToPath(import.meta.url), '../../..')
const read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8').replaceAll('\r\n', '\n')

const pictures = Object.keys(PICTURES)
const interactive = [...(read('app/src/content.ts').match(/^export type ToolKind = (.+)$/m)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1])
const tables = read('docs/learning-tools.md').split('## איזה כלי הסבר מתאים לאיזה קושי')[1]?.split('\n## ')[0] ?? ''
const guide = read('docs/authoring-guide.md')
const lessons = join('courses', 'tools-demo', 'lessons')
const demo = readdirSync(join(root, lessons)).map((f) => read(lessons, f)).join('\n')
const pictureTests = read('app/tests/pictures.test.ts')

test('every tool has a row in the tables, its syntax in the guide, and an example in the demo course', () => {
  assert.ok(pictures.length >= 9 && interactive.length >= 11, 'the lists of tools were found')
  const missing = [...pictures, ...interactive].flatMap((k) => [
    ...(tables.split('\n').some((l) => l.startsWith('|') && l.includes(`(\`${k}\`)`)) ? [] : [`${k}: no row in docs/learning-tools.md`]),
    ...(guide.includes(`\n\`\`\`${k}\n`) ? [] : [`${k}: no syntax in docs/authoring-guide.md`]),
    ...(demo.includes(`\n\`\`\`${k}\n`) ? [] : [`${k}: no example in courses/tools-demo`]),
  ])
  assert.deepEqual(missing, [])
})

test('every picture has a test', () => {
  assert.deepEqual(pictures.filter((k) => !pictureTests.includes(`PICTURES.${k}(`)), [])
})
