// Package ח: the weekly review run, on a local copy of the learner's private log repository. It reads files there
// and writes files there; it never touches the network (the session pulls before and pushes after, see
// docs/weekly-review.md). Run `npm run content` first, so the built courses are current.
//
//   node scripts/weekly-run.mjs prepare <repo> <YYYY-MM-DD>
//       the week ending on the last Saturday before that day: digest, signals, who was idle and where they stopped,
//       and the open answers still without feedback, each with its question, model answer and rubric.
//       Writes review/digests/digest-<saturday>.json and review/runs/<saturday>/.
//       stuck.json there lists the ideas that went wrong again after their reinforcement lesson: only they may get a
//       personal explanation ("explain" in the draft, up to two a week).
//   (the session writes review/runs/<saturday>/result.draft.json)
//   node scripts/weekly-run.mjs finish <repo> <YYYY-MM-DD>
//       checks the draft, stamps its packs (scripts/pack.mjs), and writes review/outbox/recent.json (the last eight
//       results), which the app takes in, and latest.json for an older version of the app. Records which answers got feedback, so they are not sent for feedback again.
//   node scripts/weekly-run.mjs exam <repo> <YYYY-MM-DD>
//       after an exam, on any day (docs/weekly-review.md, section 7): what was right in each exam handed in and not
//       checked yet, and its written answers, in review/runs/exam-<day>/. It does not touch the week's review.
//   node scripts/weekly-run.mjs finish-exam <repo> <YYYY-MM-DD>
//       as finish, for that run. Its result has an id of its own, because the app takes in each id only once.
//   node scripts/weekly-run.mjs daily <repo> <YYYY-MM-DD>
//       the open answers still without feedback, on any day, in review/runs/daily-<day>/ (section 4). Written answers
//       of an exam wait for the exam's own check. With nothing waiting it writes nothing and says so.
//   node scripts/weekly-run.mjs finish-daily <repo> <YYYY-MM-DD>
//       as finish, for that run: feedback only, on every answer of the run. The week's report in the app stays.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { DIGEST_FIELDS, buildDigest } from '../src/review-digest.ts'
import { reviewDraft, weeklyReview } from '../src/review-signals.ts'
import { checkBatch, merge } from '../src/memory-core.ts'
import { dayOf } from '../src/interlude-core.ts'
import { checkAnswer, checkResult, isDevice, MAX_FEEDBACK, recentFile, RECALL_PROMPT, recallItem } from '../src/review-channel-core.ts'
import { gradeExam, SITTING_LABEL } from '../src/exam-core.ts'
import { stuckIdeas } from '../src/reinforce-core.ts'
import { decode, expected, tableOutcomes } from '../src/table-marks.ts'
import { readSkills } from './coverage.mjs'
import { courseNames } from './course-names.mjs'

const fail = (m) => {
  console.error(m)
  process.exit(1)
}
const DAY = 86_400_000
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 1) + '\n')
const appRoot = new URL('..', import.meta.url)
/** As in weekly-review.mjs: a digest holds only the fields it may hold, so no text can slip in. */
function checkDigest(d) {
  const only = (o, keys, where) => {
    for (const k of Object.keys(o)) if (!keys.includes(k)) fail(`digest ${where}: unexpected field ${k}`)
  }
  only(d, DIGEST_FIELDS.root, 'root')
  for (const [id, c] of Object.entries(d.courses)) {
    only(c, DIGEST_FIELDS.course, id)
    for (const a of c.attempts) only(a, DIGEST_FIELDS.attempt, `${id} attempt`)
  }
}
const NAMES = courseNames()

/** A calendar day (dayOf number) as YYYY-MM-DD. */
const dateOf = (day) => new Date(day * DAY).toISOString().slice(0, 10)
/** The day of a YYYY-MM-DD in Jerusalem. */
const dayOfDate = (d) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) fail(`not a date: ${d}`)
  return dayOf(new Date(`${d}T10:00:00.000Z`).toISOString())
}
/** The last Saturday strictly before the day: a run on Sunday reviews the week that ended the day before. */
const weekEnding = (today) => today - (((new Date(today * DAY).getUTCDay() - 6 + 7) % 7) || 7)

const courseCache = new Map()
function course(id) {
  if (!courseCache.has(id)) {
    const p = new URL(`src/content/courses/${id}.json`, appRoot)
    courseCache.set(id, existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null)
  }
  return courseCache.get(id)
}
const lessonOf = (c, id) => c?.lessons.find((l) => l.id === id) ?? null

/** Every file of one kind in review/inbox/<installation>/, checked; a damaged file is left out and noted. */
function inbox(repo, name, check) {
  const dir = join(repo, 'review', 'inbox')
  const out = []
  const problems = []
  if (!existsSync(dir)) return { out, problems }
  for (const device of readdirSync(dir).sort()) {
    const p = join(dir, device, name)
    if (!existsSync(p)) continue
    if (!isDevice(device)) {
      problems.push(`${device}: not an installation folder`)
      continue
    }
    try {
      out.push(check(readJson(p), device))
    } catch (e) {
      problems.push(`${device}/${name}: ${e.message}`)
    }
  }
  return { out, problems }
}

