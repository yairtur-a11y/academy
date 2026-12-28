import { useEffect, useState, type ReactNode } from 'react'
import { applyAnyBackup, exportBackup, exportRescue, readAnyBackup, releaseRestore, restoreUnfinished } from './backup'
import {
  coursesKept,
  currentSettings,
  exportUnreadable,
  getStorageProblem,
  progressIn,
  progressInaccessible,
  progressWritable,
  releaseUnreadable,
  resetProgress,
  setSetting,
  skippedNote,
  unreadableText,
  useProgress,
  type Settings,
} from './progress'
import { catalog, findCourse } from './content'
import { BookControls } from './Book'
import { PackList } from './PackSettings'
import { autoSendLog, sendKey, setSendKey } from './log'
import { syncProgress, useLastSync, useSyncStopped, type SyncResult } from './sync'
import { BackBar } from './ui'
import { APP_VERSION, installUpdate, publishedVersion } from './version'
import { builtLabel, compareVersions, versionName, type Version } from './version-core'
import { interludesOn, setInterludes } from './interlude'
import { evidenceRemoteAvailable, evidenceSyncOn, setEvidenceSync, syncEvidenceNow } from './evidence-sync.ts'
import { memoryEnabled } from './memory'
import { forgetCourseDrafts } from './socratic'
import { checkForReview, forgetCourseReview, memoryChanged, sendForReview, setReviewSend, useReviewSend } from './review-channel'

// The settings (the owner, 28.12.2026): a short first screen with the state of the app and four topics. Each topic
// opens a screen of its own (#/settings/display, /learn, /sync, /advanced). What happens by itself has no button here:
// the log and the review are sent and fetched on their own, and personal packs arrive with the review.

const PARTS = { display: 'קריאה ותצוגה', learn: 'למידה ותרגול', sync: 'סנכרון וגיבוי', advanced: 'מתקדם' } as const
type Part = keyof typeof PARTS

export function SettingsPage({ part }: { part?: string }) {
  const open = part && Object.hasOwn(PARTS, part) ? (part as Part) : null
  return (
    <main className="page tool settings">
      <BackBar title={open ? PARTS[open] : 'הגדרות'} settings={false} top />
      {open && (
        <a className="btn small go settings-back" href="#/settings">
          <span aria-hidden="true">→</span> לכל ההגדרות
        </a>
      )}
      {open === 'display' ? <Display /> : open === 'learn' ? <Learn /> : open === 'sync' ? <SyncAndBackup /> : open === 'advanced' ? <Advanced /> : <Overview />}
    </main>
  )
}

// ---------- the first screen ----------

const THEMES = { system: 'צבעים לפי המכשיר', light: 'בהיר', dark: 'כהה' } as const
const SIZES = ['טקסט קטן', 'טקסט רגיל', 'טקסט גדול', 'טקסט ענק'] as const

