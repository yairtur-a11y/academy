// Package ג1: restoring a backup (progress.ts readBackup, applyBackup).
// Synthetic data and a fake storage only. No real progress, no network.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'
import { isKnownProgressFile } from '../src/storage/sync-core.ts'

const KEY = 'academy:progress'
const source = stripTypeScriptTypes(
  readFileSync(new URL('../src/storage/progress.ts', import.meta.url), 'utf8')
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, ''),
)
// The two steps of a restore, one after the other: reads and checks, then writes.
const IMPORT = 'async function importProgress(file){const read=await readBackup(file);return read.ok?applyBackup(read.plan):read.error}'
const NAMES = 'readBackup,applyBackup,importProgress,coursesKept,currentSettings,syncPayload,mergeRemote,openCourseProgress,useProgress,getStorageProblem,setNote,progressIn,lastCourseId,resetProgress,unreadableText,progressWritable,releaseUnreadable,setSetting,progressInaccessible,exportProgress,reviewAnswer,dueQuestionIds,nextReviewDate,startSitting,submitSitting,practiseIdea'

type Api = Record<string, (...a: any[]) => any> // eslint-disable-line @typescript-eslint/no-explicit-any

type Shared = { storage: Map<string, string>; state: { mode: 'ok' | 'full' | 'lossy'; renders: number; noRead?: string[] } }
/**
 * A fresh copy of progress.ts over a fake storage, as one browser tab. `mode`: 'ok', 'full' (setItem throws)
 * or 'lossy' (keeps an older text). `saved` is the stored progress (text as is, or an object). `tab()` opens
 * a second copy over the same storage, like a second tab.
 */
function boot(saved?: unknown, shared?: Shared): ReturnType<typeof bootOne> {
  return bootOne(saved, shared)
}
function bootOne(saved?: unknown, shared?: Shared) {
  const storage = shared?.storage ?? new Map<string, string>([['academy:font-rubik', '1']])
  if (saved !== undefined) storage.set(KEY, typeof saved === 'string' ? saved : JSON.stringify(saved))
  const state: Shared['state'] = shared?.state ?? { mode: 'ok', renders: 0 }
  let subscribe: ((cb: () => void) => void) | null = null
  const context = vm.createContext({
    File,
    isKnownProgressFile,
    localStorage: {
      getItem: (k: string) => {
        if (state.noRead?.includes(k) || state.noRead?.includes('*')) throw new Error('SecurityError')
        return storage.get(k) ?? null
      },
      setItem: (k: string, v: string) => {
        if (state.mode === 'full') throw new Error('QuotaExceededError')
        if (state.mode === 'lossy' && k === KEY) return // reports success, keeps the old text
        storage.set(k, v)
      },
    },
    useSyncExternalStore: (sub: (cb: () => void) => void, get: () => unknown) => ((subscribe = sub), get()),
  })
  const raw = new vm.Script(`(()=>{${source};${IMPORT};return {${NAMES}}})()`).runInContext(context) as Api
  // Values made inside the sandbox have its own Array and Object; copy them out so deepEqual compares content.
  const out = (v: unknown) => (v === undefined ? v : JSON.parse(JSON.stringify(v)))
  const isThenable = (v: unknown): v is Promise<unknown> => typeof (v as { then?: unknown })?.then === 'function'
  const api = Object.fromEntries(
    Object.entries(raw).map(([k, f]) => [k, (...a: unknown[]) => { const r = f(...a); return isThenable(r) ? Promise.resolve(r).then(out) : out(r) }]),
  ) as Api
  api.useProgress()
  subscribe!(() => state.renders++)
  const disk = () => storage.get(KEY) ?? null
  const file = (x: unknown) => new File([typeof x === 'string' ? x : JSON.stringify(x)], 'backup.json')
  const tab = (): ReturnType<typeof bootOne> => bootOne(undefined, { storage, state })
  return { api, state, disk, file, storage, tab }
}

const course = (extra: object = {}) => ({
  active: { lessonId: 'u01-l02', step: 3 },
  completed: ['u01-l01'],
  choices: { q9: 'b' },
  tries: { q1: ['a', 'b'] },
  submitted: { 'u01-l05': true },
  quiz: { 'u01-l05': { last: 4, best: 5, attempts: 2, total: 6 } },
  writing: { 'u01-l01': 'synthetic writing' },
  criteria: { 'u01-l01': [true, false] },
  notes: { 'u01-l01': 'synthetic note' },
  srs: { q1: { box: 2, due: '2027-01-05', n: 1 } },
  saved: ['q1'],
  summaries: { 'u01-l01': 'synthetic summary' },
  tools: { 'u01-l01-t1': { picked: [1, 2] } },
  touched: '2026-12-20T10:00:00.000Z',
  resetAt: '',
  ...extra,
})
const LOCAL = {
  schemaVersion: 2,
  settings: { textSize: 2, font: 'heebo', spacing: 'relaxed', theme: 'dark', reviewSize: 5, termLinks: false, cards: true, bookLook: true, bookPaper: 'sepia', bookFont: 'times', bookSize: 26, bookLeading: 2.1, bookWidth: 720 },
  lastCourse: 'english-2',
  courses: { 'english-2': course(), logic: course({ completed: ['u02-l01'] }) },
}

