// Package ג3: restoring the progress and the learning memory together (journal.ts), recovery after a cut,
// the combined backup, and tabs that save over each other (progress.ts). Synthetic data and fake storage only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'
import { isKnownProgressFile } from '../src/storage/sync-core.ts'
import { JOURNAL_KEY, PROGRESS_KEY, parseEnvelope, planMemory, readJournal, recover, recoverAlone, restoreAlone, restoreBoth, type Journal, type Locks } from '../src/storage/journal.ts'
import { recoverAtStart } from '../src/storage/recovery.ts'
import { memoryStore, type Alignment, type MemoryStore } from '../src/memory/memory-db.ts'
import { newId, type MemoryEvent } from '../src/memory/memory-core.ts'

// ---------- a device: localStorage and the memory, with a cut (the page dies), a full disk or a lost write ----------

type Mode = 'crash' | 'quota' | 'lost'
function device(seed: { progress: string | null; events?: MemoryEvent[]; alignment?: Alignment; journal?: string }) {
  const disk = new Map<string, string>()
  if (seed.progress !== null) disk.set(PROGRESS_KEY, seed.progress)
  if (seed.journal) disk.set(JOURNAL_KEY, seed.journal)
  const mem = memoryStore(seed.events ?? [], seed.alignment ?? {})
  let writes = 0
  let fault: { at: number; mode: Mode } | null = null
  let dead = false
  /** Each write counts; the one at `fault.at` fails the given way. After a cut everything fails: the page is gone. */
  const step = (apply: () => void) => {
    if (dead) throw new Error('dead')
    const n = ++writes
    if (fault?.at !== n) return apply()
    if (fault.mode === 'quota') throw new Error('QuotaExceededError')
    if (fault.mode === 'lost') return
    apply()
    dead = true
    throw new Error('power cut')
  }
  const live = () => {
    if (dead) throw new Error('dead')
  }
  const ls = {
    getItem: (k: string) => (live(), disk.get(k) ?? null),
    setItem: (k: string, v: string) => step(() => disk.set(k, v)),
    removeItem: (k: string) => step(() => disk.delete(k)),
  }
  const store: MemoryStore = {
    all: async (c) => (live(), mem.store.all(c)),
    alignment: async () => (live(), mem.store.alignment()),
    count: async (ids) => (live(), mem.store.count(ids)),
    change: async (q, fn) => {
      live()
      let applied: Awaited<ReturnType<typeof fn>> | null = null
      // Same rules as the store; the write itself goes through `step`.
      const shadow = memoryStore([...mem.state.events.values()], mem.state.alignment)
      await shadow.store.change(q, (f, a) => (applied = fn(f, a)))
      step(() => {
        for (const e of applied!.add) if (!mem.state.events.has(e.id)) mem.state.events.set(e.id, structuredClone(e))
        if (applied!.alignment) void mem.store.change({}, () => ({ add: [], alignment: applied!.alignment }))
      })
    },
    remove: async (ids, a) => {
      live()
      step(() => void mem.store.remove(ids, a))
    },
  }
  return {
    disk,
    mem,
    ls,
    store,
    cut: (at: number, mode: Mode) => (fault = { at, mode }),
    /** The next start: the same data, a fresh page. */
    restart: () => {
      dead = false
      fault = null
      writes = 0
    },
    snapshot: () => JSON.stringify([[...disk].sort(), [...mem.state.events.keys()].sort(), mem.state.alignment]),
  }
}

const ev = (id: string, course = 'logic'): MemoryEvent => ({
  id, device: 'phone', course, epoch: '', at: '2026-12-21T10:00:00.000Z', attempt: 'a-' + id, kind: 'offer',
  session: 's', item: 'q-' + id, queue: null, target: null, version: null, family: null, mode: 'practice',
})
const OLD = JSON.stringify({ schemaVersion: 2, courses: { logic: { completed: ['old'] } } })
const NEW = JSON.stringify({ schemaVersion: 2, courses: { logic: { completed: ['new'] } } })
const PAUSE: Alignment = { logic: { paused: true, since: '2026-12-21T10:00:00.000Z', reason: 'restore' } }
const plan = { before: OLD, after: NEW, add: [ev('b1'), ev('b2')], alignAfter: PAUSE }
const OLD_STATE = () => JSON.stringify([[[PROGRESS_KEY, OLD]], ['e0'], {}])
const NEW_STATE = () => JSON.stringify([[[PROGRESS_KEY, NEW]], ['b1', 'b2', 'e0'], PAUSE])

