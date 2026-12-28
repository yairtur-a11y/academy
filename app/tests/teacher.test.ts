// Questions to the teacher (docs/teacher.md): the files, what the device keeps, and the answering script with a made-up Claude.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkQuestion, emptyTeacher, MAX_QUESTION, MAX_REPLIES, placeOf, questionsBody, quoteOf, withQuote, readReplies, readTeacher, repliesFile, takeReplies, threadsOf, unanswered, type TeacherQuestion, type TeacherReply } from '../src/teacher/teacher-core.ts'

const now = new Date()
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString()
const q = (id: string, more: Partial<TeacherQuestion> = {}): TeacherQuestion => ({
  id, thread: id, course: 'logic', lesson: 'u02-l06', at: ago(5), text: `שאלה ${id}`, place: 'הסבר', item: null, answered: false, retry: 0, ...more,
})
const reply = (x: TeacherQuestion, more: Partial<TeacherReply> = {}): TeacherReply => ({
  question: x.id, thread: x.thread, course: x.course, lesson: x.lesson, asked: x.text, askedAt: x.at, text: 'תשובה', created: ago(1), ...more,
})
const none = () => ''

test('marked text: one line, cut at a word, and never too long to be sent with a question', () => {
  assert.equal(quoteOf('  אם יורד גשם,\n\nהכביש  רטוב. '), 'אם יורד גשם, הכביש רטוב.')
  assert.equal(quoteOf(' \n - '), null)
  const long = quoteOf('מילה '.repeat(300))!
  assert.ok(long.length <= 401 && long.endsWith('מילה…'))
  const text = withQuote('א'.repeat(MAX_QUESTION - withQuote('', long).length), long)
  assert.ok(checkQuestion(q('a', { text, place: placeOf('הסבר', 'כ'.repeat(200)) })))
  assert.equal(withQuote('למה?', 'קטע'), 'למה?\n\nעל הקטע: ״קטע״')
  assert.equal(withQuote('למה?', null), 'למה?')
})

test('the questions file keeps what is there, drops what is from before a reset, and never replaces a file it cannot read', () => {
  const there = questionsBody('dev1', [q('a')], { exists: false }, now.toISOString(), none)!
  const both = JSON.parse(questionsBody('dev1', [q('b')], { exists: true, text: there }, now.toISOString(), none)!)
  assert.deepEqual(both.questions.map((x: TeacherQuestion) => x.id), ['a', 'b'])
  assert.equal(JSON.parse(questionsBody('dev1', [q('b')], { exists: true, text: there }, now.toISOString(), () => ago(1))!).questions.length, 0)
  for (const text of [undefined, '{', there.replace('dev1', 'dev2'), there.replace('"retry"', '"other"')])
    assert.equal(questionsBody('dev1', [q('b')], { exists: true, text }, now.toISOString(), none), null)
  assert.ok(!checkQuestion(q('a', { text: ' ' })) && !checkQuestion(q('a', { text: 'א'.repeat(1001) })))
})

test('an answer is taken in once, joins its exchange, and a reset course gets none of its old answers back', () => {
  const first = q('a', { at: ago(9) })
  const second = q('b', { thread: 'a' })
  let s = { ...emptyTeacher(), questions: [first, second, q('c', { at: ago(3) })] }
  const file = readReplies(JSON.parse(JSON.stringify(repliesFile([reply(first), reply(q('other', { at: ago(60) }))]))))!
  s = takeReplies(s, file, none)
  assert.equal(takeReplies(s, file, none), s)
  assert.deepEqual(unanswered(s).map((x) => x.id), ['b', 'c'])
  assert.deepEqual(threadsOf(s).map((t) => [t.id, t.turns.length, t.unread]), [['c', 1, 0], ['a', 2, 1], ['other', 1, 1]])
  assert.deepEqual(readTeacher(JSON.stringify(s)), s)
  assert.deepEqual(readTeacher('{'), emptyTeacher())
  assert.equal(takeReplies(emptyTeacher(), file, () => ago(2)).replies.length, 0)
  const many = Array.from({ length: MAX_REPLIES + 5 }, (_, i) => reply(q(`m${i}`), { created: ago(100 - i) }))
  assert.equal(repliesFile(many).replies.at(-1)!.question, `m${MAX_REPLIES + 4}`)
  assert.equal(repliesFile(many).replies.length, MAX_REPLIES)
})

