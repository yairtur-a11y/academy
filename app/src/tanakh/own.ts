// Where the reader's own commentary is kept: IndexedDB, one record for each book, so a chapter loads only its book.
import { readPack } from './own-core.ts'

const DB = 'academy-tanakh'
const STORE = 'own'
const NAME = ':name'

const open = () =>
  new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fail(r.error)
    r.onblocked = () => fail(new Error('blocked by an older tab'))
  })

/** One transaction: all of it is kept, or nothing. */
async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open()
  try {
    return await new Promise((ok, fail) => {
      const t = db.transaction(STORE, mode)
      const r = work(t.objectStore(STORE))
      t.oncomplete = () => ok(r ? r.result : undefined)
      t.onabort = t.onerror = () => fail(t.error ?? new Error('aborted'))
    })
  } finally {
    db.close()
  }
}

/** The name of the commentary on this device, or null. Without storage there is simply none. */
export const ownName = () => run<string>('readonly', (s) => s.get(NAME)).then((n) => n ?? null, () => null)
export const ownBook = (id: string) => run<string[][]>('readonly', (s) => s.get(id)).then((b) => b ?? null, () => null)
export const removeOwn = () => run('readwrite', (s) => void s.clear())

export async function bringOwn(file: File, chapters: Record<string, number>): Promise<string> {
  const pack = readPack(await file.text(), chapters)
  await run('readwrite', (s) => {
    s.clear()
    for (const [id, book] of Object.entries(pack.books)) s.put(book, id)
    s.put(pack.name, NAME)
  })
  void navigator.storage?.persist?.().catch(() => false)
  return pack.name
}
