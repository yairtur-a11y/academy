// Package ח: the weekly review, for real, through the learner's private log repository (the same repository
// and key that already receive the answer log and the progress, log.ts and sync.ts). Pure: no storage, and the
// network is passed in, so tests drive it with fake responses. The browser side is review-channel.ts.
//
// Out (each installation writes only its own files, so the phone and the computer never conflict):
//   review/inbox/<installation>/memory.json   this installation's learning-memory events (no text), 120 days;
//   review/inbox/<installation>/answers.json  the open answers the learner wrote, with what they ticked, 120 days.
// In:
//   review/outbox/latest.json                 the latest review result: a short report per course, feedback on
//                                             open answers, and 0 to 3 personal packs (pack-core.ts).
// A result is checked field by field before anything is kept; one that fails changes nothing.
import { checkBatch, isId, isTime, merge, type Batch, type MemoryEvent } from '../memory/memory-core.ts'

export const KEEP_DAYS = 120
const DAY = 86_400_000
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const only = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k))

// ---------- the open answers ----------

/** The one question at the end of a lesson: the card shows it, and the weekly run reads the answer against it. */
export const RECALL_PROMPT = 'מה הרעיון המרכזי של השיעור? כתוב משפט או שניים במילים שלך, בלי להציץ.'
export const recallItem = (lessonId: string) => `summary:${lessonId}`

export type OpenAnswer = {
  /** Random and stable: the feedback names it. */
  id: string
  course: string
  /** 'socratic': a step of a sequence (item is "<sequence>:<step>"); 'interlude': a package ד item;
   *  'summary': the lesson summed up from memory (item is "summary:<lesson>");
   *  'exam': a written question of an exam (item is its question id). */
  source: 'socratic' | 'interlude' | 'summary' | 'exam'
  item: string
  lesson: string | null
  at: string
  text: string
  /** The rubric lines the learner ticked, when the card asks for it. */
  ticked: number[] | null
}
export type AnswersFile = { schema: 'academy-answers'; version: 1; device: string; answers: OpenAnswer[] }
export const MAX_ANSWER = 4000

export function checkAnswer(a: unknown): a is OpenAnswer {
  if (!isObj(a) || !only(a, ['id', 'course', 'source', 'item', 'lesson', 'at', 'text', 'ticked'])) return false
  if (!isId(a.id) || !isId(a.course) || !isId(a.item) || !isTime(a.at)) return false
  if (a.source !== 'socratic' && a.source !== 'interlude' && a.source !== 'summary' && a.source !== 'exam') return false
  if (a.lesson !== null && !isId(a.lesson)) return false
  if (!text(a.text, MAX_ANSWER)) return false
  if (a.ticked !== null && !(Array.isArray(a.ticked) && a.ticked.every((i) => Number.isInteger(i) && i >= 0 && i < 10))) return false
  return true
}

/** An installation id as memory.ts makes it: one folder name, nothing that could reach another path. */
export const isDevice = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{3,80}$/.test(v)

/**
 * The answers to send: valid, within KEEP_DAYS before now (and not after it), written after the latest reset
 * of their course ("התחלה מחדש": `resets` holds its time per course, '' for none), oldest first.
 */
export function answersFile(device: string, all: unknown[], now: string, resets: Record<string, string> = {}): AnswersFile {
  const from = Date.parse(now) - KEEP_DAYS * DAY
  const to = Date.parse(now) + DAY
  const answers = all
    .filter(checkAnswer)
    .filter((a) => Date.parse(a.at) >= from && Date.parse(a.at) <= to && (!resets[a.course] || a.at >= resets[a.course]))
  answers.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1))
  return { schema: 'academy-answers', version: 1, device, answers }
}

/**
 * The memory to send: only this installation's own events, within KEEP_DAYS, as a checked batch. With `epochs`
 * (each course's latest reset, '' for none), an event recorded before its course's latest reset is left out, as
 * the digest leaves it out: what came before "התחלה מחדש" is not sent again. A course missing there keeps all.
 */
export function memoryFile(device: string, events: MemoryEvent[], now: string, epochs: Record<string, string> = {}): Batch {
  const from = Date.parse(now) - KEEP_DAYS * DAY
  const own = events.filter((e) => e.device === device && Date.parse(e.at) >= from && (epochs[e.course] === undefined || e.epoch === epochs[e.course]))
  own.sort((a, b) => (a.id < b.id ? -1 : 1))
  const batch: Batch = { schema: 1, events: own }
  checkBatch(batch)
  return batch
}

