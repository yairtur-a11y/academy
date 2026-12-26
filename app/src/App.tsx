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
  type CourseMeta,
  type LessonInfo,
} from './content'
import {
  dismissStorageProblem,
  dueQuestionIds,
  exportProgress,
  getStorageProblem,
  lastCourseId,
  progressIn,
  setCompleted,
  useProgress,
} from './progress'
import { roundLabel } from './review-select'
import { BookLessonView, LessonView } from './Lesson'
import { ErrorBoundary } from './ErrorBoundary'
import { ViewMenu } from './Book'
import { Owl, owlLine } from './Owl'
import { SettingsPage } from './Settings'
import { FeedbackPage, ReviewNotice } from './Feedback'
import { SearchLink, SearchPage } from './Search'
import { decode, parseFind } from './search-core'
import { ExamPage, ExamRow, ExamTiles } from './Exam'
import { TimelinePage } from './Timeline'
import { GlossaryPage, NotesPage, ReviewPage, SummariesPage, TermSheet } from './Tools'
import { useSyncStopped } from './sync'
import { APP_VERSION } from './version'
import { versionName } from './version-core'
import { HomeButton, HomeOwl, LevelBadge, NoteButton, OPEN_NOTE, SettingsButton, SyllabusButton, go, goApp, href } from './ui'

// Hash routes: #/ (academy home) · #/settings · #/search[/<course>[/<words>]], and inside a course (#/<course>/…):
//   #/<course> · /syllabus · /glossary · /timeline · /summaries · /notes · /review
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
    d.font = p.font
    d.spacing = p.spacing
    if (p.theme === 'system') delete d.theme
    else d.theme = p.theme
    // Book mode's look; the CSS uses it only while a lesson is open in book mode (html[data-reading='book']).
    d.paper = p.bookPaper
    d.bookFont = p.bookFont
    const s = document.documentElement.style
    s.setProperty('--book-size', `${p.bookSize}px`)
    s.setProperty('--book-leading', String(p.bookLeading))
    s.setProperty('--book-width', `${p.bookWidth}px`)
  }, [p.textSize, p.font, p.spacing, p.theme, p.bookPaper, p.bookFont, p.bookSize, p.bookLeading, p.bookWidth])

  // English words inside Hebrew text are scaled to the chosen font (see matchLatinSize).
  useEffect(() => {
    matchLatinSize()
    document.fonts?.ready.then(matchLatinSize)
  }, [p.font])

  // #/ is the academy home and needs no course. Settings use the open course (its reset button acts on it).
  const isAcademy = route.length === 0
  // #/settings, #/feedback (package ח, the weekly review) and #/search are screens of the academy, outside any course.
  const isSettings = route[0] === 'settings' || route[0] === 'feedback' || route[0] === 'search'
  const routeCourse = findCourse(route[0])?.id
  const fallback = findCourse(loadedCourseId() ?? lastCourseId() ?? undefined)?.id ?? catalog[0]?.id
  const want = isAcademy ? null : (routeCourse ?? fallback)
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

  if (!isAcademy && (!want || loadedCourseId() !== want)) return null
  const rest = routeCourse ? route.slice(1) : route

  let view
  if (isAcademy) view = <AcademyHome />
  else if (route[0] === 'search') view = <SearchPage from={route[1]} typed={route[2]} />
  else if (isSettings) view = route[0] === 'feedback' ? <FeedbackPage /> : <SettingsPage />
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
  else if (rest[0] === 'exam' && exams.some((e) => e.id === rest[1]))
    view = <ExamPage exam={exams.find((e) => e.id === rest[1])!} sitting={rest[2]} part={rest[3]} />
  else if (rest[0] === 'review') view = <ReviewPage key={location.hash} />
  else view = <Home />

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
        isAcademy={isAcademy}
        isCourseHome={view.type === Home}
        lessonId={!isAcademy && !isSettings && rest[0] === 'lesson' && getLesson(rest[1]) ? rest[1] : null}
        noteHere={rest[2] !== 'done'}
      />}
      {/* A screen that fails to draw shows a message instead of an empty page; moving to another screen tries again. */}
      <ErrorBoundary resetKey={location.hash}>{view}</ErrorBoundary>
      <TermSheet />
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

/** The lesson to pick up in a course, as a card with a start or continue button. */
function ContinueCard({ courseId, index, courseTitle }: { courseId: string; index: LessonInfo[]; courseTitle?: string }) {
  const cp = progressIn(courseId)
  const point = continuePoint(index, cp)
  if (!point) {
    return (
      <section className="card continue" aria-labelledby="cont-h">
        <h2 id="cont-h">סיימת את כל השיעורים{courseTitle ? ` בקורס ״${courseTitle}״` : ''}</h2>
        <p className="meta">אפשר לחזור לכל שיעור ממפת הקורס.</p>
      </section>
    )
  }
  const { lesson, step, inProgress } = point
  const label = inProgress ? 'ממשיכים מאיפה שעצרת' : cp.completed.length === 0 ? 'מתחילים' : 'השיעור הבא'
  return (
    <section className="card continue" aria-labelledby="cont-h">
      <p className="eyebrow" id="cont-h">
        {label}
        {courseTitle && <span className="course-tag"> · {courseTitle}</span>}
      </p>
      <h2>
        <span className="lesson-num">שיעור {lesson.number}</span> {lesson.title}
      </h2>
      <p className="meta row-meta">
        <span>כ-{lesson.minutes} דקות</span>
        {lesson.mode === 'check' && <span>מבדק</span>}
        <LevelBadge level={lesson.level} />
      </p>
      <button className="btn primary block" onClick={() => goApp(`${courseId}/lesson/${lesson.id}/${step}`)}>
        {inProgress ? 'המשך' : 'התחל'}
      </button>
    </section>
  )
}

