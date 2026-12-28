// Package ג2: the learning memory (memory-core.ts, memory-record.ts, memory-db.ts in memory).
// Synthetic data only. No browser, no real storage, no network.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { merge, project, type MemoryEvent } from '../src/memory/memory-core.ts'
import { memoryStore, type MemoryStore } from '../src/memory/memory-db.ts'
import { recorder, type Deps, type Task } from '../src/memory/memory-record.ts'

const TARGET = { target: 't1', version: 1, family: 'f' }
function setup(over: Partial<Deps> = {}, shared?: ReturnType<typeof memoryStore>) {
  const mem = shared ?? memoryStore()
  const state = { enabled: true, restoring: false, epoch: '', session: 's1', touched: 0 }
  const counted: MemoryStore = {
    all: (c) => (state.touched++, mem.store.all(c)),
    alignment: () => (state.touched++, mem.store.alignment()),
    change: (q, f) => (state.touched++, mem.store.change(q, f)),
    remove: (i, a) => (state.touched++, mem.store.remove(i, a)),
    count: (i) => (state.touched++, mem.store.count(i)),
  }
  const r = recorder({
    enabled: () => state.enabled,
    restoring: () => state.restoring,
    device: () => 'phone',
    session: () => state.session,
    epoch: () => state.epoch,
    target: () => TARGET,
    store: () => counted,
    ...over,
  })
  const events = () => [...mem.state.events.values()]
  const view = (resetAt = '') =>
    project({ schema: 1, events: events() }, { course: 'logic', resetAt, ready: true, target: 't1', version: 1 }).attempts
  return { r, mem, state, events, view }
}
const task = (item = 'q1', extra: Partial<Task> = {}): Task => ({ course: 'logic', item, mode: 'practice', queue: null, ...extra })

test('off by default in the app, and while off nothing touches storage', async () => {
  const { r, state, events } = setup()
  state.enabled = false
  assert.equal(await r.offer(task()), null)
  assert.equal(await r.answer({ task: task(), attempt: null, correct: true, assistance: 'none' }), 'off')
  assert.equal(await r.mark('x', 'help'), 'off')
  assert.equal((await r.read('logic')).ready, false)
  assert.equal(state.touched, 0)
  assert.equal(events().length, 0)
})

test('shown twice (a second render, a reload, a second tab) is one attempt with one offer', async () => {
  const a = setup()
  const first = await a.r.offer(task())
  const again = await a.r.offer(task())
  const reloaded = setup({}, a.mem)
  reloaded.state.session = 's2'
  assert.equal(await reloaded.r.offer(task()), first)
  assert.equal(again, first)
  assert.equal(a.events().length, 1)
})

test('answered alone is independent; the second try after feedback is a new, guided attempt', async () => {
  const { r, view } = setup()
  const a1 = await r.offer(task())
  assert.equal(await r.answer({ task: task(), attempt: a1, correct: false, assistance: 'none' }), 'saved')
  const a2 = await r.offer(task())
  assert.notEqual(a2, a1)
  await r.answer({ task: task(), attempt: a2, correct: true, assistance: 'hint' })
  const byId = Object.fromEntries(view().map((x) => [x.id, [x.state, x.outcome, x.session]]))
  assert.deepEqual(byId, { [a1!]: ['independent', 'wrong', 's1'], [a2!]: ['guided', 'right', 's1'] })
})

test('an answer with no saved offer starts its own attempt, offer included', async () => {
  const { r, view, events } = setup()
  assert.equal(await r.answer({ task: task(), attempt: null, correct: true, assistance: 'none' }), 'saved')
  assert.deepEqual(events().map((e) => e.kind).sort(), ['answer', 'offer'])
  assert.equal(view()[0].state, 'independent')
})

test('two tabs answer the same attempt: a conflict that scores nothing, never two successes', async () => {
  const a = setup()
  const b = setup({}, a.mem)
  b.state.session = 's2'
  const attempt = await a.r.offer(task())
  assert.equal(await b.r.offer(task()), attempt)
  await a.r.answer({ task: task(), attempt, correct: true, assistance: 'none' })
  await b.r.answer({ task: task(), attempt, correct: true, assistance: 'none' })
  assert.deepEqual(a.view().map((x) => [x.state, x.outcome]), [['conflict', null]])
})

