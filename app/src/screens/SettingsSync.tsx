import { useState } from 'react'
import { applyAnyBackup, exportBackup, exportRescue, readAnyBackup, releaseRestore, restoreUnfinished } from '../storage/backup'
import {
  coursesKept,
  currentSettings,
  exportUnreadable,
  progressInaccessible,
  progressWritable,
  releaseUnreadable,
  skippedNote,
  unreadableText,
  useProgress,
} from '../storage/progress'
import { findCourse } from '../content'
import { autoSendLog, sendKey } from '../storage/log'
import { syncProgress, useLastSync, type SyncResult } from '../storage/sync'
import { checkForReview, sendForReview } from '../teacher/review-channel'
import { whenLabel } from './Settings'

// ---------- sync and backup ----------

export const SYNC_WORDS: Record<SyncResult, string> = {
  synced: 'ההתקדמות מסונכרנת.',
  denied: 'הסנכרון נדחה: למפתח אין הרשאה למאגר, או שפג תוקפו.',
  blocked: 'קובץ ההתקדמות במאגר לא נקרא כראוי, ולכן לא נשמר עליו דבר. ההתקדמות במכשיר הזה שמורה.',
  held: 'ההתקדמות במכשיר הזה לא נקראה או לא נשמרה כראוי, ולכן לא שלחנו אותה. ההתקדמות במאגר לא השתנתה.',
  offline: 'אין חיבור כרגע. הסנכרון יקרה בפעם הבאה שיהיה חיבור.',
  skipped: 'כדי לסנכרן צריך קודם להוסיף מפתח שליחה.',
}

/** Everything that also runs by itself: the progress, the answers log and the review both ways. */
export async function syncEverything(): Promise<string> {
  const [progress, log, , review] = await Promise.all([
    syncProgress(),
    autoSendLog(),
    sendForReview(true),
    checkForReview(true),
  ])
  const more =
    progress !== 'synced' ? '' : log === 'failed' || log === 'denied' ? ' יומן התשובות לא נשלח הפעם, והוא יישלח בפעם הבאה.' : review === 'new' ? ' הגיע משוב חדש, והוא במסך המשובים.' : ''
  return SYNC_WORDS[progress] + more
}

export function SyncAndBackup() {
  useProgress()
  const last = useLastSync()
  const hasKey = !!sendKey()
  const [busy, setBusy] = useState(false)
  const [syncMsg, setSyncMsg] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <>
      <section aria-labelledby="s-sync">
        <h2 id="s-sync" className="settings-h3">
          סנכרון בין המכשירים
        </h2>
        <p className="meta">
          {hasKey
            ? `ההתקדמות, התשובות וההערות מסתנכרנות לבד.${last ? ` הסנכרון האחרון היה ${whenLabel(last)}.` : ''}`
            : 'הסנכרון לא מחובר במכשיר הזה. כדי לחבר אותו צריך להוסיף מפתח שליחה.'}
        </p>
        {hasKey ? (
          <button
            className="btn primary block"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const said = await syncEverything().catch(() => SYNC_WORDS.offline)
              setBusy(false)
              setSyncMsg(said)
            }}
          >
            {busy ? 'מסנכרן…' : 'סנכרון עכשיו'}
          </button>
        ) : (
          <a className="btn primary block" href="#/settings/advanced">
            להוספת מפתח
          </a>
        )}
        {syncMsg && (
          <p className="meta" role="status">
            {syncMsg}
          </p>
        )}
      </section>

      <section aria-labelledby="s-backup">
        <h2 id="s-backup" className="settings-h3">
          גיבוי לקובץ
        </h2>
        <p className="meta">עותק של ההתקדמות, התשובות, ההערות וההגדרות. אפשר לשמור אותו ב״קבצים״ או ב-iCloud.</p>
        <div className="backup-actions">
          <button className="btn" onClick={async () => setMsg(await exportBackup())}>
            שמירת גיבוי
          </button>
          <label className="btn">
            שחזור מגיבוי
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setMsg(null)
                const result = await restoreFrom(f)
                if (result) setMsg(result)
              }}
            />
          </label>
        </div>
        {msg && (
          <p className="meta" role="status">
            {msg}
          </p>
        )}
      {restoreUnfinished() && (
        <>
          <p className="meta" role="status">
            שחזור מגיבוי לא הושלם, ולא הצלחנו לסיים אותו בבטחה. כדי שלא יאבד מידע, ההתקדמות לא נשמרת ולא מסתנכרנת. שמור
            קודם את הנתונים לקובץ. אחר כך אפשר להשאיר את המצב כמו שהוא עכשיו ולהמשיך.
          </p>
          <div className="backup-actions">
            <button className="btn" onClick={() => exportRescue()}>
              שמירת הנתונים לקובץ
            </button>
            <button
              className="btn"
              onClick={() => {
                if (confirm('שמרת את הקובץ? אחרי האישור האפליקציה תיפתח מחדש, וההתקדמות תישמר מהמצב הנוכחי.'))
                  void releaseRestore().then((m) => m && alert(m))
              }}
            >
              שמרתי, אפשר להמשיך
            </button>
          </div>
        </>
      )}
      {progressInaccessible() && (
        <p className="meta" role="status">
          לא הצלחנו לגשת להתקדמות השמורה במכשיר, ולכן מה שתלמד עכשיו לא יישמר בו. ההתקדמות השמורה לא נמחקה. סגור את האפליקציה ופתח אותה מחדש.
        </p>
      )}
      {unreadableText() !== null && (
        <>
          <p className="meta">
            ההתקדמות שהייתה שמורה במכשיר לפני כן לא נקראה. כדאי לשמור אותה לקובץ, כדי שאפשר יהיה לשחזר ממנה בעתיד.
          </p>
          <div className="backup-actions">
            <button className="btn" onClick={() => exportUnreadable()}>
              שמירת ההתקדמות שלא נקראה
            </button>
            {!progressWritable() && (
              <button
                className="btn"
                onClick={() => {
                  if (confirm('שמרת את הקובץ? אחרי האישור, התקדמות חדשה תישמר במקום ההתקדמות שלא נקראה.'))
                    releaseUnreadable()
                }}
              >
                שמרתי, אפשר להמשיך לשמור
              </button>
            )}
          </div>
        </>
      )}
      </section>
    </>
  )
}

