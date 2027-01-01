// The screens of the academy, outside any course: the home (#/), the courses (#/courses), the practice of all
// courses (#/practice), and the bar at the bottom that leads to them and to the feedback (#/feedback).
// They show what can be done now. A day without learning is fine: no streaks, no daily goal, no reproach.
import { useEffect, useState, type ReactNode } from 'react'
import { catalog, continuePoint, type CourseMeta, type LessonInfo } from '../content'
import { badge, canShow, questionsLeft } from '../practice/due-core'
import { examState, nextSitting, openSitting } from '../practice/exam-core'
import { Empty } from '../ui/Owl'
import { LiveOwl } from '../ui/LiveOwl'
import { idleMove, moveFor, type Move } from '../ui/owl-moves.ts'
import { RowLink, RowTwo, Rows } from '../ui/Rows'
import { nextLine } from '../ui/owl-lines'
import { nextQuip } from '../ui/owl-quips.ts'
import { dueQuestionIds, lastCourseId, progressIn, useProgress } from '../storage/progress'
import { checkForReview, unreadCount, useReviewInbox } from '../teacher/review-channel'
import { unreadReplies, useTeacher } from '../teacher/questions'
import { useSyncStopped } from '../storage/sync'
import { BackBar, BackLink, HOME_AGAIN, SettingsButton, goApp, homeAgain } from '../ui/ui'
import { chapterName, kept } from '../tanakh/library'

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

/** The courses in the order they matter to the learner: the one opened last, the ones in the middle, and the others. */
export const courseOrder = () => [...practised()].sort((a, b) => lastFirst(a, b) || Number(isStarted(b)) - Number(isStarted(a))).map((c) => c.id)