test('missing help information is never independent', async () => {
  const { r, view } = setup()
  const attempt = await r.offer(task())
  await r.answer({ task: task(), attempt, correct: true })
  assert.equal(view()[0].state, 'guided')
})

test('help or a revealed solution before the answer makes it guided; after the end it is refused', async () => {
  for (const kind of ['help', 'reveal'] as const) {
    const { r, view } = setup()
    const attempt = await r.offer(task())
    assert.equal(await r.mark(attempt, kind), 'saved')
    await r.answer({ task: task(), attempt, correct: true, assistance: 'none' })
    assert.equal(view()[0].state, 'guided')
    assert.equal(await r.mark(attempt, kind), 'unavailable', 'an explanation seen after the answer does not change it')
  }
})

test('an explicit skip ends the attempt without a score; leaving the screen is not a skip', async () => {
  const { r, view } = setup()
  const a1 = await r.offer(task('q1'))
  await r.offer(task('q2'))
  await r.mark(a1, 'skip')
  assert.deepEqual(view().map((x) => [x.item, x.state]).sort(), [['q1', 'skipped'], ['q2', 'pending']])
})

test('review keeps the item shown and the queue key it was shown for', async () => {
  const { r, view } = setup()
  const t = task('alt-7', { mode: 'review', queue: 'q7' })
  const attempt = await r.offer(t)
  await r.answer({ task: t, attempt, correct: true, assistance: 'none' })
  assert.deepEqual([view()[0].item, view()[0].queue], ['alt-7', 'q7'])
  assert.equal(await r.answer({ task: { ...t, queue: 'other' }, attempt, correct: true, assistance: 'none' }), 'unavailable')
})

test('a quiz is saved whole in one transaction, or not at all', async () => {
  const { r, mem, view } = setup()
  const items = ['q1', 'q2', 'q3']
  const attempts = await Promise.all(items.map((i) => r.offer(task(i, { mode: 'quiz' }))))
  const answers = (bad?: (a: { correct: unknown }[]) => void) => {
    const list = items.map((item, i) => ({ task: task(item, { mode: 'quiz' }), attempt: attempts[i], correct: i !== 1 as boolean, assistance: 'none' as const }))
    bad?.(list)
    return list
  }
  const before = [...mem.state.events.keys()].sort()
  mem.state.fault = 'quota'
  assert.equal(await r.answer(...answers()), 'unavailable')
  assert.equal(await r.answer(...answers((l) => (l[2].correct = 'yes'))), 'unavailable')
  assert.equal(await r.answer(...answers((l) => ((l as { attempt: string | null }[])[2].attempt = 'missing'))), 'unavailable')
  assert.equal(await r.answer(...answers((l) => ((l as { attempt: string | null }[])[2].attempt = attempts[0]))), 'unavailable')
  assert.deepEqual([...mem.state.events.keys()].sort(), before, 'nothing of a failed quiz was kept')
  const writes = mem.state.writes
  assert.equal(await r.answer(...answers()), 'saved')
  assert.equal(mem.state.writes, writes + 1, 'one transaction')
  assert.deepEqual(view().map((x) => x.outcome).sort(), ['right', 'right', 'wrong'])
})

test('sending the very same answer again adds nothing', async () => {
  const { r, events } = setup()
  const attempt = await r.offer(task())
  const a = { task: task(), attempt, correct: true, assistance: 'none' as const, id: 'fixed-1', at: '2026-12-21T10:00:00.000Z' }
  assert.equal(await r.answer(a), 'saved')
  assert.equal(await r.answer(a), 'saved')
  assert.equal(events().length, 2)
  assert.equal(await r.answer({ ...a, correct: false }), 'unavailable', 'the same id with other content is refused')
})

test('a reset during an attempt: the attempt ends in the generation it began, and is not new evidence', async () => {
  const { r, state, view } = setup()
  const attempt = await r.offer(task())
  state.epoch = '2026-12-21T12:00:00.000Z'
  await r.answer({ task: task(), attempt, correct: true, assistance: 'none' })
  assert.equal(view('').length, 1)
  assert.deepEqual(view(state.epoch), [])
})

