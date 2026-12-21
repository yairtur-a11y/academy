// Package ג4: the evidence sync (evidence-sync-core.ts) on the real memory store (evidence-local.ts), against
// a mock remote that keeps a complete snapshot at one revision and writes only at that revision. Synthetic data
// only; no network. Codex's own contract runs too: adapters/c4.mjs with Academy Upgrade/Codex/C4-acceptance.mjs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIMITS, nextDelay, readSnapshot, syncEvidence, type Remote, type Snapshot } from '../src/evidence-sync-core.ts'
import { storeLocal } from '../src/evidence-local.ts'
import { checkEvent, pathFor, project, type Batch, type MemoryEvent } from '../src/memory-core.ts'
import { memoryStore } from '../src/memory-db.ts'

// ---------- a remote, devices and events ----------

function remote() {
  const r = {
    rev: 0,
    files: new Map<string, Batch>(),
    puts: [] as { path: string; body: string }[],
    reads: 0,
    beforePut: null as null | ((path: string) => void),
    afterPut: null as null | (() => void),
    async snapshot(): Promise<Snapshot> {
      r.reads++
      return { rev: r.rev, complete: true, files: new Map(structuredClone([...r.files])) }
    },
    async put(path: string, batch: Batch, rev: number) {
      r.puts.push({ path, body: JSON.stringify(batch) })
      r.beforePut?.(path)
      if (rev !== r.rev) return 'conflict'
      r.files.set(path, structuredClone(batch))
      r.rev++
      r.afterPut?.()
      return 'ok'
    },
  }
  return r satisfies Remote
}

let n = 0
function ev(device: string, at: string, over: Partial<MemoryEvent> = {}): MemoryEvent {
  n++
  const e = {
    id: `e${String(n).padStart(6, '0')}`,
    device,
    course: 'english-2',
    epoch: '',
    at,
    attempt: `a${n}`,
    kind: 'answer',
    session: 's',
    item: 'u02-l05-q5',
    queue: null,
    target: 'en.head',
    version: 1,
    family: 'noun-preposition',
    mode: 'practice',
    outcome: 'right',
    source: 'local',
    assistance: 'none',
    ...over,
  } as Record<string, unknown>
  if (e.kind !== 'answer') for (const k of ['outcome', 'source', 'assistance']) delete e[k]
  if (e.kind === 'erase') for (const k of ['session', 'item', 'queue', 'target', 'version', 'family', 'mode']) delete e[k]
  checkEvent(e)
  return e as MemoryEvent
}

function installation(device: string, seed: MemoryEvent[] = [], opts: { on?: boolean; restoring?: boolean } = {}) {
  const mem = memoryStore(seed)
  const flags = { on: opts.on ?? true, restoring: opts.restoring ?? false }
  return {
    mem,
    flags,
    async sync(r: Remote) {
      const local = await storeLocal(mem.store, device, { enabled: () => flags.on, restoring: () => flags.restoring })
      return syncEvidence(local, r)
    },
    async ids() {
      return (await mem.store.all()).map((e) => e.id).sort()
    },
  }
}
const scope = { course: 'english-2', target: 'en.head', version: 1, resetAt: '', ready: true }

// ---------- with the real store ----------

test('two installations end with the same memory, each writing only its own files', async () => {
  const r = remote()
  const phone = installation('phone', [ev('phone', '2027-01-03T08:00:00.000Z')])
  const pc = installation('pc', [ev('pc', '2027-01-04T20:00:00.000Z'), ev('pc', '2027-02-01T09:00:00.000Z')])
  assert.equal(await phone.sync(r), 'synced')
  assert.equal(await pc.sync(r), 'synced')
  assert.equal(await phone.sync(r), 'synced')
  assert.deepEqual(await phone.ids(), await pc.ids())
  assert.deepEqual([...r.files.keys()].sort(), ['progress/evidence/pc/2027-01.json', 'progress/evidence/pc/2027-02.json', 'progress/evidence/phone/2027-01.json'])
  for (const [path, file] of r.files) for (const e of file.events) assert.equal(pathFor(e.device, e.at), path)
  assert.deepEqual(await phone.mem.store.known!(), (await phone.ids()), 'verified ids stored with the events')
})

