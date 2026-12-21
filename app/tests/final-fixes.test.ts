// The fixes after Codex's final acceptance review of packages ח-יד (Academy Upgrade/Codex/FINAL_REVIEW_I_TO_N.md):
// a damaged answers list never replaces the file there, a conflict reads the file again, nothing from before a
// reset is sent or counted, a reset brings the Socratic probes back, the right option is spread over the places,
// the coverage report keeps direct and lesson links apart, and paragraphs split by one rule. Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { answersBody, memoryBody, memoryFile, putFile, readAnswerList, toBase64, type OpenAnswer, type Repo } from '../src/review-channel-core.ts'
import type { MemoryEvent } from '../src/memory-core.ts'
import { alreadyReasoned, liveEvents, shownOrder, type Sequence } from '../src/socratic-core.ts'
import { paragraphs } from '../src/paragraphs.ts'
import { englishCollisions } from '../scripts/proof.mjs'

const built = (id: string) => JSON.parse(readFileSync(new URL(`../src/content/courses/${id}.json`, import.meta.url), 'utf8'))
const NOW = '2027-01-09T10:00:00.000Z'
const answer = (over: Partial<OpenAnswer> = {}): OpenAnswer => ({
  id: 'a1',
  course: 'logic',
  source: 'socratic',
  item: 'logic.ded.why:s2',
  lesson: 'u02-l09',
  at: '2027-01-07T10:00:00.000Z',
  text: 'כי המסקנה מוכרחת מההנחות.',
  ticked: null,
  ...over,
})
const remoteFile = (answers: unknown[], device = 'phone') => ({ exists: true, text: JSON.stringify({ schema: 'academy-answers', version: 1, device, answers }) })
const ids = (body: string | null) => (JSON.parse(body ?? 'null') as { answers: OpenAnswer[] }).answers.map((a) => a.id)

test('a list with one unknown field in one row is damaged, not a shorter list', () => {
  const l = readAnswerList(JSON.stringify([answer(), { ...answer({ id: 'a2' }), unknown: true }]))
  assert.equal(l.damaged, true)
  assert.deepEqual(l.answers.map((a) => a.id), ['a1'], 'the rows that pass are still there, to add a new answer to')
  assert.equal(readAnswerList(JSON.stringify([answer()])).damaged, false)
  assert.equal(readAnswerList(null).damaged, false)
  assert.equal(readAnswerList('{broken').damaged, true)
  assert.equal(readAnswerList('{}').damaged, true)
})

test('the answers file keeps what is already there, and leaves out only what was deleted on purpose', () => {
  const local = [answer({ id: 'here' })]
  const there = [answer({ id: 'only-there', at: '2027-01-06T10:00:00.000Z' }), answer({ id: 'before-reset', course: 'english-2', at: '2027-01-02T10:00:00.000Z' })]
  const body = answersBody('phone', local, remoteFile(there), NOW, { logic: '', 'english-2': '2027-01-05T00:00:00.000Z' })
  assert.deepEqual(ids(body), ['only-there', 'here'], 'an answer the device lost stays; one from before its reset goes')
  assert.deepEqual(ids(answersBody('phone', local, { exists: false }, NOW, {})), ['here'])
  // After a reset this device has no answers left in the course; those there from before the reset still go.
  const reset = (c: string) => (c === 'logic' ? '2027-01-08T00:00:00.000Z' : '')
  assert.deepEqual(ids(answersBody('phone', [], remoteFile([answer({ id: 'old' })]), NOW, reset)), [])
})

test('a file there that cannot be read, or belongs to another installation, is left as it is', () => {
  const local = [answer()]
  assert.equal(answersBody('phone', local, { exists: true }, NOW, {}), null, 'read without its text')
  assert.equal(answersBody('phone', local, { exists: true, text: '{damaged' }, NOW, {}), null)
  assert.equal(answersBody('phone', local, { exists: true, text: '{"schema":"other"}' }, NOW, {}), null)
  assert.equal(answersBody('phone', local, remoteFile([], 'laptop'), NOW, {}), null)
})

