// Package י: the teaching coverage of each active course, per unit and per skill. Run after `npm run content`:
//
//   node scripts/coverage.mjs [course ...] [--out file.md] [--check]
//
// It reads the built course (src/content/courses/<id>.json) and the course's skill map, courses/<id>/skills.md:
// one ```academy-skills``` JSON block,
//   { "labelsLater"?, "skills": [{ "id", "title", "lessons": [lesson ids], "labels": [ideas], "central": true|false, "why"? }] }
// "labels" are the "**מיומנות** · …" labels of the course's questions (the ideas) that belong to the skill. "labelsLater"
// says in words why a course has not linked them yet; without it, --check wants every idea in exactly one skill.
// where a central skill is one the course must teach to the end, and "why" explains a central skill left
// without some kind of practice on purpose. For every skill it counts what the course gives it:
//   reason     a Socratic sequence that asks why, what is assumed, or which step (purposes reason, assumption,
//              step, predict) in one of its lessons, or whose target is the skill;
//   new case   a sequence that changes a fact or moves to a new case (counter, whatif, transfer, recommend),
//              or an interlude item of the skill;
//   later      evidence after time: an interlude plan whose target is the skill or whose sources are in its
//              lessons, or a review question in its lessons (the spaced review);
//   writing    an open step: the learner writes an answer and checks it against a model and a rubric.
// Each of the four is found in one of two ways, and the report keeps them apart (Codex's final review, finding 5):
//   direct     by a sequence or an interlude plan whose target is the skill itself;
//   by lesson  only by something in one of the skill's lessons, which may serve another skill of the same lesson
//              (an open step there, a plan with a source there, the spaced review of its questions).
// A central skill is covered when it has all four (`direct` says how many of them are direct), or "explained" when
// "why" says why some are missing. This counts what the course offers, not what the learner mastered. With --check
// the run fails when a course has no skill map or a central skill is neither covered nor explained. It fails too on
// an unlabelled question, an idea with too few questions, or a wrong link between ideas and skills (labelProblems).
// Nothing here is personal data.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const built = (id) => JSON.parse(readFileSync(new URL(`src/content/courses/${id}.json`, root), 'utf8'))
const catalog = JSON.parse(readFileSync(new URL('src/content/catalog.json', root), 'utf8'))
const active = catalog.filter((c) => c.status !== 'archived' && c.status !== 'draft').map((c) => c.id)

const REASON = new Set(['reason', 'assumption', 'step', 'predict'])
const NEWCASE = new Set(['counter', 'whatif', 'transfer', 'recommend'])

export const readSkills = (text, course) => readSkillMap(text, course).skills

export function readSkillMap(text, course) {
  const m = text.replace(/\r\n?/g, '\n').match(/```academy-skills\n([\s\S]*?)\n```/)
  if (!m) throw new Error(`${course}: skills.md has no academy-skills block`)
  const v = JSON.parse(m[1])
  if (!v || !Array.isArray(v.skills) || !v.skills.length) throw new Error(`${course}: skills must be a non-empty list`)
  const ids = new Set()
  for (const s of v.skills) {
    for (const k of Object.keys(s)) if (!['id', 'title', 'lessons', 'labels', 'central', 'why'].includes(k)) throw new Error(`${course}: skill ${s.id}: unexpected field ${k}`)
    if (typeof s.id !== 'string' || !/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/.test(s.id)) throw new Error(`${course}: bad skill id ${s.id}`)
    if (ids.has(s.id)) throw new Error(`${course}: skill ${s.id} listed twice`)
    ids.add(s.id)
    if (typeof s.title !== 'string' || !s.title.trim()) throw new Error(`${course}: skill ${s.id} needs a title`)
    if (!Array.isArray(s.lessons) || !s.lessons.length) throw new Error(`${course}: skill ${s.id} needs its lessons`)
    if (typeof s.central !== 'boolean') throw new Error(`${course}: skill ${s.id}: central must be true or false`)
    if (s.labels !== undefined && (!Array.isArray(s.labels) || s.labels.some((t) => typeof t !== 'string' || !t.trim()))) throw new Error(`${course}: skill ${s.id}: labels must be a list of ideas`)
  }
  if (v.labelsLater !== undefined && (typeof v.labelsLater !== 'string' || !v.labelsLater.trim())) throw new Error(`${course}: labelsLater must say why`)
  return { skills: v.skills, labelsLater: v.labelsLater ?? null }
}

/** An idea needs this many questions in all, and this many shown only in the spaced review. */
export const IDEA_QUESTIONS = 4
export const IDEA_REVIEW = 2

