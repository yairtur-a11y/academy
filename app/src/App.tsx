import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import {
  catalog,
  courseMeta,
  findCourse,
  getLesson,
  lessons,
  lessonScreens,
  loadCourse,
  loadedCourseId,
  units,
} from './content'
import {
  dismissStorageProblem,
  dueQuestionIds,
  getStorageProblem,
  lastCourseId,
  setCompleted,
  useProgress,
  type Progress,
} from './progress'
import { LessonView } from './Lesson'
import { SettingsPage } from './Settings'
import { GlossaryPage, NotesPage, ReviewPage, SummariesPage, TermSheet } from './Tools'
import { HomeButton, LevelBadge, SettingsButton, go, href } from './ui'

// Hash routes: #/settings, and inside a course (#/<course>/…):
//   #/<course> · /syllabus · /glossary · /summaries · /notes · /review
//   /lesson/<id>/<step> · /lesson/<id>/done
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
  if (p.active && getLesson(p.active.lessonId) && !p.completed.includes(p.active.lessonId))
    return `lesson/${p.active.lessonId}/${p.active.step}`
  const next = lessons.find((l) => !p.completed.includes(l.id))
  return next ? `lesson/${next.id}/0` : 'syllabus'
}

export default function App() {
  const route = useRoute()
  const p = useProgress()
  const problem = getStorageProblem()

  // Display settings live on <html> as data attributes; the CSS reads them.
  useEffect(() => {
    const d = document.documentElement.dataset
    d.size = String(p.textSize)
    d.font = p.font
    d.spacing = p.spacing
    if (p.theme === 'system') delete d.theme
    else d.theme = p.theme
  }, [p.textSize, p.font, p.spacing, p.theme])

  // Which course the route needs. Settings use the open course (its reset button acts on it).
  const isSettings = route[0] === 'settings'
  const routeCourse = findCourse(route[0])?.id
  const fallback = findCourse(loadedCourseId() ?? lastCourseId() ?? undefined)?.id ?? catalog[0]?.id
  const want = routeCourse ?? fallback
  const [, setLoaded] = useState<string | null>(null)

  // Links without a course (the first version's #/lesson/…, or #/) go to the last course.
  const path = route.join('/')
  useEffect(() => {
    if (!routeCourse && !isSettings && want) location.replace(`#/${[want, path].filter(Boolean).join('/')}`)
  }, [routeCourse, isSettings, want, path])

  useEffect(() => {
    if (want && loadedCourseId() !== want) loadCourse(want).then(() => setLoaded(want))
  }, [want])

  if (!want || loadedCourseId() !== want) return null
  const rest = routeCourse ? route.slice(1) : route

  let view
  if (isSettings) view = <SettingsPage />
  else if (rest[0] === 'lesson' && rest[1] && getLesson(rest[1])) {
    const lesson = getLesson(rest[1])!
    const screens = lessonScreens(lesson)
    const step = rest[2] === 'done' ? 'done' : Math.min(Math.max(Number(rest[2]) || 0, 0), screens.length - 1)
    view = <LessonView key={lesson.id} lesson={lesson} step={step} />
  } else if (rest[0] === 'syllabus') view = <Syllabus />
  else if (rest[0] === 'glossary') view = <GlossaryPage />
  else if (rest[0] === 'summaries') view = <SummariesPage />
  else if (rest[0] === 'notes') view = <NotesPage />
  else if (rest[0] === 'review') view = <ReviewPage key={location.hash} />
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
        <div>
          {courseMeta.kind && <p className="eyebrow">{courseMeta.kind}</p>}
          <h1>{courseMeta.title}</h1>
        </div>
        <SettingsButton />
      </header>
      {courseMeta.description && <p className="lede">{courseMeta.description}</p>}

      <section className="card continue" aria-labelledby="cont-h">
        {targetLesson ? (
          <>
            <p className="eyebrow" id="cont-h">
              {done === 0 && !inProgress ? 'מתחילים' : inProgress ? 'ממשיכים מאיפה שעצרת' : 'השיעור הבא'}
            </p>
            <h2>
              <span className="lesson-num">שיעור {targetLesson.number}</span> {targetLesson.title}
            </h2>
            <p className="meta row-meta">
              <span>כ־{targetLesson.minutes} דקות</span>
              {targetLesson.mode === 'check' && <span>מבדק</span>}
              <LevelBadge level={targetLesson.level} />
            </p>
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

      <button className="btn block" onClick={() => go('syllabus')}>
        לסילבוס המלא
      </button>

      <nav className="tools" aria-label="כלי למידה">
        <a href={href('review')} className="tool-tile">
          <span className="tool-icon" aria-hidden="true">↻</span>
          <span className="tool-name">חזרה</span>
          <span className="meta">{due > 0 ? `${due} שאלות להיום` : 'אין חזרה להיום'}</span>
          {due > 0 && <span className="badge" aria-hidden="true">{due}</span>}
        </a>
        <a href={href('glossary')} className="tool-tile">
          {/* no icon here; the empty slot keeps the text aligned with the other tiles */}
          <span className="tool-icon" aria-hidden="true">&nbsp;</span>
          <span className="tool-name">מילון</span>
          <span className="meta">מונחי הקורס</span>
        </a>
        <a href={href('summaries')} className="tool-tile">
          <span className="tool-icon" aria-hidden="true">≡</span>
          <span className="tool-name">סיכומים</span>
          <span className="meta">עיקרי כל שיעור</span>
        </a>
        <a href={href('notes')} className="tool-tile">
          <span className="tool-icon" aria-hidden="true">✎</span>
          <span className="tool-name">הערות</span>
          <span className="meta">{notes ? `${notes} הערות` : 'ההערות שלך'}</span>
        </a>
      </nav>
    </main>
  )
}

type Filter = 'all' | 'todo' | 'done'

function Syllabus() {
  const p = useProgress()
  const [filter, setFilter] = useState<Filter>(() => {
    try {
      return (sessionStorage.getItem('syllabus-filter') as Filter) || 'all'
    } catch {
      return 'all'
    }
  })
  const pick = (f: Filter) => {
    setFilter(f)
    try {
      sessionStorage.setItem('syllabus-filter', f)
    } catch {
      /* ignore */
    }
  }
  const show = (id: string) =>
    filter === 'all' || (filter === 'done' ? p.completed.includes(id) : !p.completed.includes(id))
  const visibleUnits = units.filter((u) => u.lessonIds.some(show))

  return (
    <main className="page syllabus">
      <header className="topbar">
        <HomeButton />
        <h1>סילבוס</h1>
        <SettingsButton />
      </header>

      <div className="segmented" role="radiogroup" aria-label="אילו שיעורים להציג">
        {(
          [
            ['all', `הכול (${lessons.length})`],
            ['todo', `לא נלמדו (${lessons.length - p.completed.length})`],
            ['done', `נלמדו (${p.completed.length})`],
          ] as const
        ).map(([f, label]) => (
          <button key={f} role="radio" aria-checked={filter === f} onClick={() => pick(f)}>
            {label}
          </button>
        ))}
      </div>
      <p className="meta hint">לחיצה על העיגול מסמנת שיעור כנלמד, או מבטלת את הסימון.</p>

      {visibleUnits.length === 0 && (
        <p className="empty">{filter === 'done' ? 'עדיין לא סימנת שיעורים כנלמדים.' : 'כל השיעורים נלמדו. כל הכבוד!'}</p>
      )}

      {visibleUnits.map((u) => {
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
            {u.note && <p className="unit-note">{u.note}</p>}
            <ol className="lesson-list">
              {u.lessonIds.filter(show).map((id) => {
                const l = getLesson(id)!
                const done = p.completed.includes(id)
                const active = p.active?.lessonId === id && !done
                const q = p.quiz[id]
                const step = active ? p.active!.step : 0
                return (
                  <li key={id} className={`lesson-row${done ? ' done' : ''}${active ? ' active' : ''}`}>
                    <button
                      className="status"
                      role="checkbox"
                      aria-checked={done}
                      aria-label={`שיעור ${l.number}: ${done ? 'נלמד. לחץ לביטול הסימון' : 'סמן כנלמד'}`}
                      onClick={() => setCompleted(id, !done)}
                    >
                      <span aria-hidden="true">{done ? '✓' : l.number}</span>
                    </button>
                    <a href={href(`lesson/${id}/${step}`)} className="row-link">
                      <span className="row-title">{l.title}</span>
                      <span className="meta row-meta">
                        <span>כ־{l.minutes} דק׳</span>
                        {l.mode === 'check' && <span>מבדק</span>}
                        <LevelBadge level={l.level} />
                        {q && (
                          <span>
                            ציון {q.last}/{q.total}
                            {q.attempts > 1 ? `, מיטבי ${q.best}/${q.total}` : ''}
                          </span>
                        )}
                        {active && <span className="in-progress">בתהליך</span>}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ol>
            {u.number > 0 && filter === 'all' && <p className="final-task">משימת הסיום: {u.finalTask}</p>}
          </section>
        )
      })}
    </main>
  )
}