/** The lesson to pick up in a course, as a card with a start or continue button. */
export function ContinueCard({ courseId, index }: { courseId: string; index: LessonInfo[] }) {
  const cp = progressIn(courseId)
  const point = continuePoint(index, cp)
  if (!point) {
    return (
      <section className="card continue" aria-labelledby="cont-h">
        <h2 id="cont-h">סיימת את כל השיעורים</h2>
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
      </p>
      <h2>
        שיעור {lesson.number}: {lesson.title}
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

const greeting = (hour: number) => (hour >= 5 && hour < 12 ? 'בוקר טוב' : hour >= 12 && hour < 17 ? 'צהריים טובים' : 'ערב טוב')

/** The owl, a greeting for the hour, and a line that changes each time the home is opened (ui/owl-lines.ts) and at a tap on the owl. */
function Welcome({ due, unread }: { due: number; unread: number }) {
  const [hour] = useState(() => new Date().getHours())
  const say = () =>
    nextLine([
      'any',
      ...(hour >= 5 && hour < 11 ? (['morning'] as const) : hour >= 19 || hour < 5 ? (['evening'] as const) : []),
      ...(due >= 20 ? (['many'] as const) : due === 0 && total() > 0 ? (['clear'] as const) : []),
      ...(unread > 0 ? (['feedback'] as const) : []),
    ])
  const [line, setLine] = useState(say)
  const [taps, setTaps] = useState(0)
  // `n` counts the movements: a new number draws the owl again, and that starts the movement.
  const [act, setAct] = useState<{ move: Move; n: number }>({ move: 'wave', n: 0 })
  // Left alone, it blinks or looks around every few seconds.
  useEffect(() => {
    const timer = setTimeout(() => setAct({ move: idleMove(), n: act.n + 1 }), 5000 + Math.random() * 5000)
    return () => clearTimeout(timer)
  }, [act])
  // Every other tap gets an answer to the tap itself, and from the sixth one the owl wonders about it.
  const tap = () => {
    const kind = taps >= 5 ? 'nag' : 'poke'
    setLine(taps % 2 ? say() : nextQuip(kind))
    setAct({ move: moveFor(kind, act.move), n: act.n + 1 })
    setTaps(taps + 1)
  }
  return (
    <header className="home-top">
      <button className="owl-tap" aria-label="עוד משפט מהינשוף" onClick={tap}>
        <LiveOwl key={act.n} mood="welcome" move={act.move} size={92} />
      </button>
      <div>
        <h1>{greeting(hour)}, יאיר</h1>
        <p className="owl-bubble" aria-live="polite">
          {line}
        </p>
      </div>
      <SettingsButton />
    </header>
  )
}

const doneIn = (c: CourseMeta) => progressIn(c.id).completed.filter((id) => c.index.some((l) => l.id === id)).length
const total = () => catalog.reduce((n, c) => n + doneIn(c), 0)

/** A course in the middle: its name leads to the course, and under it is the next lesson. */
function CourseCard({ c }: { c: CourseMeta }) {
  const { lesson, step, inProgress } = continuePoint(c.index, progressIn(c.id))!
  return (
    <div className="map-unit">
      <Rows>
        <RowLink to={`#/${c.id}`} title={c.title} sub={`${doneIn(c)} מתוך ${c.lessons} שיעורים`} part={doneIn(c) / Math.max(c.lessons, 1)} />
        <RowLink
          to={`#/${c.id}/lesson/${lesson.id}/${step}`}
          title={`שיעור ${lesson.number}: ${lesson.title}`}
          sub={`${lesson.mode === 'check' ? 'מבדק · ' : ''}כ-${lesson.minutes} דקות`}
          go={inProgress ? 'להמשיך' : 'להתחיל'}
          main
        />
      </Rows>
    </div>
  )
}

/** #/ - the courses in the middle, each with its next lesson, then what waits. */
export function AcademyHome() {
  useProgress() // re-render when progress changes
  const unread = unreadCount(useReviewInbox()) + unreadReplies(useTeacher())
  const published = practised()
  const waiting = published.filter((c) => dueIn(c) > 0)
  const due = dueTotal()
  // Every course in the middle, the one opened last first: the learner chooses what to learn (the owner, 29.12.2026).
  const open = published.filter((c) => isStarted(c) && continuePoint(c.index, progressIn(c.id))).sort(lastFirst)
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
  const lessonsDone = total()
  const reading = kept().at
  return (
    <main key={again} className={`page home${again ? ' again' : ''}`}>
      <Welcome due={due} unread={unread} />
      <SyncNotice />
      {open.length > 0 ? (
        <section aria-labelledby="home-courses">
          <div className="home-courses">
            <h2 id="home-courses" className="group-h">
              הקורסים שלי
            </h2>
            <span className="meta">{lessonsDone === 1 ? 'שיעור אחד הושלם' : `${lessonsDone} שיעורים הושלמו`}</span>
          </div>
          {open.map((c) => (
            <CourseCard key={c.id} c={c} />
          ))}
        </section>
      ) : (
        <a className="btn primary block home-pick" href="#/courses">
          לבחור קורס ולהתחיל
        </a>
      )}
      {reading && (
        <div className="map-unit">
          <Rows>
            <RowLink to={`#/tanakh/${reading.book}/${reading.chapter}/${reading.verse}`} icon="book" title="תנ״ך" sub={chapterName(reading.book, reading.chapter)} go="להמשיך" />
          </Rows>
        </div>
      )}
      {(due > 0 || unread > 0) && (
        <section aria-labelledby="home-waits">
          <h2 id="home-waits" className="group-h">
            מחכה לך
          </h2>
          <div className="map-unit">
            <Rows>
              {due > 0 && (
                <RowLink
                  to={waiting.length === 1 ? `#/${waiting[0].id}/review` : '#/practice'}
                  icon="again"
                  title="תרגול יומי"
                  sub={`${due === 1 ? 'שאלה אחת' : `${due} שאלות`}${waiting.length === 2 ? ' בשני קורסים' : waiting.length > 2 ? ` ב-${waiting.length} קורסים` : ''}`}
                  go="להתחיל"
                />
              )}
              {unread > 0 && <RowLink to="#/feedback" icon="question" title="משובים" sub={unread === 1 ? 'אחד חדש' : `${unread} חדשים`} go="לקריאה" />}
            </Rows>
          </div>
        </section>
      )}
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
      <section aria-label="לקריאה">
        <h2 className="group-h">לקריאה</h2>
        <div className="map-unit">
          <Rows>
            <RowLink to="#/tanakh" title="תנ״ך" sub="כל הספרים, עם פירוש" />
          </Rows>
        </div>
      </section>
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
      <div className="map-unit">
        <Rows>
          {list.map((c) => (
            <CourseRow key={c.id} c={c} />
          ))}
        </Rows>
      </div>
    </section>
  )

/** A course in the list. In the middle of one, the button beside its name goes on with its next lesson. */
function CourseRow({ c }: { c: CourseMeta }) {
  const point = continuePoint(c.index, progressIn(c.id))
  if (!point || !isStarted(c) || c.status !== 'published') return <RowLink to={`#/${c.id}`} title={c.title} sub={`${c.lessons} שיעורים`} />
  return (
    <RowTwo
      to={`#/${c.id}`}
      title={c.title}
      sub={`${doneIn(c)} מתוך ${c.lessons} שיעורים`}
      part={doneIn(c) / Math.max(c.lessons, 1)}
      go="להמשיך"
      goTo={`#/${c.id}/lesson/${point.lesson.id}/${point.step}`}
      goLabel={`להמשיך ב${c.title}, שיעור ${point.lesson.number}: ${point.lesson.title}`}
    />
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
      <Group name="תרגול חופשי">
        {started.map((c) => (
          <RowLink key={c.id} to={`#/${c.id}/free`} icon="mix" title={c.title} />
        ))}
      </Group>
      {started.some((c) => c.exams.length > 0) && (
        <Group name="מבחנים" says={next.length ? undefined : 'ניגשת לכל המבחנים'}>
          {next.map(({ c, e, running }) => (
            <RowLink key={c.id} to={`#/${c.id}/exam/${e.id}`} icon="exam" title={e.title} sub={`${c.title} · ${running ? 'בתהליך' : `${e.minutes} דקות`}`} />
          ))}
          <RowLink to="#/practice/exams" title="לכל המבחנים" />
        </Group>
      )}
    </main>
  )
}

/** One kind of practice: its name, and a row for each course. `says` is only for what the rows do not show. */
const Group = ({ name, says, children }: { name: string; says?: string; children: ReactNode }) => (
  <section className="map-unit" aria-label={name}>
    <div className="group-top">
      <h2>{name}</h2>
      {says && <p className="meta">{says}</p>}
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