/** Everything the learner has, as text: disk, memory sent to sync, settings and last course. */
const snapshot = (d: ReturnType<typeof boot>) =>
  JSON.stringify([d.disk(), d.api.syncPayload(), d.api.currentSettings(), d.api.lastCourseId()])

// ---------- valid backups ----------

test('full backup from this screen: courses and settings come back exactly', async () => {
  const a = boot(LOCAL)
  const b = boot()
  assert.equal(await b.api.importProgress(a.file(JSON.parse(a.disk()!))), null)
  const after = JSON.parse(b.disk()!)
  assert.deepEqual(after.courses, LOCAL.courses)
  assert.deepEqual(after.settings, LOCAL.settings)
})

test('progress file online (no settings): replaces its courses, keeps settings, other courses and last course', async () => {
  const d = boot(LOCAL)
  const plan = (await d.api.readBackup(d.file({ schemaVersion: 2, courses: { logic: { completed: ['x'] } } }))).plan
  assert.equal(plan.settings, null)
  assert.deepEqual(d.api.coursesKept(plan), ['english-2'])
  assert.equal(d.api.applyBackup(plan), null)
  const after = JSON.parse(d.disk()!)
  assert.deepEqual(after.courses['english-2'], LOCAL.courses['english-2'])
  assert.deepEqual(after.courses.logic.completed, ['x'])
  assert.deepEqual(after.courses.logic.notes, {}, 'the restored course is the backup, not a mix')
  assert.deepEqual(after.settings, LOCAL.settings)
  assert.equal(after.lastCourse, 'english-2')
})

test('first version: logic only, its settings over the current ones, the old "book" switch split, dropped fields ignored', async () => {
  const d = boot(LOCAL)
  const v1 = { schemaVersion: 1, completed: ['u01-l01'], notes: { a: 'old note' }, checked: { q1: true }, textSize: 0, book: true }
  assert.equal(await d.api.importProgress(d.file(v1)), null)
  const after = JSON.parse(d.disk()!)
  assert.deepEqual(after.courses['english-2'], LOCAL.courses['english-2'])
  assert.deepEqual(after.courses.logic.completed, ['u01-l01'])
  assert.equal('checked' in after.courses.logic, false)
  assert.equal(after.settings.textSize, 0)
  assert.equal(after.settings.font, 'heebo', 'a setting the old backup did not have stays')
  assert.equal(after.settings.cards, true)
  assert.equal(after.settings.bookLook, true)
  assert.equal('book' in after.settings, false, 'the old switch is read, not stored')
})

test('settings saved before 15.12.2026 ("book", no cards/bookLook) are accepted and split', async () => {
  const d = boot(LOCAL)
  const plan = (await d.api.readBackup(d.file({ schemaVersion: 2, settings: { book: false, textSize: 1 }, courses: {} }))).plan
  assert.equal(plan.settings.cards, false)
  assert.equal(plan.settings.bookLook, false)
  assert.equal(plan.settings.font, 'heebo')
})

test('an empty backup is not damaged: nothing to restore, nothing changes', async () => {
  const d = boot(LOCAL)
  const before = snapshot(d)
  const r = await d.api.readBackup(d.file({ schemaVersion: 2, courses: {} }))
  assert.equal(r.ok, true)
  assert.deepEqual(r.plan.courses, {})
  assert.equal(d.api.applyBackup(r.plan), null)
  assert.equal(snapshot(d), before)
})

test('a course with no progress in the backup does not erase progress on this device', async () => {
  const d = boot(LOCAL)
  const plan = (await d.api.readBackup(d.file({ schemaVersion: 2, courses: { logic: { completed: [], touched: '2026-12-01T00:00:00.000Z' }, 'english-2': { completed: ['n'] } } }))).plan
  assert.deepEqual(Object.keys(plan.courses), ['english-2'])
  assert.deepEqual(d.api.coursesKept(plan), ['logic'])
  d.api.applyBackup(plan)
  assert.deepEqual(JSON.parse(d.disk()!).courses.logic, LOCAL.courses.logic)
})

test('a course this version does not list is restored as is, not dropped', async () => {
  const d = boot(LOCAL)
  assert.equal(await d.api.importProgress(d.file({ schemaVersion: 2, courses: { 'future-course': { completed: ['a'] } } })), null)
  assert.deepEqual(JSON.parse(d.disk()!).courses['future-course'].completed, ['a'])
})