/** What is wrong with the ideas of a built course: unlabelled questions, too few questions, and the link to the skills. */
export function labelProblems(course, map) {
  const out = []
  const ideas = new Map()
  for (const l of course.lessons)
    for (const [review, list] of [[false, l.questions], [true, l.reviewQuestions]])
      for (const q of list) {
        if (!q.skill) out.push(`${q.id}: the question has no idea (**מיומנות** · …)`)
        else {
          const n = ideas.get(q.skill) ?? { all: 0, review: 0 }
          ideas.set(q.skill, { all: n.all + 1, review: n.review + (review ? 1 : 0) })
        }
      }
  for (const [t, n] of ideas) if (n.all < IDEA_QUESTIONS || n.review < IDEA_REVIEW) out.push(`"${t}" has ${n.all} questions, ${n.review} of them review questions (needs ${IDEA_QUESTIONS} and ${IDEA_REVIEW})`)
  if (!map || map.labelsLater) return out
  const owner = new Map()
  for (const s of map.skills) {
    if (!s.labels?.length) out.push(`${s.id}: no idea belongs to the skill`)
    for (const t of s.labels ?? []) {
      if (!ideas.has(t)) out.push(`${s.id}: no question has the idea "${t}"`)
      if (owner.has(t)) out.push(`"${t}" is listed twice (${owner.get(t)}, ${s.id})`)
      owner.set(t, s.id)
    }
  }
  for (const t of ideas.keys()) if (!owner.has(t)) out.push(`"${t}" belongs to no skill`)
  return out
}

export function coverage(id) {
  const c = built(id)
  const lessons = c.lessons
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const seqs = c.socratic ?? []
  const plans = c.interludePlans ?? (c.interludes ? [c.interludes] : [])
  const skillFile = new URL(`../courses/${id}/skills.md`, root)
  const map = existsSync(skillFile) ? readSkillMap(readFileSync(skillFile, 'utf8'), id) : null
  const skills = map?.skills ?? null
  if (skills) for (const s of skills) for (const l of s.lessons) if (!byId.has(l)) throw new Error(`${id}: skill ${s.id}: no such lesson ${l}`)

  const units = c.units.map((u) => {
    const practice = lessons.filter((l) => l.unitId === u.id && l.mode === 'practice')
    const withSeq = practice.filter((l) => seqs.some((s) => s.lesson === l.id))
    return {
      unit: u.id,
      title: u.title,
      practice: practice.length,
      withSequence: withSeq.length,
      sequences: seqs.filter((s) => practice.some((l) => l.id === s.lesson)).length,
      points: plans.filter((p) => practice.some((l) => l.id === p.point.lesson)).length,
    }
  })

  // A lesson of more than one skill: what is found there "by lesson" may belong to the other skill.
  const owners = new Map()
  for (const s of skills ?? []) for (const l of s.lessons) owners.set(l, (owners.get(l) ?? 0) + 1)
  const skillRows = (skills ?? []).map((s) => {
    const mine = seqs.filter((q) => s.lessons.includes(q.lesson) || q.target?.id === s.id)
    const myPlans = plans.filter((p) => p.target.id === s.id || p.sources.some((src) => s.lessons.includes(src.lesson)))
    const ownSeqs = seqs.filter((q) => q.target?.id === s.id)
    const ownPlans = plans.filter((p) => p.target.id === s.id)
    const find = (q, p) => ({
      reason: q.some((x) => REASON.has(x.purpose)),
      newCase: q.some((x) => NEWCASE.has(x.purpose)) || p.length > 0,
      later: p.length > 0,
      writing: q.some((x) => x.steps.some((st) => st.kind === 'open')) || p.some((x) => x.items.some((it) => it.answer.kind === 'open')),
    })
    const direct = find(ownSeqs, ownPlans)
    const any = find(mine, myPlans)
    any.later ||= s.lessons.some((l) => (byId.get(l)?.reviewQuestions.length ?? 0) > 0)
    const has = Object.fromEntries(Object.keys(any).map((k) => [k, any[k]]))
    /** How each of the four is met: 'direct', 'lesson' (only through the skill's lessons), or null. */
    const how = Object.fromEntries(Object.keys(any).map((k) => [k, direct[k] ? 'direct' : any[k] ? 'lesson' : null]))
    const missing = Object.entries(has).filter(([, v]) => !v).map(([k]) => k)
    const state = !missing.length ? 'covered' : s.why ? 'explained' : mine.length || myPlans.length ? 'partial' : 'missing'
    const directCount = Object.values(how).filter((v) => v === 'direct').length
    return { id: s.id, title: s.title, central: s.central, sequences: mine.length, plans: myPlans.length, ...has, how, direct: directCount, shared: s.lessons.some((l) => owners.get(l) > 1), missing, state, why: s.why ?? null }
  })

  const practice = lessons.filter((l) => l.mode === 'practice')
  return {
    course: id,
    practice: practice.length,
    withSequence: practice.filter((l) => seqs.some((s) => s.lesson === l.id)).length,
    sequences: seqs.length,
    plans: plans.length,
    skills: skills ? skillRows : null,
    labelProblems: labelProblems(c, map),
    labelsLater: map?.labelsLater ?? null,
    units,
  }
}