/**
 * The answer log as sent at the end of lessons (logs/academy-log-<time>.json). Each file holds the
 * answers not sent before it (files from before 22.12.2026 hold the whole log), and does not say which device sent
 * it, so every file of the last 130 days is read and the entries are joined without repeats. Only the time and the course are used here: when the learner was active.
 * Entries from before a course's latest reset are left out. A file that cannot be read is noted in `problems`.
 */
function answerLog(repo, to, resets, problems) {
  const dir = join(repo, 'logs')
  if (!existsSync(dir)) return []
  const from = dateOf(to - 130)
  const files = readdirSync(dir).filter((f) => /^academy-log-.*\.json$/.test(f) && f.slice(12, 22) >= from).sort()
  const seen = new Set()
  const out = []
  for (const f of files) {
    let v
    try {
      v = readJson(join(dir, f))
    } catch (e) {
      problems.push(`logs/${f}: ${e.message}`)
      continue
    }
    for (const e of Array.isArray(v?.entries) ? v.entries : []) {
      if (!e || typeof e.t !== 'string' || typeof e.course !== 'string' || Number.isNaN(Date.parse(e.t))) continue
      if (resets[e.course] && e.t < resets[e.course]) continue
      const k = `${e.t}|${e.course}|${e.q}|${e.kind}`
      if (seen.has(k)) continue
      seen.add(k)
      out.push(e)
    }
  }
  return out
}

/** Where the learner stopped in a course, and (after a long break) what to go over first. */
function whereStopped(id, progress) {
  const c = course(id)
  const p = progress?.courses?.[id]
  if (!c || !p) return { stopped: null, recent: [] }
  const done = new Set(p.completed ?? [])
  const ordered = [...c.lessons].sort((a, b) => a.number - b.number)
  const active = p.active?.lessonId ? lessonOf(c, p.active.lessonId) : null
  const next = active ?? ordered.find((l) => !done.has(l.id)) ?? null
  const recent = ordered.filter((l) => done.has(l.id)).slice(-2).map((l) => ({ number: l.number, title: l.title }))
  return { stopped: next ? { lesson: next.id, number: next.number, title: next.title, inProgress: !!active } : null, recent }
}

function activityStatus(repo, events, to, progress, resets, problems, partial) {
  const days = new Map() // course -> Set of days
  const add = (courseId, at) => {
    if (!courseId) return
    const d = dayOf(at)
    if (!days.has(courseId)) days.set(courseId, new Set())
    days.get(courseId).add(d)
  }
  // The same rule as the digest (review-digest.ts): an event from before its course's latest reset, or of an
  // erased attempt, is not activity of the course as it is now.
  const erased = new Set(events.filter((e) => e.kind === 'erase').map((e) => e.attempt))
  for (const e of events) {
    if (e.kind === 'erase' || erased.has(e.attempt)) continue
    if (resets[e.course] !== undefined && e.epoch !== resets[e.course]) continue
    add(e.course, e.at)
  }
  const before = problems.length
  for (const e of answerLog(repo, to, resets, problems)) add(e.course, e.t)
  // Part of what shows activity could not be read: a quiet week here may be a gap in the data, not a rest.
  const unsure = partial || problems.length > before
  const from = to - 6
  const out = {}
  for (const id of [...days.keys()].sort()) {
    const ds = [...days.get(id)].filter((d) => d <= to)
    if (!ds.length) continue
    const last = Math.max(...ds)
    const inWeek = ds.filter((d) => d >= from).length
    const idle = to - last
    if (idle > 120) continue
    const state = inWeek ? 'active' : idle >= 14 ? 'idle-long' : 'idle-week'
    const { stopped, recent } = whereStopped(id, progress)
    let line = null
    if (state !== 'active' && unsure) {
      // No line about a break: the review says the data was partial instead.
      out[id] = { name: NAMES[id] ?? id, state, unsure: true, activeDays: inWeek, lastActive: dateOf(last), daysIdle: idle, stopped, recent, line }
      continue
    }
    if (state === 'idle-week')
      line = stopped
        ? `השבוע לא למדת בקורס הזה. עצרת בשיעור ${stopped.number}, "${stopped.title}", ואפשר להמשיך בדיוק משם.`
        : 'השבוע לא למדת בקורס הזה. אפשר להמשיך מהמקום שבו עצרת.'
    if (state === 'idle-long') {
      const back = recent.length === 2 ? `שיעורים ${recent[0].number} ו-${recent[1].number}` : recent.length === 1 ? `שיעור ${recent[0].number}` : null
      line =
        `עברו ${idle} ימים מאז הפעם האחרונה שלמדת בקורס הזה.` +
        (back ? ` כדאי לפתוח בחזרה קצרה על ${back}, ורק אחר כך להמשיך` : ' כדאי לפתוח בחזרה קצרה, ורק אחר כך להמשיך') +
        (stopped ? ` לשיעור ${stopped.number}.` : '.')
    }
    out[id] = { name: NAMES[id] ?? id, state, activeDays: inWeek, lastActive: dateOf(last), daysIdle: idle, stopped, recent, line }
  }
  return out
}