function run(d: ReturnType<typeof device>) {
  return restoreBoth({ ls: d.ls, store: d.store, writeProgress: () => (d.ls.setItem(PROGRESS_KEY, NEW), null) }, plan)
}
const fresh = () => device({ progress: OLD, events: [ev('e0')] })

test('a restore with nothing in the way writes both, and leaves no journal', async () => {
  const d = fresh()
  assert.equal(await run(d), 'saved')
  assert.equal(d.snapshot(), NEW_STATE())
  assert.equal(await recover(d), 'ready')
})

// Writes in order: 1 journal (pending), 2 memory, 3 progress, 4 journal (committed), 5 journal removed.
for (const mode of ['crash', 'quota', 'lost'] as Mode[])
  for (let at = 1; at <= 5; at++)
    test(`${mode} at write ${at}: after the next start, all old or all new, never a mix`, async () => {
      const d = fresh()
      d.cut(at, mode)
      await run(d).catch(() => 'threw')
      // A failure the page survived is rolled back at once; a cut is finished on the next start.
      d.restart()
      const stillHeld = d.disk.has(JOURNAL_KEY)
      if (stillHeld) {
        assert.notEqual(await recover(d), 'blocked')
      }
      assert.equal(d.disk.has(JOURNAL_KEY), false, 'no journal left')
      const committed = mode === 'crash' ? at >= 4 : mode === 'lost' ? at === 5 : at === 5
      assert.equal(d.snapshot(), committed ? NEW_STATE() : OLD_STATE())
      assert.equal(await recover(d), 'ready', 'running recovery again changes nothing')
      assert.equal(d.snapshot(), committed ? NEW_STATE() : OLD_STATE())
    })

for (let again = 1; again <= 3; again++)
  test(`cut again during the rollback (write ${again}): the next start still ends with the old state`, async () => {
    const d = fresh()
    d.cut(3, 'crash')
    await run(d).catch(() => null)
    d.restart()
    d.cut(again, 'crash')
    await recover(d).catch(() => null)
    d.restart()
    assert.notEqual(await recover(d), 'blocked')
    assert.equal(d.snapshot(), OLD_STATE())
  })

test('the progress changed after the preview: stale, nothing written', async () => {
  const d = fresh()
  d.disk.set(PROGRESS_KEY, JSON.stringify({ schemaVersion: 2, courses: { logic: { completed: ['late'] } } }))
  const before = d.snapshot()
  assert.equal(await run(d), 'stale')
  assert.equal(d.snapshot(), before)
})

test('the memory already has an event the restore would add: stale, nothing written', async () => {
  const d = device({ progress: OLD, events: [ev('e0'), ev('b1')] })
  const before = d.snapshot()
  assert.equal(await run(d), 'stale')
  assert.equal(d.snapshot(), before)
})

test('no room for the journal: nothing changes at all', async () => {
  const d = fresh()
  d.cut(1, 'quota')
  assert.equal(await run(d), 'no-room')
  assert.equal(d.snapshot(), OLD_STATE())
})

for (const where of ['progress', 'memory'] as const)
  test(`another writer changed the ${where} during the cut: recovery changes nothing and stays blocked`, async () => {
    const d = fresh()
    d.cut(3, 'crash') // memory written, progress written, page died before committing
    await run(d).catch(() => null)
    d.restart()
    if (where === 'progress') d.disk.set(PROGRESS_KEY, JSON.stringify({ schemaVersion: 2, courses: { logic: { completed: ['foreign'] } } }))
    else d.mem.state.events.delete('b1') // the memory lost part of the restore
    const before = d.snapshot()
    const r = await recover(d)
    if (where === 'progress') {
      assert.equal(r, 'blocked')
      assert.equal(d.snapshot(), before)
    } else {
      // Pending: rolling back only takes out what the restore added, so a partly missing addition is still safe.
      assert.equal(r, 'rolled-back')
      assert.equal(d.snapshot(), OLD_STATE())
    }
  })