test('the open course is refreshed on screen after a restore', async () => {
  const d = boot(LOCAL)
  d.api.openCourseProgress('logic')
  const renders = d.state.renders
  await d.api.importProgress(d.file({ schemaVersion: 2, courses: { logic: { completed: ['fresh'] } } }))
  assert.ok(d.state.renders > renders)
  assert.deepEqual(d.api.useProgress().completed, ['fresh'])
})

// ---------- damaged or unknown files: nothing changes, anywhere ----------

const rejected: [string, unknown, RegExp][] = [
  ['not JSON', '{"schemaVersion": 2, "courses": ', /לא הצלחנו לקרוא את הקובץ/],
  ['a JSON list', [], /אינו גיבוי/],
  ['first version without completed', { schemaVersion: 1, notes: {} }, /אינו גיבוי/],
  ['a newer version', { schemaVersion: 3, courses: {} }, /גרסה חדשה יותר/],
  ['an unknown field at the top (newer backup)', { schemaVersion: 2, courses: {}, evidence: [] }, /גרסה חדשה יותר/],
  ['an unknown course field (newer backup)', { schemaVersion: 2, courses: { logic: { completed: [], mastery: {} } } }, /בקורס ״logic״/],
  ['courses missing', { schemaVersion: 2, settings: {} }, /פגום/],
  ['courses null', { schemaVersion: 2, courses: null }, /פגום/],
  ['courses a list', { schemaVersion: 2, courses: [] }, /פגום/],
  ['a course that is a list', { schemaVersion: 2, courses: { logic: [] } }, /בקורס ״logic״/],
  ['completed with a number', { schemaVersion: 2, courses: { logic: { completed: ['a', 3] } } }, /בקורס/],
  ['notes with a number', { schemaVersion: 2, courses: { logic: { notes: { a: 1 } } } }, /בקורס/],
  ['review box out of range', { schemaVersion: 2, courses: { logic: { srs: { q: { box: 5, due: '2027-01-01' } } } } }, /בקורס/],
  ['review date that does not exist', { schemaVersion: 2, courses: { logic: { srs: { q: { box: 1, due: '2027-02-30' } } } } }, /בקורס/],
  ['touched in another format', { schemaVersion: 2, courses: { logic: { touched: '2026-12-20' } } }, /בקורס/],
  ['quiz score as text', { schemaVersion: 2, courses: { logic: { quiz: { l: { last: '4', best: 5, attempts: 1, total: 6 } } } } }, /בקורס/],
  ['damage in the second course only', { schemaVersion: 2, courses: { logic: { completed: ['ok'] }, 'english-2': { saved: 'q1' } } }, /בקורס ״english-2״/],
  ['settings a list', { schemaVersion: 2, settings: [], courses: {} }, /בהגדרות התצוגה/],
  ['an unknown setting', { schemaVersion: 2, settings: { fontColor: 'red' }, courses: {} }, /בהגדרות התצוגה/],
  ['a setting value it never had', { schemaVersion: 2, settings: { textSize: 9 }, courses: {} }, /בהגדרות התצוגה/],
  ['book size not a number', { schemaVersion: 2, settings: { bookSize: '24' }, courses: {} }, /בהגדרות התצוגה/],
  ['last course a number', { schemaVersion: 2, lastCourse: 4, courses: {} }, /פגום/],
  ['first version with a damaged list', { schemaVersion: 1, completed: [12] }, /בקורס ״logic״/],
  ['first version with a damaged setting', { schemaVersion: 1, completed: [], theme: 'neon' }, /בהגדרות התצוגה/],
]
for (const [name, input, message] of rejected) {
  test(`rejected before any change: ${name}`, async () => {
    const d = boot(LOCAL)
    d.api.openCourseProgress('logic')
    const before = snapshot(d)
    const renders = d.state.renders
    const error = await d.api.importProgress(d.file(input))
    assert.match(String(error), message)
    assert.match(String(error), /ההתקדמות במכשיר לא השתנתה/)
    assert.equal(snapshot(d), before)
    assert.equal(d.state.renders, renders, 'the screens were not touched')
  })
}

test('the message names the damaged course by its title', async () => {
  const d = boot(LOCAL)
  const r = await d.api.readBackup(d.file({ schemaVersion: 2, courses: { logic: { completed: 'x' } } }), (id: string) => (id === 'logic' ? 'לוגיקה' : id))
  assert.match(r.error, /בקורס ״לוגיקה״/)
})

// ---------- storage that fails ----------