/** The text of course blocks, one paragraph or list item after another. */
const plain = (blocks) =>
  blocks
    .map((b) => (b.blocks ? plain(b.blocks) : b.items ? b.items.map((x, i) => (b.t === 'ol' ? `${i + 1}. ${x}` : `- ${x}`)).join('\n') : b.rows ? [b.head, ...b.rows].map((r) => r.join(' | ')).join('\n') : (b.text ?? '')))
    .filter(Boolean)
    .join('\n\n')

/** The question an answer was written to, with its model answer and rubric, from the built course. */
function contextOf(a) {
  const context = questionOf(a)
  return context.found ? { ...context, skills: ideasFor(course(a.course), a, context.lesson) } : context
}

/** The ideas feedback may name (`skills`): those of the answer's unit, or of the lessons an exam covers. */
function ideasFor(c, a, lesson) {
  const exam = a.source === 'exam' ? (c.exams ?? []).find((e) => e.sittings.some((s) => s.parts.some((p) => p.questions.some((q) => q.id === a.item)))) : null
  const unit = lesson ? lessonOf(c, lesson)?.unitId : null
  const from = c.lessons.filter((l) => (exam ? l.number >= exam.from && l.number <= exam.to : l.unitId === unit))
  return [...new Set(from.flatMap((l) => l.questions.map((q) => q.skill)).filter(Boolean))]
}

function questionOf(a) {
  const c = course(a.course)
  if (!c) return { found: false }
  if (a.source === 'socratic') {
    const i = a.item.lastIndexOf(':')
    const seq = (c.socratic ?? []).find((s) => s.id === a.item.slice(0, i))
    const step = seq?.steps.find((s) => s.id === a.item.slice(i + 1))
    if (!seq || !step || step.kind !== 'open') return { found: false }
    const l = lessonOf(c, seq.lesson)
    return {
      found: true,
      lesson: seq.lesson,
      lessonTitle: l ? `שיעור ${l.number} - ${l.title}` : null,
      intro: seq.intro,
      prompt: [step.change, step.prompt].filter(Boolean).join('\n\n'),
      model: step.model,
      rubric: step.rubric,
      alternatives: step.alternatives ?? [],
      escalate: step.escalate ?? null,
    }
  }
  if (a.source === 'summary') {
    const l = a.lesson ? lessonOf(c, a.lesson) : null
    if (!l || a.item !== recallItem(l.id)) return { found: false }
    const points = l.summary.length ? l.summary : [...new Set(l.questions.map((q) => q.principle).filter(Boolean))]
    if (!points.length) return { found: false }
    return {
      found: true,
      lesson: l.id,
      lessonTitle: `שיעור ${l.number} - ${l.title}`,
      intro: 'סיכום מהזיכרון, לפני שהלומד ראה את עיקרי השיעור.',
      prompt: `${RECALL_PROMPT}\n\nשיעור ${l.number} - ${l.title}`,
      model: points.map((x) => `- ${x}`).join('\n'),
      rubric: [],
      alternatives: [],
      escalate: null,
    }
  }
  if (a.source === 'exam') {
    for (const e of c.exams ?? [])
      for (const s of e.sittings)
        for (const part of s.parts) {
          const q = part.questions.find((x) => x.id === a.item && x.type === 'writing')
          if (!q) continue
          return {
            found: true,
            lesson: null,
            lessonTitle: `${e.title}, מועד ${s.id === 'a' ? 'א׳' : 'ב׳'}`,
            intro: plain(part.intro),
            prompt: plain(q.prompt),
            model: plain(q.solution),
            rubric: q.criteria,
            alternatives: [],
            escalate: null,
          }
        }
    return { found: false }
  }
  const it = (c.interludePlans ?? (c.interludes ? [c.interludes] : [])).flatMap((p) => p.items).find((x) => x.id === a.item)
  if (!it || it.answer?.kind !== 'open') return { found: false }
  const l = a.lesson ? lessonOf(c, a.lesson) : null
  return {
    found: true,
    lesson: a.lesson,
    lessonTitle: l ? `שיעור ${l.number} - ${l.title}` : null,
    intro: it.intro,
    prompt: [it.task, it.prompt].filter(Boolean).join('\n\n'),
    model: it.answer.model,
    rubric: it.answer.rubric,
    alternatives: [],
    escalate: null,
  }
}

/** The open answers still without feedback, each with its question; `ok` narrows them. */
function waiting(repo, answers, ok = () => true) {
  const done = given(repo)
  const seenIds = new Set()
  const pending = []
  for (const a of answers.sort((x, y) => (x.at < y.at ? -1 : 1))) {
    if (done.has(a.id) || seenIds.has(a.id) || !ok(a)) continue
    seenIds.add(a.id)
    pending.push({ ...a, context: contextOf(a) })
  }
  return pending
}
/** The open answers of every installation, up to the end of the day and not from before a reset. */
const openAnswers = (repo, date, resets) => {
  const runEnd = Date.parse(`${date}T23:59:59.999Z`) + DAY
  return inbox(repo, 'answers.json', (f, device) => {
    if (!f || f.schema !== 'academy-answers' || f.version !== 1 || !Array.isArray(f.answers)) throw new Error('not an answers file')
    if (f.device !== device) throw new Error('the file names another installation')
    return f.answers.filter((a) => checkAnswer(a) && Date.parse(a.at) <= runEnd && (!resets[a.course] || a.at >= resets[a.course]))
  })
}
const resetsOf = (progress) => Object.fromEntries(Object.entries(progress?.courses ?? {}).map(([id, c]) => [id, typeof c?.resetAt === 'string' ? c.resetAt : '']))

