// Package ה: personal packs in the settings. Shown only while the memory and the interludes are on. A pack is
// a file chosen on this device; nothing is downloaded or sent. Each pack can be rolled back, and the list
// shows what changed and when.
import { useState } from 'react'
import { importPackText, rollback, usePacks } from './packs'

const ACTION: Record<string, string> = { import: 'נקלטה', replace: 'הוחלפה בחבילה חדשה', rollback: 'בוטלה', restore: 'חזרה לפעול' }
const STATUS: Record<string, string> = { active: 'פעילה', replaced: 'הוחלפה', 'rolled-back': 'בוטלה' }
const date = (at: string) => new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' })

/** The import check's reasons, in plain Hebrew. */
function why(message: string): string {
  const map: [RegExp, string][] = [
    [/expired/, 'פג התוקף שלה'],
    [/another course/, 'היא שייכת לקורס אחר'],
    [/target changed/, 'השיעור שהיא נשענת עליו השתנה מאז שהוכנה'],
    [/no interludes/, 'בקורס הזה אין תרגיל משולב שהיא יכולה להצטרף אליו'],
    [/not supported/, 'הגרסה שלה חדשה מדי לאפליקציה'],
    [/already has this id/, 'יש כבר חבילה אחרת עם אותו מזהה'],
    [/not a pack/, 'הקובץ אינו קובץ חבילה'],
  ]
  for (const [re, he] of map) if (re.test(message)) return `החבילה לא נקלטה, כי ${he}.`
  return message.startsWith('החבילה') ? message : 'החבילה לא נקלטה, כי הקובץ לא עבר את הבדיקה.'
}

export function PackSettings() {
  const state = usePacks()
  const [msg, setMsg] = useState<string | null>(null)
  const [now] = useState(() => Date.now())
  const entries = Object.entries(state.packs).sort(([, a], [, b]) => (a.pack.created < b.pack.created ? 1 : -1))
  return (
    <div className="packs">
      <p className="eyebrow">חבילות אישיות</p>
      <p className="meta">
        אחרי סקירה שבועית אפשר לקבל קובץ עם תרגילים שהוכנו לפי מה שענית. הקובץ נשמר רק במכשיר הזה, והתרגילים שלו מוצעים
        במקום התרגיל המשולב הרגיל, באותה נקודה ובאותה מכסה.
      </p>
      <label className="btn ghost small packs-file">
        ייבוא חבילה מקובץ
        <input
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            const r = await importPackText(await f.text())
            setMsg(r.ok ? r.message : why(r.message))
          }}
        />
      </label>
      {msg && (
        <p className="meta" role="status">
          {msg}
        </p>
      )}
      {entries.length > 0 && (
        <ul className="packs-list">
          {entries.map(([id, e]) => (
            <li key={id}>
              <span>
                {e.pack.reason} · עד {date(e.pack.validUntil)} · {Date.parse(e.pack.validUntil) <= now ? 'פג תוקף' : STATUS[e.status]}
              </span>
              {e.status === 'active' && (
                <button className="btn small" onClick={() => rollback(id)}>
                  בטל
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {state.history.length > 0 && (
        <details className="disclosure">
          <summary>היסטוריית השינויים</summary>
          <ul className="disclosure-body packs-list">
            {state.history
              .slice()
              .reverse()
              .map((h, i) => (
                <li key={i}>
                  {date(h.at)}: {state.packs[h.pack]?.pack.reason ?? h.pack} {ACTION[h.action]}
                </li>
              ))}
          </ul>
        </details>
      )}
    </div>
  )
}