test('a new installation takes everything and writes nothing', async () => {
  const r = remote()
  await installation('pc', [ev('pc', '2027-01-04T20:00:00.000Z')]).sync(r)
  const fresh = installation('newphone')
  const puts = r.puts.length
  assert.equal(await fresh.sync(r), 'synced')
  assert.equal(r.puts.length, puts)
  assert.equal((await fresh.ids()).length, 1)
})

test('a backup of another installation, restored here: kept here, never sent under either name', async () => {
  const r = remote()
  const old = ev('oldphone', '2026-11-02T08:00:00.000Z')
  const here = installation('newphone', [old, ev('newphone', '2027-01-05T08:00:00.000Z')])
  assert.equal(await here.sync(r), 'archive')
  assert.deepEqual([...r.files.keys()], ['progress/evidence/newphone/2027-01.json'])
  assert.ok(!r.puts.some((p) => p.body.includes(old.id)))
})

test('an answer added during the run is not lost: the run ends stale and commits nothing', async () => {
  const r = remote()
  const phone = installation('phone', [ev('phone', '2027-01-03T08:00:00.000Z')])
  r.beforePut = () => void phone.mem.store.change({}, () => ({ add: [ev('phone', '2027-01-03T08:05:00.000Z')] }))
  assert.equal(await phone.sync(r), 'stale')
  assert.deepEqual(await phone.mem.store.known!(), [])
  r.beforePut = null
  assert.equal(await phone.sync(r), 'synced')
  assert.equal(r.files.get('progress/evidence/phone/2027-01.json')!.events.length, 2)
})

test('the page dies after a write and before the local commit: the next run writes nothing twice', async () => {
  const r = remote()
  const phone = installation('phone', [ev('phone', '2027-01-03T08:00:00.000Z')])
  r.afterPut = () => {
    r.afterPut = null
    throw new Error('offline')
  }
  assert.equal(await phone.sync(r), 'offline')
  assert.equal(await phone.sync(r), 'synced')
  assert.equal(r.puts.length, 1)
  assert.equal(r.files.get('progress/evidence/phone/2027-01.json')!.events.length, 1)
})

test('a local write failing at commit: paused, nothing stored, the next run finishes', async () => {
  const r = remote()
  const phone = installation('phone')
  await installation('pc', [ev('pc', '2027-01-04T20:00:00.000Z')]).sync(r)
  phone.mem.state.fault = 'quota'
  assert.equal(await phone.sync(r), 'paused')
  assert.equal((await phone.ids()).length, 0)
  assert.equal(await phone.sync(r), 'synced')
  assert.equal((await phone.ids()).length, 1)
})

test('two tabs of one installation at once: no duplicate, one memory', async () => {
  const r = remote()
  const mem = memoryStore([ev('phone', '2027-01-03T08:00:00.000Z'), ev('phone', '2027-01-03T08:01:00.000Z')])
  const tab = async () => syncEvidence(await storeLocal(mem.store, 'phone', { enabled: () => true, restoring: () => false }), r)
  const results = await Promise.all([tab(), tab()])
  assert.ok(results.every((x) => ['synced', 'conflict', 'stale'].includes(x)), results.join())
  await tab()
  assert.equal(r.files.get('progress/evidence/phone/2027-01.json')!.events.length, 2)
})

test('turned off or restoring: nothing read, nothing sent', async () => {
  const r = remote()
  assert.equal(await installation('phone', [ev('phone', '2027-01-03T08:00:00.000Z')], { on: false }).sync(r), 'off')
  assert.equal(await installation('phone', [ev('phone', '2027-01-03T08:00:00.000Z')], { restoring: true }).sync(r), 'paused')
  assert.equal(r.reads, 0)
})