test('committed, but the memory lost what was added: blocked, nothing overwritten', async () => {
  const d = fresh()
  d.cut(5, 'lost') // committed, and removing the journal did not happen
  await run(d).catch(() => null)
  d.restart()
  d.mem.state.events.delete('b2')
  const before = d.snapshot()
  assert.equal(await recover(d), 'blocked')
  assert.equal(d.snapshot(), before)
})

for (const j of [{ version: 7 }, { version: 1, phase: 'pending' }, { version: 1, phase: 'other' }, '{broken'])
  test(`a journal this version does not know (${JSON.stringify(j)}): blocked, no restore, nothing changes`, async () => {
    const text = typeof j === 'string' ? j : JSON.stringify(j)
    const d = device({ progress: OLD, events: [ev('e0')], journal: text })
    const before = d.snapshot()
    assert.equal(await recover(d), 'blocked')
    assert.equal(await run(d), 'blocked')
    assert.equal(d.snapshot(), before)
  })

test('a journal is complete and exact before it is trusted', () => {
  const good: Journal = { version: 1, id: newId(), phase: 'pending', at: '2026-12-21T10:00:00.000Z', before: null, after: NEW, added: [], alignBefore: {}, alignAfter: PAUSE }
  assert.ok(readJournal(JSON.stringify(good)))
  assert.equal(readJournal(JSON.stringify({ ...good, extra: 1 })), null)
  assert.equal(readJournal(JSON.stringify({ ...good, added: [1] })), null)
  assert.equal(readJournal(JSON.stringify({ ...good, alignAfter: { logic: { paused: 'yes' } } })), null)
})

test('a restore on a device with no saved progress rolls back to no saved progress', async () => {
  const d = device({ progress: null })
  d.cut(3, 'crash')
  await restoreBoth({ ls: d.ls, store: d.store, writeProgress: () => (d.ls.setItem(PROGRESS_KEY, NEW), null) }, { ...plan, before: null }).catch(() => null)
  d.restart()
  assert.equal(await recover(d), 'rolled-back')
  assert.equal(d.disk.has(PROGRESS_KEY), false)
  assert.equal(d.mem.state.events.size, 0)
})

// ---------- the combined backup ----------

test('memory plan: backup events are added; a replaced course pauses only if this device knows more than the backup', () => {
  const now = '2026-12-21T12:00:00.000Z'
  const local = [ev('l1', 'logic'), ev('x1', 'english-2')]
  const backup = { events: [ev('l1', 'logic'), ev('b1', 'logic'), ev('x1', 'english-2')], alignment: {} }
  const m = planMemory(local, {}, backup, ['logic', 'english-2'], now)
  assert.deepEqual(m.add.map((e) => e.id), ['b1'])
  assert.deepEqual(m.paused, [])
  const older = planMemory([...local, ev('l2', 'logic')], {}, backup, ['logic'], now)
  assert.deepEqual(older.paused, ['logic'])
  assert.deepEqual(Object.keys(older.alignAfter), ['logic'])
  // A regular progress backup (no memory): only courses with memory here pause.
  assert.deepEqual(planMemory(local, {}, null, ['logic', 'mergers-acquisitions'], now).paused, ['logic'])
  assert.throws(() => planMemory(local, {}, { events: [{ ...ev('l1'), item: 'other' }], alignment: {} }, [], now))
})

test('envelope: a newer version or unknown field is refused as newer; a broken one as damaged', () => {
  const env = { kind: 'academy-backup', version: 1, exported: '2026-12-21T10:00:00.000Z', progress: { schemaVersion: 2, courses: {} }, memory: { schema: 1, events: [ev('e1')] }, alignment: {} }
  assert.equal(typeof parseEnvelope(env), 'object')
  assert.equal(parseEnvelope({ ...env, version: 2 }), 'newer')
  assert.equal(parseEnvelope({ ...env, future: true }), 'newer')
  assert.equal(parseEnvelope({ ...env, memory: { schema: 2, events: [] } }), 'newer')
  for (const bad of [{ ...env, version: '1' }, { ...env, memory: null }, { ...env, memory: { schema: 1, events: [{ ...ev('e1'), text: 'PRIVATE' }] } }, { ...env, alignment: { logic: true } }, Object.fromEntries(Object.entries(env).filter(([k]) => k !== 'alignment'))])
    assert.equal(parseEnvelope(bad as Record<string, unknown>), 'damaged')
})