/**
 * The answers list kept on the device. `damaged` when it is not a list, or when any row in it fails the
 * check: then the rows that pass are still `answers`, but the list is not trusted to say what was written.
 */
export function readAnswerList(raw: string | null): { answers: OpenAnswer[]; damaged: boolean } {
  if (raw === null) return { answers: [], damaged: false }
  try {
    const v = JSON.parse(raw)
    if (!Array.isArray(v)) return { answers: [], damaged: true }
    const answers = v.filter(checkAnswer)
    return { answers, damaged: answers.length !== v.length }
  } catch {
    return { answers: [], damaged: true }
  }
}

/** What the repository holds now, as putFile read it just before writing. `text` is missing when it could not be read. */
export type Remote = { exists: boolean; text?: string }

/**
 * The answers file to write, given what the repository holds now. Answers already there are kept even when this
 * device no longer has them (storage cleared, a damaged list): only an answer from before its course's reset, or
 * past KEEP_DAYS, leaves the file, since only those were deleted on purpose. null, and nothing is written, when
 * the file there could not be read or is not an answers file of this installation.
 */
export function answersBody(
  device: string,
  local: OpenAnswer[],
  remote: Remote,
  now: string,
  resets: Record<string, string> | ((course: string) => string),
): string | null {
  let there: unknown[] = []
  if (remote.exists) {
    if (remote.text === undefined) return null
    try {
      const f = JSON.parse(remote.text)
      if (!isObj(f) || !only(f, ['schema', 'version', 'device', 'answers'])) return null
      if (f.schema !== 'academy-answers' || f.version !== 1 || f.device !== device || !Array.isArray(f.answers)) return null
      // One row this version does not know is enough to leave the file as it is: it is not ours to drop. Only a
      // valid answer leaves on purpose, below (from before its course's reset, or past KEEP_DAYS).
      if (!f.answers.every(checkAnswer)) return null
      there = f.answers
    } catch {
      return null
    }
  }
  const mine = new Set(local.map((a) => a.id))
  const all = [...local, ...(there as OpenAnswer[]).filter((a) => !mine.has(a.id))]
  // The reset of every course in the file, also of a course this device no longer has answers in.
  const of = typeof resets === 'function' ? resets : (c: string) => resets[c] ?? ''
  const byCourse = Object.fromEntries([...new Set(all.map((a) => a.course))].map((c) => [c, of(c)]))
  return JSON.stringify(answersFile(device, all, now, byCourse), null, 1)
}

/**
 * The memory file to write, given what the repository holds now: the events already there stay with this
 * installation's own (the device may have lost part of its memory), under the same rules as memoryFile. null when
 * the file there could not be read, or does not merge.
 */
export function memoryBody(
  device: string,
  events: MemoryEvent[],
  remote: Remote,
  now: string,
  epochs: Record<string, string> | ((course: string) => string),
): string | null {
  let there: MemoryEvent[] = []
  if (remote.exists) {
    if (remote.text === undefined) return null
    try {
      const b = JSON.parse(remote.text)
      checkBatch(b)
      there = (b as Batch).events
    } catch {
      return null
    }
    // The file of this installation holds only its own events: one of another installation means it is not the
    // file we think it is, and it is left as it is.
    if (there.some((e) => e.device !== device)) return null
  }
  try {
    // merge() refuses one id with two contents, so a disagreement leaves the file as it is too.
    const all = merge({ schema: 1, events: there }, { schema: 1, events: events.filter((e) => e.device === device) }).events
    // The reset of every course on either side, also of a course whose events this device no longer has.
    const of = typeof epochs === 'function' ? epochs : (c: string) => epochs[c]
    const byCourse: Record<string, string> = {}
    for (const c of new Set(all.map((e) => e.course))) {
      const r = of(c)
      if (r !== undefined) byCourse[c] = r
    }
    return JSON.stringify(memoryFile(device, all, now, byCourse))
  } catch {
    return null
  }
}

// ---------- the review result ----------

export const RESULT_SCHEMA = 'academy-review-result'
export const MAX_FEEDBACK = 40
export const MAX_PACKS = 3

export type Verdict = 'good' | 'partial' | 'revisit'
/**
 * `prompt` is the question as the learner saw it, so the feedback screen needs no course loaded.
 * `met` comes only with an exam answer: the rubric lines the review found in it. They set the exam's final score.
 * `skills` names the ideas ("**מיומנות** · …") the answer shows are worth strengthening: reinforce-core.ts reads them.
 */
