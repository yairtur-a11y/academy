import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import {
  APP_NAME,
  catalog,
  continuePoint,
  courseMeta,
  exams,
  findCourse,
  getLesson,
  getUnit,
  lessons,
  lessonScreens,
  loadCourse,
  loadedCourseId,
  timeline,
  units,
} from './content'
import {
  dismissStorageProblem,
  exportProgress,
  getStorageProblem,
  lastCourseId,
  setCompleted,
  useProgress,
} from './progress'
import { AcademyHome, ContinueCard, CoursesPage, PracticePage, TabBar, dueIn } from './Academy'
import { badge, questionsLeft } from './due-core'
import { BookLessonView, LessonView } from './Lesson'
import { ErrorBoundary } from './ErrorBoundary'
import { ViewMenu } from './Book'
import { Owl, owlLine } from './Owl'
import { SettingsPage } from './Settings'
import { FeedbackPage } from './Feedback'
import { SearchPage } from './Search'
import { decode, parseFind } from './search-core'
import { ExamPage, ExamRow, ExamTiles } from './Exam'
import { FreePage } from './Free'
import { ReinforcePage, ReinforceRow } from './Reinforce'
import { TeacherNotice, TeacherPage } from './Teacher'
import { TimelinePage } from './Timeline'
import { GlossaryPage, NotesPage, ReviewPage, SummariesPage, TermSheet } from './Tools'
import { HomeButton, HomeOwl, LevelBadge, NoteButton, OPEN_NOTE, SettingsButton, SyllabusButton, go, href } from './ui'

// Hash routes: #/ (academy home) · #/courses · #/practice[/daily|/free|/exams] · #/feedback[/<answer>|/report|/questions|/ask-<exchange>] · #/settings[/display|/learn|/sync|/advanced] · #/search[/<course>[/<words>]], and inside a course (#/<course>/…):
//   #/<course> · /syllabus · /glossary · /timeline · /summaries · /notes · /review · /free · /reinforce/<unit>
//   /lesson/<id>/<step>[/find/<section>/<words>] · /lesson/<id>/done · /exam/<id> · /exam/<id>/<a|b>/<part>
function useRoute() {
  const [hash, setHash] = useState(() => location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean)
}

/** In most fonts Latin lowercase is shorter than Hebrew letters, so at the same size an English word
 *  inside a Hebrew sentence looks smaller. Measure both in the font on screen and set --latin-scale,
 *  which enlarges Latin runs (.latin) part of the way: enough to look even, not so much that capitals stand out. */
function matchLatinSize() {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return
  ctx.font = `100px ${getComputedStyle(document.body).fontFamily}`
  const height = (s: string) => {
    const m = ctx.measureText(s)
    return m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  }
  const hebrew = (height('ש') + height('מ')) / 2
  const latin = (height('x') + height('o')) / 2
  if (!hebrew || !latin) return
  const scale = Math.min(1.12, Math.max(1, 1 + (hebrew / latin - 1) * 0.45))
  document.documentElement.style.setProperty('--latin-scale', scale.toFixed(3))
}