// ---------- progress.ts in a page: several tabs, the restore hold, and what the sync sends ----------

const source = stripTypeScriptTypes(
  readFileSync(new URL('../src/storage/progress.ts', import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, ''),
)
const NAMES = 'finishRestore,update,setNote,openCourseProgress,progressIn,syncPayload,mergeRemote,readBackup,prepareApply,applyBackup,backupProgress,getStorageProblem,unreadableText,resetProgress'
type Api = Record<string, (...a: any[]) => any> // eslint-disable-line @typescript-eslint/no-explicit-any
function tab(disk: Map<string, string>, opts: { full?: () => boolean } = {}) {
  const ctx = vm.createContext({
    File,
    isKnownProgressFile,
    useSyncExternalStore: () => null,
    localStorage: {
      getItem: (k: string) => disk.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (opts.full?.()) throw new Error('QuotaExceededError')
        disk.set(k, v)
      },
      removeItem: (k: string) => disk.delete(k),
    },
  })
  const api = new vm.Script(`(()=>{${source};return {${NAMES}}})()`).runInContext(ctx) as Api
  const out = (v: unknown) => (v === undefined || v === null ? v : JSON.parse(JSON.stringify(v)))
  const isThenable = (v: unknown): v is Promise<unknown> => typeof (v as { then?: unknown })?.then === 'function'
  return new Proxy(api, {
    get: (t, k: string) => (...a: unknown[]) => {
      const r = t[k](...a)
      return isThenable(r) ? Promise.resolve(r).then(out) : out(r)
    },
  }) as Api
}
const saved = (disk: Map<string, string>) => JSON.parse(disk.get(PROGRESS_KEY)!)

test('two tabs learning at once: neither saves its older copy over the other', () => {
  const disk = new Map([['academy:font-rubik', '1']])
  const a = tab(disk)
  const b = tab(disk)
  a.openCourseProgress('logic')
  b.openCourseProgress('english-2')
  a.setNote('L1', 'from tab A')
  b.setNote('E1', 'from tab B')
  a.setNote('L2', 'tab A again')
  const s = saved(disk)
  assert.equal(s.courses.logic.notes.L1, 'from tab A')
  assert.equal(s.courses.logic.notes.L2, 'tab A again')
  assert.equal(s.courses['english-2'].notes.E1, 'from tab B')
  assert.equal(b.progressIn('logic').notes.L2, undefined, 'B sees A only when it next reads')
  b.setNote('E2', 'B later')
  assert.equal(b.progressIn('logic').notes.L2, 'tab A again')
})

test('two tabs in the same course: the later change keeps the earlier one', () => {
  const disk = new Map([['academy:font-rubik', '1']])
  const a = tab(disk)
  const b = tab(disk)
  a.openCourseProgress('logic')
  b.openCourseProgress('logic')
  a.setNote('L1', 'A')
  b.setNote('L2', 'B')
  assert.deepEqual(saved(disk).courses.logic.notes, { L1: 'A', L2: 'B' })
})

test('a tab with progress it could not save merges another tab\'s save, and keeps both', () => {
  const disk = new Map([['academy:font-rubik', '1']])
  let full = false
  const a = tab(disk, { full: () => full })
  const b = tab(disk)
  a.openCourseProgress('logic')
  b.openCourseProgress('logic')
  full = true
  a.setNote('L1', 'A, not saved')
  full = false
  b.setNote('L2', 'B, saved')
  a.setNote('L3', 'A again')
  assert.deepEqual(saved(disk).courses.logic.notes, { L1: 'A, not saved', L2: 'B, saved', L3: 'A again' })
})