export type Feedback = { answer: string; course: string; item: string; lesson: string | null; prompt: string; verdict: Verdict; text: string; met?: number[]; skills?: string[] }
/**
 * A personal explanation (docs/weekly-review.md, "הסבר אישי"): an idea that went wrong again after its reinforcement
 * lesson, explained from another side. `pattern` is what the mistakes share, `mixup` where it gets confused, `angle`
 * another way to think of it. It describes the learner's mistakes, so it exists only in the private repository and here.
 */
export type Explain = {
  id: string
  course: string
  lesson: string | null
  skill: string
  pattern: string
  mixup: string
  angle: string
  question: { prompt: string; options: { text: string; why: string }[]; right: number }
}
export const MAX_EXPLAIN = 2
export type CourseReport = { course: string; lines: string[] }
export type ReviewResult = {
  schema: typeof RESULT_SCHEMA
  version: 1
  id: string
  created: string
  deep: boolean
  report: CourseReport[]
  feedback: Feedback[]
  /** Personal packs (pack-core.ts); each is checked again with checkPack when it is taken in. */
  packs: unknown[]
  /** Written only when there is one, so a result without it stays readable to an older version of the app. */
  explain?: Explain[]
}

export type ResultCheck = { ok: true; result: ReviewResult } | { ok: false; why: string }

/** What is wrong with an explanation; null when it is whole. The lengths keep it to about three minutes of reading. */
function badExplain(x: unknown): string | null {
  if (!isObj(x) || !only(x, ['id', 'course', 'lesson', 'skill', 'pattern', 'mixup', 'angle', 'question'])) return 'unknown or missing fields'
  if (!isId(x.id) || !x.id.startsWith('explain-') || !isId(x.course) || (x.lesson !== null && !isId(x.lesson))) return 'bad id, course or lesson'
  if (!text(x.skill, 80)) return 'skill'
  if (!text(x.pattern, 700)) return 'pattern: 1 to 700 characters'
  if (!text(x.mixup, 900)) return 'mixup: 1 to 900 characters'
  if (!text(x.angle, 1800)) return 'angle: 1 to 1800 characters'
  const q = x.question
  if (!isObj(q) || !only(q, ['prompt', 'options', 'right']) || !text(q.prompt, 1500)) return 'it needs a question'
  if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) return 'the question has 3 or 4 options'
  if (!q.options.every((o) => isObj(o) && only(o, ['text', 'why']) && text(o.text, 300) && text(o.why, 600))) return 'every option has a text and a why'
  if (new Set(q.options.map((o) => o.text.trim())).size !== q.options.length) return 'two options are the same'
  if (!Number.isInteger(q.right) || (q.right as number) < 0 || (q.right as number) >= q.options.length) return 'right: the number of the right option, from 0'
  return null
}

/** Is this a review result this version knows, with nothing more in it? */
export function checkResult(raw: unknown, now: string): ResultCheck {
  const no = (why: string): ResultCheck => ({ ok: false, why })
  if (!isObj(raw) || raw.schema !== RESULT_SCHEMA) return no('not a review result')
  if (raw.version !== 1) return no('unsupported version')
  if (!only(raw, ['schema', 'version', 'id', 'created', 'deep', 'report', 'feedback', 'packs', 'explain'])) return no('unknown field')
  if (!isId(raw.id) || !isTime(raw.created) || typeof raw.deep !== 'boolean') return no('bad id, date or deep')
  if (Date.parse(raw.created) > Date.parse(now) + DAY) return no('created in the future')
  if (!Array.isArray(raw.report) || raw.report.length > 10) return no('bad report')
  const courses = new Set<string>()
  for (const r of raw.report) {
    if (!isObj(r) || !only(r, ['course', 'lines']) || !isId(r.course) || courses.has(r.course)) return no('bad report course')
    courses.add(r.course)
    if (!Array.isArray(r.lines) || r.lines.length < 1 || r.lines.length > 4 || !r.lines.every((l) => text(l, 400))) return no('a report has 1 to 4 lines')
  }
  if (!Array.isArray(raw.feedback) || raw.feedback.length > MAX_FEEDBACK) return no('bad feedback list')
  const answers = new Set<string>()
  for (const f of raw.feedback) {
    if (!isObj(f) || !only(f, ['answer', 'course', 'item', 'lesson', 'prompt', 'verdict', 'text', 'met', 'skills'])) return no('bad feedback')
    if (f.met !== undefined && !(Array.isArray(f.met) && f.met.every((i) => Number.isInteger(i) && i >= 0 && i < 10))) return no('bad feedback met')
    if (f.skills !== undefined && !(Array.isArray(f.skills) && f.skills.length <= 5 && f.skills.every((s) => text(s, 80)))) return no('bad feedback skills')
    if (f.lesson !== null && !isId(f.lesson)) return no('bad feedback lesson')
    if (!text(f.prompt, 1500)) return no('feedback prompt')
    if (!isId(f.answer) || !isId(f.course) || !isId(f.item) || answers.has(f.answer)) return no('bad feedback ids')
    answers.add(f.answer)
    if (f.verdict !== 'good' && f.verdict !== 'partial' && f.verdict !== 'revisit') return no('bad verdict')
    if (!text(f.text, 2000)) return no('feedback text')
  }
  if (!Array.isArray(raw.packs) || raw.packs.length > MAX_PACKS || !raw.packs.every(isObj)) return no('bad packs')
  if (raw.explain !== undefined) {
    if (!Array.isArray(raw.explain) || raw.explain.length < 1 || raw.explain.length > MAX_EXPLAIN) return no(`1 to ${MAX_EXPLAIN} explanations`)
    if (new Set(raw.explain.map((x) => isObj(x) && x.id)).size !== raw.explain.length) return no('the same explanation twice')
    for (const x of raw.explain) {
      const why = badExplain(x)
      if (why) return no(`explanation: ${why}`)
    }
  }
  return { ok: true, result: raw as unknown as ReviewResult }
}