const givenPath = (repo) => join(repo, 'review', 'feedback-given.json')
const given = (repo) => new Set(existsSync(givenPath(repo)) ? readJson(givenPath(repo)) : [])

/** The ideas that may get a personal explanation this week, each with the mistakes on it (reinforce-core.ts, stuckIdeas). */
function stuckNow(repo, run, to, progress, resets, problems) {
  const runs = join(repo, 'review', 'runs')
  const closed = readdirSync(runs).flatMap((d) => {
    const p = join(runs, d, 'result.json')
    if (d === run || !existsSync(p)) return []
    const r = readJson(p)
    return (r.explain ?? []).map((x) => ({ course: x.course, skill: x.skill, at: r.created }))
  })
  for (const [id, c] of Object.entries(progress?.courses ?? {}))
    for (const [k, records] of Object.entries(c?.tools ?? {}))
      if (k.startsWith('reinforce:')) for (const [skill, r] of Object.entries(records ?? {})) if (r?.off && typeof r.at === 'string') closed.push({ course: id, skill, at: r.at })
  const log = answerLog(repo, to, resets, problems).filter((e) => typeof e.skill === 'string' && typeof e.correct === 'boolean')
  return stuckIdeas(log, closed, dayOf).flatMap((s) => {
    const c = course(s.course)
    const main = c?.reinforce?.flatMap((u) => u.skills).find((x) => x.label === s.skill)?.sections[0]
    if (!main) return [] // the idea left the course, or was renamed
    const questions = new Map([...c.lessons.flatMap((l) => l.questions), ...(c.exams ?? []).flatMap((e) => e.sittings.flatMap((x) => x.parts.flatMap((y) => y.questions)))].map((q) => [q.id, q]))
    return [{ course: s.course, skill: s.skill, lesson: main.lesson, since: s.since, misses: s.misses.map((e) => ({ at: e.t, kind: e.kind, question: e.q, prompt: questions.has(e.q) ? plain(questions.get(e.q).prompt) : null, given: e.answer ?? '', right: e.expected ?? null })) }]
  })
}

function prepare(repo, date) {
  const today = dayOfDate(date)
  const to = weekEnding(today)
  const runDir = join(repo, 'review', 'runs', dateOf(to))
  const digestDir = join(repo, 'review', 'digests')
  mkdirSync(runDir, { recursive: true })
  mkdirSync(digestDir, { recursive: true })

  // 0. The synced progress: where each course stands, and its latest reset ("התחלה מחדש"). Nothing from before a
  // reset is counted: not attempts, not the answer log, not open answers.
  const progressPath = join(repo, 'progress', 'progress.json')
  let progress = null
  const early = []
  try {
    progress = existsSync(progressPath) ? readJson(progressPath) : null
  } catch (e) {
    early.push(`progress/progress.json: ${e.message}`)
  }
  const resets = resetsOf(progress)

  // 1. The memory of every installation, merged. A damaged file is left out, and the week is then partial.
  const mem = inbox(repo, 'memory.json', (b, device) => {
    checkBatch(b)
    if (b.events.some((e) => e.device !== device)) throw new Error('events of another installation')
    return b
  })
  mem.problems.unshift(...early)
  let events = []
  let partial = mem.problems.length > 0
  try {
    events = merge({ schema: 1, events: [] }, ...mem.out).events
  } catch (e) {
    partial = true
    mem.problems.push(`merge: ${e.message}`)
  }

  // 2. The digest of the week and the review (every 4th is the deep one).
  const name = `digest-${dateOf(to)}.json`
  // Every event any earlier digest counted, not only last week's: an old attempt counted once is never again
  // "late" in a later week (a digest of the same week, from an earlier run, is left out).
  const earlier = readdirSync(digestDir).filter((f) => /^digest-.*\.json$/.test(f) && f < name).sort()
  const seen = earlier.length ? [...new Set(earlier.flatMap((f) => readJson(join(digestDir, f)).events))] : undefined
  const digest = buildDigest(events, { to, partial, seen, epochs: resets })
  checkDigest(digest)
  writeJson(join(digestDir, name), digest)
  const all = readdirSync(digestDir).filter((f) => /^digest-.*\.json$/.test(f) && f <= name).sort().map((f) => readJson(join(digestDir, f)))
  const review = weeklyReview(all)
  writeJson(join(runDir, 'review.json'), review)
  writeFileSync(join(runDir, 'review.md'), reviewDraft(review, NAMES) + '\n')

  // 3. The open answers still without feedback (read now, so a damaged file counts as partial data below).
  const ans = openAnswers(repo, date, resets)

  // 4. Who learned, who rested, and where they stopped. Activity read only in part makes no claim of a break.
  const problems = [...mem.problems, ...ans.problems]
  const courses = activityStatus(repo, events, to, progress, resets, problems, partial || ans.problems.length > 0)
  const status = { week: { from: dateOf(to - 6), to: dateOf(to) }, deep: review.deep, partial: partial || problems.length > 0, memory: events.length > 0, problems, courses }
  writeJson(join(runDir, 'status.json'), status)
  const pending = waiting(repo, ans.out.flat())
  writeJson(join(runDir, 'answers.json'), pending)

  const stuck = stuckNow(repo, dateOf(to), to, progress, resets, problems)
  writeJson(join(runDir, 'stuck.json'), stuck)

  const lines = [
    `week ${status.week.from} .. ${status.week.to}${review.deep ? ' (deep review)' : ''}${status.partial ? ' (partial data)' : ''}`,
    `memory events: ${events.length}${status.memory ? '' : ' (memory off: no signals, activity from the answer log only)'}`,
    ...Object.entries(status.courses).map(([id, c]) => `${id}: ${c.state}${c.unsure ? ' (unsure: data missing)' : ''}, ${c.activeDays} days this week, last ${c.lastActive}`),
    `open answers waiting for feedback: ${pending.length}`,
    `ideas that may get a personal explanation: ${stuck.length}`,
    ...problems.map((p) => `problem: ${p}`),
    `next: write ${join(runDir, 'result.draft.json')}, then run finish`,
  ]
  console.log(lines.join('\n'))
}

