// The screens of the academy, outside any course: the home (#/), the courses (#/courses), the practice of all
// courses (#/practice), and the bar at the bottom that leads to them and to the feedback (#/feedback).
// They show what can be done now. A day without learning is fine: no streaks, no daily goal, no reproach.
import { useEffect, useState, type ReactNode } from 'react'
import { catalog, continuePoint, type CourseMeta, type LessonInfo, APP_NAME } from '../content'
import { badge, canShow, questionsLeft } from '../practice/due-core'
import { examState, nextSitting, openSitting } from '../practice/exam-core'
import { Empty, Owl } from '../ui/Owl'
import { RowLink, Rows } from '../ui/Rows'
import { dueQuestionIds, lastCourseId, progressIn, useProgress } from '../storage/progress'
import { checkForReview, unreadCount, useReviewInbox } from '../teacher/review-channel'
import { unreadReplies, useTeacher } from '../teacher/questions'
import { useSyncStopped } from '../storage/sync'
import { BackBar, BackLink, HOME_AGAIN, SettingsButton, goApp, homeAgain } from '../ui/ui'

/** The review items of a course that can be answered now. */
export function dueIn(c: CourseMeta): number {
  const cp = progressIn(c.id)
  return dueQuestionIds(cp).filter((k) => canShow(k, c, cp.submitted)).length
}
// Published courses only: an archived course is not practised, although it opens in development.
const practised = () => catalog.filter((c) => c.status === 'published')
/** The questions that wait in all the courses together. */
export const dueTotal = () => practised().reduce((n, c) => n + dueIn(c), 0)

/** A course is started once a lesson in it was completed: opening one to look at it does not count. */
const isStarted = (c: CourseMeta) => progressIn(c.id).completed.some((id) => c.index.some((l) => l.id === id))
const lastFirst = (a: CourseMeta, b: CourseMeta) => Number(b.id === lastCourseId()) - Number(a.id === lastCourseId())

/** The lesson to pick up in a course, as a card with a start or continue button. */
export function ContinueCard({ courseId, index, courseTitle }: { courseId: string; index: LessonInfo[]; courseTitle?: string }) {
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
        {lesson.number}. {lesson.title}
      </h2>
      <p className="meta row-meta">
        <span>כ-{lesson.minutes} דקות</span>
        {lesson.mode === 'check' && <span>מבדק</span>}
      </p>
      <button className="btn primary block" onClick={() => goApp(`${courseId}/lesson/${lesson.id}/${step}`)}>
        {inProgress ? 'להמשיך' : 'להתחיל'}
      </button>
    </section>
  )
}

/** #/ - one thing to go on with, then what waits: practice and feedback. */
export function AcademyHome() {
  useProgress() // re-render when progress changes
  const unread = unreadCount(useReviewInbox()) + unreadReplies(useTeacher())
  const due = dueTotal()
  const published = practised()
  const started = published.filter(isStarted).sort(lastFirst)
  // The course opened last, or another one in the middle when that one is done.
  const current = started.find((c) => continuePoint(c.index, progressIn(c.id))) ?? started[0] ?? published[0]
  // Pressing home here goes up, looks for new feedback, and draws the screen in again, so the press is seen.
  const [again, setAgain] = useState(0)
  useEffect(() => {
    const on = () => {
      scrollTo(0, 0)
      setAgain((n) => n + 1)
      void checkForReview(true)
    }
    addEventListener(HOME_AGAIN, on)
    return () => removeEventListener(HOME_AGAIN, on)
  }, [])
  const total = catalog.reduce((n, c) => n + progressIn(c.id).completed.filter((id) => c.index.some((l) => l.id === id)).length, 0)
  return (
    <main key={again} className={`page home academy${again ? ' again' : ''}`}>
      <header className="academy-band">
        <SettingsButton />
        <Owl mood="welcome" line={started.length ? 'Welcome back!' : 'Ready to learn?'} size={112} />
        <h1>{APP_NAME}</h1>
        {total > 0 && <p>{total === 1 ? 'שיעור אחד הושלם' : `${total} שיעורים הושלמו`}</p>}
      </header>

      <SyncNotice />
      {started.length > 0 && current ? (
        <ContinueCard courseId={current.id} index={current.index} courseTitle={current.title} />
      ) : (
        <a className="btn primary block home-pick" href="#/courses">
          לבחור קורס ולהתחיל
        </a>
      )}
      <nav className="home-ways" aria-label="תרגול ומשובים">
        <Way to="practice" name="תרגול" n={due} said={questionsLeft(due)} />
        <Way to="feedback" name="משובים" n={unread} said={`${unread} חדשים`} />
      </nav>
    </main>
  )
}