/**
 * The last results together (review/outbox/recent.json), so two weeks in which the app was not opened lose nothing.
 * latest.json is still written for a version of the app that does not know this file.
 */
export const RECENT_SCHEMA = 'academy-review-results'
export const MAX_RECENT = 50
export type RecentResults = { schema: typeof RECENT_SCHEMA; version: 1; results: ReviewResult[] }
const byCreated = (a: ReviewResult, b: ReviewResult) => (a.created < b.created ? -1 : a.created > b.created ? 1 : 0)

export function recentFile(results: ReviewResult[]): RecentResults {
  return { schema: RECENT_SCHEMA, version: 1, results: [...results].sort(byCreated).slice(-MAX_RECENT) }
}

/** The good results in the file, oldest first, and how many were left out; null when it is not such a file. */
export function readRecent(raw: unknown, now: string): { results: ReviewResult[]; bad: number } | null {
  if (!isObj(raw) || raw.schema !== RECENT_SCHEMA || raw.version !== 1 || !Array.isArray(raw.results)) return null
  const results = raw.results.flatMap((r) => {
    const c = checkResult(r, now)
    return c.ok ? [c.result] : []
  })
  return { results: results.sort(byCreated), bad: raw.results.length - results.length }
}

// ---------- what the device keeps of the results ----------

/** `mine`: what the learner wrote, kept beside the feedback, since the answer itself may be on another device. */
export type FeedbackEntry = Feedback & { result: string; received: string; read: boolean; mine?: string }
/** `picked`: the first answer to its question. It stays on this device and is no part of the progress. */
export type ExplainEntry = Explain & { result: string; received: string; read: boolean; picked?: number }
export type ReviewInbox = {
  /** Result ids already taken in: the same file again changes nothing. */
  results: string[]
  latest: { id: string; created: string; deep: boolean; report: CourseReport[]; read: boolean } | null
  feedback: Record<string, FeedbackEntry>
  explain: Record<string, ExplainEntry>
}
/** Explanations kept on a device, the newest. */
const KEEP_EXPLAIN = 30
export const emptyInbox = (): ReviewInbox => ({ results: [], latest: null, feedback: {}, explain: {} })

export function readInbox(raw: string | null): ReviewInbox {
  try {
    const v = JSON.parse(raw ?? '')
    if (isObj(v) && Array.isArray(v.results) && isObj(v.feedback) && (v.latest === null || isObj(v.latest)))
      // An inbox kept before there were explanations has none.
      return { ...v, explain: isObj(v.explain) ? v.explain : {} } as unknown as ReviewInbox
  } catch {
    /* damaged: start empty, learning goes on */
  }
  return emptyInbox()
}

/** A daily check brings feedback on answers only, so the last report stays on the screen. */
export const isDaily = (id: string) => id.startsWith('daily-')