/** The runs of one kind outside the week, "exam" or "daily": exam-<day>, and exam-<day>-2 for another one on the same day. */
const runsOfKind = (repo, kind) => {
  const runs = join(repo, 'review', 'runs')
  return existsSync(runs) ? readdirSync(runs).filter((d) => d.startsWith(`${kind}-`)) : []
}
const examRuns = (repo) => runsOfKind(repo, 'exam')
const runsOf = (repo, kind, date) => runsOfKind(repo, kind).filter((d) => d === `${kind}-${date}` || d.startsWith(`${kind}-${date}-`)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))
/** The folder for a run of that day: the last one while it is not finished, otherwise the next. */
function openRun(repo, kind, date) {
  const before = runsOf(repo, kind, date)
  const last = before.at(-1)
  const name = !last ? `${kind}-${date}` : existsSync(join(repo, 'review', 'runs', last, 'result.json')) ? `${kind}-${date}-${before.length + 1}` : last
  const dir = join(repo, 'review', 'runs', name)
  mkdirSync(dir, { recursive: true })
  return dir
}

/** What the learner answered in the closed questions of one sitting, and where else each wrong idea went wrong. */
function sittingResult(id, exam, s, state, p, log, skills) {
  const parts = exam.sittings.find((x) => x.id === s).parts
  const answers = p.choices ?? {}
  const outcomes = (q) => (q.type === 'choice' ? [answers[q.id] === q.answerId ? 'right' : answers[q.id] ? 'wrong' : 'empty'] : tableOutcomes(q, answers[q.id]))
  const graded = gradeExam(parts, (q) => (q.type === 'writing' ? null : outcomes(q).map((o) => o === 'right')))
  const byQuestion = new Map((course(id).exams ?? []).flatMap((e) => e.sittings.flatMap((x) => x.parts.flatMap((y) => y.questions))).map((q) => [q.id, q]))
  const ideaOf = (e) => e.skill ?? (byQuestion.get(e.q)?.ideas.length === 1 ? byQuestion.get(e.q).ideas[0] : null)
  const examDay = dayOf(state.end)
  const missed = []
  parts.forEach((part) =>
    part.questions.forEach((q) => {
      if (q.type === 'writing') return
      const cells = q.type === 'choice' ? null : { given: decode(q, answers[q.id]), right: expected(q) }
      const option = (x) => q.options.find((o) => o.id === x)
      outcomes(q).forEach((o, i) => {
        if (o === 'right') return
        const idea = q.ideas[q.ideas.length > 1 ? i : 0] || null
        // A mistake in the same idea counts as another one only from another day, and not in the practice right after an exam.
        const before = idea ? log.filter((e) => e.course === id && e.correct === false && e.kind !== 'exam-practice' && e.kind !== 'reinforce' && e.q !== q.id && dayOf(e.t) !== examDay && ideaOf(e) === idea) : []
        missed.push({
          question: q.id,
          ...(cells ? { blank: i + 1 } : {}),
          part: part.title,
          outcome: o,
          lesson: q.lessons[q.lessons.length > 1 ? i : 0],
          idea,
          skill: skills.find((k) => k.labels?.includes(idea))?.title ?? null,
          prompt: plain(q.prompt),
          given: cells ? cells.given[i] : option(answers[q.id])?.text ?? '',
          right: cells ? cells.right[i] : option(q.answerId).text,
          otherDays: before.map((e) => ({ day: e.t.slice(0, 10), question: e.q, answer: e.answer })),
        })
      })
    }),
  )
  return { key: `${id}/${exam.id}/${s}`, course: id, exam: exam.title, sitting: s, start: state.start, end: state.end, closed: { score: graded.score, of: graded.max }, marks: Object.fromEntries(parts.flatMap((x) => x.questions).filter((q) => q.type !== 'writing').map((q) => [q.id, outcomes(q).map((o) => o === 'right')])), writing: parts.flatMap((x) => x.questions).filter((q) => q.type === 'writing').map((q) => q.id), missed }
}