test('another tab left text this tab cannot read: an exact copy is kept before anything is saved over it', () => {
  const disk = new Map([['academy:font-rubik', '1']])
  const a = tab(disk)
  a.openCourseProgress('logic')
  disk.set(PROGRESS_KEY, '{"schemaVersion":3,"future":true}')
  a.setNote('L1', 'A')
  assert.equal(disk.get('academy:progress-unreadable'), '{"schemaVersion":3,"future":true}')
  assert.match(String(a.getStorageProblem()), /לשונית אחרת/)
})

test('during a restore no tab saves or syncs; what it changes waits in memory', () => {
  const disk = new Map([['academy:font-rubik', '1'], [PROGRESS_KEY, OLD]])
  const a = tab(disk)
  a.openCourseProgress('logic')
  const before = disk.get(PROGRESS_KEY)
  disk.set(JOURNAL_KEY, '{"version":1}')
  a.setNote('L1', 'during')
  assert.equal(disk.get(PROGRESS_KEY), before)
  assert.equal(a.syncPayload(), null, 'nothing is sent')
  assert.equal(a.mergeRemote({ schemaVersion: 2, courses: { english: { completed: ['x'] } } }), false, 'nothing is merged')
  assert.match(String(a.applyBackup({ version: 2, courses: {}, settings: null, skipped: [], base: before })), /שחזור אחר/)
  disk.delete(JOURNAL_KEY)
  a.setNote('L2', 'after')
  assert.deepEqual(saved(disk).courses.logic.notes, { L1: 'during', L2: 'after' })
  assert.ok(a.syncPayload())
})

test('a restore that main.tsx could not finish: the app explains, and holds saving and syncing', () => {
  const disk = new Map([['academy:font-rubik', '1'], [PROGRESS_KEY, OLD], [JOURNAL_KEY, '{"version":7}']])
  const a = tab(disk)
  assert.match(String(a.getStorageProblem()), /שחזור מגיבוי לא הושלם/)
  a.openCourseProgress('logic')
  a.setNote('x', 'y')
  assert.equal(disk.get(PROGRESS_KEY), OLD)
  assert.equal(a.syncPayload(), null)
})

test('unverified progress is never sent: unreadable with no copy, or storage that refused to be read', () => {
  const disk = new Map([['academy:font-rubik', '1'], [PROGRESS_KEY, '{broken']])
  let full = true
  const a = tab(disk, { full: () => full })
  assert.equal(a.syncPayload(), null)
  full = false
  assert.equal(a.mergeRemote({ schemaVersion: 2, courses: { logic: { completed: ['online'] } } }), true, 'what is online is still received')
  assert.equal(a.syncPayload(), null)
  assert.equal(disk.get(PROGRESS_KEY), '{broken')
})

test('the combined restore writes exactly the prepared text, through the journal, with the real progress module', async () => {
  const disk = new Map([['academy:font-rubik', '1'], [PROGRESS_KEY, OLD]])
  const a = tab(disk)
  const read = await a.readBackup(new File([NEW], 'b.json'))
  assert.ok(read.ok)
  const prep = a.prepareApply(read.plan)
  const mem = memoryStore([ev('e0')])
  const ls = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) }
  const r = await restoreBoth({ ls, store: mem.store, writeProgress: () => a.applyBackup(read.plan, prep.after) }, { before: prep.before, after: prep.after, add: [ev('b1')], alignAfter: {} })
  assert.equal(r, 'saved')
  assert.deepEqual(saved(disk).courses.logic.completed, ['new'])
  assert.equal(a.finishRestore(prep.after), true)
  assert.deepEqual(a.progressIn('logic').completed, ['new'])
  assert.ok(mem.state.events.has('b1'))
  assert.equal(disk.has(JOURNAL_KEY), false)
})

test('a backup holds progress and settings only: no key, no installation id, no session, no journal', () => {
  const disk = new Map([['academy:font-rubik', '1'], ['logic-course:send-key', 'FAKE-TOKEN'], ['academy:install', 'INSTALL'], [PROGRESS_KEY, OLD]])
  const a = tab(disk)
  const b = a.backupProgress()
  assert.deepEqual(Object.keys(b).sort(), ['courses', 'lastCourse', 'schemaVersion', 'settings'])
  assert.ok(!JSON.stringify(b).includes('FAKE-TOKEN') && !JSON.stringify(b).includes('INSTALL'))
})

