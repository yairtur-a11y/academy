// Every feedback shows the question, what the learner wrote, and the feedback, also when the answer was written on
// another device (the owner's request, 29.12.2026). Synthetic data only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyInbox, keepMine, readOtherAnswers, takeIn, withoutMine, type OpenAnswer, type Repo, type ReviewResult } from '../src/teacher/review-channel-core.ts'

const AT = '2026-12-29T08:00:00.000Z'
const answer = (id: string, text: string): OpenAnswer => ({ id, course: 'demo', source: 'summary', item: 'summary:u01-l01', lesson: 'u01-l01', at: AT, text, ticked: null })
const result = (id: string, created: string, answers: string[]): ReviewResult => ({
  schema: 'academy-review-result',
  version: 1,
  id,
  created,
  deep: false,
  report: [],
  feedback: answers.map((a) => ({ answer: a, course: 'demo', item: 'summary:u01-l01', lesson: 'u01-l01', prompt: 'שאלה', verdict: 'good', text: 'משוב' })),
  packs: [],
})

test('what was written is kept beside its feedback, once, and stays when the feedback is written again', () => {
  const first = takeIn(emptyInbox(), result('daily-1', AT, ['a1', 'a2']), AT).inbox
  assert.deepEqual(withoutMine(first), ['a1', 'a2'])
  const kept = keepMine(first, [answer('a1', 'מה שכתבתי'), answer('other', 'בלי משוב')])
  assert.equal(kept.feedback.a1.mine, 'מה שכתבתי')
  assert.deepEqual(withoutMine(kept), ['a2'])
  assert.equal(kept.feedback.other, undefined)
  assert.equal(keepMine(kept, [answer('a1', 'נוסח אחר')]), kept)
  const again = takeIn(kept, result('daily-2', '2026-12-29T09:00:00.000Z', ['a1']), AT).inbox
  assert.equal(again.feedback.a1.mine, 'מה שכתבתי')
})

test('the answers of the other devices are read, never this one, and a damaged file is passed over', async () => {
  const asked: string[] = []
  const files: Record<string, unknown> = {
    'review/inbox': [{ name: 'phone1', type: 'dir' }, { name: 'computer1', type: 'dir' }, { name: 'broken1', type: 'dir' }, { name: 'note.md', type: 'file' }, { name: '../x', type: 'dir' }],
    'review/inbox/phone1/answers.json': JSON.stringify({ answers: [answer('a1', 'מהטלפון'), { id: 'bad' }] }),
    'review/inbox/broken1/answers.json': '{',
  }
  const repo: Repo = {
    base: 'x:',
    key: 'k',
    fetch: async (url, init) => {
      assert.equal(init?.method, undefined, 'only reads')
      const path = url.slice(3)
      asked.push(path)
      const f = files[path]
      if (f === undefined) return new Response('{}', { status: 404 })
      return new Response(JSON.stringify(typeof f === 'string' ? { sha: 's', content: Buffer.from(f).toString('base64') } : f))
    },
  }
  assert.deepEqual((await readOtherAnswers(repo, 'computer1')).map((a) => a.text), ['מהטלפון'])
  assert.deepEqual(asked, ['review/inbox', 'review/inbox/phone1/answers.json', 'review/inbox/broken1/answers.json'])
  await assert.rejects(readOtherAnswers({ ...repo, fetch: async () => new Response('', { status: 401 }) }, 'computer1'), /denied/)
})