export default function App() {
  const route = useRoute()
  const p = useProgress()
  const problem = getStorageProblem()

  // Display settings live on <html> as data attributes; the CSS reads them.
  useEffect(() => {
    const d = document.documentElement.dataset
    d.size = String(p.textSize)
    d.font = p.font === 'frank' ? 'frank' : 'rubik'
    if (p.theme === 'system') delete d.theme
    else d.theme = p.theme
    // Book mode's look; the CSS uses it only while a lesson is open in book mode (html[data-reading='book']).
    d.paper = p.bookPaper
    d.bookFont = p.bookFont
    const s = document.documentElement.style
    s.setProperty('--book-size', `${p.bookSize}px`)
    s.setProperty('--book-leading', String(p.bookLeading))
    s.setProperty('--book-width', `${p.bookWidth}px`)
  }, [p.textSize, p.font, p.theme, p.bookPaper, p.bookFont, p.bookSize, p.bookLeading, p.bookWidth])

  // English words inside Hebrew text are scaled to the chosen font (see matchLatinSize).
  useEffect(() => {
    matchLatinSize()
    document.fonts?.ready.then(matchLatinSize)
  }, [p.font])

  // The number of waiting questions depends on the day: an app left open is drawn again when it comes back.
  const [, setBack] = useState(0)
  useEffect(() => {
    const on = () => document.visibilityState === 'visible' && setBack((n) => n + 1)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  // #/ is the academy home and needs no course. The settings and the search load the open course.
  const isAcademy = route.length === 0
  // Screens of the academy, outside any course. The settings and the search use the open course; the tabs need none.
  const isTab = route[0] === 'courses' || route[0] === 'practice' || route[0] === 'feedback'
  const isSettings = isTab || route[0] === 'settings' || route[0] === 'search'
  const routeCourse = findCourse(route[0])?.id
  const fallback = findCourse(loadedCourseId() ?? lastCourseId() ?? undefined)?.id ?? catalog[0]?.id
  const want = isAcademy || isTab ? null : (routeCourse ?? fallback)
  const [, setLoaded] = useState<string | null>(null)

  // Links without a course (the first version's #/lesson/…) go to the last course.
  const path = route.join('/')
  useEffect(() => {
    if (!isAcademy && !routeCourse && !isSettings && want) location.replace(`#/${want}/${path}`)
  }, [isAcademy, routeCourse, isSettings, want, path])

  useEffect(() => {
    if (want && loadedCourseId() !== want) loadCourse(want).then(() => setLoaded(want))
  }, [want])

  const inCourse = !isAcademy && !isSettings && loadedCourseId() === want
  useEffect(() => {
    document.title = inCourse ? `${courseMeta.short} · ${APP_NAME}` : APP_NAME
  }, [inCourse, want])

  // The book look (paper, quiet bars) covers the whole page while a lesson is open with it, in either layout.
  const inLesson = inCourse && (routeCourse ? route[1] : route[0]) === 'lesson'
  useEffect(() => {
    const d = document.documentElement.dataset
    if (inLesson && p.bookLook) d.reading = 'book'
    else delete d.reading
  }, [inLesson, p.bookLook])

  if (!isAcademy && !isTab && (!want || loadedCourseId() !== want)) return null
  const rest = routeCourse ? route.slice(1) : route

  let view
  if (isAcademy) view = <AcademyHome />
  else if (route[0] === 'search') view = <SearchPage from={route[1]} typed={route[2]} />
  else if (route[0] === 'courses') view = <CoursesPage />
  else if (route[0] === 'practice') view = <PracticePage part={route[1]} />
  else if (route[0] === 'feedback' && (route[1] === 'questions' || route[1]?.startsWith('ask-')))
    view = <TeacherPage open={route[1] === 'questions' ? undefined : decode(route[1].slice(4))} />
  else if (route[0] === 'feedback') view = <FeedbackPage open={route[1] && decode(route[1])} />
  else if (isSettings) view = <SettingsPage key={route[1] ?? ''} part={route[1]} />
  else if (rest[0] === 'lesson' && rest[1] && getLesson(rest[1])) {
    const lesson = getLesson(rest[1])!
    const screens = lessonScreens(lesson)
    // In the cards layout a screen can span several cards: /lesson/<id>/<step>.<card>
    const [s, part] = (rest[2] ?? '').split('.')
    const step = s === 'done' ? 'done' : Math.min(Math.max(Number(s) || 0, 0), screens.length - 1)
    const find = step === 'done' ? undefined : parseFind(rest.slice(3))
    view = p.cards ? (
      <BookLessonView key={lesson.id} lesson={lesson} step={step} part={part === undefined ? undefined : Number(part) || 0} find={find} />
    ) : (
      <LessonView key={lesson.id} lesson={lesson} step={step} find={find} />
    )
  } else if (rest[0] === 'syllabus') view = <Syllabus />
  else if (rest[0] === 'glossary') view = <GlossaryPage key={rest[1] ?? ''} term={rest[1] && decode(rest[1])} />
  else if (rest[0] === 'timeline' && timeline) view = <TimelinePage />
  else if (rest[0] === 'summaries') view = <SummariesPage />
  else if (rest[0] === 'notes') view = <NotesPage />
  else if (rest[0] === 'reinforce' && units.some((u) => u.id === rest[1])) view = <ReinforcePage key={rest[1]} unit={units.find((u) => u.id === rest[1])!} />
  else if (rest[0] === 'exam' && exams.some((e) => e.id === rest[1]))
    view = <ExamPage exam={exams.find((e) => e.id === rest[1])!} sitting={rest[2]} part={rest[3]} />
  else if (rest[0] === 'free') view = <FreePage key={want} />
  else if (rest[0] === 'review') view = <ReviewPage key={location.hash} />
  else view = <Home />

  // The tabs leave the screen where the learner reads or answers: a lesson, a review round, an exam.
  const focused = !isAcademy && !isSettings && ['lesson', 'review', 'exam', 'reinforce', 'free'].includes(rest[0])
  const tab = isAcademy ? '' : isTab || route[0] === 'search' ? route[0] : isSettings ? null : 'courses'

  // The teacher's answers wait quietly where they are shown anyway, and in a test that was not handed in yet.
  const lessonHere = inLesson ? getLesson(rest[1]) : null
  const quiet = view.type === TeacherPage || (lessonHere?.mode === 'check' && !p.submitted[lessonHere.id])

  return (
    <>
      {OLD_ADDRESS && <MovedBanner />}
      {problem && (
        <div className="banner" role="alert">
          <span>{problem}</span>
          <button className="link" onClick={dismissStorageProblem}>
            סגור
          </button>
        </div>
      )}
      {/* A lesson in the book look has its own quiet header instead of the bar. */}
      {!(p.bookLook && !isAcademy && !isSettings && rest[0] === 'lesson') && <DeskBar
        isAcademy={isAcademy || (isSettings && !(route[0] === 'search' && findCourse(route[1])))}
        isCourseHome={view.type === Home}
        lessonId={!isAcademy && !isSettings && rest[0] === 'lesson' && getLesson(rest[1]) ? rest[1] : null}
        noteHere={rest[2] !== 'done'}
      />}
      {/* A screen that fails to draw shows a message instead of an empty page; moving to another screen tries again. */}
      <ErrorBoundary resetKey={location.hash}>{view}</ErrorBoundary>
      {!focused && <TabBar at={tab} course={routeCourse ?? (route[0] === 'search' ? findCourse(route[1])?.id : undefined)} />}
      <TermSheet />
      <TeacherNotice quiet={quiet} at={path} />
      <UpdatePrompt />
    </>
  )
}

/**
 * On a computer: one bar fixed at the top of every screen, with the same buttons in the same places
 * (home, lesson list and settings on the right; in a lesson, settings moves to the left beside the note). The screens' own top buttons are
 * hidden there by the CSS; on a phone this bar is hidden and the screens keep their buttons.
 */
function DeskBar({ isAcademy, isCourseHome, lessonId, noteHere }: { isAcademy: boolean; isCourseHome: boolean; lessonId: string | null; noteHere: boolean }) {
  const p = useProgress()
  const lesson = lessonId ? getLesson(lessonId) : null
  const unit = lesson ? getUnit(lesson.unitId) : null
  return (
    <nav className={`desk-bar${lesson ? ' in-lesson' : ''}`} aria-label="ניווט ראשי">
      <div className="top-actions">
        <HomeButton top={isAcademy || isCourseHome} />
        {!isAcademy && <SyllabusButton />}
        {!lesson && <SettingsButton />}
      </div>
      {/* In a lesson the bar also carries its name, so a computer shows one top bar instead of two. */}
      {!lesson ? (
        <span aria-hidden="true" />
      ) : (
        <div className="top-title desk-title" title={lesson.title}>
          <span className="top-kicker">
            {unit?.number ? `יחידה ${unit.number} · ` : ''}
            שיעור {lesson.number}
            {lesson.mode === 'check' ? ' · מבדק' : ''}
          </span>
          <span className="top-name">{lesson.title}</span>
            {lesson.subtitle && (
              <span className="top-sub" dir="ltr" lang="en">
                {lesson.subtitle}
              </span>
            )}
        </div>
      )}
      <div className="top-actions">
        {lesson && noteHere && (
          <NoteButton hasNote={!!p.notes[lesson.id]?.trim()} onClick={() => dispatchEvent(new Event(OPEN_NOTE))} />
        )}
        {/* In a lesson: home and lesson list on the right, note and settings on the left. */}
        {lesson && <ViewMenu variant="bar" />}
        {lesson && <SettingsButton />}
      </div>
    </nav>
  )
}

// The app first lived at /logic-course/. That copy stays online until the move is done, with this notice.
const NEW_ADDRESS = 'https://yairtur-a11y.github.io/academy/'
const OLD_ADDRESS = location.pathname.includes('/logic-course')

/** On the old address: save a backup here, then open the new address and restore it there. */
function MovedBanner() {
  return (
    <div className="banner moved" role="alert">
      <span>
        <strong>האפליקציה עברה לכתובת חדשה.</strong> שמור גיבוי כאן, פתח את הכתובת החדשה, התקן אותה במסך הבית ושחזר בה את
        הגיבוי מ״הגדרות״.
      </span>
      <span className="moved-actions">
        <button className="btn" onClick={() => exportProgress()}>
          שמירת גיבוי
        </button>
        <a className="btn primary" href={NEW_ADDRESS}>
          לכתובת החדשה
        </a>
      </span>
    </div>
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
      <span>{needRefresh ? 'יש גרסה חדשה של האפליקציה.' : 'האפליקציה שמורה במכשיר וזמינה גם בלי אינטרנט.'}</span>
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
  const pct = Math.round((done / lessons.length) * 100)
  const due = dueIn(courseMeta)
  const notes = Object.values(p.notes).filter((t) => t.trim()).length

  return (
    <main className="page home">
      <header className="academy-band course-band">
        <a className="band-back" href="#/">
          <HomeOwl />
          כל הקורסים
        </a>
        <SettingsButton />
        <Owl
          mood="curious"
          size={96}
          line={done || continuePoint(lessons, p)?.inProgress ? owlLine("Let's keep going.", 'ממשיכים?') : owlLine('Ready to learn?', 'מוכנים להתחיל?')}
        />
        {courseMeta.kind && <p className="band-kind">{courseMeta.kind}</p>}
        <h1>{courseMeta.title}</h1>
      </header>
      {courseMeta.description && <p className="lede course-lede">{courseMeta.description}</p>}

      <ContinueCard courseId={courseMeta.id} index={lessons} />

      <section className="progress-summary" aria-label="התקדמות">
        <div className="bar" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={lessons.length}>
          <span style={{ inlineSize: `${pct}%` }} />
        </div>
        <p className="meta">
          {done} מתוך {lessons.length} שיעורים הושלמו
        </p>
      </section>

      <button className="btn block" onClick={() => go('syllabus')}>
        מפת הקורס וכל השיעורים
      </button>

      {units.map((u) => (
        <ReinforceRow key={u.id} unit={u} onlyReady />
      ))}

      <ExamTiles />

      <nav className="tools" aria-label="כלי למידה">
        <a href={href('review')} className="tool-tile">
          <span className="tool-icon" aria-hidden="true">↻</span>
          <span className="tool-name">חזרה</span>
          <span className="meta">{due > 0 ? questionsLeft(due) : 'אין חזרה להיום'}</span>
          {due > 0 && <span className="badge" aria-hidden="true">{badge(due)}</span>}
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
        {timeline && (
          <a href={href('timeline')} className="tool-tile tile-wide">
            <span className="tool-name">ציר הזמן</span>
            <span className="meta">מי חי מתי, ולמי הוא הגיב</span>
          </a>
        )}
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

  const point = continuePoint(lessons, p)
  const here = point && getLesson(point.lesson.id)?.unitId
  // Which units are open. Until the learner opens or closes one, the unit they are in is open.
  const key = `map-open:${courseMeta.id}`
  const [open, setOpen] = useState<string[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? (here ? [here] : [])
    } catch {
      return here ? [here] : []
    }
  })
  const toggle = (id: string) => {
    const next = open.includes(id) ? open.filter((x) => x !== id) : [...open, id]
    setOpen(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  return (
    <main className="page syllabus">
      <header className="topbar">
        <HomeButton />
        <h1>מפת הקורס</h1>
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
      <p className="meta hint">לחיצה על יחידה פותחת את השיעורים שלה. לחיצה על העיגול מסמנת שיעור כנלמד, או מבטלת את הסימון.</p>

      {visibleUnits.length === 0 && (
        <p className="empty">{filter === 'done' ? 'עדיין לא סימנת שיעורים כנלמדים.' : 'כל השיעורים נלמדו. כל הכבוד!'}</p>
      )}

      {visibleUnits.map((u) => {
        const doneInUnit = u.lessonIds.filter((id) => p.completed.includes(id)).length
        const whole = doneInUnit === u.lessonIds.length
        // A filter is a list to go over, so it shows its lessons at once.
        const isOpen = filter !== 'all' || open.includes(u.id)
        return (
          <section key={u.id} className="unit map-unit" aria-labelledby={`${u.id}-h`}>
            <h2 id={`${u.id}-h`} className="map-h">
              <button
                className={`map-row${u.id === here ? ' here' : ''}`}
                aria-expanded={isOpen}
                disabled={filter !== 'all'}
                onClick={() => toggle(u.id)}
              >
                <span className="map-text">
                  <span className="unit-num">
                    {u.number === 0 ? 'פתיחה' : `יחידה ${u.number}`}
                    {u.id === here && <span className="map-here">אתה כאן</span>}
                  </span>
                  <span className="map-title">{u.number === 0 ? 'מבוא' : u.title}</span>
                  <span className="bar" aria-hidden="true">
                    <span style={{ inlineSize: `${(doneInUnit / u.lessonIds.length) * 100}%` }} />
                  </span>
                </span>
                <span className="map-count">
                  {whole ? '✓' : `${doneInUnit}/${u.lessonIds.length}`}
                  <span className="sr-only">{whole ? 'כל השיעורים נלמדו' : 'שיעורים נלמדו'}</span>
                </span>
                {filter === 'all' && (
                  <span className="map-arrow" aria-hidden="true">
                    ⌄
                  </span>
                )}
              </button>
            </h2>
            {isOpen && <>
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
                    {/* the lesson's number, outside the card to its right, done or not (the circle only marks done) */}
                    <span className="row-num" aria-hidden="true">
                      {l.number}
                    </span>
                    <button
                      className="status"
                      role="checkbox"
                      aria-checked={done}
                      aria-label={`שיעור ${l.number}: ${done ? 'נלמד. לחץ לביטול הסימון' : 'סמן כנלמד'}`}
                      onClick={() => setCompleted(id, !done)}
                    >
                      <span aria-hidden="true">{done ? '✓' : ''}</span>
                    </button>
                    <a href={href(`lesson/${id}/${step}`)} className="row-link">
                      <span className="row-title">{l.title}</span>
                      <span className="meta row-meta">
                        <span>כ-{l.minutes} דק׳</span>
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
            </>}
            {filter === 'all' && <ReinforceRow unit={u} />}
            {filter === 'all' && exams.filter((e) => e.afterUnit === u.number).map((e) => <ExamRow key={e.id} exam={e} />)}
          </section>
        )
      })}
    </main>
  )
}
