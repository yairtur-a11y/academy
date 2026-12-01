import { useEffect, useState } from 'react'
import { getLesson, lessons, units, lessonScreens } from './content'
import { useRegisterSW } from 'virtual:pwa-register/react'
import {
  dismissStorageProblem,
  exportProgress,
  getStorageProblem,
  importProgress,
  useProgress,
  type Progress,
} from './progress'
import { LessonView } from './Lesson'
import { GlossaryPage, NotesPage, ReviewPage, SummariesPage, TermSheet } from './Tools'
import { dueQuestionIds } from './progress'
import { TextSizeButton, go } from './ui'

// Hash routes: #/  ·  #/syllabus  ·  #/lesson/<id>/<step>  ·  #/lesson/<id>/done
function useRoute() {
  const [hash, setHash] = useState(() => location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean)
}

function continueTarget(p: Progress): string {
  if (p.active && getLesson(p.active.lessonId)) return `lesson/${p.active.lessonId}/${p.active.step}`
  const next = lessons.find((l) => !p.completed.includes(l.id))
  return next ? `lesson/${next.id}/0` : 'syllabus'
}

export default function App() {
  const route = useRoute()
  const p = useProgress()
  const problem = getStorageProblem()

  useEffect(() => {
    document.documentElement.dataset.size = String(p.textSize)
  }, [p.textSize])

  let view
  if (route[0] === 'lesson' && route[1] && getLesson(route[1])) {
    const lesson = getLesson(route[1])!
    const screens = lessonScreens(lesson)
    const step = route[2] === 'done' ? 'done' : Math.min(Math.max(Number(route[2]) || 0, 0), screens.length - 1)
    view = <LessonView key={lesson.id} lesson={lesson} step={step} />
  } else if (route[0] === 'syllabus') view = <Syllabus />
  else if (route[0] === 'glossary') view = <GlossaryPage />
  else if (route[0] === 'summaries') view = <SummariesPage />
  else if (route[0] === 'notes') view = <NotesPage />
  else if (route[0] === 'review') view = <ReviewPage key={location.hash} />
  else view = <Home />

  return (
    <>
      {problem && (
        <div className="banner" role="alert">
          <span>{problem}</span>
          <button className="link" onClick={dismissStorageProblem}>
            סגור
          </button>
        </div>
      )}
      {view}
      <TermSheet />
      <UpdatePrompt />
    </>
  )
}

/** Tells the learner when the app works offline, and asks before switching to a new version. */
function UpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Look for a new version when the app comes back to the foreground.
      if (reg) addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update())
    },
  })
  const OFFLINE_NOTED = 'logic-course:offline-noted'
  let noted = false
  try {
    noted = localStorage.getItem(OFFLINE_NOTED) === '1'
  } catch {
    /* storage unavailable: just show the note */
  }
  if (!needRefresh && (!offlineReady || noted)) return null
  if (offlineReady && !needRefresh) {
    try {
      localStorage.setItem(OFFLINE_NOTED, '1')
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="toast" role="status">
      <span>{needRefresh ? 'יש גרסה חדשה של הקורס.' : 'הקורס שמור במכשיר וזמין גם בלי אינטרנט.'}</span>
      {needRefresh && (
        <button className="btn primary" onClick={() => updateServiceWorker(true)}>
          עדכן
        </button>
      )}
      <button
        className="link"
        onClick={() => {
          setOfflineReady(false)
          setNeedRefresh(false)
        }}
      >
        {needRefresh ? 'אחר כך' : 'סגור'}
      </button>
    </div>
  )
}

function Backup() {
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <details className="disclosure backup">
      <summary>גיבוי ההתקדמות</summary>
      <div className="disclosure-body">
        <p className="meta">
          ההתקדמות והטקסטים שכתבת נשמרים רק במכשיר הזה. מדי פעם כדאי לשמור עותק, למשל ב״קבצים״ או ב־iCloud.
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
      </div>
    </details>
  )
}