test('putFile: a body that refuses writes nothing; after a conflict the file is read again and the body made again', async () => {
  const calls: string[] = []
  let remote = JSON.stringify({ schema: 'academy-answers', version: 1, device: 'phone', answers: [answer({ id: 'first' })] })
  let puts = 0
  const r: Repo = {
    base: 'mock://x',
    key: 'k',
    fetch: async (_u, init) => {
      calls.push(init?.method ?? 'GET')
      if (init?.method === 'PUT') {
        puts++
        if (puts === 1) {
          // Another write came first: the file now holds one more answer.
          remote = JSON.stringify({ schema: 'academy-answers', version: 1, device: 'phone', answers: [answer({ id: 'first' }), answer({ id: 'raced', at: '2027-01-08T10:00:00.000Z' })] })
          return new Response(null, { status: 409 })
        }
        const sent = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(JSON.parse(String(init.body)).content), (c) => c.charCodeAt(0))))
        remote = JSON.stringify(sent)
        return new Response('{}', { status: 200 })
      }
      return Response.json({ sha: `sha${puts}`, content: toBase64(remote) })
    },
  }
  const local = [answer({ id: 'mine' })]
  const res = await putFile(r, 'review/inbox/phone/answers.json', (now) => answersBody('phone', local, now, NOW, {}), 'm')
  assert.equal(res, 'sent')
  assert.deepEqual(calls, ['GET', 'PUT', 'GET', 'PUT'])
  assert.deepEqual(ids(remote), ['first', 'mine', 'raced'], 'the answer written meanwhile is kept')
  calls.length = 0
  assert.equal(await putFile(r, 'x', () => null, 'm'), 'damaged')
  assert.deepEqual(calls, ['GET'], 'no PUT when the body refuses')
})

const ev = (over: Partial<MemoryEvent> & { id: string }): MemoryEvent =>
  ({
    device: 'phone',
    course: 'logic',
    epoch: '',
    at: '2027-01-07T10:00:00.000Z',
    kind: 'answer',
    attempt: `att-${over.id}`,
    target: 'logic.premise.role',
    version: 1,
    family: 'f',
    outcome: 'right',
    source: 'local',
    assistance: 'none',
    mode: 'practice',
    session: 'old',
    item: 'q',
    queue: null,
    ...over,
  }) as unknown as MemoryEvent

test('memory sent: nothing from before the course was reset; another course keeps its events', () => {
  const reset = '2027-01-05T00:00:00.000Z'
  const events = [ev({ id: 'e1', epoch: '' }), ev({ id: 'e2', epoch: reset }), ev({ id: 'e3', course: 'english-2', epoch: '' })]
  const all = (b: { events: MemoryEvent[] }) => b.events.map((e) => e.id)
  assert.deepEqual(all(memoryFile('phone', events, NOW, { logic: reset, 'english-2': '' })), ['e2', 'e3'])
  assert.deepEqual(all(memoryFile('phone', events, NOW)), ['e1', 'e2', 'e3'], 'without the resets, as before')
})

test('memory sent: events already there stay; a file there that cannot be read is left as it is', () => {
  const there = { exists: true, text: JSON.stringify({ schema: 1, events: [ev({ id: 'e0', at: '2027-01-06T10:00:00.000Z' })] }) }
  const body = memoryBody('phone', [ev({ id: 'e1' })], there, NOW, { logic: '' })
  assert.deepEqual((JSON.parse(body ?? '{}') as { events: MemoryEvent[] }).events.map((e) => e.id), ['e0', 'e1'])
  assert.equal(memoryBody('phone', [ev({ id: 'e1' })], { exists: true, text: '[1,2' }, NOW, {}), null)
  assert.equal(memoryBody('phone', [ev({ id: 'e1' })], { exists: true }, NOW, {}), null)
})