for (const mode of ['full', 'lossy'] as const) {
  test(`storage ${mode === 'full' ? 'full' : 'that keeps an older copy'}: an error, and disk, memory and sync stay as they were`, async () => {
    const d = boot(LOCAL)
    d.api.openCourseProgress('logic')
    const before = snapshot(d)
    const renders = d.state.renders
    d.state.mode = mode
    const error = await d.api.importProgress(d.file({ schemaVersion: 2, courses: { logic: { completed: ['new'] } } }))
    assert.match(String(error), /לא הצלחנו לשמור את השחזור/)
    d.state.mode = 'ok'
    assert.equal(snapshot(d), before)
    assert.deepEqual(d.api.syncPayload().courses.logic.completed, ['u02-l01'], 'sync would send the saved progress')
    assert.equal(d.state.renders, renders)
    assert.deepEqual(d.api.useProgress().completed, ['u02-l01'])
  })
}

test('storage full, then space again: the same restore succeeds', async () => {
  const d = boot(LOCAL)
  const plan = (await d.api.readBackup(d.file({ schemaVersion: 2, courses: { logic: { completed: ['new'] } } }))).plan
  d.state.mode = 'full'
  assert.ok(d.api.applyBackup(plan))
  d.state.mode = 'ok'
  assert.equal(d.api.applyBackup(plan), null)
  assert.deepEqual(JSON.parse(d.disk()!).courses.logic.completed, ['new'])
})

test('a progress already unsaved in memory is not written by a failed restore, and the earlier problem stays', async () => {
  const d = boot(LOCAL)
  d.api.openCourseProgress('logic')
  d.state.mode = 'full'
  d.api.setNote('u01-l01', 'typed while storage was full')
  const problem = d.api.getStorageProblem()
  assert.match(String(problem), /השמירה במכשיר נכשלה/)
  const disk = d.disk()
  assert.ok(await d.api.importProgress(d.file({ schemaVersion: 2, courses: { logic: { completed: ['new'] } } })))
  assert.equal(d.disk(), disk)
  assert.equal(d.api.getStorageProblem(), problem)
})

// ---------- the same check as the sync ----------

test('a course the restore accepts is one the sync accepts, and the other way round', async () => {
  const samples = [course(), { completed: [] }, { srs: { q: { box: 4, due: '2028-02-29' } } }, { srs: { q: { box: 4, due: '2027-02-29' } } }, { tools: [] }, { active: { lessonId: 'a', step: -1 } }]
  for (const c of samples) {
    const d = boot()
    const restore = (await d.api.readBackup(d.file({ schemaVersion: 2, courses: { x: c } }))).ok
    assert.equal(restore, isKnownProgressFile({ schemaVersion: 2, courses: { x: c } }), JSON.stringify(c))
  }
})

// ---------- acceptance review fixes (Codex PACKAGE_C1_REVIEW.md) ----------

test('first version, empty or settings only: the studied course stays, the settings still come back', async () => {
  const d = boot(LOCAL)
  assert.equal(await d.api.importProgress(d.file({ schemaVersion: 1, completed: [], textSize: 0 })), null)
  const after = JSON.parse(d.disk()!)
  assert.deepEqual(after.courses.logic, LOCAL.courses.logic)
  assert.equal(after.settings.textSize, 0)
})

test('first version with notes only is progress, and is restored', async () => {
  const d = boot(LOCAL)
  const plan = (await d.api.readBackup(d.file({ schemaVersion: 1, completed: [], notes: { a: 'only a note' } }))).plan
  assert.deepEqual(Object.keys(plan.courses), ['logic'])
})

test('another tab saved before the file was picked: the restore is planned on that save and keeps it', async () => {
  const a = boot(LOCAL)
  const b = a.tab()
  b.api.openCourseProgress('english-2')
  b.api.setNote('u09', 'saved in tab B')
  const plan = (await a.api.readBackup(a.file({ schemaVersion: 2, courses: { logic: { completed: ['L2'] } } }))).plan
  assert.deepEqual(a.api.coursesKept(plan), ['english-2'])
  assert.equal(a.api.progressIn('english-2').notes.u09, 'saved in tab B', 'tab A now shows tab B\'s save')
  assert.equal(a.api.applyBackup(plan), null)
  const after = JSON.parse(a.disk()!)
  assert.equal(after.courses['english-2'].notes.u09, 'saved in tab B')
  assert.deepEqual(after.courses.logic.completed, ['L2'])
  assert.equal(after.lastCourse, 'english-2', 'tab B opened it last; tab A did not write its own older value')
})