function resultsText(list) {
  const out = []
  for (const r of list) {
    out.push(`# ${NAMES[r.course] ?? r.course}: ${r.exam}, ${SITTING_LABEL[r.sitting]}`, '', `הוגש: ${r.end}. שאלות סגורות: ${r.closed.score} מתוך ${r.closed.of}. שאלות כתיבה: ${r.writing.length}.`, '')
    if (!r.missed.length) out.push('אין טעויות בשאלות הסגורות.', '')
    for (const m of r.missed) {
      out.push(`## ${m.question}${m.blank ? `, תא ${m.blank}` : ''}: ${m.outcome === 'empty' ? 'נשאר ריק' : 'טעות'}`, '', `- שיעור ${m.lesson}. רעיון: ${m.idea ?? 'אין'}. מיומנות: ${m.skill ?? 'אין'}.`)
      if (m.outcome === 'wrong') out.push(`- ענה: ${m.given}`)
      out.push(`- נכון: ${m.right}`, `- טעויות באותו רעיון בימים אחרים: ${m.otherDays.length ? m.otherDays.map((x) => `${x.day} (${x.question})`).join(', ') : 'אין'}`, '')
    }
  }
  return out.join('\n')
}

/** The score of a checked sitting, as the app will show it. A written question with no answer earns nothing; null while one still waits. */
function finalScore(r, repo, feedback) {
  const exam = course(r.course).exams.find((e) => `${r.course}/${e.id}/${r.sitting}` === r.key)
  const answers = readJson(join(repo, 'progress', 'progress.json')).courses[r.course].choices ?? {}
  const g = gradeExam(exam.sittings.find((s) => s.id === r.sitting).parts, (q) => {
    if (q.type !== 'writing') return r.marks[q.id]
    const met = feedback.find((f) => f.course === r.course && f.item === q.id)?.met
    return met ? q.criteria.map((_, i) => met.includes(i)) : answers[q.id]?.trim() ? null : q.criteria.map(() => false)
  })
  return g.max === 100 ? g.score : null
}

function prepareExam(repo, date) {
  dayOfDate(date)
  const progress = readJson(join(repo, 'progress', 'progress.json'))
  const resets = resetsOf(progress)
  const problems = []
  const log = answerLog(repo, dayOfDate(date), resets, problems)
  // An exam is closed only with a final score. One that still misses an answer or its feedback comes up again.
  const checked = new Set(
    examRuns(repo)
      .filter((d) => existsSync(join(repo, 'review', 'runs', d, 'result.json')))
      .flatMap((d) => readJson(join(repo, 'review', 'runs', d, 'exams.json')).filter((r) => typeof r.final === 'number').map((r) => r.key)),
  )
  const results = []
  for (const [id, p] of Object.entries(progress.courses)) {
    const skillsPath = new URL(`../courses/${id}/skills.md`, appRoot)
    const skills = existsSync(skillsPath) ? readSkills(readFileSync(skillsPath, 'utf8'), id) : []
    for (const e of course(id)?.exams ?? [])
      for (const { id: s } of e.sittings) {
        const state = p.tools?.[`exam:${e.id}`]?.[s]
        if (state?.end && !checked.has(`${id}/${e.id}/${s}`)) results.push(sittingResult(id, e, s, state, p, log, skills))
      }
  }
  if (!results.length) fail('no exam waits for checking. If one was just handed in, open the app once online, and pull again')
  lock(repo, 'exam')

  const ans = openAnswers(repo, date, resets)
  problems.push(...ans.problems)
  const items = new Set(results.flatMap((r) => r.writing.map((q) => `${r.course}/${q}`)))
  const pending = waiting(repo, ans.out.flat(), (a) => a.source === 'exam' && items.has(`${a.course}/${a.item}`))
  const done = given(repo)
  const arrived = new Set(ans.out.flat().filter((a) => a.source === 'exam').map((a) => `${a.course}/${a.item}`))
  for (const r of results)
    for (const q of r.writing)
      if (progress.courses[r.course].choices?.[q]?.trim() && !arrived.has(`${r.course}/${q}`)) problems.push(`${q}: written, but its answer did not arrive in review/inbox`)

  const runDir = openRun(repo, 'exam', date)
  writeJson(join(runDir, 'exams.json'), results)
  writeFileSync(join(runDir, 'exams.md'), resultsText(results))
  writeJson(join(runDir, 'answers.json'), pending)
  console.log(
    [
      ...results.map((r) => `${r.key}: closed ${r.closed.score} of ${r.closed.of}, ${r.missed.filter((m) => m.outcome === 'wrong').length} wrong, ${r.missed.filter((m) => m.outcome === 'empty').length} empty`),
      `written answers waiting for feedback: ${pending.length}${ans.out.flat().some((a) => done.has(a.id) && items.has(`${a.course}/${a.item}`)) ? ' (others already have it)' : ''}`,
      ...problems.map((p) => `problem: ${p}`),
      `next: write ${join(runDir, 'result.draft.json')}, then run finish-exam`,
    ].join('\n'),
  )
}