/** Only the name and the number; `said` is the number in words, for a screen reader. */
const Way = ({ to, name, n, said }: { to: string; name: string; n: number; said: string }) => (
  <a className="tool-tile" href={`#/${to}`} aria-label={n ? `${name}, ${said}` : name}>
    <span className="tool-name">{name}</span>
    {n > 0 && (
      <span className="badge" aria-hidden="true">
        {badge(n)}
      </span>
    )}
  </a>
)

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

/** #/courses - what is in the middle first, then what was not started, then what is done. */
export function CoursesPage() {
  useProgress()
  const published = [...practised()].sort(lastFirst)
  const done = (c: CourseMeta) => !continuePoint(c.index, progressIn(c.id))
  const rest = catalog.filter((c) => c.status !== 'published')
  return (
    <main className="page tool">
      <BackBar title="קורסים" top />
      <CourseGroup title="באמצע" list={published.filter((c) => isStarted(c) && !done(c))} />
      <CourseGroup title="עוד לא התחלת" list={published.filter((c) => !isStarted(c))} />
      <CourseGroup title="סיימת" list={published.filter((c) => isStarted(c) && done(c))} />
      {/* Drafts and the archive are in the catalog only in development. */}
      <CourseGroup title="טיוטות וארכיון" list={rest} />
    </main>
  )
}

const CourseGroup = ({ title, list }: { title: string; list: CourseMeta[] }) =>
  list.length === 0 ? null : (
    <section aria-label={title}>
      <h2 className="group-h">{title}</h2>
      <ul className="course-rows">
        {list.map((c) => (
          <CourseRow key={c.id} c={c} />
        ))}
      </ul>
    </section>
  )

