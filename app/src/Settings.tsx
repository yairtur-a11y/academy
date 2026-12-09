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
import { exportLog, logCount } from './log'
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
                ['system', 'גופן המכשיר', 'ברירת המחדל של האייפון'],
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
          כל תשובה שאתה נותן, בכל הקורסים, נרשמת ביומן במכשיר: מה ענית, אם צדקת, באיזה שיעור ובאיזו מיומנות. שמור את
          הקובץ בתיקייה שמסתנכרנת למחשב, ושאל את Claude איפה אתה טועה. עד עכשיו נרשמו {logCount()} תשובות.
        </p>
        <div className="backup-actions">
          <button className="btn" onClick={() => exportLog()}>
            ייצוא יומן למידה
          </button>
        </div>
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
