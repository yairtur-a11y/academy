import { useState } from 'react'
import { progressIn, resetProgress, useProgress } from '../storage/progress'
import { catalog } from '../content'
import { sendKey, setSendKey } from '../storage/log'
import { memoryEnabled } from '../memory/memory'
import { forgetCourseDrafts } from '../memory/socratic'
import { forgetCourseReview, memoryChanged, setReviewSend, useReviewSend } from '../teacher/review-channel'
import { Switch } from './Settings'
import { SYNC_WORDS, syncEverything, courseTitle } from './SettingsSync'

// ---------- advanced ----------

export function Advanced() {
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
