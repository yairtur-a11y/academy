import { useState, type ReactNode } from 'react'
import {
  exportProgress,
  importProgress,
  resetProgress,
  setSetting,
  useProgress,
  type Settings,
} from './progress'
import { courseMeta } from './content'
import { BookControls, ViewChoices } from './Book'
import { exportLog, logCount, sendKey, sendLog, setSendKey } from './log'
import { lastSync, syncProgress } from './sync'
import { BackBar } from './ui'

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
          בחצים במקלדת או בהחלקה באייפון. הסגנון קובע אם השיעור מוצג בעיצוב הרגיל, או בעיצוב ספר שקט על רקע בגוון נייר. אפשר
          לשנות את שתיהן גם מתוך השיעור, בכפתור ״תצוגה״.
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
      </section>

      <section aria-labelledby="s-backup">
        <h2 id="s-backup" className="settings-h">גיבוי ושחזור</h2>
        <p className="meta">
          ההתקדמות, התשובות שכתבת, ההערות וההגדרות נשמרים רק במכשיר הזה. מדי פעם כדאי לשמור עותק, למשל ב״קבצים״ או
          ב-iCloud.
        </p>
        <div className="backup-actions">
          <button className="btn" onClick={() => exportProgress()}>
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
                if (!confirm('השחזור יחליף את ההתקדמות הנוכחית במכשיר. להמשיך?')) return
                setMsg((await importProgress(f)) ?? 'ההתקדמות שוחזרה.')
              }}
            />
          </label>
        </div>
        {msg && (
          <p className="meta" role="status">
            {msg}
          </p>
        )}
      </section>

      <section aria-labelledby="s-log">
        <h2 id="s-log" className="settings-h">יומן למידה</h2>
        <p className="meta">
          כל תשובה שאתה נותן, בכל הקורסים, נרשמת ביומן במכשיר: מה ענית, אם צדקת, באיזה שיעור ובאיזו מיומנות. שלח אותו ל-Claude,
          ושאל איפה אתה טועה. עד עכשיו נרשמו {logCount()} תשובות.
        </p>
        <div className="backup-actions">
          <button
            className="btn primary"
            disabled={!hasKey || sending}
            onClick={async () => {
              setSending(true)
              const r = await sendLog()
              setSending(false)
              setLogMsg(r.message)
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
            resetProgress()
            setMsg('ההתקדמות אופסה.')
          }}
        >
          איפוס ההתקדמות
        </button>
      </section>
    </main>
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
    </div>
  )
}
