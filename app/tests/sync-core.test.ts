// Sync write guard (package א). Only fake network responses: nothing here reaches the internet.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courseProblem, isKnownProgressFile, syncOnce, syncRounds, type SyncDeps } from '../src/storage/sync-core.ts'

const URL_ = 'https://example.invalid/progress.json'
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64')
const json = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const file = (content: string, sha = 'sha1') => json(200, { sha, content: b64(content) })

const LOCAL = { schemaVersion: 2, courses: { 'english-2': { completed: ['a'], srs: {} } } }

/** A fake server: GET answers come from `gets` in order; PUT answers from `puts`. Records every call. */
function fake(gets: (() => Response)[], puts: (() => Response)[] = [() => json(200, {})]) {
  const calls: { method: string; body?: unknown }[] = []
  const merged: unknown[] = []
  let g = 0
  let p = 0
  const deps: SyncDeps = {
    url: URL_,
    key: 'test-key',
    fetch: async (_u, init) => {
      const method = init?.method ?? 'GET'
      calls.push({ method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      if (method === 'PUT') return puts[Math.min(p++, puts.length - 1)]()
      return gets[Math.min(g++, gets.length - 1)]()
    },
    merge: (r) => {
      merged.push(r)
    },
    payload: () => LOCAL,
    now: () => new Date('2026-12-21T10:00:00Z'),
  }
  return { deps, calls, merged, puts: () => calls.filter((c) => c.method === 'PUT') }
}

// ---------- writes allowed ----------

test('first save: no file online (404) creates it, without a sha', async () => {
  const f = fake([() => json(404, { message: 'Not Found' })])
  assert.equal(await syncOnce(f.deps), 'synced')
  assert.equal(f.puts().length, 1)
  assert.equal((f.puts()[0].body as { sha?: string }).sha, undefined)
})

test('a known file is merged, then saved back with its sha', async () => {
  const remote = { schemaVersion: 2, courses: { english: { completed: [] } } }
  const f = fake([() => file(JSON.stringify(remote), 'abc')])
  assert.equal(await syncOnce(f.deps), 'synced')
  assert.deepEqual(f.merged, [remote])
  assert.equal((f.puts()[0].body as { sha: string }).sha, 'abc')
})

test('a file written by the current app without the newer optional fields (old client) still syncs', async () => {
  const remote = { schemaVersion: 2, courses: { logic: { completed: ['l1'] } } }
  const f = fake([() => file(JSON.stringify(remote))])
  assert.equal(await syncOnce(f.deps), 'synced')
  assert.equal(f.puts().length, 1)
})

test('nothing changed: no write', async () => {
  const f = fake([() => file(JSON.stringify(LOCAL))])
  assert.equal(await syncOnce(f.deps), 'synced')
  assert.equal(f.puts().length, 0)
})

test('conflict: the other device saved in between, so read and merge again, then save', async () => {
  const f = fake(
    [() => file(JSON.stringify({ schemaVersion: 2, courses: {} }), 's1'), () => file(JSON.stringify({ schemaVersion: 2, courses: {} }), 's2')],
    [() => json(409, {}), () => json(200, {})],
  )
  assert.equal(await syncRounds(f.deps), 'synced')
  assert.equal(f.merged.length, 2)
  assert.deepEqual(
    f.puts().map((c) => (c.body as { sha: string }).sha),
    ['s1', 's2'],
  )
})

test('conflict twice: gives up for now (offline), no third write', async () => {
  const f = fake([() => file(JSON.stringify({ schemaVersion: 2, courses: {} }))], [() => json(409, {})])
  assert.equal(await syncRounds(f.deps), 'offline')
  assert.equal(f.puts().length, 2)
})

// ---------- writes blocked ----------

const blocked: [string, () => Response][] = [
  ['content is not JSON', () => file('{"schemaVersion": 2, "courses": {')],
  ['empty file', () => file('')],
  ['unknown newer version', () => file(JSON.stringify({ schemaVersion: 3, courses: {} }))],
  ['older version 1', () => file(JSON.stringify({ schemaVersion: 1, completed: [] }))],
  ['no version', () => file(JSON.stringify({ courses: {} }))],
  ['courses missing', () => file(JSON.stringify({ schemaVersion: 2 }))],
  ['courses is a list', () => file(JSON.stringify({ schemaVersion: 2, courses: [] }))],
  ['a course is not an object', () => file(JSON.stringify({ schemaVersion: 2, courses: { english: 5 } }))],
  ['JSON null', () => file('null')],
  ['response body is not JSON', () => new Response('<html>', { status: 200 })],
  ['response without sha', () => json(200, { content: b64(JSON.stringify(LOCAL)) })],
  ['content is not base64', () => json(200, { sha: 's', content: '%%%' })],
]
for (const [name, res] of blocked) {
  test(`blocked, no write: ${name}`, async () => {
    const f = fake([res])
    assert.equal(await syncRounds(f.deps), 'blocked')
    assert.equal(f.puts().length, 0)
    assert.equal(f.merged.length, 0)
  })
}

test('blocked, no write: the merge rejects the file (throws)', async () => {
  const f = fake([() => file(JSON.stringify({ schemaVersion: 2, courses: { english: {} } }))])
  f.deps.merge = () => {
    throw new Error('bad course')
  }
  assert.equal(await syncRounds(f.deps), 'blocked')
  assert.equal(f.puts().length, 0)
})

test('large file: raw download fails, no write', async () => {
  const f = fake([() => json(200, { sha: 's' }), () => json(500, {})])
  assert.equal(await syncRounds(f.deps), 'offline')
  assert.equal(f.puts().length, 0)
})

test('large file: raw download is corrupt, no write', async () => {
  const f = fake([() => json(200, { sha: 's' }), () => new Response('not json', { status: 200 })])
  assert.equal(await syncRounds(f.deps), 'blocked')
  assert.equal(f.puts().length, 0)
})

test('large file: raw download is fine, merged and saved', async () => {
  const f = fake([() => json(200, { sha: 's' }), () => new Response(JSON.stringify({ schemaVersion: 2, courses: {} }), { status: 200 })])
  assert.equal(await syncRounds(f.deps), 'synced')
  assert.equal(f.puts().length, 1)
})

for (const [status, result] of [
  [401, 'denied'],
  [403, 'denied'],
  [500, 'offline'],
  [502, 'offline'],
] as const) {
  test(`read answered ${status}: ${result}, no write`, async () => {
    const f = fake([() => json(status, {})])
    assert.equal(await syncRounds(f.deps), result)
    assert.equal(f.puts().length, 0)
  })
}

test('the shared file check', () => {
  assert.ok(isKnownProgressFile({ schemaVersion: 2, courses: {} }))
  assert.ok(isKnownProgressFile({ schemaVersion: 2, courses: { a: {} } }))
  assert.ok(!isKnownProgressFile({ schemaVersion: '2', courses: {} }))
  assert.ok(!isKnownProgressFile({ schemaVersion: 2, courses: { a: null } }))
  assert.ok(!isKnownProgressFile(undefined))
})

// ---------- damage inside a course (Codex acceptance, 21.12.2026) ----------

const COURSE_OK = {
  active: { lessonId: 'L2', step: 3 },
  completed: ['L1'],
  choices: { q1: 'a' },
  tries: { q2: ['b', 'c'] },
  submitted: { L4: true },
  quiz: { L4: { last: 5, best: 6, attempts: 2, total: 8 } },
  writing: { L1: 'text' },
  criteria: { L1: [true, false] },
  notes: { L1: '' },
  srs: { q1: { box: 4, due: '2026-12-31', n: 3 }, q2: { box: 0, due: '2027-01-01' } },
  saved: ['term:x'],
  summaries: {},
  tools: { t1: { any: ['shape'] } },
  touched: '2026-12-21T10:00:00.000Z',
  resetAt: '',
}

const damaged: [string, unknown][] = [
  ['course is a list', []],
  ['course is null', null],
  ['completed is a string', { completed: 'L1' }],
  ['completed holds a number', { completed: [1] }],
  ['submitted holds a string', { submitted: { q: 'true' } }],
  ['tries is not a list', { tries: { q: 'x' } }],
  ['choices holds a number', { choices: { q: 1 } }],
  ['srs entry without due date', { srs: { q: { box: 1 } } }],
  ['srs due date not a day', { srs: { q: { box: 1, due: '2026-02-30' } } }],
  ['srs box out of range', { srs: { q: { box: 5, due: '2026-12-31' } } }],
  ['srs box not whole', { srs: { q: { box: 1.5, due: '2026-12-31' } } }],
  ['srs n negative', { srs: { q: { box: 1, due: '2026-12-31', n: -1 } } }],
  ['quiz result missing a number', { quiz: { L: { last: 1, best: 1, attempts: 1 } } }],
  ['criteria holds strings', { criteria: { L: ['yes'] } }],
  ['active without lesson', { active: { step: 1 } }],
  ['tools is a list', { tools: [] }],
  ['touched not a time', { touched: 'yesterday' }],
  ['saved is an object', { saved: {} }],
]
for (const [name, bad] of damaged) {
  test(`blocked, no merge, no write: ${name}`, async () => {
    // One good course and one damaged: nothing is merged, so the good one is not taken in either.
    const f = fake([() => file(JSON.stringify({ schemaVersion: 2, courses: { good: COURSE_OK, other: bad } }))])
    assert.equal(await syncRounds(f.deps), 'blocked')
    assert.equal(f.merged.length, 0)
    assert.equal(f.puts().length, 0)
    assert.ok(!isKnownProgressFile({ schemaVersion: 2, courses: { other: bad } }))
  })
}

test('a full valid course, a partial older save and an empty course are all accepted', async () => {
  for (const c of [COURSE_OK, { completed: ['L1'] }, {}, { active: null, resetAt: '2026-12-01T00:00:00.000Z' }]) {
    assert.equal(courseProblem(c), null)
    const f = fake([() => file(JSON.stringify({ schemaVersion: 2, courses: { archived: c, open: COURSE_OK } }))])
    assert.equal(await syncRounds(f.deps), 'synced')
    assert.equal(f.merged.length, 1)
  }
})

test('a field this version does not know blocks the sync: writing back would drop it', async () => {
  assert.equal(courseProblem({ ...COURSE_OK, futureField: 'anything' }), 'unknown field futureField')
  assert.equal(courseProblem({ toString: 'x' }), 'unknown field toString')
  for (const remote of [
    { schemaVersion: 2, courses: { a: { ...COURSE_OK, extra: 'keep' } } },
    { schemaVersion: 2, courses: { a: COURSE_OK }, extra: 'keep' },
  ]) {
    const f = fake([() => file(JSON.stringify(remote))])
    assert.equal(await syncRounds(f.deps), 'blocked')
    assert.equal(f.merged.length, 0)
    assert.equal(f.puts().length, 0)
  }
})

test('conflict, then a damaged file on the second read: blocked, no second write, merged only once', async () => {
  const f = fake(
    [
      () => file(JSON.stringify({ schemaVersion: 2, courses: { a: COURSE_OK } }), 's1'),
      () => file(JSON.stringify({ schemaVersion: 2, courses: { a: { completed: 'L1' } } }), 's2'),
    ],
    [() => json(409, {})],
  )
  assert.equal(await syncRounds(f.deps), 'blocked')
  assert.equal(f.merged.length, 1)
  assert.equal(f.puts().length, 1)
})

// ---------- times (Codex recheck, 21.12.2026) ----------

test('times: only the format the app writes, and only a time that exists', () => {
  const ok = ['', '2026-11-30T00:00:00.000Z', '2024-02-29T23:59:59.999Z', new Date().toISOString()]
  const bad = [
    '2026-11-31T00:00:00.000Z', // 31 November: Date.parse accepts it
    '2025-02-29T00:00:00.000Z',
    '2026-12-01T24:00:00.000Z',
    '2026-12-01T00:00:00Z', // no milliseconds: sorts wrongly against the app's own times
    '2026-12-01T02:00:00.000+02:00', // offset: same moment, different text
    '2026-12-01',
    'yesterday',
    0,
  ]
  for (const t of ok) {
    assert.equal(courseProblem({ touched: t, resetAt: t }), null, String(t))
  }
  for (const t of bad) {
    assert.equal(courseProblem({ resetAt: t }), 'resetAt', String(t))
    assert.equal(courseProblem({ touched: t }), 'touched', String(t))
  }
})

test('an impossible reset date is blocked before the merge, so it cannot clear the course', async () => {
  const f = fake([
    () => file(JSON.stringify({ schemaVersion: 2, courses: { demo: { resetAt: '2026-11-31T00:00:00.000Z', touched: '2026-12-01T12:00:00.000Z' } } })),
  ])
  assert.equal(await syncRounds(f.deps), 'blocked')
  assert.equal(f.merged.length, 0)
  assert.equal(f.puts().length, 0)
})

test('a real later reset passes the check and goes to the merge', async () => {
  const f = fake([
    () => file(JSON.stringify({ schemaVersion: 2, courses: { demo: { resetAt: '2026-11-30T00:00:00.000Z', touched: '2026-12-01T12:00:00.000Z' } } })),
  ])
  assert.equal(await syncRounds(f.deps), 'synced')
  assert.equal(f.merged.length, 1)
})

test('two rounds in a row on the same course: the second reads what the first wrote, and writes nothing', async () => {
  let saved = JSON.stringify({ schemaVersion: 2, courses: { demo: COURSE_OK } })
  const f = fake([() => file(saved)], [() => json(200, {})])
  const put = f.deps.fetch
  f.deps.fetch = async (u, init) => {
    const r = await put(u, init)
    if (init?.method === 'PUT') saved = Buffer.from(JSON.parse(String(init.body)).content, 'base64').toString('utf8')
    return r
  }
  assert.equal(await syncRounds(f.deps), 'synced')
  assert.equal(await syncRounds(f.deps), 'synced')
  assert.equal(f.puts().length, 1)
  assert.equal(f.merged.length, 2)
})
