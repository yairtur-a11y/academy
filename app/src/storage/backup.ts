// Backup and restore of the progress together with the learning memory (December 2026 upgrade, package ג3).
// While the memory was never used, everything here is the restore of package ג1 as it was: the same file,
// the same checks, one write. Once there is memory, a backup also holds it, and a restore writes both
// stores under the journal of journal.ts, so a restore cut off midway is rolled back or completed.
import { isEnvelope, parseEnvelope, planMemory, restoreAlone, restoreBoth, BACKUP_KIND, BACKUP_VERSION, JOURNAL_KEY, type Envelope, type Locks } from './journal.ts'
import type { MemoryEvent } from '../memory/memory-core.ts'
import type { Alignment } from '../memory/memory-db.ts'
import { memoryStore } from '../memory/memory'
export { restoreUnfinished } from '../memory/memory'
import {
  applyBackup,
  backupProgress,
  exportProgress,
  finishRestore,
  prepareApply,
  readBackup,
  shareFile,
  type RestorePlan,
} from './progress'

const UNCHANGED = 'ההתקדמות במכשיר לא השתנתה.'
const MEMORY_FLAG = 'academy:memory'

/**
 * Whether the memory may hold anything here, so IndexedDB is read for a backup. Since package ח the memory is on
 * by default, with no flag saved, so this is true whenever storage can be read: a memory turned off later still
 * keeps what it saved. A backup still holds the memory only when there is some (journal.ts).
 */
function memoryUsed(): boolean {
  try {
    localStorage.getItem(MEMORY_FLAG)
    return true
  } catch {
    return false
  }
}

export type FullPlan = {
  progress: RestorePlan
  /** Events from the backup that are not on this device. */
  add: MemoryEvent[]
  alignBefore: Alignment
  alignAfter: Alignment
  /** Courses whose memory will wait, after the restore, until it is known to fit their progress. */
  paused: string[]
}
export type FullRead = { ok: true; plan: FullPlan } | { ok: false; error: string }

/** Reads and checks a backup, of either kind, without changing anything. */
export async function readAnyBackup(file: File, title: (id: string) => string): Promise<FullRead> {
  let data: unknown
  try {
    data = JSON.parse(await file.text())
  } catch {
    return { ok: false, error: `לא הצלחנו לקרוא את הקובץ. ${UNCHANGED}` }
  }
  let env: Envelope | null = null
  if (isEnvelope(data)) {
    const parsed = parseEnvelope(data as Record<string, unknown>)
    if (parsed === 'newer') return { ok: false, error: `הגיבוי נוצר בגרסה חדשה יותר של האפליקציה. ${UNCHANGED}` }
    if (parsed === 'damaged') return { ok: false, error: `הגיבוי פגום, ולכן לא שחזרנו ממנו דבר. ${UNCHANGED}` }
    env = parsed
  }
  // The progress part goes through exactly the checks of a regular progress backup.
  const read = await readBackup(env ? new File([JSON.stringify(env.progress)], 'progress.json') : file, title)
  if (!read.ok) return read
  const progress = read.plan
  const replaced = Object.keys(progress.courses)
  if (!env && !memoryUsed()) return { ok: true, plan: { progress, add: [], alignBefore: {}, alignAfter: {}, paused: [] } }
  let local: MemoryEvent[]
  let alignBefore: Alignment
  try {
    const s = memoryStore()
    ;[local, alignBefore] = await Promise.all([s.all(), s.alignment()])
  } catch {
    // Not even a backup without memory: the memory here may hold attempts that the restored progress does not
    // fit, and they could not be paused, so the recommendations would rest on them once the memory reads again.
    return { ok: false, error: `לא הצלחנו לקרוא את זיכרון הלמידה במכשיר, ולכן לא שחזרנו דבר. סגור את האפליקציה, פתח אותה שוב ונסה שוב. ${UNCHANGED}` }
  }
  try {
    const m = planMemory(local, alignBefore, env && { events: env.memory.events, alignment: env.alignment }, replaced, new Date().toISOString())
    return { ok: true, plan: { progress, add: m.add, alignBefore, alignAfter: m.alignAfter, paused: m.paused } }
  } catch {
    return { ok: false, error: `זיכרון הלמידה בגיבוי סותר את זה שבמכשיר, ולכן לא שחזרנו דבר. ${UNCHANGED}` }
  }
}

const browserLocks = (): Locks | undefined => (globalThis.navigator as Navigator | undefined)?.locks
const BUSY = `שחזור אחר עוד לא הסתיים, אולי בלשונית אחרת. לא שחזרנו דבר. נסה שוב בעוד רגע. ${UNCHANGED}`