test('after a reset every "why" probe is offered again: old successes and erased attempts are not evidence', () => {
  for (const id of ['logic', 'english-2', 'mergers-acquisitions']) {
    const seq = (built(id).socratic as Sequence[]).find((s) => s.purpose === 'reason' && s.target)
    if (!seq) continue
    const t = seq.target!
    const right = { target: t.id, version: t.version, family: t.family, course: id, session: 'old', at: '2027-01-07T10:00:00.000Z' }
    const old = [ev({ id: 'x1', ...right, epoch: '' })]
    assert.equal(alreadyReasoned(old, seq, 'new', NOW), true, `${id}: before the fix, an old success hid the probe`)
    const reset = '2027-01-08T00:00:00.000Z'
    assert.equal(alreadyReasoned(liveEvents(old, id, reset), seq, 'new', NOW), false, `${id}: after the reset it is shown`)
    const now = [ev({ id: 'x2', ...right, epoch: reset, attempt: 'k' }), ev({ id: 'x3', course: id, epoch: reset, attempt: 'k', kind: 'erase' } as never)]
    assert.equal(alreadyReasoned(liveEvents(now, id, reset), seq, 'new', NOW), false, `${id}: an erased attempt is not evidence`)
    assert.equal(alreadyReasoned(liveEvents([ev({ id: 'x4', ...right, epoch: reset })], id, reset), seq, 'new', NOW), true, `${id}: after the reset, a new success counts`)
    assert.equal(liveEvents([ev({ id: 'x5', ...right, course: 'other', epoch: reset })], id, reset).length, 0, 'another course never counts')
  }
})

test('the right option is spread evenly over the places, and stays in place', () => {
  const where: Record<number, number[]> = {}
  for (const id of ['logic', 'english-2', 'mergers-acquisitions'])
    for (const s of built(id).socratic as Sequence[])
      for (const st of s.steps) {
        if (st.kind !== 'choice' || s.purpose === 'predict' || st.options.filter((o) => o.valid).length !== 1) continue
        const order = shownOrder(s.id, st.id, st.options)
        assert.deepEqual(shownOrder(s.id, st.id, st.options).map((o) => o.id), order.map((o) => o.id))
        assert.deepEqual([...order].map((o) => o.id).sort(), st.options.map((o) => o.id).sort(), 'nothing lost or added')
        ;(where[st.options.length] ??= []).push(order.findIndex((o) => o.valid))
      }
  const three = where[3]
  assert.ok(three.length >= 100, `three-option steps: ${three.length}`)
  for (const place of [0, 1, 2]) {
    const share = three.filter((i) => i === place).length / three.length
    assert.ok(share > 0.25 && share < 0.42, `place ${place + 1} holds the right option in ${Math.round(share * 100)}% of the steps`)
  }
})

test('the coverage report keeps a direct link to the skill apart from a link by lesson', async () => {
  const { coverage, report } = await import('../scripts/coverage.mjs')
  for (const id of ['logic', 'english-2', 'mergers-acquisitions']) {
    const r = coverage(id)
    for (const s of r.skills) {
      for (const k of ['reason', 'newCase', 'later', 'writing']) {
        assert.ok([null, 'direct', 'lesson'].includes(s.how[k]), `${s.id} ${k}`)
        assert.equal(s.how[k] !== null, s[k], `${s.id} ${k}: how and has agree`)
      }
      assert.equal(s.direct, Object.values(s.how).filter((v) => v === 'direct').length)
    }
    const text = report(r)
    assert.match(text, /● קשר ישיר/)
    assert.match(text, /מוחרגות בנימוק/)
  }
})

test('paragraphs: a blank line with spaces or a tab ends a paragraph on screen and in the proofreading alike', () => {
  const text = 'שורה בעברית עם the rule.\n \t\nThe next paragraph. It is English.\n\n\nועוד פסקה.'
  assert.deepEqual(paragraphs(text), ['שורה בעברית עם the rule.', 'The next paragraph. It is English.', 'ועוד פסקה.'])
  assert.deepEqual(paragraphs('  \n\t\n'), [], 'nothing left as an empty paragraph')
  assert.deepEqual(englishCollisions(text), [], 'an English paragraph after a blank line with spaces stands alone')
  assert.equal(englishCollisions('בעברית: the rule. The next one ממשיך.').length, 1, 'a collision inside a mixed paragraph is still found')
})

const RUN = fileURLToPath(new URL('../scripts/weekly-run.mjs', import.meta.url))
const write = (p: string, v: unknown) => {
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v, null, 1))
}

