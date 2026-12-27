import { PackSettings } from './PackSettings'
import { useEffect, useState, type ReactNode } from 'react'
import { applyAnyBackup, exportBackup, exportRescue, readAnyBackup, releaseRestore, restoreUnfinished } from './backup'
import {
  coursesKept,
  currentSettings,
  exportUnreadable,
  progressWritable,
  progressInaccessible,
  releaseUnreadable,
  resetProgress,
  currentCourseId,
  skippedNote,
  unreadableText,
  setSetting,
  useProgress,
  type Settings,
} from './progress'
import { courseMeta, findCourse } from './content'
import { BookControls, ViewChoices } from './Book'
import { exportLog, logCount, sendKey, sendLog, setSendKey } from './log'
import { lastSync, syncProgress } from './sync'
import { BackBar } from './ui'
import { APP_VERSION, installUpdate, publishedVersion } from './version'
import { builtLabel, compareVersions, versionName, type Version } from './version-core'
import { interludesOn, setInterludes } from './interlude'
import { evidenceRemoteAvailable, evidenceState, evidenceSyncOn, evidenceWords, onEvidenceState, setEvidenceSync, syncEvidenceNow } from './evidence-sync.ts'
import { memoryEnabled } from './memory'
import { forgetCourseDrafts } from './socratic'
import { checkForReview, forgetCourseReview, memoryChanged, setReviewSend, useReviewInbox, useReviewSend } from './review-channel'

const courseTitle = (id: string) => findCourse(id)?.title ?? id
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