function Overview() {
  const p = useProgress()
  const stopped = useSyncStopped()
  const rows: [Part, string][] = [
    ['display', `${SIZES[p.textSize]} · ${THEMES[p.theme]}`],
    ['learn', `${p.reviewSize} שאלות בכל סבב חזרה`],
    ['sync', !sendKey() ? 'הסנכרון לא מחובר' : stopped ? 'הסנכרון נעצר' : 'הסנכרון פועל'],
    ['advanced', 'מפתח השליחה, פרטיות ואיפוס'],
  ]
  const published = usePublishedVersion()
  const state = published === 'checking' ? 'checking' : compareVersions(APP_VERSION, published)
  return (
    <>
      <StatusCard newer={state === 'old' ? (published as Version) : null} />
      <nav aria-label="נושאי ההגדרות">
        <ul className="row-list settings-rows">
          {rows.map(([id, now]) => (
            <li key={id}>
              <a href={`#/settings/${id}`}>
                <span>
                  <span className="row-title">{PARTS[id]}</span>
                  <span className="meta">{now}</span>
                </span>
                <span aria-hidden="true">←</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p className="meta settings-version">
        גרסה {versionName(APP_VERSION)}
        {state === 'latest' && ', הגרסה האחרונה'}
        <br />
        פורסמה ב-{builtLabel(APP_VERSION)}
      </p>
    </>
  )
}

/** The version published now: null when the site cannot be reached. Checked on every visit to the settings. */
function usePublishedVersion() {
  const [published, setPublished] = useState<Version | null | 'checking'>('checking')
  useEffect(() => {
    void publishedVersion().then(setPublished)
  }, [])
  return published
}

/** "היום ב-12:25", "אתמול ב-9:10" or "ב-3.12.2026". */
function whenLabel(iso: string): string {
  const d = new Date(iso)
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((day(new Date()) - day(d)) / 86_400_000)
  const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
  return days === 0 ? `היום ב-${time}` : days === 1 ? `אתמול ב-${time}` : `ב-${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}

/** One line on whether everything is saved. When something needs the learner, it says what, with one button that handles it. */
function StatusCard({ newer }: { newer: Version | null }) {
  useProgress()
  const stopped = useSyncStopped()
  const last = useLastSync()
  const [updating, setUpdating] = useState<'no' | 'busy' | 'failed'>('no')
  const card = (ok: boolean, title: string, text: ReactNode, action?: ReactNode) => (
    <section className={`settings-status${ok ? '' : ' warn'}`} role="status">
      <strong>
        {ok && <span aria-hidden="true">✓ </span>}
        {title}
      </strong>
      <span>{text}</span>
      {action}
    </section>
  )
  const link = (to: Part, name: string) => (
    <a className="btn" href={`#/settings/${to}`}>
      {name}
    </a>
  )
  if (restoreUnfinished() || progressInaccessible() || unreadableText() !== null)
    return card(false, 'יש בעיה בהתקדמות השמורה', 'ההסבר ומה אפשר לעשות נמצאים במסך הסנכרון והגיבוי.', link('sync', 'לפרטים ולטיפול'))
  const storage = getStorageProblem()
  if (storage) return card(false, 'יש בעיה בשמירה במכשיר', storage, link('sync', 'לשמירת גיבוי'))
  if (stopped === 'denied')
    return card(false, 'הסנכרון נעצר', 'מפתח השליחה כבר לא מתקבל. ההתקדמות נשמרת במכשיר הזה בלבד, עד שתחליף אותו.', link('advanced', 'להחלפת המפתח'))
  if (stopped === 'blocked')
    return card(false, 'הסנכרון נעצר', 'קובץ ההתקדמות ברשת לא נקרא כראוי. ההתקדמות נשמרת במכשיר הזה. כדאי לבקש מ-Claude לבדוק את הקובץ.')
  if (newer)
    return card(
      false,
      `יש גרסה חדשה: ${versionName(newer)}`,
      updating === 'failed' ? 'העדכון לא הצליח כרגע. סגור את האפליקציה, פתח אותה שוב ונסה עוד פעם.' : 'ההתקדמות שלך נשמרת גם אחרי העדכון.',
      <button
        className="btn primary"
        disabled={updating === 'busy'}
        onClick={async () => {
          setUpdating('busy')
          if (!(await installUpdate())) setUpdating('failed')
        }}
      >
        {updating === 'busy' ? 'מעדכן…' : 'עדכון עכשיו'}
      </button>,
    )
  if (!sendKey())
    return card(false, 'ההתקדמות נשמרת רק במכשיר הזה', 'כדי שהיא תעבור גם למכשירים האחרים שלך, צריך להוסיף מפתח שליחה.', link('advanced', 'להוספת מפתח'))
  if (!last) return card(true, 'ההתקדמות נשמרת במכשיר', 'הסנכרון הראשון עוד לא הסתיים.')
  return card(true, 'ההתקדמות שמורה ומסונכרנת', `הסנכרון האחרון היה ${whenLabel(last)}.`)
}

// ---------- reading and display ----------

/** A row of mutually exclusive choices, shown as a segmented control. */
function Choice<K extends keyof Settings>({
  label,
  name,
  options,
  hint,
  value,
}: {
  label: string
  name: K
  options: { value: Settings[K]; label: ReactNode }[]
  hint?: string
  /** Shown as chosen, when it is not simply the saved value. */
  value?: Settings[K]
}) {
  const p = useProgress()
  const chosen = value ?? p[name]
  return (
    <fieldset className="setting">
      <legend>{label}</legend>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={chosen === o.value}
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

function Display() {
  const p = useProgress()
  // The two fonts that were removed on 28.12.2026 may still be saved on a device; they are shown as Rubik (App.tsx).
  const font = p.font === 'frank' ? 'frank' : 'rubik'
  return (
    <>
      <div className="card preview" aria-label="תצוגה מקדימה">
        <p>
          <strong>טיעון</strong> הוא טענה אחת או יותר שמוצעות כסיבה לקבל טענה אחרת. למשל: ״הכביש רטוב, לכן כנראה ירד גשם״.
        </p>
      </div>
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
        label="גופן"
        name="font"
        value={font}
        options={[
          { value: 'rubik', label: <span style={{ fontFamily: 'Rubik' }}>Rubik</span> },
          { value: 'frank', label: <span style={{ fontFamily: 'Frank Ruhl Libre' }}>Frank Ruhl</span> },
        ]}
      />
      <Choice
        label="צבעים"
        name="theme"
        options={[
          { value: 'system', label: 'לפי המכשיר' },
          { value: 'light', label: 'בהיר' },
          { value: 'dark', label: 'כהה' },
        ]}
      />
      <Choice
        label="מבנה השיעור"
        name="cards"
        options={[
          { value: false, label: 'גלילה' },
          { value: true, label: 'כרטיסיות' },
        ]}
        hint={p.cards ? 'כל נושא מוצג בכרטיסייה משלו, ומדפדפים ביניהן.' : 'ההסבר מוצג ברצף, וגוללים לאורכו.'}
      />
      <Choice
        label="סגנון השיעור"
        name="bookLook"
        options={[
          { value: false, label: 'רגיל' },
          { value: true, label: 'ספר' },
        ]}
        hint={p.bookLook ? 'השיעור מוצג על רקע בגוון נייר, עם גופן וגודל משלו:' : undefined}
      />
      {p.bookLook && <BookControls />}
    </>
  )
}

// ---------- learning and practice ----------

function Learn() {
  const [, redraw] = useState(0)
  const memoryOn = memoryEnabled()
  return (
    <>
      <Choice
        label="שאלות בכל סבב חזרה"
        name="reviewSize"
        options={[
          { value: 5, label: '5' },
          { value: 10, label: '10' },
          { value: 20, label: '20' },
        ]}
      />
      <fieldset className="setting">
        <legend>תרגיל קצר לפני התרגול</legend>
        <Switch
          on={memoryOn && interludesOn()}
          disabled={!memoryOn}
          onChange={(on) => {
            setInterludes(on)
            redraw((n) => n + 1)
          }}
        >
          הצע לי לפעמים תרגיל קצר לפני התרגול של שיעור, לפי מה שכבר עניתי
        </Switch>
        {!memoryOn && <p className="meta">כדי להפעיל את זה, צריך להפעיל קודם את זיכרון הלמידה במסך ״מתקדם״.</p>}
        {memoryOn && interludesOn() && <PackList />}
      </fieldset>
    </>
  )
}

function Switch({ on, disabled, onChange, children }: { on: boolean; disabled?: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="switch-row">
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

// ---------- sync and backup ----------

const SYNC_WORDS: Record<SyncResult, string> = {
  synced: 'ההתקדמות מסונכרנת.',
  denied: 'הסנכרון נדחה: למפתח אין הרשאה למאגר, או שפג תוקפו.',
  blocked: 'קובץ ההתקדמות במאגר לא נקרא כראוי, ולכן לא נשמר עליו דבר. ההתקדמות במכשיר הזה שמורה.',
  held: 'ההתקדמות במכשיר הזה לא נקראה או לא נשמרה כראוי, ולכן לא שלחנו אותה. ההתקדמות במאגר לא השתנתה.',
  offline: 'אין חיבור כרגע. הסנכרון יקרה בפעם הבאה שיהיה חיבור.',
  skipped: 'כדי לסנכרן צריך קודם להוסיף מפתח שליחה.',
}

/** Everything that also runs by itself: the progress, the answers log, the review both ways, and the memory when its sync is on. */
async function syncEverything(): Promise<string> {
  const [progress, log, , review] = await Promise.all([
    syncProgress(),
    autoSendLog(),
    sendForReview(true),
    checkForReview(true),
    evidenceSyncOn() ? syncEvidenceNow() : null,
  ])
  const more =
    progress !== 'synced' ? '' : log === 'failed' || log === 'denied' ? ' יומן התשובות לא נשלח הפעם, והוא יישלח בפעם הבאה.' : review === 'new' ? ' הגיע משוב חדש, והוא במסך המשובים.' : ''
  return SYNC_WORDS[progress] + more
}

function SyncAndBackup() {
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

// ---------- advanced ----------

function Advanced() {
  return (
    <>
      <KeySection />
      <Privacy />
      <Reset />
    </>
  )
}

function KeySection() {
  const [hasKey, setHasKey] = useState(() => !!sendKey())
  const [typed, setTyped] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const save = async (key: string) => {
    try {
      setSendKey(key)
    } catch {
      setMsg('המפתח לא נשמר, כי הדפדפן לא מאפשר לשמור במכשיר.')
      return
    }
    setHasKey(!!sendKey())
    setTyped('')
    if (!sendKey()) return setMsg('המפתח נמחק. הסנכרון והשליחה הופסקו במכשיר הזה.')
    setMsg('המפתח נשמר. מסנכרן…')
    // A new key on this device pulls the progress at once.
    setMsg(await syncEverything().catch(() => SYNC_WORDS.offline))
  }
  return (
    <section aria-labelledby="s-key">
      <h2 id="s-key" className="settings-h3">
        מפתח שליחה
      </h2>
      <p className="meta">
        {hasKey
          ? 'יש מפתח שמור במכשיר הזה. כדי להחליף אותו, הדבק מפתח חדש.'
          : 'המפתח מחבר את המכשיר הזה למאגר הפרטי שלך. מדביקים אותו פעם אחת, והוא נשמר רק במכשיר.'}
      </p>
      <form
        className="send-key"
        onSubmit={(e) => {
          e.preventDefault()
          if (typed.trim()) void save(typed)
          else setMsg('קודם צריך להדביק מפתח.')
        }}
      >
        <input type="password" dir="ltr" autoComplete="off" aria-label="מפתח שליחה" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <div className="backup-actions">
          <button className="btn">{hasKey ? 'החלפת המפתח' : 'שמירת המפתח'}</button>
          {hasKey && (
            <button
              type="button"
              className="btn"
              onClick={() => confirm('למחוק את המפתח מהמכשיר הזה? הסנכרון והמשובים יפסיקו לפעול כאן, עד שתדביק מפתח שוב.') && void save('')}
            >
              מחיקת המפתח
            </button>
          )}
        </div>
      </form>
      {msg && (
        <p className="meta" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}

/** The memory and the sending to the weekly review. Each can be turned off without deleting anything. */
function Privacy() {
  const [, redraw] = useState(0)
  const send = useReviewSend()
  const memoryOn = memoryEnabled()
  return (
    <section aria-labelledby="s-privacy">
      <h2 id="s-privacy" className="settings-h3">
        מה נשמר ומה נשלח
      </h2>
      <Switch
        on={memoryOn}
        onChange={(on) => {
          try {
            localStorage.setItem('academy:memory', on ? 'on' : 'off')
          } catch {
            // stays as it was
          }
          // A send to the weekly review already under way sends no memory after this (review-channel.ts).
          memoryChanged()
          redraw((n) => n + 1)
        }}
      >
        זיכרון למידה: לשמור במכשיר אילו תרגילים עניתי ואיך, כדי להתאים לי תרגול
      </Switch>
      <Switch on={send} onChange={setReviewSend}>
        משוב וסקירה שבועית: לשלוח לבדיקה את התשובות שכתבתי ואת זיכרון הלמידה
      </Switch>
      {evidenceRemoteAvailable() && (
        <Switch
          on={evidenceSyncOn()}
          disabled={!memoryOn}
          onChange={(on) => {
            setEvidenceSync(on)
            redraw((n) => n + 1)
          }}
        >
          לסנכרן את זיכרון הלמידה גם למכשירים האחרים שלי
        </Switch>
      )}
      <p className="meta">כיבוי עוצר מעכשיו והלאה, ולא מוחק את מה שכבר נשמר או נשלח. הכול נשלח רק למאגר הפרטי שלך.</p>
    </section>
  )
}

/** Has the learner done anything in this course on this device? */
const hasProgress = (id: string) => {
  const c = progressIn(id)
  return !!c.active || c.completed.length > 0 || [c.choices, c.submitted, c.quiz, c.writing, c.notes, c.srs, c.tools].some((x) => Object.keys(x).length > 0)
}

function Reset() {
  useProgress()
  const [picked, setPicked] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const courses = catalog.filter((c) => hasProgress(c.id))
  return (
    <section aria-labelledby="s-reset">
      <h2 id="s-reset" className="settings-h3">
        איפוס קורס
      </h2>
      <p className="meta">מוחק את ההתקדמות, התשובות, ההערות והחזרה המרווחת בקורס אחד, בכל המכשירים המסונכרנים. שאר הקורסים וההגדרות נשארים.</p>
      {courses.length === 0 ? (
        <p className="meta">אין כרגע קורס עם התקדמות שאפשר לאפס.</p>
      ) : (
        <div className="reset-row">
          <select
            aria-label="הקורס לאיפוס"
            value={picked}
            onChange={(e) => {
              setPicked(e.target.value)
              setMsg(null)
            }}
          >
            <option value="">בחר קורס</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <button
            className="btn danger"
            disabled={!courses.some((c) => c.id === picked)}
            onClick={() => {
              const name = courseTitle(picked)
              if (!confirm(`למחוק את ההתקדמות בקורס ״${name}״? אי אפשר לבטל את הפעולה. כדאי לשמור גיבוי קודם.`)) return
              resetProgress(picked)
              // The open answers of the course and their feedback go too, and are not sent to the weekly review.
              forgetCourseReview(picked)
              // Drafts of open steps written before the reset do not come back in the same boxes.
              forgetCourseDrafts(picked)
              setPicked('')
              setMsg(`ההתקדמות בקורס ״${name}״ אופסה.`)
            }}
          >
            איפוס
          </button>
        </div>
      )}
      {msg && (
        <p className="meta" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}