for (const [name, change] of [
  ['a course in another tab', (b: ReturnType<typeof boot>) => (b.api.openCourseProgress('english-2'), b.api.setNote('u09', 'B'))],
  ['the settings in another tab', (b: ReturnType<typeof boot>) => b.api.setSetting('textSize', 0)],
  ['the course being restored, in another tab', (b: ReturnType<typeof boot>) => (b.api.openCourseProgress('logic'), b.api.setNote('u09', 'B'))],
] as const) {
  test(`changed during the confirmation (${name}): nothing written, and the next try keeps the change`, async () => {
    const a = boot(LOCAL)
    const b = a.tab()
    const backup = a.file({ schemaVersion: 2, courses: { 'mergers-acquisitions': { completed: ['M1'] } } })
    const plan = (await a.api.readBackup(backup)).plan
    change(b)
    const saved = a.disk()
    assert.match(String(a.api.applyBackup(plan)), /בזמן שאישרת/)
    assert.equal(a.disk(), saved)
    const again = (await a.api.readBackup(a.file({ schemaVersion: 2, courses: { 'mergers-acquisitions': { completed: ['M1'] } } }))).plan
    assert.equal(a.api.applyBackup(again), null)
    assert.equal(JSON.parse(a.disk()!).courses['mergers-acquisitions'].completed[0], 'M1')
    assert.equal(a.disk()!.includes('"B"') || a.disk()!.includes('"textSize":0'), true, 'the other tab\'s change is still there')
  })
}

test('the same tab changed after the preview: nothing written', async () => {
  const d = boot(LOCAL)
  d.api.openCourseProgress('logic')
  const plan = (await d.api.readBackup(d.file({ schemaVersion: 2, courses: { 'english-2': { completed: ['n'] } } }))).plan
  d.api.setNote('u01-l09', 'typed meanwhile')
  assert.match(String(d.api.applyBackup(plan)), /בזמן שאישרת/)
  assert.equal(JSON.parse(d.disk()!).courses.logic.notes['u01-l09'], 'typed meanwhile')
})

test('another tab saved, and this tab has progress it could not save: refused, both kept', async () => {
  const a = boot(LOCAL)
  const b = a.tab()
  a.api.openCourseProgress('logic')
  a.state.mode = 'full'
  a.api.setNote('u01-l09', 'unsaved in A')
  a.state.mode = 'ok'
  b.api.openCourseProgress('english-2')
  b.api.setNote('u09', 'saved in B')
  const disk = a.disk()
  const r = await a.api.readBackup(a.file({ schemaVersion: 2, courses: { logic: { completed: ['x'] } } }))
  assert.equal(r.ok, false)
  assert.match(r.error, /לא נשמרה/)
  assert.equal(a.disk(), disk)
  assert.equal(a.api.progressIn('logic').notes['u01-l09'], 'unsaved in A')
})

test('another tab left text that cannot be read: refused, not taken in', async () => {
  const a = boot(LOCAL)
  a.storage.set(KEY, '{"schemaVersion":2,"courses":{"logic":{"completed":7}}}')
  const r = await a.api.readBackup(a.file({ schemaVersion: 2, courses: {} }))
  assert.equal(r.ok, false)
  assert.deepEqual(a.api.progressIn('logic').completed, LOCAL.courses.logic.completed)
})

/** Logic cleared on this device ("התחלה מחדש"); returns the device and the reset time. */
function afterReset() {
  const d = boot(LOCAL)
  d.api.openCourseProgress('logic')
  d.api.resetProgress()
  return { d, at: JSON.parse(d.disk()!).courses.logic.resetAt as string }
}

for (const [name, backupCourse] of [
  ['older and never reset', { completed: ['L1'], touched: '2020-01-01T00:00:00.000Z' }],
  ['saved on a device whose clock ran ahead', { completed: ['L1'], touched: '2099-01-01T00:00:00.000Z' }],
  ['reset earlier than the reset here', { completed: ['L1'], touched: '2099-01-01T00:00:00.000Z', resetAt: '2020-01-01T00:00:00.000Z' }],
] as const) {
  test(`a known reset is not undone: backup ${name}`, async () => {
    const { d } = afterReset()
    const before = d.disk()
    const r = await d.api.readBackup(d.file({ schemaVersion: 2, courses: { logic: backupCourse, 'english-2': { completed: ['n'] } } }))
    assert.deepEqual(r.plan.skipped, ['logic'])
    assert.deepEqual(Object.keys(r.plan.courses), ['english-2'], 'the rest of the backup is still offered')
    assert.equal(d.api.coursesKept(r.plan).includes('logic'), false, 'listed once, as not restored')
    d.api.applyBackup(r.plan)
    assert.deepEqual(JSON.parse(d.disk()!).courses.logic, JSON.parse(before!).courses.logic)
  })
}

test('a known reset is not undone by a first-version backup', async () => {
  const { d } = afterReset()
  const r = await d.api.readBackup(d.file({ schemaVersion: 1, completed: ['L1'] }))
  assert.deepEqual(r.plan.skipped, ['logic'])
  assert.deepEqual(r.plan.courses, {})
})