const mark = (v) => (v === 'direct' ? '●' : v === 'lesson' ? '○' : '·')
export function report(r) {
  const out = [`## ${r.course}`, '', `שיעורי תרגול: ${r.practice}. עם רצף סוקרטי: ${r.withSequence} (${Math.round((100 * r.withSequence) / Math.max(1, r.practice))}%). רצפים: ${r.sequences}. תכניות לתרגיל משולב: ${r.plans}.`, '']
  out.push('| יחידה | שיעורי תרגול | עם רצף | רצפים | נקודות תרגיל משולב |', '|---|---:|---:|---:|---:|')
  for (const u of r.units) out.push(`| ${u.unit} ${u.title} | ${u.practice} | ${u.withSequence} | ${u.sequences} | ${u.points} |`)
  out.push('')
  if (r.labelsLater) out.push(`שיוך הרעיונות למיומנויות: עוד לא. ${r.labelsLater}.`, '')
  if (!r.skills) out.push('אין מפת מיומנויות (`skills.md`).', '')
  else {
    const central = r.skills.filter((s) => s.central)
    const covered = central.filter((s) => s.state === 'covered')
    const allDirect = covered.filter((s) => s.direct === 4).length
    const explained = central.filter((s) => s.state === 'explained').length
    const shared = r.skills.filter((s) => s.shared).length
    out.push(
      `מיומנויות מרכזיות: ${central.length}. יש להן את ארבעת סוגי התרגול: ${covered.length}, מהן ${allDirect} בקשר ישיר בכל הארבעה. מוחרגות בנימוק: ${explained}. מיומנויות ששיעור שלהן משותף למיומנות אחרת: ${shared}.`,
      '',
      '● קשר ישיר: רצף או תכנית שהיעד שלהם הוא המיומנות עצמה. ○ קשר לפי שיעור בלבד: משהו באחד השיעורים של המיומנות, שעשוי לשרת גם מיומנות אחרת באותו שיעור. · חסר. הדוח סופר מה הקורס מציע, ולא מודד שליטה של הלומד.',
      '',
    )
    out.push('| מיומנות | מרכזית | נימוק | מקרה חדש | אחרי זמן | כתיבה | מצב |', '|---|:-:|:-:|:-:|:-:|:-:|---|')
    for (const s of r.skills) out.push(`| ${s.title} (\`${s.id}\`) | ${s.central ? 'כן' : ''} | ${mark(s.how.reason)} | ${mark(s.how.newCase)} | ${mark(s.how.later)} | ${mark(s.how.writing)} | ${s.state}${s.state === 'covered' ? ` (${s.direct}/4 ישיר)` : ''}${s.why ? `: ${s.why}` : ''} |`)
    out.push('')
  }
  return out.join('\n')
}

if (import.meta.url === new URL(process.argv[1], 'file:').href || process.argv[1]?.endsWith('coverage.mjs')) {
  const args = process.argv.slice(2)
  const outAt = args.indexOf('--out')
  const outFile = outAt >= 0 ? args[outAt + 1] : null
  const check = args.includes('--check')
  const ids = args.filter((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1))
  const results = (ids.length ? ids : active).map(coverage)
  const text = ['# כיסוי פדגוגי', '', ...results.map(report)].join('\n')
  if (outFile) writeFileSync(outFile, text + '\n')
  else console.log(text)
  if (check) {
    const bad = results.flatMap((r) =>
      r.skills === null ? [`${r.course}: no skill map`] : r.skills.filter((s) => s.central && (s.state === 'missing' || s.state === 'partial')).map((s) => `${r.course}: ${s.id} is ${s.state} (${s.missing.join(', ')})`),
    )
    bad.push(...results.flatMap((r) => r.labelProblems.map((p) => `${r.course}: ${p}`)))
    if (bad.length) {
      console.error(bad.join('\n'))
      process.exit(1)
    }
  }
}