/** #/ - a coloured header, then every course as a row, the one opened last first. */
function AcademyHome() {
  useProgress() // re-render when progress changes
  const lastId = lastCourseId()
  const courses = [...catalog].sort((a, b) => Number(b.id === lastId) - Number(a.id === lastId))
  const started = catalog.some((c) => progressIn(c.id).completed.length > 0 || !!continuePoint(c.index, progressIn(c.id))?.inProgress)
  const total = catalog.reduce((n, c) => n + progressIn(c.id).completed.filter((id) => c.index.some((l) => l.id === id)).length, 0)
  return (
    <main className="page home academy">
      <header className="academy-band">
        <SettingsButton />
        <Owl mood="welcome" line={started ? 'Welcome back!' : 'Ready to learn?'} size={112} />
        <h1>{APP_NAME}</h1>
        {total > 0 && <p>{total === 1 ? 'שיעור אחד הושלם' : `${total} שיעורים הושלמו`}</p>}
      </header>

      <SyncNotice />
      <ReviewNotice />
      <Today courses={courses} />
      <SearchLink />
      <ul className="course-rows">
        {courses.map((c) => (
          <CourseRow key={c.id} c={c} />
        ))}
      </ul>
      <a className="app-version" href="#/settings">
        גרסה {versionName(APP_VERSION)}
      </a>
    </main>
  )
}

/** Shown when the online backup stopped and only the learner can start it again (a key that expired, most of all). */
function SyncNotice() {
  const stopped = useSyncStopped()
  if (!stopped) return null
  return (
    <a className="review-notice warn" href="#/settings" role="status">
      <span>
        {stopped === 'denied'
          ? 'ההתקדמות נשמרת במכשיר, אבל הגיבוי ברשת נעצר: מפתח השליחה כבר לא מתקבל. אפשר להחליף אותו בהגדרות.'
          : 'ההתקדמות נשמרת במכשיר, אבל הגיבוי ברשת נעצר: הקובץ במאגר לא נקרא כראוי. כדאי לבקש מ-Claude לבדוק אותו.'}
      </span>
      <span aria-hidden="true">←</span>
    </a>
  )
}

/** The review waiting today in every course, in one place; nothing when there is none. */
function Today({ courses }: { courses: CourseMeta[] }) {
  const { reviewSize } = useProgress()
  const due = courses.map((c) => ({ c, ...roundLabel(dueQuestionIds(progressIn(c.id)).length, reviewSize) })).filter((x) => x.now > 0)
  if (!due.length) return null
  return (
    <section className="today" aria-labelledby="today-h">
      <h2 id="today-h">החזרה להיום</h2>
      <ul>
        {due.map(({ c, round, more }) => (
          <li key={c.id}>
            <a href={`#/${c.id}/review`}>
              <span>{c.title}</span>
              <span className="today-n">
                {round} ←{more && <small>{more}</small>}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A course on the academy home: its name and where you are lead to the course; the arrow continues its next lesson. */
function CourseRow({ c }: { c: CourseMeta }) {
  const cp = progressIn(c.id)
  const done = cp.completed.filter((id) => c.index.some((l) => l.id === id)).length
  const pct = Math.round((done / Math.max(c.lessons, 1)) * 100)
  const point = continuePoint(c.index, cp)
  const where = !point
    ? 'סיימת את הקורס'
    : done === 0 && !point.inProgress
      ? `עוד לא התחלת · ${c.lessons} שיעורים`
      : `שיעור ${point.lesson.number} מתוך ${c.lessons}`
  return (
    <li className="course-row">
      <a className="course-row-main" href={`#/${c.id}`}>
        <span className="course-row-title">
          {c.title}
          {c.status !== 'published' && <span className="draft-tag">{c.status === 'draft' ? 'טיוטה' : 'ארכיון'}</span>}
        </span>
        <span className="course-row-where">{where}</span>
        <span className="bar" role="progressbar" aria-label="התקדמות" aria-valuenow={done} aria-valuemin={0} aria-valuemax={c.lessons}>
          <span style={{ inlineSize: `${pct}%` }} />
        </span>
      </a>
      {point && (
        <button
          className="course-row-go"
          aria-label={`${point.inProgress ? 'להמשיך' : 'להתחיל'} את שיעור ${point.lesson.number}: ${point.lesson.title}`}
          onClick={() => goApp(`${c.id}/lesson/${point.lesson.id}/${point.step}`)}
        >
          ←
        </button>
      )}
    </li>
  )
}

function Home() {
  const p = useProgress()
  const done = p.completed.length
  const pct = Math.round((done / lessons.length) * 100)
  const due = roundLabel(dueQuestionIds(p).length, p.reviewSize)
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
      <SearchLink course={courseMeta.id} />

      <ExamTiles />

      <nav className="tools" aria-label="כלי למידה">
        <a href={href('review')} className="tool-tile">
          <span className="tool-icon" aria-hidden="true">↻</span>
          <span className="tool-name">חזרה</span>
          <span className="meta">{due.now > 0 ? due.round : 'אין חזרה להיום'}</span>
          {due.more && <span className="meta more">{due.more}</span>}
          {due.now > 0 && <span className="badge" aria-hidden="true">{due.now}</span>}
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
      <SearchLink course={courseMeta.id} />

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
            {filter === 'all' && exams.filter((e) => e.afterUnit === u.number).map((e) => <ExamRow key={e.id} exam={e} />)}
          </section>
        )
      })}
    </main>
  )
}