/** A course in the list: its name and where you are lead to the course; the arrow continues its next lesson. */
function CourseRow({ c }: { c: CourseMeta }) {
  const cp = progressIn(c.id)
  const done = cp.completed.filter((id) => c.index.some((l) => l.id === id)).length
  const pct = Math.round((done / Math.max(c.lessons, 1)) * 100)
  const point = continuePoint(c.index, cp)
  const where = !point
    ? 'סיימת את הקורס'
    : done === 0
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

/** #/practice - the three kinds of practice on one screen, each with its courses (the owner, 29.12.2026).
 *  Only the list of all the exams is a screen of its own (#/practice/exams). */
export function PracticePage({ part }: { part?: string }) {
  useProgress()
  if (part === 'exams')
    return (
      <main className="page tool">
        <BackBar title="מבחנים" top />
        <BackLink to="practice">לתרגול</BackLink>
        <ExamCourses />
      </main>
    )
  const started = [...practised()].sort(lastFirst).filter(isStarted)
  const daily = [...practised()].sort(lastFirst).map((c) => ({ c, n: dueIn(c) })).filter((x) => x.n > 0)
  const total = daily.reduce((n, x) => n + x.n, 0)
  const next = started.flatMap((c) => {
    const tools = progressIn(c.id).tools
    // The exam being taken now, and otherwise the first one not taken yet.
    const running = c.exams.find((e) => openSitting(examState(tools, e.id)))
    const e = running ?? c.exams.find((x) => nextSitting(examState(tools, x.id)) === 'a')
    return e ? [{ c, e, running: !!running }] : []
  })
  if (started.length === 0 && total === 0)
    return (
      <main className="page tool">
        <BackBar title="תרגול" top />
        <Empty>אחרי שתסיים שיעור ראשון בקורס, תוכל לתרגל כאן את מה שלמדת.</Empty>
      </main>
    )
  return (
    <main className="page tool">
      <BackBar title="תרגול" top />
      <Group name="תרגול יומי" says={total === 0 ? 'אין שאלות להיום' : total === 1 ? 'שאלה אחת מחכה לך' : `${total} שאלות מחכות לך`}>
        {daily.map(({ c, n }) => (
          <RowLink key={c.id} to={`#/${c.id}/review`} mark={badge(n)} title={c.title} go="להתחיל" main label={`${c.title}, ${questionsLeft(n)}`} />
        ))}
      </Group>
      <Group name="תרגול חופשי" says="שאלות מכל מה שלמדת">
        {started.map((c) => (
          <RowLink key={c.id} to={`#/${c.id}/free`} icon="mix" title={c.title} />
        ))}
      </Group>
      {started.some((c) => c.exams.length > 0) && (
        <Group name="מבחנים" says={next.length ? 'המבחן הבא בכל קורס' : 'ניגשת לכל המבחנים'}>
          {next.map(({ c, e, running }) => (
            <RowLink key={c.id} to={`#/${c.id}/exam/${e.id}`} icon="exam" title={e.title} sub={`${c.title} · ${running ? 'בתהליך' : `${e.minutes} דקות`}`} />
          ))}
          <RowLink to="#/practice/exams" title="לכל המבחנים" />
        </Group>
      )}
    </main>
  )
}

/** One kind of practice: its name, what there is in it, and a row for each course. */
const Group = ({ name, says, children }: { name: string; says: string; children: ReactNode }) => (
  <section className="map-unit" aria-label={name}>
    <div className="group-top">
      <p className="eyebrow">{name}</p>
      <h2>{says}</h2>
    </div>
    <Rows>{children}</Rows>
  </section>
)

/** The exams of the courses already started. */
function ExamCourses() {
  const withExams = [...practised()].sort(lastFirst).filter(isStarted).filter((c) => c.exams.length > 0)
  if (withExams.length === 0) return <Empty>המבחנים של קורס יופיעו כאן אחרי שתסיים בו שיעור ראשון.</Empty>
  return withExams.map((c) => (
    <details key={c.id} className="disclosure row-fold">
      <summary>
        <span className="row-title">{c.title}</span>
      </summary>
      <ul className="row-list in">
        {c.exams.map((e) => {
          const s = examState(progressIn(c.id).tools, e.id)
          return (
            <li key={e.id}>
              <a href={`#/${c.id}/exam/${e.id}`}>
                <span className="row-title">{e.title}</span>
                <span className="meta">{openSitting(s) ? 'בתהליך' : s.a?.end || s.b?.end ? 'הוגש' : `שיעורים ${e.from}-${e.to}`}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </details>
  ))
}

// ---------- the bar at the bottom ----------

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)
const TABS = [
  { id: '', name: 'בית', art: icon(<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />) },
  { id: 'courses', name: 'קורסים', art: icon(<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14" />) },
  { id: 'practice', name: 'תרגול', art: icon(<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />) },
  { id: 'feedback', name: 'משובים', art: icon(<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5" />) },
  { id: 'search', name: 'חיפוש', art: icon(<path d="M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM20 20l-4-4" />) },
] as const

/** Fixed at the bottom of every screen, except where the learner reads or answers (App.tsx decides). In a course, the
 *  search shows what it found there first. */
export function TabBar({ at, course }: { at: string | null; course?: string }) {
  useProgress()
  const waits: Record<string, number> = { practice: dueTotal(), feedback: unreadCount(useReviewInbox()) + unreadReplies(useTeacher()) }
  return (
    <nav className="tab-bar" aria-label="מסכי האקדמיה">
      {TABS.map((t) => {
        const n = waits[t.id] ?? 0
        const said = t.id === 'practice' ? questionsLeft(n) : `${n} חדשים`
        return (
          <a key={t.id} href={`#/${t.id}${t.id === 'search' && course ? `/${course}` : ''}`} aria-current={at === t.id ? 'page' : undefined} onClick={t.id ? undefined : homeAgain} aria-label={n ? `${t.name}, ${said}` : t.name}>
            <span className="tab-art">
              {t.art}
              {n > 0 && (
                <span className="count" aria-hidden="true">
                  {badge(n)}
                </span>
              )}
            </span>
            {t.name}
          </a>
        )
      })}
    </nav>
  )
}