const RUN = fileURLToPath(new URL('../scripts/teacher.mjs', import.meta.url))
const EX = 'u02-l06-q1'
/** Runs the script on a made-up repository. `answers`: what Claude returns, call after call; its prompts are kept. */
function answer(questions: TeacherQuestion[], answers: object[], body: (repo: string, r: { status: number | null; stdout: string; stderr: string }, prompts: string[], again: () => string[]) => void, resetAt = '') {
  const repo = mkdtempSync(join(tmpdir(), 'academy-teacher-'))
  const write = (p: string, v: unknown) => {
    mkdirSync(join(repo, p, '..'), { recursive: true })
    writeFileSync(join(repo, p), JSON.stringify(v))
  }
  try {
    write('progress/progress.json', { courses: { logic: { completed: ['u01-l01'], choices: { [EX]: 'b' }, resetAt } } })
    const e = (t: string, correct: boolean) => ({ t, course: 'logic', q: 'x', kind: 'practice', skill: 'דדוקציה ואינדוקציה', correct })
    write(`logs/academy-log-${now.toISOString().slice(0, 10)}T08.json`, { entries: [e(ago(5000), false), e(ago(3000), false), e(ago(2000), true)] })
    write('review/inbox/dev1/questions.json', { schema: 'academy-questions', version: 1, device: 'dev1', questions })
    write('calls.json', [])
    const at = JSON.stringify(join(repo, 'calls.json'))
    writeFileSync(join(repo, 'claude.mjs'), `import { readFileSync, writeFileSync } from 'node:fs'
const calls = JSON.parse(readFileSync(${at}, 'utf8'))
writeFileSync(${at}, JSON.stringify([...calls, readFileSync(0, 'utf8')]))
console.log(JSON.stringify(${JSON.stringify(answers)}[calls.length] ?? { is_error: true, result: 'usage limit' }))`)
    const go = () => spawnSync(process.execPath, [RUN, repo], { encoding: 'utf8', env: { ...process.env, ACADEMY_MOCK_CLAUDE: join(repo, 'claude.mjs') } })
    const prompts = () => JSON.parse(readFileSync(join(repo, 'calls.json'), 'utf8')) as string[]
    const r = go()
    body(repo, r, prompts(), () => (go(), prompts()))
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
}
const says = (text: string, issue = '') => ({ is_error: false, structured_output: { text, issue } })
const out = (repo: string) => readReplies(JSON.parse(readFileSync(join(repo, 'review/outbox/teacher.json'), 'utf8')))!

test('a question is answered once, with the lesson, the facts and the exchange before it, and nothing is printed', () => {
  answer([q('a', { at: ago(9) }), q('b', { thread: 'a' })], [says('תשובה – ראשונה\nשורה', 'טעות בשיעור'), says('שנייה')], (repo, r, prompts, again) => {
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(out(repo).map((x) => x.text), ['תשובה - ראשונה\n\nשורה', 'שנייה'])
    assert.match(prompts[0], /## שיעור 6 /)
    assert.match(prompts[0], /\(הושלם\)/)
    assert.match(prompts[0], /"wrong": 2,\s+"right": 1/)
    assert.doesNotMatch(prompts[0], /this_exchange_so_far/)
    assert.match(prompts[1], /this_exchange_so_far>\nהלומד: שאלה a/)
    assert.doesNotMatch(r.stdout + r.stderr, /שאלה|תשובה/)
    // What Claude noticed in the lesson is for the weekly review only.
    assert.doesNotMatch(readFileSync(join(repo, 'review/outbox/teacher.json'), 'utf8'), /טעות בשיעור/)
    assert.match(readFileSync(join(repo, 'review/teacher/replies.json'), 'utf8'), /טעות בשיעור/)
    assert.equal(again().length, 2)
  })
})

test('the solution of an exercise reaches Claude only after the learner answered it', () => {
  const course = JSON.parse(readFileSync(new URL('../src/content/courses/logic.json', import.meta.url), 'utf8'))
  const { feedback } = course.lessons.flatMap((l: { questions: object[] }) => l.questions).find((x: { id: string }) => x.id === EX)
  const why = JSON.stringify(feedback.a).slice(1, 60)
  answer([q('a', { item: EX }), q('b', { item: EX, answered: true })], [says('רמז'), says('הסבר')], (_repo, _r, prompts) => {
    assert.match(prompts[0], /"answered": false/)
    assert.doesNotMatch(prompts[0], /"answerId"/)
    assert.ok(!prompts[0].includes(why))
    assert.match(prompts[1], /"chosen": "b"/)
    assert.ok(prompts[1].includes(why))
  })
  // In a table the right value of each cell is hidden too.
  const table = JSON.parse(readFileSync(new URL('../src/content/courses/english-2.json', import.meta.url), 'utf8')).lessons[0]
  const t = table.questions.find((x: { type: string }) => x.type === 'fillTable')
  answer([q('a', { course: 'english-2', lesson: table.id, item: t.id })], [says('רמז')], (_repo, r, prompts) => {
    assert.equal(r.status, 0, r.stderr)
    assert.match(prompts[0], /"choices"/)
    assert.doesNotMatch(prompts[0], /"v":/)
  })
})

test('a failed answer waits for the next run, and the one before it is kept; a question from before a reset is left out', () => {
  answer([q('a', { at: ago(9) }), q('b')], [says('ראשונה')], (repo, r) => {
    assert.equal(r.status, 1)
    assert.match(r.stderr, /usage limit/)
    assert.deepEqual(out(repo).map((x) => x.question), ['a'])
  })
  answer([q('a')], [says('x')], (repo, r, prompts) => {
    assert.equal(r.status, 0)
    assert.equal(prompts.length, 0)
    assert.ok(!existsSync(join(repo, 'review/outbox/teacher.json')))
  }, ago(1))
})