/**
 * One run at a time in the clone. After the computer was off, the daily and the weekly task may start together, and both
 * would answer the same answers. A run left in the middle holds the others back for two hours at most.
 * The file stays out of Git: only review/ is added.
 */
const lockPath = (repo) => join(repo, '.run-lock.json')
function lock(repo, kind) {
  const p = lockPath(repo)
  const held = existsSync(p) ? readJson(p) : null
  if (held && held.kind !== kind && Date.now() - Date.parse(held.at) < 2 * 3_600_000) fail(`another run is open: ${held.kind}, since ${held.at}. Nothing was written`)
  writeJson(p, { kind, at: new Date().toISOString() })
}

/** The daily check: the open answers without feedback, except an exam's. Nothing is written when none wait. */
function prepareDaily(repo, date) {
  dayOfDate(date)
  const progress = readJson(join(repo, 'progress', 'progress.json'))
  const ans = openAnswers(repo, date, resetsOf(progress))
  const all = waiting(repo, ans.out.flat())
  // An answer whose question is no longer in the course cannot get feedback; it must not start a run every day.
  const pending = all.filter((a) => a.source !== 'exam' && a.context.found).slice(0, MAX_FEEDBACK)
  const exams = all.filter((a) => a.source === 'exam').length
  const notes = [...(exams ? [`written exam answers waiting for the exam check: ${exams}`] : []), ...ans.problems.map((p) => `problem: ${p}`)]
  if (!pending.length) return console.log(['nothing to do: no open answers wait for feedback', ...notes].join('\n'))
  lock(repo, 'daily')
  const runDir = openRun(repo, 'daily', date)
  writeJson(join(runDir, 'answers.json'), pending)
  console.log([`open answers waiting for feedback: ${pending.length}`, ...notes, `next: write ${join(runDir, 'result.draft.json')}, then run finish-daily`].join('\n'))
}

/** Every finished run's result, checked; the app takes in the ones it has not seen. */
function pastResults(repo, now) {
  const runs = join(repo, 'review', 'runs')
  return readdirSync(runs).flatMap((d) => {
    const p = join(runs, d, 'result.json')
    if (!existsSync(p)) return []
    try {
      const c = checkResult(readJson(p), now)
      if (c.ok) return [c.result]
      console.error(`left out of recent.json: ${d}: ${c.why}`)
    } catch (e) {
      console.error(`left out of recent.json: ${d}: ${e.message}`)
    }
    return []
  })
}

