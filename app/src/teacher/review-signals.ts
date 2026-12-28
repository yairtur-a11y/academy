// Package ה, step 2: signals from weekly digests, deterministic. The same digests give the same signals and
// the same draft, word for word. This is where the rules live; the session (Claude or Codex, in the user's
// own subscription) reads the result with the lessons, and decides whether to prepare anything at all.
//
// Rules that keep the review honest:
//   - no attempts in a week is inactivity, never misunderstanding: nothing is concluded from silence;
//   - partial data (a device not synced) gives no trend;
//   - a misunderstanding needs wrong answers alone in two different sessions;
//   - retention needs a success alone at least 7 days after the first attempt at the target;
//   - a change of pace needs the same pattern in more than one week, so only the deep review (every
//     4th week) may suggest speeding up or slowing down;
//   - open answers compared alone are counted, never judged.
import type { Digest, DigestAttempt } from './review-digest.ts'

export type SignalKind =
  | 'repeated-error' // wrong alone, in two sessions or more
  | 'guided-only' // right only with help
  | 'corrected' // the latest answer was right only after a wrong try, in the same session
  | 'independent-success' // right alone
  | 'retained' // right alone, 7 days or more after the first attempt
  | 'resolved' // wrong in an earlier week, right alone since (deep review)
  | 'persistent' // a repeated error in two weeks or more (deep review)
  | 'skips' // three skips or more
  | 'written' // open answers compared alone

export type Signal = { kind: SignalKind; target: string; family: string | null; count: number; sessions: number }
export type Pace = 'keep' | 'review' | 'deepen' | 'slow' | 'speed'
export type FollowUp = { target: string; family: string | null; purpose: 'retry' | 'teach'; why: SignalKind }
export type CourseReview = {
  course: string
  status: 'inactive' | 'partial' | 'active'
  signals: Signal[]
  pace: Pace
  why: string
  followUps: FollowUp[]
}
export type Review = { run: string; week: { from: number; to: number }; deep: boolean; courses: CourseReview[] }

export const MAX_FOLLOW_UPS = 6
const GAP = 7

const scoredStates = new Set(['independent', 'guided', 'wrong', 'wrong-guided'])
/** Attempts that tell something about a target: with a target, not ended in conflict, not a late arrival. */
const usable = (a: DigestAttempt) => a.target !== null && a.state !== 'conflict' && a.state !== 'open'

function signalsOf(attempts: DigestAttempt[], history: DigestAttempt[]): Signal[] {
  const out: Signal[] = []
  const byTarget = new Map<string, DigestAttempt[]>()
  for (const a of attempts.filter(usable)) byTarget.set(a.target!, [...(byTarget.get(a.target!) ?? []), a])
  for (const [target, list] of [...byTarget].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const family = (xs: DigestAttempt[]) => {
      const fs = [...new Set(xs.map((x) => x.family))]
      return fs.length === 1 ? fs[0] : null
    }
    const sessions = (xs: DigestAttempt[]) => new Set(xs.map((x) => x.session)).size
    const add = (kind: SignalKind, xs: DigestAttempt[]) => out.push({ kind, target, family: family(xs), count: xs.length, sessions: sessions(xs) })
    const wrong = list.filter((a) => a.state === 'wrong')
    const indep = list.filter((a) => a.state === 'independent')
    const guided = list.filter((a) => a.state === 'guided')
    if (wrong.length && sessions(wrong) >= 2) add('repeated-error', wrong)
    if (guided.length && !indep.length) add('guided-only', guided)
    const scored = list.filter((a) => scoredStates.has(a.state))
    const last = scored[scored.length - 1]
    const before = scored[scored.length - 2]
    if (last?.state === 'guided' && before && before.session === last.session && before.state.startsWith('wrong') && indep.length)
      add('corrected', [before, last])
    if (indep.length) add('independent-success', indep)
    const firstDay = Math.min(...[...history, ...attempts].filter((a) => a.target === target && scoredStates.has(a.state)).map((a) => a.day))
    const kept = indep.filter((a) => a.day - firstDay >= GAP)
    if (kept.length) add('retained', kept)
    const skips = list.filter((a) => a.state === 'skipped')
    if (skips.length >= 3) add('skips', skips)
    const written = list.filter((a) => a.state === 'unscored')
    if (written.length) add('written', written)
  }
  return out
}

/**
 * Speeding up needs a steady pattern: no wrong answer alone this week or in the three weeks before, none of
 * them partial, and practice in at least two of them. A break is not evidence of stability.
 */
function steady(course: string, now: DigestAttempt[], earlier: Digest[]): boolean {
  const last3 = earlier.slice(-3)
  if (last3.length < 3 || last3.some((d) => d.partial)) return false
  const weeks = last3.map((d) => d.courses[course]?.attempts.filter((a) => !a.late) ?? [])
  if (weeks.filter((w) => w.length).length < 2) return false
  return ![now, ...weeks].some((w) => w.some((a) => a.state === 'wrong'))
}

/**
 * A review of the latest digest, with the earlier ones (oldest first) as history. Every 4th review is
 * deep: it also compares with the three weeks before it.
 */