test('a backup saved after the same reset (or a later one) is restored', async () => {
  const { d, at } = afterReset()
  for (const resetAt of [at, '2099-01-01T00:00:00.000Z']) {
    const r = await d.api.readBackup(d.file({ schemaVersion: 2, courses: { logic: { completed: ['after'], resetAt } } }))
    assert.deepEqual(r.plan.skipped, [])
    assert.deepEqual(Object.keys(r.plan.courses), ['logic'])
  }
  assert.equal(await d.api.importProgress(d.file({ schemaVersion: 2, courses: { logic: { completed: ['after'], resetAt: at } } })), null)
  assert.deepEqual(JSON.parse(d.disk()!).courses.logic.completed, ['after'])
})

test('progress that cannot be read is copied exactly before anything is saved over it', () => {
  const d = boot('{broken')
  assert.equal(d.storage.get('academy:progress-unreadable'), '{broken')
  assert.match(String(d.api.getStorageProblem()), /שמרנו עותק/)
  d.api.openCourseProgress('logic')
  d.api.setNote('a', 'new')
  assert.equal(JSON.parse(d.disk()!).courses.logic.notes.a, 'new', 'learning goes on and is saved')
  assert.equal(d.storage.get('academy:progress-unreadable'), '{broken')
  assert.equal(d.api.unreadableText(), '{broken')
})

test('JSON of the wrong shape is unreadable too, and an earlier copy is never overwritten', () => {
  const first = boot('{broken')
  const shape = '{"schemaVersion":2,"courses":null}'
  first.storage.set(KEY, shape)
  first.tab()
  assert.equal(first.storage.get('academy:progress-unreadable'), '{broken')
  assert.equal(first.storage.get('academy:progress-unreadable-2'), shape)
})

test('no room for a copy: nothing is saved over the unreadable progress, restore waits, until it is saved to a file', async () => {
  const storage = new Map<string, string>([['academy:font-rubik', '1'], [KEY, '{broken']])
  const state = { mode: 'full' as const, renders: 0 }
  const d = boot(undefined, { storage, state: state as Shared['state'] })
  assert.equal(d.api.progressWritable(), false)
  assert.match(String(d.api.getStorageProblem()), /אין במכשיר מקום/)
  d.state.mode = 'ok' // space again, but still no copy: only the learner's file is a safe copy
  d.api.openCourseProgress('logic')
  d.api.setNote('a', 'new')
  assert.equal(d.disk(), '{broken')
  assert.match(String(await d.api.importProgress(d.file({ schemaVersion: 2, courses: { logic: { completed: ['x'] } } }))), /פגומה/)
  assert.equal(d.disk(), '{broken')
  d.api.releaseUnreadable()
  assert.equal(d.api.progressWritable(), true)
  assert.equal(JSON.parse(d.disk()!).courses.logic.notes.a, 'new', 'what was learned meanwhile is saved now')
})

test('the first version\'s key is never written, so unreadable text there stays', () => {
  const storage = new Map<string, string>([['academy:font-rubik', '1'], ['logic-course:progress', '{old broken']])
  const d = boot(undefined, { storage, state: { mode: 'ok', renders: 0 } })
  d.api.openCourseProgress('logic')
  assert.equal(storage.get('logic-course:progress'), '{old broken')
})

test('regular use is unchanged: reload, learn, sync merge, restore, reload again', async () => {
  const first = boot(LOCAL)
  first.api.openCourseProgress('logic')
  first.api.setNote('n1', 'learned')
  assert.equal(first.api.mergeRemote({ schemaVersion: 2, courses: { 'english-2': { completed: ['remote'], touched: '2099-01-01T00:00:00.000Z' } } }), true)
  const reloaded = first.tab()
  assert.equal(reloaded.api.getStorageProblem(), null)
  assert.equal(reloaded.api.progressIn('logic').notes.n1, 'learned')
  assert.equal(await reloaded.api.importProgress(reloaded.file({ schemaVersion: 2, courses: { 'mergers-acquisitions': { completed: ['M'] } } })), null)
  const again = reloaded.tab()
  assert.deepEqual(again.api.progressIn('mergers-acquisitions').completed, ['M'])
  assert.ok(again.api.progressIn('english-2').completed.includes('remote'))
  assert.equal(again.storage.has('academy:progress-unreadable'), false)
})

// ---------- storage that refuses to be read (regression found by Codex after round 2) ----------

