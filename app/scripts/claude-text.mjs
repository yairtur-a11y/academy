// One question to Claude, with no tools: text in, checked JSON out. Used by auto-feedback.mjs and teacher.mjs, in GitHub
// Actions of the learner's private repository, on the learner's own subscription (CLAUDE_CODE_OAUTH_TOKEN).
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MODEL = 'claude-sonnet-5-6'
const root = fileURLToPath(new URL('../..', import.meta.url))
const { CLAUDE_CODE_OAUTH_TOKEN: _token, ...rest } = process.env
/** The environment for every other program: without the learner's token. */
export const plainEnv = rest

/**
 * Asks once, from an empty folder, so no project file is read. Returns { out } (as `schema` says), or { why } when it
 * failed. The tests put their own program in Claude's place (ACADEMY_MOCK_CLAUDE).
 */
export function askClaude(system, prompt, schema) {
  const work = mkdtempSync(join(tmpdir(), 'academy-claude-'))
  try {
    writeFileSync(join(work, 'system.txt'), system)
    const args = ['-p', '--tools', '', '--model', MODEL, '--system-prompt-file', join(work, 'system.txt'), '--output-format', 'json', '--json-schema', JSON.stringify(schema)]
    const mock = process.env.ACADEMY_MOCK_CLAUDE
    const r = spawnSync(mock ? process.execPath : 'claude', mock ? [mock, ...args] : args, { input: prompt, encoding: 'utf8', cwd: work, timeout: 5 * 60_000, maxBuffer: 20_000_000 })
    let v
    try {
      v = JSON.parse(r.stdout)
    } catch {
      return { why: `Claude did not answer (exit ${r.status}): ${String(r.stderr || r.error?.message || '').slice(0, 300)}` }
    }
    // Numbers only, for the run's log: how much of the subscription a call uses (docs/teacher.md, section 4).
    const u = v.usage
    if (u) console.log(`tokens: ${u.input_tokens ?? 0} in, ${u.cache_creation_input_tokens ?? 0} cache write, ${u.cache_read_input_tokens ?? 0} cache read, ${u.output_tokens ?? 0} out, API price $${(v.total_cost_usd ?? 0).toFixed(4)}, ${v.num_turns ?? 1} turns`)
    return !v.is_error && v.structured_output ? { out: v.structured_output } : { why: `Claude gave no answer: ${String(v.result ?? '').slice(0, 300)}` }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

/** The lesson as written, without its exercises: they hold answers to other questions. '' when it is not found. */
export function lessonText(course, id) {
  const built = JSON.parse(readFileSync(join(root, 'app/src/content/courses', `${course}.json`), 'utf8'))
  const n = built.lessons.find((l) => l.id === id)?.number
  const dir = join(root, 'courses', course, 'lessons')
  if (n === undefined || !existsSync(dir)) return ''
  for (const f of readdirSync(dir)) {
    const part = readFileSync(join(dir, f), 'utf8')
      .split(/^(?=## )/m)
      .find((p) => p.startsWith(`## שיעור ${n} `))
    if (part) return part.split(/^### תרגול/m)[0]
  }
  return ''
}