/** A row of mutually exclusive choices, shown as a segmented control. */
function Choice<K extends keyof Settings>({
  label,
  name,
  options,
  hint,
}: {
  label: string
  name: K
  options: { value: Settings[K]; label: ReactNode }[]
  hint?: string
}) {
  const p = useProgress()
  return (
    <fieldset className="setting">
      <legend>{label}</legend>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={p[name] === o.value}
            onClick={() => setSetting(name, o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="meta">{hint}</p>}
    </fieldset>
  )
}

/**
 * Package ד: the learning memory and the interludes, each can be turned off without deleting anything.
 * Since package ח the memory is on by default (memory.ts), so the switches are always shown.
 */
function AdaptiveSettings() {
  const [, redraw] = useState(0)
  const memoryOn = memoryEnabled()
  const setMemory = (on: boolean) => {
    try {
      localStorage.setItem('academy:memory', on ? 'on' : 'off')
    } catch {
      // stays as it was
    }
    // A send to the weekly review already under way sends no memory after this (review-channel.ts).
    memoryChanged()
    redraw((n) => n + 1)
  }
  return (
    <fieldset className="setting">
      <legend>תרגול לפי מה שכבר ענית</legend>
      <label className="switch-row">
        <input type="checkbox" role="switch" checked={memoryOn} onChange={(e) => setMemory(e.target.checked)} />
        <span>שמור במכשיר אילו תרגילים ענית ואיך, בלי הטקסט שכתבת</span>
      </label>
      <label className="switch-row">
        <input
          type="checkbox"
          role="switch"
          disabled={!memoryOn}
          checked={interludesOn()}
          onChange={(e) => {
            setInterludes(e.target.checked)
            redraw((n) => n + 1)
          }}
        />
        <span>הצע לפעמים תרגיל קצר לפני התרגול של שיעור, לפי מה שכבר ענית</span>
      </label>
      {evidenceRemoteAvailable() && (
        <label className="switch-row">
          <input
            type="checkbox"
            role="switch"
            disabled={!memoryOn}
            checked={evidenceSyncOn()}
            onChange={(e) => {
              setEvidenceSync(e.target.checked)
              redraw((n) => n + 1)
            }}
          />
          <span>סנכרן את הזיכרון גם למכשירים האחרים שלי. נשלח רק מה שענית ואיך, בלי טקסט</span>
        </label>
      )}
      <p className="meta">כיבוי לא מוחק את מה שכבר נשמר במכשיר, וגם לא עותק שכבר נשלח לבדיקה. מרגע הכיבוי הזיכרון לא נשלח יותר. החזרה המרווחת והתרגול הרגיל נשארים כמו שהם.</p>
      {memoryOn && interludesOn() && <PackSettings />}
    </fieldset>
  )
}

/** Package ח: the weekly review. Sending is on by default (the learner's decision); it needs the send key. */
function ReviewRow({ hasKey }: { hasKey: boolean }) {
  const on = useReviewSend()
  const inbox = useReviewInbox()
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const words: Record<string, string> = {
    new: 'הגיעה סקירה חדשה.',
    same: 'אין סקירה חדשה מאז האחרונה.',
    none: 'עוד לא הוכנה סקירה.',
    damaged: 'קובץ הסקירה לא נקרא כראוי, ולכן לא נקלט דבר.',
    denied: 'הבדיקה נדחתה: המפתח לא תקין או שאין לו הרשאה.',
    offline: 'אין חיבור לאינטרנט. נסה שוב כשיש חיבור.',
    skipped: 'צריך קודם מפתח שליחה.',
  }
  const last = inbox.latest ? new Date(inbox.latest.created) : null
  return (
    <>
      <h3 className="settings-h3">משוב וסקירה שבועית</h3>
      <label className="switch-row">
        <input type="checkbox" role="switch" checked={on} onChange={(e) => setReviewSend(e.target.checked)} />
        <span>לשלוח לבדיקה את התשובות שכתבתי, ואת הזיכרון: מה ענית בכל שאלה ואיך</span>
      </label>
      {on && !hasKey && <p className="meta">כדי שהסקירה תקבל משהו, צריך מפתח שליחה.</p>}
      <p className="meta">כיבוי עוצר את השליחה מעכשיו והלאה. מה שכבר נשלח נשאר במאגר הפרטי שלך.</p>
      {on && hasKey && !memoryEnabled() && (
        <p className="meta">
          הזיכרון כבוי, ולכן הסקירה תראה רק את התשובות שכתבת ואת הימים שבהם למדת. כדי שתראה גם איפה ההבנה חזקה ואיפה היא עדיין חלשה, הפעל את הזיכרון.
        </p>
      )}
      <p className="meta">
        {last ? `הסקירה האחרונה הגיעה ב-${last.getDate()}.${last.getMonth() + 1}.${last.getFullYear()}.` : 'עוד לא הגיעה סקירה.'}
      </p>
      <p>
        <a className="btn" href="#/feedback">
          למסך המשובים
        </a>
      </p>
      <button
        className="btn"
        disabled={!hasKey || busy}
        onClick={async () => {
          setBusy(true)
          const r = await checkForReview(true)
          setBusy(false)
          setMsg(words[r] ?? words.offline)
        }}
      >
        {busy ? 'בודק…' : 'לבדוק עכשיו אם הגיעה סקירה'}
      </button>
      {msg && (
        <p className="meta" role="status">
          {msg}
        </p>
      )}
    </>
  )
}

export function SettingsPage() {
  const p = useProgress()
  const [msg, setMsg] = useState<string | null>(null)
  const [logMsg, setLogMsg] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [hasKey, setHasKey] = useState(() => !!sendKey())
  const [keyInput, setKeyInput] = useState('')

  return (
    <main className="page tool settings">
      <BackBar title="הגדרות" settings={false} />
      <VersionRow />

      <section aria-labelledby="s-display">
        <h2 id="s-display" className="settings-h">תצוגה</h2>

        <fieldset className="setting">
          <legend>גופן</legend>
          <div className="font-options" role="radiogroup" aria-label="גופן">
            {(
              [
                ['rubik', 'Rubik', 'ברירת המחדל, ברור ונעים לקריאה'],
                ['system', 'גופן המכשיר', 'הגופן של האייפון או של המחשב'],
                ['heebo', 'Heebo', 'עגול ומודרני'],
                ['frank', 'Frank Ruhl Libre', 'עם תגים, נוח לקריאה ארוכה'],
              ] as const
            ).map(([value, name, desc]) => (
              <button
                key={value}
                role="radio"
                aria-checked={p.font === value}
                className={`font-option font-${value}`}
                onClick={() => setSetting('font', value)}
              >
                <span className="font-sample">טיעון תקף ·  Logic</span>
                <span className="meta">
                  {name} · {desc}
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <Choice
          label="גודל טקסט"
          name="textSize"
          options={[
            { value: 0, label: <span style={{ fontSize: '0.8em' }}>קטן</span> },
            { value: 1, label: 'רגיל' },
            { value: 2, label: <span style={{ fontSize: '1.1em' }}>גדול</span> },
            { value: 3, label: <span style={{ fontSize: '1.2em' }}>ענק</span> },
          ]}
        />

        <Choice
          label="ריווח שורות"
          name="spacing"
          options={[
            { value: 'normal', label: 'רגיל' },
            { value: 'relaxed', label: 'מרווח' },
          ]}
        />

        <Choice
          label="ערכת צבעים"
          name="theme"
          options={[
            { value: 'system', label: 'לפי המכשיר' },
            { value: 'light', label: 'בהירה' },
            { value: 'dark', label: 'כהה' },
          ]}
        />

        <div className="card preview" aria-label="תצוגה מקדימה">
          <p className="eyebrow">תצוגה מקדימה</p>
          <p>
            <strong>טיעון</strong> הוא טענה אחת או יותר שמוצעות כסיבה לקבל טענה אחרת. למשל: ״הכביש רטוב, לכן כנראה ירד
            גשם״.
          </p>
        </div>
      </section>

      <section aria-labelledby="s-book">
        <h2 id="s-book" className="settings-h">תצוגת השיעור</h2>
        <p className="meta">
          שתי בחירות נפרדות. המבנה קובע אם השיעור נקרא בגלילה אחת רציפה, או בכרטיסיות לפי נושאים, שמדפדפים ביניהן בכפתורים,
          בחצים במקלדת או בהחלקה באייפון. הסגנון קובע אם השיעור מוצג בעיצוב הרגיל, או בעיצוב ספר שקט על רקע בגוון נייר. במחשב
          ובסגנון ספר אפשר לשנות את שתיהן גם מתוך השיעור, בכפתור ״תצוגה״.
        </p>
        <ViewChoices />
        <h3 className="settings-h3">הגדרות הקריאה בסגנון ספר</h3>
        <BookControls />
      </section>

      <section aria-labelledby="s-learn">
        <h2 id="s-learn" className="settings-h">למידה</h2>

        <fieldset className="setting">
          <legend>מונחים לחיצים בהסבר</legend>
          <label className="switch-row">
            <input
              type="checkbox"
              role="switch"
              checked={p.termLinks}
              onChange={(e) => setSetting('termLinks', e.target.checked)}
            />
            <span>סמן מונחים מהמילון בקו מנוקד, כך שלחיצה עליהם תפתח את ההגדרה</span>
          </label>
        </fieldset>

        <Choice
          label="שאלות בכל סבב חזרה"
          name="reviewSize"
          options={[
            { value: 5, label: '5' },
            { value: 10, label: '10' },
            { value: 20, label: '20' },
          ]}
        />
        <AdaptiveSettings />
      </section>

      <section aria-labelledby="s-backup">
        <h2 id="s-backup" className="settings-h">גיבוי ושחזור</h2>
        <p className="meta">
          ההתקדמות, התשובות שכתבת, ההערות וההגדרות נשמרים במכשיר הזה. כשהסנכרון פועל, גם ההתקדמות, התשובות שכתבת
          וההערות נשמרות במאגר הפרטי שלך, וההגדרות נשארות במכשיר. מדי פעם כדאי לשמור עותק, למשל ב״קבצים״ או ב-iCloud.
        </p>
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

      <section aria-labelledby="s-log">
        <h2 id="s-log" className="settings-h">יומן למידה</h2>
        <p className="meta">
          כל תשובה שאתה נותן, בכל הקורסים, נרשמת ביומן במכשיר: מה ענית, אם צדקת, באיזה שיעור ובאיזו מיומנות. שלח אותו ל-Claude,
          ושאל איפה אתה טועה. במכשיר שמורות עכשיו {logCount()} תשובות. תשובות שכבר נשלחו נשארות במאגר הפרטי שלך, ונמחקות מהמכשיר אחרי
          חודשיים.
        </p>
        <div className="backup-actions">
          <button
            className="btn primary"
            disabled={!hasKey || sending}
            onClick={async () => {
              setSending(true)
              const r = await sendLog()
              setSending(false)
              setLogMsg(r)
            }}
          >
            {sending ? 'שולח…' : 'שליחת היומן ל-Claude'}
          </button>
          <button className="btn" onClick={() => exportLog()}>
            ייצוא לקובץ
          </button>
        </div>
        {logMsg && (
          <p className="meta" role="status">
            {logMsg}
          </p>
        )}
        <details className="send-key">
          <summary>{hasKey ? 'מפתח השליחה שמור. החלפה או מחיקה' : 'מפתח שליחה: הדבק פעם אחת'}</summary>
          <p className="meta">המפתח נשמר רק במכשיר הזה, ולא נכלל בגיבוי. השאר ריק ושמור כדי למחוק אותו.</p>
          <input
            type="password"
            dir="ltr"
            autoComplete="off"
            aria-label="מפתח שליחה"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
          />
          <button
            className="btn"
            onClick={() => {
              setSendKey(keyInput)
              setHasKey(!!sendKey())
              setKeyInput('')
              setLogMsg(sendKey() ? 'המפתח נשמר.' : 'המפתח נמחק.')
              if (sendKey()) void syncProgress() // a new key on this device pulls the progress at once
            }}
          >
            שמירה
          </button>
        </details>
        <SyncRow hasKey={hasKey} />
        <ReviewRow hasKey={hasKey} />
      </section>

      <section aria-labelledby="s-reset">
        <h2 id="s-reset" className="settings-h">התחלה מחדש</h2>
        <p className="meta">
          מוחק את ההתקדמות, התשובות, ההערות והחזרה המרווחת בקורס ״{courseMeta.title}״. קורסים אחרים וההגדרות נשמרים.
        </p>
        <button
          className="btn danger"
          onClick={() => {
            if (!confirm(`למחוק את ההתקדמות בקורס ״${courseMeta.title}״? אי אפשר לבטל את הפעולה. כדאי לשמור גיבוי קודם.`))
              return
            const course = currentCourseId()
            resetProgress()
            // The open answers of the course and their feedback go too, and are not sent to the weekly review.
            if (course) forgetCourseReview(course)
            // Drafts of open steps written before the reset do not come back in the same boxes.
            if (course) forgetCourseDrafts(course)
            setMsg('ההתקדמות אופסה.')
          }}
        >
          איפוס ההתקדמות
        </button>
      </section>
    </main>
  )
}

/** The version on this device, and whether it is the one published now. */
function VersionRow() {
  const [published, setPublished] = useState<Version | null | 'checking'>('checking')
  const [updating, setUpdating] = useState<'no' | 'busy' | 'failed'>('no')
  const look = () => {
    setPublished('checking')
    void publishedVersion().then(setPublished)
  }
  useEffect(() => {
    void publishedVersion().then(setPublished)
  }, [])
  const state = published === 'checking' ? 'checking' : compareVersions(APP_VERSION, published)
  return (
    <section aria-labelledby="s-version">
      <h2 id="s-version" className="settings-h">גרסת האפליקציה</h2>
      <p className="version-now">
        <strong>גרסה {versionName(APP_VERSION)}</strong> <span className="meta">מ-{builtLabel(APP_VERSION)}</span>
      </p>
      <p className="meta" role="status">
        {state === 'checking'
          ? 'בודק אם יש גרסה חדשה יותר…'
          : state === 'latest'
            ? '✓ זו הגרסה האחרונה שפורסמה.'
            : state === 'old'
              ? `פורסמה גרסה חדשה יותר: גרסה ${versionName(published as Version)}.`
              : 'אי אפשר לבדוק כרגע אם יש גרסה חדשה יותר, כי אין חיבור לאתר.'}
      </p>
      {state === 'old' ? (
        <button
          className="btn primary"
          disabled={updating === 'busy'}
          onClick={async () => {
            setUpdating('busy')
            if (!(await installUpdate())) setUpdating('failed')
          }}
        >
          {updating === 'busy' ? 'מעדכן…' : 'עדכון עכשיו'}
        </button>
      ) : (
        <button className="btn" disabled={state === 'checking'} onClick={look}>
          בדיקה חוזרת
        </button>
      )}
      {updating === 'failed' && (
        <p className="meta" role="status">
          העדכון לא הצליח כרגע. סגור את האפליקציה, פתח אותה שוב ונסה עוד פעם.
        </p>
      )}
    </section>
  )
}

/** Progress sync between devices: when it last ran, and a button to run it now. */
function SyncRow({ hasKey }: { hasKey: boolean }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const last = lastSync()
  return (
    <div className="sync-row">
      <h3 className="setting-title">סנכרון בין המחשב לטלפון</h3>
      <p className="meta">
        {!hasKey
          ? 'כדי שההתקדמות תעבור בין המכשירים, שמור את מפתח השליחה גם במכשיר הזה.'
          : `ההתקדמות מסתנכרנת לבד כשפותחים את האפליקציה ובסוף כל שיעור.${last ? ` סנכרון אחרון: ${new Date(last).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}.` : ''}`}
      </p>
      {hasKey && (
        <button
          className="btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            const r = await syncProgress()
            setBusy(false)
            setMsg(
              r === 'synced'
                ? 'ההתקדמות מסונכרנת.'
                : r === 'denied'
                  ? 'הסנכרון נדחה: למפתח אין הרשאה למאגר, או שפג תוקפו.'
                  : r === 'blocked'
                    ? 'קובץ ההתקדמות במאגר לא נקרא כראוי, ולכן לא נשמר עליו דבר. ההתקדמות במכשיר הזה שמורה.'
                    : r === 'held'
                      ? 'ההתקדמות במכשיר הזה לא נקראה או לא נשמרה כראוי, ולכן לא שלחנו אותה. ההתקדמות במאגר לא השתנתה.'
                    : 'אין חיבור כרגע. הסנכרון יקרה בפעם הבאה שיהיה חיבור.',
            )
          }}
        >
          {busy ? 'מסנכרן…' : 'סנכרון עכשיו'}
        </button>
      )}
      {msg && (
        <p className="meta" role="status">
          {msg}
        </p>
      )}
      <EvidenceLine />
    </div>
  )
}

/** Package ג4: the memory's sync, apart from the progress's. Shown only when it was turned on. */
function EvidenceLine() {
  const [, redraw] = useState(0)
  useEffect(() => onEvidenceState(() => redraw((n) => n + 1)), [])
  if (!evidenceSyncOn()) return null
  return (
    <>
      <p className="meta" role="status">
        {evidenceWords(evidenceState())}.
      </p>
      <button className="btn" onClick={() => void syncEvidenceNow()}>
        סנכרון הזיכרון עכשיו
      </button>
    </>
  )
}