test('saved progress that cannot even be read: the app starts, explains, and writes nothing over it', async () => {
  const storage = new Map<string, string>([['academy:font-rubik', '1'], [KEY, JSON.stringify(LOCAL)]])
  const state: Shared['state'] = { mode: 'ok', renders: 0, noRead: [KEY] }
  const d = boot(undefined, { storage, state })
  const before = [...storage]
  assert.match(String(d.api.getStorageProblem()), /לא הצלחנו לגשת להתקדמות השמורה/)
  assert.equal(d.api.progressInaccessible(), true)
  assert.equal(d.api.progressWritable(), false)
  assert.equal(d.api.unreadableText(), null, 'nothing was read, so there is no text to rescue')
  // Not a new, empty install: learning goes on in memory, and nothing is saved over what is there.
  d.api.openCourseProgress('logic')
  d.api.setNote('a', 'new')
  d.api.setSetting('textSize', 3)
  d.api.resetProgress()
  assert.equal(d.api.mergeRemote({ schemaVersion: 2, courses: { english: { completed: ['remote'] } } }), true)
  assert.match(String(await d.api.importProgress(d.file({ schemaVersion: 2, courses: { logic: { completed: ['x'] } } }))), /לגשת/)
  assert.deepEqual([...storage], before, 'storage is exactly as it was: no progress, no copy, no font flag')
  // Opened again once storage answers: the saved progress is all there, and saving works as before.
  state.noRead = []
  const again = d.tab()
  assert.equal(again.api.getStorageProblem(), null)
  assert.equal(again.api.progressInaccessible(), false)
  assert.deepEqual(again.api.progressIn('logic'), { ...JSON.parse(JSON.stringify(LOCAL)).courses.logic })
  again.api.openCourseProgress('logic')
  again.api.setNote('b', 'later')
  assert.equal(JSON.parse(again.disk()!).courses.logic.notes.b, 'later')
})

test('the whole storage refuses to be read: the module still loads, and nothing is written', () => {
  const storage = new Map<string, string>([[KEY, JSON.stringify(LOCAL)]])
  const state: Shared['state'] = { mode: 'full', renders: 0, noRead: ['*'] }
  const d = boot(undefined, { storage, state })
  assert.equal(d.api.progressInaccessible(), true)
  d.api.openCourseProgress('logic')
  d.api.setNote('a', 'new')
  assert.equal(d.disk(), JSON.stringify(LOCAL))
})

test('the first version\'s key cannot be read: not taken as a new install, nothing written', () => {
  const storage = new Map<string, string>([['academy:font-rubik', '1'], ['logic-course:progress', '{"schemaVersion":1,"completed":["L"]}']])
  const state: Shared['state'] = { mode: 'ok', renders: 0, noRead: ['logic-course:progress'] }
  const d = boot(undefined, { storage, state })
  assert.equal(d.api.progressInaccessible(), true)
  d.api.openCourseProgress('logic')
  assert.equal(storage.has(KEY), false, 'the conversion runs on a later start, when the old key can be read')
  state.noRead = []
  assert.deepEqual(d.tab().api.progressIn('logic').completed, ['L'])
})

test('the copy of unreadable progress cannot be checked: nothing is saved over the unreadable text', () => {
  const storage = new Map<string, string>([['academy:font-rubik', '1'], [KEY, '{broken']])
  const state: Shared['state'] = { mode: 'ok', renders: 0, noRead: ['academy:progress-unreadable'] }
  const d = boot(undefined, { storage, state })
  assert.equal(d.api.progressWritable(), false)
  d.api.openCourseProgress('logic')
  d.api.setNote('a', 'new')
  assert.equal(d.disk(), '{broken')
})

test('spaced review: a right answer in the last box takes the item out, in a file every version can read', () => {
  const day = '2026-01-01'
  const t = boot({ schemaVersion: 2, courses: { logic: course({ srs: { q1: { box: 4, due: day, n: 3 }, q2: { box: 4, due: day, n: 3 }, q3: { box: 3, due: day, n: 2 } } }) } })
  t.api.openCourseProgress('logic')
  t.api.reviewAnswer('q1', true)
  t.api.reviewAnswer('q2', false)
  t.api.reviewAnswer('q3', true)
  const p = t.api.progressIn('logic')
  assert.deepEqual(p.srs.q1, { box: 4, due: '9999-12-31', n: 4 })
  assert.equal(p.srs.q2.box, 0) // wrong: back to the first box
  assert.equal(p.srs.q3.box, 4) // one more review to go
  assert.notEqual(p.srs.q3.due, '9999-12-31')
  assert.deepEqual(t.api.dueQuestionIds(p), [])
  assert.equal(t.api.nextReviewDate(p), p.srs.q2.due)
  assert.equal(t.api.nextReviewDate({ srs: { q1: p.srs.q1 } }), null)
  assert.ok(isKnownProgressFile(JSON.parse(JSON.stringify(t.api.syncPayload()))))
  // An older copy from another device does not bring it back.
  t.api.mergeRemote({ schemaVersion: 2, courses: { logic: course({ srs: { q1: { box: 4, due: day, n: 3 } } }) } })
  assert.equal(t.api.progressIn('logic').srs.q1.due, '9999-12-31')
})

