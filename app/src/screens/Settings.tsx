import { useEffect, useState, type ReactNode } from 'react'
import { restoreUnfinished } from '../storage/backup'
import { getStorageProblem, progressInaccessible, setSetting, unreadableText, useProgress, type Settings } from '../storage/progress'
import { BookControls } from '../lesson/Book'
import { PackList } from './PackSettings'
import { sendKey } from '../storage/log'
import { useLastSync, useSyncStopped } from '../storage/sync'
import { BackBar } from '../ui/ui'
import { APP_VERSION, installUpdate, publishedVersion } from '../ui/version'
import { builtLabel, compareVersions, versionName, type Version } from '../ui/version-core'
import { interludesOn, setInterludes } from '../memory/interlude'
import { memoryEnabled } from '../memory/memory'
import { SyncAndBackup } from './SettingsSync'
import { Advanced } from './SettingsAdvanced'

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
export function whenLabel(iso: string): string {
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

export function Switch({ on, disabled, onChange, children }: { on: boolean; disabled?: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="switch-row">
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}