test('an erased attempt leaves what package ד reads, and the erasure survives a merge with an old copy', async () => {
  const { r, events, view } = setup()
  const attempt = await r.offer(task())
  await r.answer({ task: task(), attempt, correct: true, assistance: 'none' })
  const old = { schema: 1, events: events() }
  await r.erase(attempt!)
  assert.deepEqual(view(), [])
  const merged = merge(old, { schema: 1, events: events() }, old)
  assert.deepEqual(project(merged, { course: 'logic', resetAt: '', ready: true, target: 't1', version: 1 }).attempts, [])
})

test('while a restore is unfinished nothing is recorded, and the memory is not ready', async () => {
  const { r, state, events } = setup()
  state.restoring = true
  assert.equal(await r.offer(task()), null)
  assert.equal(await r.answer({ task: task(), attempt: null, correct: true, assistance: 'none' }), 'unavailable')
  assert.equal((await r.read('logic')).ready, false)
  assert.equal(events().length, 0)
})

test('a course paused after a restore is not ready until resumed', async () => {
  const mem = memoryStore([], { logic: { paused: true, since: '2026-12-21T10:00:00.000Z', reason: 'restore' } })
  const { r } = setup({}, mem)
  assert.equal((await r.read('logic')).ready, false)
  assert.equal((await r.read('english-2')).ready, true)
  assert.equal(await r.resume('logic'), 'saved')
  assert.equal((await r.read('logic')).ready, true)
})

test('no free text, no chosen option, no settings: only the fields the schema allows', async () => {
  const { r, events } = setup()
  const attempt = await r.offer(task('u01-l02-q3'))
  await r.answer({ task: task('u01-l02-q3'), attempt, correct: false, assistance: 'none' })
  const keys = new Set(events().flatMap((e) => Object.keys(e)))
  assert.deepEqual(
    [...keys].sort(),
    ['assistance', 'at', 'attempt', 'course', 'device', 'epoch', 'family', 'id', 'item', 'kind', 'mode', 'outcome', 'queue', 'session', 'source', 'target', 'version'],
  )
})

test('an item with no verified target is kept and counts for nothing', async () => {
  const { r, events } = setup({ target: () => null })
  const attempt = await r.offer(task())
  await r.answer({ task: task(), attempt, correct: true, assistance: 'none' })
  assert.equal(events().length, 2)
  assert.deepEqual(project({ schema: 1, events: events() }, { course: 'logic', resetAt: '', ready: true, target: 't1', version: 1 }).attempts, [])
})

test('a store that fails never reaches the lesson: an answer reports unavailable, nothing throws', async () => {
  const broken: MemoryStore = {
    all: () => Promise.reject(new Error('x')),
    alignment: () => Promise.reject(new Error('x')),
    change: () => Promise.reject(new Error('x')),
    remove: () => Promise.reject(new Error('x')),
    count: () => Promise.reject(new Error('x')),
  }
  const { r } = setup({ store: () => broken, device: () => { throw new Error('blocked') } })
  assert.equal(await r.offer(task()), null)
  assert.equal(await r.answer({ task: task(), attempt: null, correct: true }), 'unavailable')
  assert.equal((await r.read('logic')).ready, false)
})

test('events of other courses, other resets and other targets do not mix', async () => {
  const { r, events } = setup()
  for (const course of ['logic', 'english-2']) {
    const t = task('q1', { course })
    await r.answer({ task: t, attempt: await r.offer(t), correct: true, assistance: 'none' })
  }
  const b = { schema: 1, events: events() as MemoryEvent[] }
  const scope = { course: 'logic', resetAt: '', ready: true, target: 't1', version: 1 }
  assert.equal(project(b, scope).attempts.length, 1)
  assert.equal(project(b, { ...scope, version: 2 }).attempts.length, 0)
  assert.equal(project(b, { ...scope, resetAt: '2026-12-21T12:00:00.000Z' }).attempts.length, 0)
})