test('weekly run: memory events from before a reset are not counted as active days', () => {
  const repo = mkdtempSync(join(tmpdir(), 'academy-final-'))
  const reset = '2027-01-06T00:00:00.000Z'
  write(join(repo, 'progress/progress.json'), { schemaVersion: 2, courses: { logic: { resetAt: reset, completed: [] } } })
  // An event of the old generation, recorded after the reset time by a device that had not yet learned of the reset.
  const old = { id: 'm1', device: 'phone', course: 'logic', epoch: '', at: '2027-01-07T10:00:00.000Z', attempt: 'p1', kind: 'offer', mode: 'practice', session: 's', item: 'q', queue: null, target: null, version: null, family: null }
  write(join(repo, 'review/inbox/phone/memory.json'), { schema: 1, events: [old] })
  const r = spawnSync(process.execPath, [RUN, 'prepare', repo, '2027-01-10'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const status = JSON.parse(readFileSync(join(repo, 'review/runs/2027-01-09/status.json'), 'utf8'))
  assert.equal(status.courses.logic, undefined, JSON.stringify(status.courses))
})

// ---------- Codex's focused review of 0f88f3a (Academy Upgrade/Codex/FOCUSED_0f88f3a.md) ----------

test('a file there with one row this version does not know is left as it is, alone or among valid rows', () => {
  const local = [answer({ id: 'here' })]
  assert.equal(answersBody('phone', local, remoteFile([{ ...answer({ id: 'x' }), unknown: true }]), NOW, {}), null)
  assert.equal(answersBody('phone', local, remoteFile([answer({ id: 'ok' }), { ...answer({ id: 'x' }), unknown: true }]), NOW, {}), null)
  assert.equal(answersBody('phone', local, remoteFile([answer({ id: 'ok' }), 'not an answer']), NOW, {}), null)
  const extra = { exists: true, text: JSON.stringify({ schema: 'academy-answers', version: 1, device: 'phone', answers: [], more: 1 }) }
  assert.equal(answersBody('phone', local, extra, NOW, {}), null, 'an unknown field in the file itself')
  // What leaves on purpose still leaves: a valid answer from before its course's reset.
  assert.deepEqual(ids(answersBody('phone', [], remoteFile([answer({ id: 'old' })]), NOW, { logic: '2027-01-08T00:00:00.000Z' })), [])
})

test('a memory file there with an event of another installation is left as it is', () => {
  const there = { exists: true, text: JSON.stringify({ schema: 1, events: [ev({ id: 'm1' }), ev({ id: 'm2', device: 'laptop' })] }) }
  assert.equal(memoryBody('phone', [ev({ id: 'e1' })], there, NOW, {}), null)
  const clash = { exists: true, text: JSON.stringify({ schema: 1, events: [ev({ id: 'e1', at: '2027-01-06T10:00:00.000Z' })] }) }
  assert.equal(memoryBody('phone', [ev({ id: 'e1' })], clash, NOW, {}), null, 'one id with two contents')
})

test('memory only in the repository, from before a reset this device knows of, is left out even with no events here', () => {
  const reset = '2027-01-08T00:00:00.000Z'
  const there = { exists: true, text: JSON.stringify({ schema: 1, events: [ev({ id: 'old', epoch: '' }), ev({ id: 'other', course: 'english-2', epoch: '' })] }) }
  const resets: Record<string, string> = { logic: reset }
  const body = memoryBody('phone', [], there, NOW, (c) => resets[c])
  assert.deepEqual((JSON.parse(body ?? '{}') as { events: MemoryEvent[] }).events.map((e) => e.id), ['other'], 'a course with no known reset keeps its events')
})

test('after a conflict the file is read again, and the same checks hold: a bad row then means no write at all', async () => {
  for (const code of [409, 422]) {
    let reads = 0
    const puts: string[] = []
    const good = JSON.stringify({ schema: 'academy-answers', version: 1, device: 'phone', answers: [answer({ id: 'first' })] })
    const bad = JSON.stringify({ schema: 'academy-answers', version: 1, device: 'phone', answers: [{ ...answer({ id: 'first' }), unknown: true }] })
    const r: Repo = {
      base: 'mock://x',
      key: 'k',
      fetch: async (_u, init) => {
        if (init?.method === 'PUT') {
          puts.push(String(init.body))
          return new Response(null, { status: code })
        }
        reads++
        return Response.json({ sha: `v${reads}`, content: toBase64(reads === 1 ? good : bad) })
      },
    }
    const res = await putFile(r, 'review/inbox/phone/answers.json', (now) => answersBody('phone', [answer({ id: 'mine' })], now, NOW, {}), 'm')
    assert.equal(res, 'damaged', String(code))
    assert.equal(puts.length, 1, `${code}: only the first write, before the conflict; none after reading the bad file`)
  }
})