export const courseTitle = (id: string) => findCourse(id)?.title ?? id
const lines = (ids: string[]) => ids.map((id) => `- ${courseTitle(id)}`).join('\n')

/**
 * Restores a backup: checks it, says what it will replace and what it will keep, then writes it.
 * Returns the message to show. Nothing changes unless the learner confirms and the backup is valid.
 */
async function restoreFrom(file: File): Promise<string | null> {
  const read = await readAnyBackup(file, courseTitle)
  if (!read.ok) return read.error
  const full = read.plan
  const plan = full.progress
  const replaced = Object.keys(plan.courses)
  const kept = coursesKept(plan)
  const settings = !!plan.settings && JSON.stringify(plan.settings) !== JSON.stringify(currentSettings())
  const skipped = plan.skipped.length ? skippedNote(plan.skipped, courseTitle) : ''
  const skippedDone = plan.skipped.length ? skippedNote(plan.skipped, courseTitle, true) : ''
  if (!replaced.length && !settings)
    return `${skippedDone || 'בגיבוי אין התקדמות או הגדרות לשחזר.'} ההתקדמות במכשיר לא השתנתה.`
  const question = [
    replaced.length && `ההתקדמות במכשיר תוחלף בהתקדמות מהגיבוי, בקורסים האלה:\n${lines(replaced)}`,
    kept.length && `ההתקדמות בקורסים שאינם בגיבוי תישאר כמו שהיא:\n${lines(kept)}`,
    skipped,
    settings && 'גם הגדרות התצוגה יוחלפו בהגדרות מהגיבוי.',
    full.add.length > 0 && `זיכרון הלמידה מהגיבוי יתווסף לזיכרון שבמכשיר (${full.add.length} רשומות). שום דבר לא יימחק ממנו.`,
    full.paused.length > 0 &&
      `בקורסים האלה זיכרון הלמידה לא ישמש להתאמה אישית, עד שיתברר שהוא מתאים להתקדמות ששוחזרה:\n${lines(full.paused)}`,
    'להמשיך?',
  ]
  if (!confirm(question.filter(Boolean).join('\n\n'))) return null
  const error = await applyAnyBackup(full)
  if (error) return error
  const done = replaced.length
    ? `ההתקדמות שוחזרה בקורסים: ${replaced.map(courseTitle).join(', ')}.`
    : 'הגדרות התצוגה שוחזרו.'
  return [done, kept.length && 'ההתקדמות בשאר הקורסים נשארה כמו שהייתה.', skippedDone].filter(Boolean).join(' ')
}