// ---------- Codex review of ג3 (PACKAGE_C23_REVIEW.md): live state, and a recovery during a restore ----------

/** A restore of OLD to NEW with the real progress module, on a disk whose writes the test can refuse. */
async function liveRestore(refuse: (k: string, v: string) => boolean = () => false) {
  const disk = new Map([['academy:font-rubik', '1'], [PROGRESS_KEY, OLD]])
  const a = tab(disk)
  a.openCourseProgress('logic')
  const read = await a.readBackup(new File([NEW], 'b.json'))
  const prep = a.prepareApply(read.plan)
  const mem = memoryStore([ev('e0')])
  const ls = {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (refuse(k, v)) throw new Error('QuotaExceededError')
      disk.set(k, v)
    },
    removeItem: (k: string) => void disk.delete(k),
  }
  const d = { ls, store: mem.store, writeProgress: () => a.applyBackup(read.plan, prep.after) }
  const go = () => restoreBoth(d, { before: prep.before, after: prep.after, add: [ev('b1')], alignAfter: {} })
  const state = async () => [
    saved(disk).courses.logic.completed[0],
    a.syncPayload()?.courses.logic.completed[0],
    a.progressIn('logic').completed[0],
    await mem.store.count(['b1']),
    disk.has(JOURNAL_KEY),
  ]
  return { disk, a, d, mem, prep, go, state }
}

test('finding 1: the committed mark is refused: disk, screens, sync and memory all stay as before', async () => {
  const t = await liveRestore((k, v) => k === JOURNAL_KEY && JSON.parse(v).phase === 'committed')
  await assert.rejects(t.go(), /Quota/)
  assert.deepEqual(await t.state(), ['old', 'old', 'old', 0, false])
  // The next save keeps the old progress and adds the change; the rolled-back restore does not come back.
  t.a.setNote('L1', 'after the failed restore')
  assert.deepEqual(saved(t.disk).courses.logic.completed, ['old'])
  assert.equal(saved(t.disk).courses.logic.notes.L1, 'after the failed restore')
  assert.deepEqual(t.a.syncPayload().courses.logic.completed, ['old'])
})

test('finding 1: until the restore is committed and finished, this tab shows and sends the old progress', async () => {
  const t = await liveRestore()
  let during: unknown[] = []
  const write = t.d.writeProgress
  t.d.writeProgress = () => {
    const r = write()
    during = [t.a.progressIn('logic').completed[0], t.a.syncPayload()]
    return r
  }
  assert.equal(await t.go(), 'saved')
  assert.deepEqual(during, ['old', null], 'written to the disk, not yet shown or sent')
  assert.equal(t.a.finishRestore(t.prep.after), true)
  assert.deepEqual(await t.state(), ['new', 'new', 'new', 1, false])
})

test('finding 1: another tab does not take in a restore that is still running, and does after it', async () => {
  const t = await liveRestore()
  const b = tab(t.disk)
  b.openCourseProgress('logic')
  let seen: unknown[] = []
  const write = t.d.writeProgress
  t.d.writeProgress = () => {
    const r = write()
    b.setNote('B', 'during')
    seen = [b.progressIn('logic').completed[0], saved(t.disk).courses.logic.notes?.B]
    return r
  }
  assert.equal(await t.go(), 'saved')
  assert.deepEqual(seen, ['old', undefined], 'B neither adopts nor saves during the restore')
  b.setNote('B2', 'after')
  assert.deepEqual(saved(t.disk).courses.logic.completed, ['new'])
})

for (const [name, hook] of [
  ['while the memory is written', 'change'],
  ['during the memory readback', 'count'],
  ['during the alignment readback', 'alignment'],
] as const)
  test(`finding 2: a recovery that runs ${name} cannot leave the restore half done`, async () => {
    const t = await liveRestore()
    const orig = t.mem.store[hook].bind(t.mem.store) as (...a: unknown[]) => Promise<unknown>
    let once = false
    ;(t.mem.store as Record<string, unknown>)[hook] = async (...args: unknown[]) => {
      const r = await orig(...args)
      if (!once && t.disk.has(JOURNAL_KEY)) {
        once = true
        await recover({ ls: t.d.ls, store: t.mem.store })
      }
      return r
    }
    const result = await t.go().catch(() => 'failed')
    assert.equal(result, 'failed', 'never reported as saved')
    t.a.finishRestore(t.prep.after)
    assert.deepEqual(await t.state(), ['old', 'old', 'old', 0, false])
  })

