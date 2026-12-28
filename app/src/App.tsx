import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { APP_NAME, catalog, courseMeta, exams, findCourse, getLesson, lessonScreens, loadCourse, loadedCourseId, timeline, units } from './content'
import { dismissStorageProblem, exportProgress, getStorageProblem, lastCourseId, useProgress } from './storage/progress'
import { AcademyHome, CoursesPage, PracticePage, TabBar } from './screens/Academy'
import { BookLessonView } from './lesson/BookLesson'
import { LessonView } from './lesson/Lesson'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { SettingsPage } from './screens/Settings'
import { FeedbackPage } from './teacher/Feedback'
import { SearchPage } from './screens/Search'
import { decode, parseFind } from './screens/search-core'
import { ExamPage } from './practice/Exam'
import { FreePage } from './practice/Free'
import { ReinforcePage } from './practice/Reinforce'
import { TeacherNotice, TeacherPage } from './teacher/Teacher'
import { TimelinePage } from './screens/Timeline'
import { GlossaryPage, TermSheet } from './screens/Glossary'
import { NotesPage } from './screens/Notes'
import { ReviewPage } from './practice/Review'
import { SummariesPage } from './screens/Summaries'
import { DeskBar } from './ui/DeskBar'
import { Home, Syllabus } from './screens/CourseHome'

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
