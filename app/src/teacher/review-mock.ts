// Package ח, development only: a mock of the log repository's file API in this browser's localStorage, so the
// weekly review can be tried end to end with synthetic data. Never part of a production build (main.tsx loads it
// only when import.meta.env.DEV). From the console: academyReviewMock.files(), .put(path, object), .reset().
import { fromBase64, toBase64, type Fetch } from './review-channel-core.ts'

const KEY = 'academy:dev-review-repo'
type Files = Record<string, { sha: string; text: string }>
const load = (): Files => JSON.parse(localStorage.getItem(KEY) ?? '{}') as Files
const save = (f: Files) => localStorage.setItem(KEY, JSON.stringify(f))
let n = 0
const sha = () => `mock${Date.now().toString(16)}${(n++).toString(16)}`

export const mockFetch: Fetch = async (url, init) => {
  const path = url.replace(/^mock:\/\/academy-logs\//, '')
  const files = load()
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
  if (!init?.method || init.method === 'GET') {
    const f = files[path]
    if (!f) {
      const inside = [...new Set(Object.keys(files).flatMap((p) => (p.startsWith(`${path}/`) ? [p.slice(path.length + 1).split('/')[0]] : [])))]
      return inside.length ? json(200, inside.map((name) => ({ name, type: files[`${path}/${name}`] ? 'file' : 'dir' }))) : json(404, { message: 'Not Found' })
    }
    const accept = (init?.headers as Record<string, string> | undefined)?.Accept ?? ''
    if (accept.includes('raw')) return new Response(f.text, { status: 200 })
    return json(200, { sha: f.sha, content: toBase64(f.text) })
  }
  const body = JSON.parse(String(init.body)) as { content: string; sha?: string }
  const there = files[path]
  if ((there && body.sha !== there.sha) || (!there && body.sha)) return json(409, { message: 'conflict' })
  files[path] = { sha: sha(), text: fromBase64(body.content) }
  save(files)
  return json(there ? 200 : 201, {})
}

export const reviewMockControls = {
  files: () => Object.fromEntries(Object.entries(load()).map(([p, f]) => [p, JSON.parse(f.text)])),
  put: (path: string, value: unknown) => save({ ...load(), [path]: { sha: sha(), text: JSON.stringify(value, null, 1) } }),
  reset: () => localStorage.removeItem(KEY),
}