test('exams: a sitting is handed in once, and the sync keeps the copy handed in first', () => {
  const t = boot()
  t.api.openCourseProgress('demo')
  assert.equal(t.api.submitSitting('x', 'a', '2026-12-24T10:20:00.000Z', 90), false, 'not started')
  t.api.startSitting('x', 'a')
  const started = t.api.progressIn('demo').tools['exam:x'].a.start
  t.api.startSitting('x', 'a')
  assert.equal(t.api.progressIn('demo').tools['exam:x'].a.start, started, 'starting again keeps the clock')
  assert.equal(t.api.submitSitting('x', 'a', '2026-12-24T10:20:00.000Z', 90), true)
  assert.equal(t.api.submitSitting('x', 'a', '2026-12-24T10:25:00.000Z', 10), false)

  // The other device still had the exam open, changed later, and also started the second sitting.
  const remote = {
    schemaVersion: 2,
    courses: { demo: { touched: '2099-01-01T00:00:00.000Z', tools: { other: 1, 'exam:x': { a: { start: started, end: '2026-12-24T10:25:00.000Z', score: 10 }, b: { start: '2026-12-25T10:00:00.000Z' } } } } },
  }
  assert.equal(isKnownProgressFile(remote), true, 'the saved structure is the known one')
  t.api.mergeRemote(remote)
  const tools = JSON.parse(JSON.stringify(t.api.progressIn('demo').tools))
  assert.deepEqual(tools['exam:x'].a, { start: started, end: '2026-12-24T10:20:00.000Z', score: 90 })
  assert.deepEqual(tools['exam:x'].b, { start: '2026-12-25T10:00:00.000Z' })
  assert.equal(tools.other, 1)
})

test('an idea practised after an exam starts again tomorrow, once, and the sync keeps it so', () => {
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const srs = { q1: { box: 3, due: day(9), n: 3 }, q2: { box: 2, due: day(0), n: 2 }, q3: { box: 1, due: day(-1), n: 1 }, other: { box: 1, due: day(0), n: 1 } }
  const saved = { schemaVersion: 2, settings: {}, lastCourse: 'logic', courses: { logic: { completed: ['l1'], srs, touched: '2026-12-24T08:00:00.000Z' } } }
  const { api } = boot(saved)
  api.openCourseProgress('logic')
  const before = api.syncPayload()
  api.practiseIdea('m', 'a', 'א', ['q1', 'q2', 'q3', 'q4'], 'q4')
  const p = api.progressIn('logic')
  assert.deepEqual(p.srs.q3, { box: 0, due: day(1), n: 2 }, 'the one due soonest goes back to the first box')
  assert.deepEqual(p.srs.q2, { box: 2, due: day(1), n: 3 }, 'one waiting for today waits for tomorrow, in its box')
  assert.deepEqual(p.srs.q1, srs.q1)
  assert.deepEqual(p.srs.other, srs.other)
  assert.equal(p.srs.q4, undefined)
  assert.deepEqual(p.tools, { 'examPractice:m': { a: ['א'] } })
  // A second call for the same idea changes nothing, and the older copy online does not bring the old dates back.
  api.practiseIdea('m', 'a', 'א', ['q1'], 'q1')
  assert.deepEqual(api.progressIn('logic').srs, p.srs)
  api.mergeRemote(before)
  assert.deepEqual(api.progressIn('logic').srs, p.srs)
  assert.ok(api.syncPayload())
  // An idea with nothing in review yet joins with the question that was practised.
  api.practiseIdea('m', 'b', 'ב', ['z1', 'z2'], 'z2')
  assert.deepEqual(api.progressIn('logic').srs.z2, { box: 0, due: day(1), n: 1 })
})

test('ideas practised after an exam on two devices are all kept, whichever device is newer', () => {
  const at = (touched: string, tools: object) => ({ schemaVersion: 2, courses: { demo: { touched, tools } } })
  const phone = { 'examPractice:m': { a: ['א', 'ב'] }, other: 1 }
  const computer = { 'examPractice:m': { a: ['ב', 'ג'], b: ['ד'] }, other: 2 }
  const [early, late] = ['2026-12-24T08:00:00.000Z', '2026-12-24T09:00:00.000Z']
  for (const [mine, theirs] of [[early, late], [late, early]]) {
    const { api } = boot({ ...at(mine, phone), settings: {}, lastCourse: 'demo' })
    api.mergeRemote(at(theirs, computer))
    const tools = api.progressIn('demo').tools
    assert.deepEqual([...tools['examPractice:m'].a].sort(), ['א', 'ב', 'ג'])
    assert.deepEqual(tools['examPractice:m'].b, ['ד'])
    assert.equal(tools.other, mine === late ? 1 : 2, 'any other tool keeps the newer state')
  }
  // Something unreadable there does not stop the sync.
  const { api } = boot({ ...at(early, { 'examPractice:m': { a: 'x' } }), settings: {}, lastCourse: 'demo' })
  api.mergeRemote(at(late, computer))
  assert.deepEqual(api.progressIn('demo').tools['examPractice:m'].a, ['ב', 'ג'])
})
