// Package ג4: this installation's learning memory as the evidence sync sees it (evidence-sync-core.ts Local),
// on any MemoryStore: IndexedDB in the browser, the in-memory store in the tests.
import type { Local } from './evidence-sync-core.ts'
import type { Batch } from './memory-core.ts'
import type { MemoryStore } from './memory-db.ts'

export type Flags = { enabled: () => boolean; restoring: () => boolean }

/**
 * Reads the events and the verified ids once. The generation is the number of events: events are only added
 * (an erase is an event too), and the one removal, rolling back a restore, cannot run during a sync (both
 * hold the same lock). `commit` adds what came from the remote and stores the verified ids in one write, and
 * only if no event was added since the read.
 */
export async function storeLocal(store: MemoryStore, device: string, flags: Flags): Promise<Local> {
  if (!store.size || !store.known) throw new Error('this store cannot sync')
  const size = store.size.bind(store)
  const events = await store.all()
  const local: Local = {
    device,
    local: { schema: 1, events },
    known: await store.known(),
    generation: events.length,
    durable: true,
    get enabled() {
      return flags.enabled()
    },
    get restoring() {
      return flags.restoring()
    },
    async refresh() {
      try {
        local.generation = await size()
      } catch {
        local.durable = false
      }
    },
    async commit(generation: unknown, all: Batch, ids: string[]) {
      let ok = false
      try {
        await store.change({ where: () => true }, (found) => {
          if (found.length !== generation) return { add: [] }
          const have = new Set(found.map((e) => e.id))
          ok = true
          return { add: all.events.filter((e) => !have.has(e.id)), known: ids }
        })
      } catch {
        return false // not stored: the run reports paused, and the next one starts again
      }
      if (ok) {
        local.local = all
        local.known = ids
      }
      return ok
    },
  }
  return local
}