/** Web Locks as a browser grants them: one holder per name, others wait in order; ifAvailable and signal. */
function fakeLocks(): Locks & { held: () => boolean } {
  let held = false
  const queue: (() => void)[] = []
  const release = () => {
    held = false
    queue.shift()?.()
  }
  return {
    held: () => held,
    request: (async (_name: string, a: LockOptions | ((l: Lock | null) => Promise<unknown>), b?: (l: Lock | null) => Promise<unknown>) => {
      const opts = typeof a === 'function' ? {} : a
      const fn = typeof a === 'function' ? a : b!
      if (opts.ifAvailable && held) return fn(null)
      if (held)
        await new Promise<void>((ok, fail) => {
          const go = () => ok()
          queue.push(go)
          opts.signal?.addEventListener('abort', () => {
            queue.splice(queue.indexOf(go), 1)
            fail(new Error('AbortError'))
          })
        })
      held = true
      try {
        return await fn({ name: 'academy-restore', mode: 'exclusive' } as Lock)
      } finally {
        release()
      }
    }) as Locks['request'],
  }
}

test('finding 2, through the app: a start during a restore waits for it under the same lock, and changes nothing', async () => {
  const t = await liveRestore()
  const locks = fakeLocks()
  // The memory readback waits until the other start has asked for the lock: the moment of the review.
  let startup: Promise<string> | null = null
  const alignment = t.mem.store.alignment.bind(t.mem.store)
  let reads = 0
  t.mem.store.alignment = async () => {
    const r = await alignment()
    if (++reads === 2) {
      startup = recoverAtStart({ ls: t.d.ls, store: () => t.mem.store, locks })
      await new Promise((ok) => setTimeout(ok, 20))
    }
    return r
  }
  const result = await restoreAlone(locks, () => t.go(), 'busy', 'unsupported')
  assert.equal(result, 'saved')
  assert.equal(await startup, 'ready', 'the start ran only after the restore, and found nothing to do')
  t.a.finishRestore(t.prep.after)
  assert.deepEqual(await t.state(), ['new', 'new', 'new', 1, false])
  assert.equal(locks.held(), false)
})

test('a restore while a start recovers, or another restore runs, is refused at once; without Web Locks it is refused', async () => {
  const locks = fakeLocks()
  let release!: () => void
  const recovering = recoverAlone(locks, () => new Promise((ok) => (release = () => ok('rolled-back'))))
  await new Promise((ok) => setTimeout(ok, 0))
  let ran = false
  assert.equal(await restoreAlone(locks, async () => ((ran = true), 'saved'), 'busy', 'unsupported'), 'busy')
  release()
  assert.equal(await recovering, 'rolled-back')
  assert.equal(await restoreAlone(undefined, async () => ((ran = true), 'saved'), 'busy', 'unsupported'), 'unsupported')
  assert.equal(ran, false)
})

test('a start whose restore never ends gives up waiting: blocked, journal kept, nothing removed', async () => {
  const d = device({ progress: NEW, events: [ev('e0'), ev('b1')], journal: JSON.stringify({ version: 1, id: newId(), phase: 'pending', at: '2026-12-21T10:00:00.000Z', before: OLD, after: NEW, added: ['b1'], alignBefore: {}, alignAfter: {} }) })
  const locks = fakeLocks()
  let release!: () => void
  const restoring = locks.request('academy-restore', () => new Promise<void>((ok) => (release = ok)))
  await new Promise((ok) => setTimeout(ok, 0))
  assert.equal(await recoverAlone(locks, () => recover(d), 30), 'blocked')
  assert.ok(d.disk.has(JOURNAL_KEY))
  assert.ok(d.mem.state.events.has('b1'))
  release()
  await restoring
  assert.equal(await recoverAtStart({ ls: d.ls, store: () => d.store, locks }), 'rolled-back', 'the next start finishes it')
})