test('a delete from another installation reaches this one before its offline answer is sent', async () => {
  const r = remote()
  const mine = ev('phone', '2027-01-03T08:00:00.000Z', { attempt: 'shared' })
  await installation('pc', [ev('pc', '2027-01-04T08:00:00.000Z', { kind: 'erase', attempt: 'shared' } as Partial<MemoryEvent>)]).sync(r)
  const phone = installation('phone', [mine])
  assert.equal(await phone.sync(r), 'synced')
  assert.ok(!r.puts.some((p) => p.body.includes(mine.id)))
  assert.deepEqual(project({ schema: 1, events: await phone.mem.store.all() }, scope).attempts, [])
})

test('a reset here: answers synced from before it, even with a clock ahead, are not evidence after it', async () => {
  const r = remote()
  await installation('pc', [ev('pc', '2027-03-01T08:00:00.000Z')]).sync(r)
  const phone = installation('phone')
  await phone.sync(r)
  const events = { schema: 1 as const, events: await phone.mem.store.all() }
  assert.equal(project(events, scope).attempts.length, 1)
  assert.equal(project(events, { ...scope, resetAt: '2027-02-01T00:00:00.000Z' }).attempts.length, 0)
})

// ---------- privacy and the progress file ----------

test('only evidence files are written, and they carry no text, notes, keys or identity', async () => {
  const r = remote()
  await installation('phone', [ev('phone', '2027-01-03T08:00:00.000Z'), ev('phone', '2027-01-03T08:01:00.000Z', { kind: 'offer' } as Partial<MemoryEvent>)]).sync(r)
  const allowed = new Set(['schema', 'events', 'id', 'device', 'course', 'epoch', 'at', 'attempt', 'kind', 'session', 'item', 'queue', 'target', 'version', 'family', 'mode', 'outcome', 'source', 'assistance'])
  for (const p of r.puts) {
    assert.match(p.path, /^progress\/evidence\/[^/]+\/\d{4}-\d{2}\.json$/)
    const keys = new Set<string>()
    JSON.parse(p.body, (k, v) => (k && isNaN(Number(k)) && keys.add(k), v))
    for (const k of keys) assert.ok(allowed.has(k), k)
  }
})

test('a snapshot that holds anything but evidence files is refused', () => {
  const files = new Map<string, unknown>([['progress/academy-progress.json', { schemaVersion: 2, courses: {} }]])
  assert.throws(() => readSnapshot({ rev: 1, complete: true, files }))
  assert.throws(() => readSnapshot({ rev: 1, complete: true, files: new Map([['progress/evidence/../x/2027-01.json', { schema: 1, events: [] }]]) }))
})

// ---------- limits, waiting and size ----------

test('a year of learning: a new installation needs two runs, then nothing more is written', async () => {
  const events: MemoryEvent[] = []
  for (let day = 0; day < 365; day++)
    for (let i = 0; i < 20; i++) {
      const at = new Date(Date.UTC(2027, 0, 1 + day, 8, i)).toISOString()
      const offer = ev('phone', at, { kind: 'offer' } as Partial<MemoryEvent>)
      events.push(offer, ev('phone', at, { attempt: offer.attempt, id: offer.id + 'r' }))
    }
  const r = remote()
  const phone = installation('phone', events)
  assert.equal(await phone.sync(r), 'pending', `at most ${LIMITS.writes} writes in one run`)
  assert.equal(await phone.sync(r), 'synced')
  assert.equal(r.files.size, 12)
  const bytes = [...r.files.values()].reduce((a, f) => a + JSON.stringify(f).length, 0)
  // 14,600 events: about 5 MB a year, under 0.5 MB a month. A full snapshot every run reads all of it:
  // a real remote has to read only changed files (by their hash), or the archive has to be trimmed.
  assert.ok(bytes < 8_000_000, `${bytes} bytes`)
  const before = r.puts.length
  assert.equal(await phone.sync(r), 'synced')
  assert.equal(r.puts.length, before)
})

test('waiting between automatic runs grows, and stops for what needs a person', () => {
  assert.equal(nextDelay('synced', 0), null)
  assert.equal(nextDelay('blocked', 1), null)
  assert.equal(nextDelay('denied', 1), null)
  assert.deepEqual([1, 2, 3, 4].map((f) => nextDelay('offline', f)), [5, 10, 20, 40])
  assert.equal(nextDelay('conflict', 30), 24 * 60)
})