function Home() {
  const p = useProgress()
  const done = p.completed.length
  const target = continueTarget(p)
  const targetLesson = target.startsWith('lesson/') ? getLesson(target.split('/')[1]) : null
  const inProgress = !!p.active && targetLesson?.id === p.active.lessonId
  const pct = Math.round((done / lessons.length) * 100)
  const due = dueQuestionIds(p).length
  const notes = Object.values(p.notes).filter((t) => t.trim()).length

  return (
    <main className="page home">
      <header className="home-head">
        <p className="eyebrow">קורס מבוא</p>
        <h1>לוגיקה ובניית טיעון</h1>
        <p className="lede">היסקים, ראיות ובניית טיעון. שיעור קצר בכל פעם.</p>
      </header>

      <section className="card continue" aria-labelledby="cont-h">
        {targetLesson ? (
          <>
            <p className="eyebrow" id="cont-h">
              {done === 0 && !inProgress ? 'מתחילים' : inProgress ? 'ממשיכים מאיפה שעצרת' : 'השיעור הבא'}
            </p>
            <h2>
              <span className="lesson-num">שיעור {targetLesson.number}</span> {targetLesson.title}
            </h2>
            <p className="meta">כ־{targetLesson.minutes} דקות{targetLesson.mode === 'check' ? ' · מבדק' : ''}</p>
            <button className="btn primary block" onClick={() => go(target)}>
              {inProgress ? 'המשך' : 'התחל'}
            </button>
          </>
        ) : (
          <>
            <h2 id="cont-h">סיימת את כל השיעורים</h2>
            <p className="meta">אפשר לחזור לכל שיעור מהסילבוס.</p>
          </>
        )}
      </section>

      <section className="progress-summary" aria-label="התקדמות">
        <div className="bar" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={lessons.length}>
          <span style={{ inlineSize: `${pct}%` }} />
        </div>
        <p className="meta">
          {done} מתוך {lessons.length} שיעורים הושלמו
        </p>
      </section>

      <nav className="home-actions">
        <button className="btn block" onClick={() => go('syllabus')}>
          לסילבוס המלא
        </button>
        <TextSizeButton />
      </nav>

      <nav className="tools" aria-label="כלי למידה">
        <a href="#/review" className="tool-tile">
          <span className="tool-icon" aria-hidden="true">↻</span>
          <span className="tool-name">חזרה</span>
          <span className="meta">{due > 0 ? `${due} שאלות להיום` : 'אין חזרה להיום'}</span>
          {due > 0 && <span className="badge" aria-hidden="true">{due}</span>}
        </a>
        <a href="#/glossary" className="tool-tile">
          <span className="tool-icon" aria-hidden="true">א–ת</span>
          <span className="tool-name">מילון</span>
          <span className="meta">מונחי הקורס</span>
        </a>
        <a href="#/summaries" className="tool-tile">
          <span className="tool-icon" aria-hidden="true">≡</span>
          <span className="tool-name">סיכומים</span>
          <span className="meta">עיקרי כל שיעור</span>
        </a>
        <a href="#/notes" className="tool-tile">
          <span className="tool-icon" aria-hidden="true">✎</span>
          <span className="tool-name">הערות</span>
          <span className="meta">{notes ? `${notes} הערות` : 'ההערות שלך'}</span>
        </a>
      </nav>
      <Backup />
    </main>
  )
}

function Syllabus() {
  const p = useProgress()
  return (
    <main className="page syllabus">
      <header className="topbar">
        <button className="link back" onClick={() => go('')}>
          <span aria-hidden="true">→</span> בית
        </button>
        <h1>סילבוס</h1>
        <TextSizeButton />
      </header>

      {units.map((u) => {
        const doneInUnit = u.lessonIds.filter((id) => p.completed.includes(id)).length
        return (
          <section key={u.id} className="unit" aria-labelledby={`${u.id}-h`}>
            <div className="unit-head">
              <h2 id={`${u.id}-h`}>
                <span className="unit-num">{u.number === 0 ? 'מבוא' : `יחידה ${u.number}`}</span>
                {u.number === 0 ? '' : u.title}
              </h2>
              <span className="meta">
                {doneInUnit}/{u.lessonIds.length}
              </span>
            </div>
            <ol className="lesson-list">
              {u.lessonIds.map((id) => {
                const l = getLesson(id)!
                const done = p.completed.includes(id)
                const active = p.active?.lessonId === id
                const q = p.quiz[id]
                const step = active ? p.active!.step : 0
                return (
                  <li key={id}>
                    <a href={`#/lesson/${id}/${step}`} className={`lesson-row${done ? ' done' : ''}${active ? ' active' : ''}`}>
                      <span className="status" aria-hidden="true">
                        {done ? '✓' : active ? '●' : l.number}
                      </span>
                      <span className="row-text">
                        <span className="row-title">{l.title}</span>
                        <span className="meta">
                          כ־{l.minutes} דק׳
                          {l.mode === 'check' ? ' · מבדק' : ''}
                          {q ? ` · ציון ${q.last}/${q.total}${q.attempts > 1 ? `, מיטבי ${q.best}/${q.total}` : ''}` : ''}
                          {active ? ' · בתהליך' : ''}
                        </span>
                      </span>
                      <span className="sr-only">{done ? 'הושלם' : active ? 'בתהליך' : ''}</span>
                    </a>
                  </li>
                )
              })}
            </ol>
            {u.number > 0 && <p className="final-task">משימת הסיום: {u.finalTask}</p>}
          </section>
        )
      })}
    </main>
  )
}