/** Takes a checked result in. A result already taken in, or an older one, changes nothing, not even the list. */
export function takeIn(inbox: ReviewInbox, r: ReviewResult, now: string): { inbox: ReviewInbox; fresh: boolean } {
  if (inbox.results.includes(r.id)) return { inbox, fresh: false }
  if (inbox.latest && r.created < inbox.latest.created) return { inbox, fresh: false }
  const feedback = { ...inbox.feedback }
  for (const f of r.feedback) {
    const mine = inbox.feedback[f.answer]?.mine
    feedback[f.answer] = { ...f, result: r.id, received: now, read: false, ...(mine ? { mine } : {}) }
  }
  const explain = { ...inbox.explain }
  for (const x of r.explain ?? []) explain[x.id] = { ...x, result: r.id, received: now, read: false }
  return {
    inbox: {
      results: [...inbox.results, r.id].slice(-200),
      latest: isDaily(r.id) ? inbox.latest : { id: r.id, created: r.created, deep: r.deep, report: r.report, read: false },
      feedback,
      explain: Object.fromEntries(Object.entries(explain).sort(([, a], [, b]) => (a.received < b.received ? 1 : -1)).slice(0, KEEP_EXPLAIN)),
    },
    fresh: true,
  }
}

/** The answers whose feedback is here while what the learner wrote is not. */
export const withoutMine = (i: ReviewInbox) => Object.values(i.feedback).filter((f) => !f.mine).map((f) => f.answer)

/** Puts what the learner wrote beside its feedback. The same inbox when nothing was missing or found. */
export function keepMine(i: ReviewInbox, answers: OpenAnswer[]): ReviewInbox {
  const found = answers.filter((a) => i.feedback[a.id] && !i.feedback[a.id].mine)
  if (!found.length) return i
  return { ...i, feedback: { ...i.feedback, ...Object.fromEntries(found.map((a) => [a.id, { ...i.feedback[a.id], mine: a.text }])) } }
}

/** Is an answer written in the last `within` milliseconds still without feedback? An exam's answers wait for the exam's own check. */
export const awaitingFeedback = (answers: OpenAnswer[], i: ReviewInbox, now: number, within: number) =>
  answers.some((a) => a.source !== 'exam' && now - Date.parse(a.at) < within && !i.feedback[a.id])

export const unread = (i: ReviewInbox) => (i.latest && !i.latest.read ? 1 : 0) + [...Object.values(i.feedback), ...Object.values(i.explain)].filter((f) => !f.read).length

/** The explanations, newest first. They stand above the feedback in the list. */
export const explainList = (i: ReviewInbox) => Object.values(i.explain).sort((a, b) => (a.received !== b.received ? (a.received < b.received ? 1 : -1) : a.id < b.id ? -1 : 1))

/** The order of the feedback list. */
export const newestFirst = (a: FeedbackEntry, b: FeedbackEntry) =>
  a.received !== b.received ? (a.received < b.received ? 1 : -1) : a.answer < b.answer ? -1 : 1

/**
 * What to read after `open` (an answer id, an explanation's id, or 'report'): the next unread one down the list, and after the last
 * one, the first unread above it. Null when nothing else is unread.
 */
export function nextUnread(i: ReviewInbox, open: string): string | null {
  const list = [...explainList(i).map((x) => ({ id: x.id, read: x.read })), ...Object.values(i.feedback).sort(newestFirst).map((f) => ({ id: f.answer, read: f.read }))]
  if (i.latest) list.unshift({ id: 'report', read: i.latest.read })
  const at = list.findIndex((x) => x.id === open)
  return [...list.slice(at + 1), ...list.slice(0, Math.max(at, 0))].find((x) => !x.read)?.id ?? null
}

/** One feedback, an explanation, or the report ('report'), was opened. */
export function markOne(i: ReviewInbox, id: string): ReviewInbox {
  if (id === 'report') return i.latest && !i.latest.read ? { ...i, latest: { ...i.latest, read: true } } : i
  const x = i.explain[id]
  if (x) return x.read ? i : { ...i, explain: { ...i.explain, [id]: { ...x, read: true } } }
  const f = i.feedback[id]
  return f && !f.read ? { ...i, feedback: { ...i.feedback, [id]: { ...f, read: true } } } : i
}

/** The first answer to an explanation's question; a later one changes nothing. */
export function pickExplain(i: ReviewInbox, id: string, picked: number): ReviewInbox {
  const x = i.explain[id]
  return x && x.picked === undefined && x.question.options[picked] ? { ...i, explain: { ...i.explain, [id]: { ...x, picked } } } : i
}

