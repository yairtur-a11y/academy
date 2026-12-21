// Package ג4, development only: a mock remote kept in this browser's localStorage, shared by its tabs, so the
// evidence sync can be tried with synthetic data. Never part of a production build (main.tsx loads it only
// when import.meta.env.DEV). It is not a model of any real service: before a real remote, a separate,
// approved trial must show a full read at one revision and a write that fails if the revision moved.
import type { Remote, Snapshot } from './evidence-sync-core.ts'

const KEY = 'academy:dev-evidence-remote'
type Stored = { rev: number; files: Record<string, unknown>; fail?: 'denied' | 'offline' | null }

const load = (): Stored => JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? { rev: 0, files: {} }
const store = (s: Stored) => localStorage.setItem(KEY, JSON.stringify(s))

export function mockRemote(): Remote {
  return {
    async snapshot(): Promise<Snapshot> {
      const s = load()
      if (s.fail) throw new Error(s.fail)
      return { rev: s.rev, complete: true, files: new Map(Object.entries(structuredClone(s.files))) }
    },
    async put(path, batch, rev) {
      const s = load()
      if (s.fail) return s.fail
      if (s.rev !== rev) return 'conflict'
      store({ ...s, rev: s.rev + 1, files: { ...s.files, [path]: structuredClone(batch) } })
      return 'ok'
    },
  }
}

/** For trying it out from the console: what the remote holds, and ways to make it misbehave. */
export const mockControls = {
  state: load,
  reset: () => localStorage.removeItem(KEY),
  put: (path: string, file: unknown) => {
    const s = load()
    store({ ...s, rev: s.rev + 1, files: { ...s.files, [path]: file } })
  },
  fail: (how: 'denied' | 'offline' | null) => store({ ...load(), fail: how }),
}