export function weeklyReview(digests: Digest[], index = digests.length): Review {
  const current = digests[digests.length - 1]
  const earlier = digests.slice(0, -1)
  const deep = index % 4 === 0
  const ids = new Set([...earlier.flatMap((d) => Object.keys(d.courses)), ...Object.keys(current.courses)])
  const courses: CourseReview[] = []
  for (const course of [...ids].sort()) {
    const now = current.courses[course]?.attempts.filter((a) => !a.late) ?? []
    const late = current.courses[course]?.attempts.filter((a) => a.late) ?? []
    const history = [...earlier.flatMap((d) => d.courses[course]?.attempts ?? []), ...late]
    if (!now.length) {
      courses.push({
        course,
        status: current.partial ? 'partial' : 'inactive',
        signals: [],
        pace: 'keep',
        why: current.partial
          ? 'הנתונים של השבוע חלקיים, ואין בהם תרגול בקורס. לא מסיקים מזה דבר.'
          : 'השבוע לא היה תרגול בקורס. זו הפסקה, ולא קושי. ממשיכים מאותה נקודה.',
        followUps: [],
      })
      continue
    }
    const signals = signalsOf(now, history)
    if (deep) {
      const window = earlier.slice(-3)
      const weeksWith = (target: string) =>
        window.filter((d) => signalsOf(d.courses[course]?.attempts.filter((a) => !a.late) ?? [], []).some((s) => s.kind === 'repeated-error' && s.target === target)).length
      for (const s of signals.filter((x) => x.kind === 'repeated-error'))
        if (weeksWith(s.target) >= 1) signals.push({ ...s, kind: 'persistent' })
      const wrongBefore = new Set(window.flatMap((d) => d.courses[course]?.attempts ?? []).filter((a) => a.state === 'wrong' && a.target).map((a) => a.target!))
      for (const s of signals.filter((x) => x.kind === 'independent-success'))
        if (wrongBefore.has(s.target) && !signals.some((x) => x.kind === 'repeated-error' && x.target === s.target)) signals.push({ ...s, kind: 'resolved' })
    }
    const status: CourseReview['status'] = current.partial ? 'partial' : 'active'
    const has = (k: SignalKind) => signals.filter((s) => s.kind === k)
    let pace: Pace = 'keep'
    let why = 'אין דפוס ברור. ממשיכים כרגיל.'
    if (status === 'partial') {
      why = 'הנתונים של השבוע חלקיים, ולכן אין המלצה לשנות קצב. פריטי המשך, אם יש, נשענים רק על מה שהגיע.'
    } else if (deep && has('persistent').length >= 2) {
      pace = 'slow'
      why = 'בשני יעדים או יותר חוזרת טעות עצמאית כבר יותר משבוע. כדאי להאט, ולחזור על היסודות לפני שממשיכים.'
    } else if (has('repeated-error').length) {
      pace = 'review'
      why = 'טעות עצמאית חזרה בשני מפגשים. כדאי לחזור על היעד במקרה חדש, ולהמשיך בשיעורים כרגיל.'
    } else if (has('guided-only').length || has('corrected').length) {
      pace = 'deepen'
      why = 'יש הצלחות, אבל רק בעזרת רמז או משוב. כדאי לנסות שוב בלי עזרה, במקרה חדש.'
    } else if (deep && has('retained').length && steady(course, now, earlier)) {
      pace = 'speed'
      why = 'הידע נשמר לאורך זמן, בלי טעויות חוזרות, כבר כמה שבועות. אפשר להאיץ מעט, למשל לדלג על חזרה שמיועדת למה שכבר יציב.'
    }
    const followUps: FollowUp[] = []
    for (const s of [...has('persistent'), ...has('repeated-error'), ...has('guided-only'), ...has('corrected')]) {
      if (followUps.some((f) => f.target === s.target)) continue
      followUps.push({ target: s.target, family: s.family, purpose: s.kind === 'guided-only' || s.kind === 'corrected' ? 'retry' : 'teach', why: s.kind })
    }
    courses.push({ course, status, signals, pace, why, followUps: followUps.slice(0, MAX_FOLLOW_UPS) })
  }
  return { run: current.run, week: current.window, deep, courses }
}

const SIGNAL_WORDS: Record<SignalKind, string> = {
  'repeated-error': 'טעות עצמאית שחזרה',
  'guided-only': 'הצלחה רק בעזרה',
  corrected: 'תיקון אחרי משוב, באותו מפגש',
  'independent-success': 'הצלחה בלי עזרה',
  retained: 'הצלחה בלי עזרה אחרי שבוע ויותר',
  resolved: 'קושי מהשבועות הקודמים שנפתר',
  persistent: 'טעות שחוזרת כבר יותר משבוע',
  skips: 'דילוגים',
  written: 'תשובות פתוחות שהשווית בעצמך',
}
const PACE_WORDS: Record<Pace, string> = {
  keep: 'להמשיך כרגיל',
  review: 'לחזור על יעד אחד',
  deepen: 'להעמיק בלי עזרה',
  slow: 'להאט',
  speed: 'להאיץ מעט',
}

/** The draft the session starts from: short, in Hebrew, with the numbers behind each line. */
export function reviewDraft(r: Review, names: Record<string, string> = {}): string {
  const lines = [`# סקירה ${r.deep ? 'מעמיקה' : 'שבועית'} (${r.run})`, '']
  for (const c of r.courses) {
    lines.push(`## ${names[c.course] ?? c.course}`, '')
    lines.push(`- **המלצה:** ${PACE_WORDS[c.pace]}. ${c.why}`)
    if (c.signals.length) {
      lines.push('- **אותות:**')
      for (const s of c.signals) {
        const times = s.count === 1 ? 'פעם אחת' : `${s.count} פעמים`
        const sittings = s.sessions === 1 ? 'במפגש אחד' : `ב-${s.sessions} מפגשים`
        lines.push(`  - ${SIGNAL_WORDS[s.kind]}: ${s.target}${s.family ? ` (${s.family})` : ''}, ${times}, ${sittings}.`)
      }
    }
    lines.push(c.followUps.length ? `- **פריטי המשך מוצעים:** ${c.followUps.length}.` : '- **פריטי המשך:** אין צורך השבוע.', '')
  }
  return lines.join('\n')
}