// ---------- the repository files (GitHub contents API) ----------

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>
export type Repo = { fetch: Fetch; base: string; key: string }
/**
 * 'stopped': `allowed` said no before a request (sending was turned off, or a reset came) and nothing more went out.
 * 'damaged': the file there could not be read reliably, or this device's own list is damaged, and it was left as it is.
 */
export type PutResult = 'sent' | 'same' | 'denied' | 'offline' | 'stopped' | 'damaged'

const headers = (key: string) => ({ Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' })
export function toBase64(s: string) {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
export function fromBase64(b64: string) {
  const bin = atob(b64.replace(/\s/g, ''))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

async function current(r: Repo, path: string): Promise<{ sha?: string; text?: string } | 'denied' | 'offline'> {
  const res = await r.fetch(`${r.base}/${path}`, { headers: headers(r.key), cache: 'no-store' })
  if (res.status === 404) return {}
  if (res.status === 401 || res.status === 403) return 'denied'
  if (!res.ok) return 'offline'
  const f = (await res.json()) as { sha?: unknown; content?: unknown }
  if (typeof f?.sha !== 'string') return 'offline'
  let body: string | undefined
  if (typeof f.content === 'string' && f.content) body = fromBase64(f.content)
  else {
    const raw = await r.fetch(`${r.base}/${path}`, { headers: { ...headers(r.key), Accept: 'application/vnd.github.raw' }, cache: 'no-store' })
    if (raw.ok) body = await raw.text()
  }
  return { sha: f.sha, text: body }
}

/**
 * Writes one file of this installation. Nothing is written when the file already holds exactly this.
 * `allowed` is asked again before every request, so turning sending off stops what has not gone out yet (a request
 * already on its way cannot be called back).
 * `body` may be a function of what the file holds now: it is asked again after a conflict (another write came
 * between the read and the write), so nothing read before is written over; null leaves the file as it is.
 */
export async function putFile(
  r: Repo,
  path: string,
  body: string | ((remote: Remote) => string | null),
  message: string,
  allowed: () => boolean = () => true,
): Promise<PutResult> {
  try {
    for (let round = 0; round < 2; round++) {
      if (!allowed()) return 'stopped'
      const now = await current(r, path)
      if (now === 'denied' || now === 'offline') return now
      const next = typeof body === 'function' ? body({ exists: !!now.sha, text: now.text }) : body
      if (next === null) return 'damaged'
      if (now.text === next) return 'same'
      if (!allowed()) return 'stopped'
      const res = await r.fetch(`${r.base}/${path}`, {
        method: 'PUT',
        headers: headers(r.key),
        body: JSON.stringify({ message, content: toBase64(next), ...(now.sha ? { sha: now.sha } : {}) }),
      })
      if (res.ok) return 'sent'
      if (res.status === 401 || res.status === 403) return 'denied'
      if (res.status !== 409 && res.status !== 422) return 'offline'
    }
    return 'offline'
  } catch {
    return 'offline'
  }
}

/** Reads one file as text; null when it does not exist. Throws Error('denied' | 'offline'). */
export async function readFile(r: Repo, path: string): Promise<string | null> {
  const now = await current(r, path).catch(() => 'offline' as const)
  if (now === 'denied' || now === 'offline') throw new Error(now)
  if (!now.sha) return null
  if (now.text === undefined) throw new Error('offline')
  return now.text
}

/**
 * The open answers of the learner's other installations, only read: feedback on what was written on the phone is
 * also read on the computer. A file that is not a list of answers is passed over. Throws Error('denied' | 'offline').
 */
export async function readOtherAnswers(r: Repo, device: string): Promise<OpenAnswer[]> {
  const res = await r.fetch(`${r.base}/review/inbox`, { headers: headers(r.key), cache: 'no-store' })
  if (res.status === 404) return []
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'denied' : 'offline')
  const list = (await res.json()) as { name?: unknown; type?: unknown }[]
  const others = (Array.isArray(list) ? list : []).flatMap((d) => (d?.type === 'dir' && isDevice(d.name) && d.name !== device ? [d.name] : []))
  const files = await Promise.all(others.map((d) => readFile(r, `review/inbox/${d}/answers.json`)))
  return files.flatMap((raw) => {
    try {
      const f = JSON.parse(raw ?? 'null')
      return isObj(f) && Array.isArray(f.answers) ? f.answers.filter(checkAnswer) : []
    } catch {
      return []
    }
  })
}