/** Writes a checked backup. Returns an error message, or null when everything was restored and saved. */
export async function applyAnyBackup(plan: FullPlan): Promise<string | null> {
  const memoryChanges = plan.add.length > 0 || JSON.stringify(plan.alignBefore) !== JSON.stringify(plan.alignAfter)
  if (!memoryChanges) return applyBackup(plan.progress)
  const unsupported = `הדפדפן הזה לא מאפשר לשחזר בבטחה את זיכרון הלמידה, ולכן לא שחזרנו דבר. אפשר לשחזר בדפדפן מעודכן. ${UNCHANGED}`
  return restoreAlone(browserLocks(), async () => {
    const prep = prepareApply(plan.progress)
    if (typeof prep === 'string') return prep
    try {
      const r = await restoreBoth(
        { ls: localStorage, store: memoryStore(), writeProgress: () => applyBackup(plan.progress, prep.after) },
        { before: prep.before, after: prep.after, add: plan.add, alignAfter: plan.alignAfter },
      )
      if (r === 'saved') {
        finishRestore(prep.after)
        return null
      }
      if (r === 'stale')
        return `ההתקדמות או זיכרון הלמידה השתנו בזמן שאישרת את השחזור. כדי לא למחוק את השינוי, לא שחזרנו דבר. בחר שוב את קובץ הגיבוי. ${UNCHANGED}`
      if (r === 'no-room') return `אין במכשיר מקום להתחיל את השחזור בבטחה. לא שחזרנו דבר. ${UNCHANGED}`
      return BUSY
    } catch {
      let held = true
      try {
        held = localStorage.getItem(JOURNAL_KEY) !== null
      } catch {
        // assume the worst
      }
      return held
        ? 'השחזור נקטע. כדי שלא יאבד מידע, ההתקדמות לא תישמר ולא תסונכרן עד שהאפליקציה תיפתח מחדש ותסיים אותו. סגור את האפליקציה ופתח אותה שוב.'
        : `לא הצלחנו לשמור את השחזור במכשיר, אולי כי אין בו מספיק מקום. החזרנו הכול למצב הקודם, ו${UNCHANGED}`
    }
  }, BUSY, unsupported)
}

/**
 * Saves a backup to a file: the regular progress backup, or, when there is learning memory, the combined
 * one. Returns a message to show, or null.
 */
export async function exportBackup(): Promise<string | null> {
  if (!memoryUsed()) {
    await exportProgress()
    return null
  }
  let events: MemoryEvent[]
  let alignment: Alignment
  try {
    const s = memoryStore()
    ;[events, alignment] = await Promise.all([s.all(), s.alignment()])
  } catch {
    await exportProgress()
    return 'לא הצלחנו לקרוא את זיכרון הלמידה, ולכן הגיבוי כולל רק את ההתקדמות וההגדרות.'
  }
  if (!events.length && !Object.keys(alignment).length) {
    await exportProgress()
    return null
  }
  const body: Envelope = {
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    exported: new Date().toISOString(),
    progress: backupProgress(),
    memory: { schema: 1, events },
    alignment,
  }
  const date = body.exported.slice(0, 10)
  await shareFile(new File([JSON.stringify(body, null, 1)], `academy-backup-${date}.json`, { type: 'application/json' }), 'גיבוי התקדמות')
  return null
}

// ---------- a restore that could not be finished safely ----------

/** Saves everything involved to one file: the journal (before and after), the progress and the memory. */
export async function exportRescue() {
  const read = (k: string) => {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  }
  let memory: unknown = null
  try {
    const s = memoryStore()
    memory = { events: await s.all(), alignment: await s.alignment() }
  } catch {
    // saved without it
  }
  const body = { kind: 'academy-rescue', saved: new Date().toISOString(), journal: read(JOURNAL_KEY), progress: read('academy:progress'), memory }
  await shareFile(new File([JSON.stringify(body, null, 1)], `academy-rescue-${body.saved.slice(0, 10)}.json`, { type: 'application/json' }), 'נתוני שחזור שלא הושלם')
}

/**
 * After the learner saved the rescue file: keep things as they are now, and let saving and syncing go on.
 * Not while a restore runs in another tab (its journal is not stuck). Returns a message, or reloads.
 */
export async function releaseRestore(): Promise<string | null> {
  const release = async () => {
    localStorage.removeItem(JOURNAL_KEY)
    location.reload()
    return null
  }
  const locks = browserLocks()
  const busy = 'שחזור פועל עכשיו בלשונית אחרת. חכה שיסתיים, ואז נסה שוב.'
  return locks ? restoreAlone(locks, release, busy, null) : release()
}
