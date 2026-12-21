// Package י: the teaching coverage of each active course, per unit and per skill. Run after `npm run content`:
//
//   node scripts/coverage.mjs [course ...] [--out file.md] [--check]
//
// It reads the built course (src/content/courses/<id>.json) and the course's skill map, courses/<id>/skills.md:
// one ```academy-skills``` JSON block,
//   { "skills": [{ "id", "title", "lessons": [lesson ids], "central": true|false, "why"? }] }
// where a central skill is one the course must teach to the end, and "why" explains a central skill left
// without some kind of practice on purpose. For every skill it counts what the course gives it:
//   reason     a Socratic sequence that asks why, what is assumed, or which step (purposes reason, assumption,
//              step, predict) in one of its lessons, or whose target is the skill;
//   new case   a sequence that changes a fact or moves to a new case (counter, whatif, transfer, recommend),
//              or an interlude item of the skill;
//   later      evidence after time: an interlude plan whose target is the skill or whose sources are in its
//              lessons, or a review question in its lessons (the spaced review);
//   writing    an open step: the learner writes an answer and checks it against a model and a rubric.
// A central skill is covered when it has all four, or "why" says why not. With --check the run fails when a
// course has no skill map or a central skill is neither covered nor explained. Nothing here is personal data.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const built = (id) => JSON.parse(readFileSync(new URL(`src/content/courses/${id}.json`, root), 'utf8'))
const catalog = JSON.parse(readFileSync(new URL('src/content/catalog.json', root), 'utf8'))
const active = catalog.filter((c) => c.status !== 'archived' && c.status !== 'draft').map((c) => c.id)

const REASON = new Set(['reason', 'assumption', 'step', 'predict'])
const NEWCASE = new Set(['counter', 'whatif', 'transfer', 'recommend'])

export function readSkills(text, course) {
  const m = text.replace(/\r\n?/g, '\n').match(/```academy-skills\n([\s\S]*?)\n```/)
  if (!m) throw new Error(`${course}: skills.md has no academy-skills block`)
  const v = JSON.parse(m[1])
  if (!v || !Array.isArray(v.skills) || !v.skills.length) throw new Error(`${course}: skills must be a non-empty list`)
  const ids = new Set()
  for (const s of v.skills) {
    for (const k of Object.keys(s)) if (!['id', 'title', 'lessons', 'central', 'why'].includes(k)) throw new Error(`${course}: skill ${s.id}: unexpected field ${k}`)
    if (typeof s.id !== 'string' || !/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/.test(s.id)) throw new Error(`${course}: bad skill id ${s.id}`)
    if (ids.has(s.id)) throw new Error(`${course}: skill ${s.id} listed twice`)
    ids.add(s.id)
    if (typeof s.title !== 'string' || !s.title.trim()) throw new Error(`${course}: skill ${s.id} needs a title`)
    if (!Array.isArray(s.lessons) || !s.lessons.length) throw new Error(`${course}: skill ${s.id} needs its lessons`)
    if (typeof s.central !== 'boolean') throw new Error(`${course}: skill ${s.id}: central must be true or false`)
  }
  return v.skills
}

export function coverage(id) {
  const c = built(id)
  const lessons = c.lessons
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const seqs = c.socratic ?? []
  const plans = c.interludePlans ?? (c.interludes ? [c.interludes] : [])
  const skillFile = new URL(`../courses/${id}/skills.md`, root)
  const skills = existsSync(skillFile) ? readSkills(readFileSync(skillFile, 'utf8'), id) : null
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

  const skillRows = (skills ?? []).map((s) => {
    const mine = seqs.filter((q) => s.lessons.includes(q.lesson) || q.target?.id === s.id)
    const myPlans = plans.filter((p) => p.target.id === s.id || p.sources.some((src) => s.lessons.includes(src.lesson)))
    const has = {
      reason: mine.some((q) => REASON.has(q.purpose)),
      newCase: mine.some((q) => NEWCASE.has(q.purpose)) || myPlans.length > 0,
      later: myPlans.length > 0 || s.lessons.some((l) => (byId.get(l)?.reviewQuestions.length ?? 0) > 0),
      writing: mine.some((q) => q.steps.some((st) => st.kind === 'open')) || myPlans.some((p) => p.items.some((it) => it.answer.kind === 'open')),
    }
    const missing = Object.entries(has).filter(([, v]) => !v).map(([k]) => k)
    const state = !missing.length ? 'covered' : s.why ? 'explained' : mine.length || myPlans.length ? 'partial' : 'missing'
    return { id: s.id, title: s.title, central: s.central, sequences: mine.length, plans: myPlans.length, ...has, missing, state, why: s.why ?? null }
  })

  const practice = lessons.filter((l) => l.mode === 'practice')
  return {
    course: id,
    practice: practice.length,
    withSequence: practice.filter((l) => seqs.some((s) => s.lesson === l.id)).length,
    sequences: seqs.length,
    plans: plans.length,
    skills: skills ? skillRows : null,
    units,
  }
}

const yes = (b) => (b ? '✓' : '·')
export function report(r) {
  const out = [`## ${r.course}`, '', `שיעורי תרגול: ${r.practice}. עם רצף סוקרטי: ${r.withSequence} (${Math.round((100 * r.withSequence) / Math.max(1, r.practice))}%). רצפים: ${r.sequences}. תכניות לתרגיל משולב: ${r.plans}.`, '']
  out.push('| יחידה | שיעורי תרגול | עם רצף | רצפים | נקודות תרגיל משולב |', '|---|---:|---:|---:|---:|')
  for (const u of r.units) out.push(`| ${u.unit} ${u.title} | ${u.practice} | ${u.withSequence} | ${u.sequences} | ${u.points} |`)
  out.push('')
  if (!r.skills) out.push('אין מפת מיומנויות (`skills.md`).', '')
  else {
    const central = r.skills.filter((s) => s.central)
    const done = central.filter((s) => s.state === 'covered' || s.state === 'explained').length
    out.push(`מיומנויות מרכזיות: ${central.length}. מכוסות או מוחרגות בנימוק: ${done}.`, '')
    out.push('| מיומנות | מרכזית | נימוק | מקרה חדש | אחרי זמן | כתיבה | מצב |', '|---|:-:|:-:|:-:|:-:|:-:|---|')
    for (const s of r.skills) out.push(`| ${s.title} (\`${s.id}\`) | ${s.central ? 'כן' : ''} | ${yes(s.reason)} | ${yes(s.newCase)} | ${yes(s.later)} | ${yes(s.writing)} | ${s.state}${s.why ? `: ${s.why}` : ''} |`)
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
    if (bad.length) {
      console.error(bad.join('\n'))
      process.exit(1)
    }
  }
}