/** `kind`: "week", or a run outside the week: "exam" or "daily". */
function finish(repo, date, kind = 'week') {
  const afterExam = kind === 'exam'
  const run = kind === 'week' ? dateOf(weekEnding(dayOfDate(date))) : runsOf(repo, kind, date).at(-1)
  if (!run) fail(`no ${kind} run of ${date}: run ${kind} first`)
  const runDir = join(repo, 'review', 'runs', run)
  const draftPath = join(runDir, 'result.draft.json')
  if (!existsSync(draftPath)) fail(`no ${draftPath}`)
  const draft = readJson(draftPath)
  if (kind === 'daily' && (draft.report?.length || draft.packs?.length)) fail('a daily run holds feedback only: the report and the packs belong to the week')
  if (kind !== 'week' && draft.explain?.length) fail('a personal explanation belongs to the weekly review, so there are never more than two a week')
  const deep = kind !== 'week' ? false : readJson(join(runDir, 'review.json')).deep
  const pending = new Map(readJson(join(runDir, 'answers.json')).map((a) => [a.id, a]))
  for (const k of Object.keys(draft)) if (!['report', 'feedback', 'packs', 'explain'].includes(k)) fail(`draft: unknown field ${k}`)

  const feedback = (draft.feedback ?? []).map((f) => {
    const a = pending.get(f.answer)
    if (!a) fail(`feedback on ${f.answer}: no such answer waiting in this run`)
    if (!a.context.found) fail(`feedback on ${f.answer}: its question is no longer in the course`)
    for (const k of Object.keys(f)) if (!['answer', 'verdict', 'text', 'met', 'skills'].includes(k)) fail(`feedback ${f.answer}: unknown field ${k}`)
    const lines = a.context.rubric.length
    if (a.source === 'exam' ? !Array.isArray(f.met) || !f.met.every((i) => Number.isInteger(i) && i >= 0 && i < lines) : f.met !== undefined)
      fail(`feedback ${f.answer}: "met" lists the rubric lines found in an exam answer (0 to ${lines - 1}), and only there`)
    // The reinforcement lesson opens by these names, so an answer that missed something says which idea, or [] for none.
    const known = a.context.skills ?? []
    if (f.verdict !== 'good' && known.length && f.skills === undefined) fail(`feedback ${f.answer}: "skills" is missing. Name up to 3 of context.skills, or [] when none fits`)
    if (f.skills !== undefined && (!Array.isArray(f.skills) || f.skills.length > 3 || f.skills.some((s) => !known.includes(s)))) fail(`feedback ${f.answer}: "skills" holds up to 3 names, exactly as in context.skills`)
    if (f.verdict === 'good' && f.skills?.length) fail(`feedback ${f.answer}: a good answer names no idea to strengthen`)
    return { answer: a.id, course: a.course, item: a.item, lesson: a.context.lesson ?? null, prompt: a.context.prompt, verdict: f.verdict, text: f.text, ...(f.skills?.length ? { skills: [...new Set(f.skills)] } : {}), ...(a.source === 'exam' ? { met: [...new Set(f.met)].sort((x, y) => x - y) } : {}) }
  })

  // An exam answer without feedback leaves its exam without a final score, so nothing is written until all have it.
  // A daily run has only its answers, so all of them get feedback too.
  const left = kind !== 'week' ? [...pending.values()].filter((a) => a.context.found && !feedback.some((f) => f.answer === a.id)) : []
  if (left.length) fail(`no feedback yet on ${left.map((a) => `${a.id} (${a.item})`).join(', ')}: every answer of this run needs it. Nothing was closed`)

  // A personal explanation is only for an idea that stuck.json of this run lists. checkResult below checks that it is whole.
  const stuckPath = join(runDir, 'stuck.json')
  const stuck = draft.explain?.length && existsSync(stuckPath) ? readJson(stuckPath) : []
  const explain = (draft.explain ?? []).map((x, i) => {
    const s = stuck.find((y) => y.course === x.course && y.skill === x.skill)
    if (!s) fail(`explain ${i + 1}: "${x.skill}" is not in stuck.json of this run`)
    if ((draft.explain ?? []).findIndex((y) => y.course === x.course && y.skill === x.skill) !== i) fail(`explain ${i + 1}: "${x.skill}" appears twice`)
    return { ...x, id: `explain-${run}-${i + 1}`, lesson: s.lesson }
  })

  // Every pack draft goes through scripts/pack.mjs: the course's checks and the app's import check, then the stamp.
  const tmp = join(tmpdir(), `academy-pack-${process.pid}`)
  mkdirSync(tmp, { recursive: true })
  const packs = (draft.packs ?? []).map((p, i) => {
    const inFile = join(tmp, `draft-${i}.json`)
    const outFile = join(tmp, `pack-${i}.json`)
    writeJson(inFile, p)
    try {
      execFileSync(process.execPath, [fileURLToPath(new URL('pack.mjs', import.meta.url)), inFile, outFile], { stdio: 'pipe' })
    } catch (e) {
      fail(`pack ${p.id ?? i}: ${String(e.stderr ?? e.message).trim()}`)
    }
    return readJson(outFile)
  })

  const now = new Date().toISOString()
  const result = { schema: 'academy-review-result', version: 1, id: kind === 'week' ? `review-${run}` : run, created: now, deep, report: draft.report ?? [], feedback, packs, ...(explain.length ? { explain } : {}) }
  const c = checkResult(result, now)
  if (!c.ok) fail(`the result would be refused by the app: ${c.why}`)
  writeJson(join(runDir, 'result.json'), result)
  mkdirSync(join(repo, 'review', 'outbox'), { recursive: true })
  writeJson(join(repo, 'review', 'outbox', 'latest.json'), result)
  const past = pastResults(repo, now)
  writeJson(join(repo, 'review', 'outbox', 'recent.json'), recentFile(past))
  if (afterExam) {
    // The weekly review may have checked some of the answers before: the newest feedback on a question counts, as in the app.
    const all = past.sort((a, b) => (a.created < b.created ? 1 : -1)).flatMap((x) => x.feedback)
    const exams = readJson(join(runDir, 'exams.json')).map((r) => ({ ...r, final: finalScore(r, repo, all) }))
    writeJson(join(runDir, 'exams.json'), exams)
    for (const r of exams) console.log(`${r.key}: ${r.final === null ? 'NO FINAL SCORE: a written answer did not arrive. The exam stays open, run exam again after the app was opened online' : `final score ${r.final}`}`)
  }
  writeJson(givenPath(repo), [...new Set([...given(repo), ...feedback.map((f) => f.answer)])].sort())
  rmSync(lockPath(repo), { force: true })
  console.log(`result ${result.id}: ${result.report.length} course reports, ${feedback.length} feedback, ${packs.length} packs, ${explain.length} explanations. Ready to commit and push.`)
}

const [, , cmd, repo, date] = process.argv
if (!repo || !date || !existsSync(repo)) fail('usage: weekly-run.mjs prepare|finish|exam|finish-exam|daily|finish-daily <repo folder> <YYYY-MM-DD>')
if (cmd === 'prepare') {
  lock(repo, 'week')
  prepare(repo, date)
}
else if (cmd === 'finish') finish(repo, date)
else if (cmd === 'exam') prepareExam(repo, date)
else if (cmd === 'finish-exam') finish(repo, date, 'exam')
else if (cmd === 'daily') prepareDaily(repo, date)
else if (cmd === 'finish-daily') finish(repo, date, 'daily')
else fail('usage: weekly-run.mjs prepare|finish|exam|finish-exam|daily|finish-daily <repo folder> <YYYY-MM-DD>')
