// Before the app loads (main.tsx): finishes a restore of the progress and the learning memory that was
// cut off (journal.ts). It does not import progress.ts, so nothing has read or written the progress yet.
// With no journal, as in every regular start, it touches nothing, not even IndexedDB. Never throws.
// A journal may belong to a restore running right now in another tab: the recovery waits for it under
// the same lock (journal.ts recoverAlone), and so never takes apart a restore that is still writing.
import { JOURNAL_KEY, recover, recoverAlone, type KeyStore, type Locks, type Recovery } from './journal.ts'
import { indexedStore, type MemoryStore } from '../memory/memory-db.ts'

export type StartDeps = { ls: KeyStore; store: () => MemoryStore; locks: Locks | undefined }
const browser = (): StartDeps => ({
  ls: localStorage,
  store: indexedStore,
  locks: (globalThis.navigator as Navigator | undefined)?.locks,
})

export async function recoverAtStart(deps?: StartDeps): Promise<Recovery> {
  let d: StartDeps
  try {
    d = deps ?? browser()
    if (d.ls.getItem(JOURNAL_KEY) === null) return 'ready'
  } catch {
    return 'ready' // storage blocked: progress.ts explains, and nothing is written
  }
  try {
    return await recoverAlone(d.locks, () => recover({ ls: d.ls, store: d.store() }))
  } catch {
    // Cut off again, or the memory cannot be opened: the journal stays, and the next start tries again.
    return 'blocked'
  }
}
