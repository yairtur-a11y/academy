// Questions to the teacher (docs/teacher.md): the button at the end of every lesson screen, its sheet, and the screen of all
// the questions (#/feedback/questions, and #/feedback/ask-<exchange> for one). The answer comes within a minute or two.
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { courseMeta, exams, findCourse, isAnswered, screenStep, STEP_LABEL, type Lesson, type Screen } from '../content'
import { openSitting, examState, secondsLeft } from '../practice/exam-core.ts'
import { Paras } from './Feedback'
import { headingInView, MarkedText, useOpener, type Asked } from './AskAnywhere'
import { useProgress } from '../storage/progress'
import { logUnclearIn } from '../storage/log'
import { answersReachReview, askTeacher, checkForReview, sendAgain } from './review-channel'
import { markRepliesRead, unreadReplies, useTeacher } from './questions'
import { MAX_QUESTION, placeOf, threadsOf, withQuote, type Thread, type Turn } from './teacher-core.ts'
import { Empty } from '../ui/Owl'
import { BackBar, BackLink, Sheet } from '../ui/ui'

const LATE = 30 * 60_000
const dateOf = (iso: string) => {
  const d = new Date(iso)
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}

const timeOf = (iso: string) => {
  const d = new Date(iso)
  return `${dateOf(iso)} בשעה ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

type Place = { course: string; lesson: string; place: string; item: string | null; answered: boolean }

function Ask({ label, button, room = 0, draft, onAsk }: { label: string; button: string; /** Characters taken by the quote. */ room?: number; /** Keeps what was typed when the sheet closes. */ draft?: RefObject<string>; onAsk: (text: string) => boolean }) {
  const [text, setText] = useState(draft?.current ?? '')
  const write = (t: string) => {
    setText(t)
    if (draft) draft.current = t
  }
  const [failed, setFailed] = useState(false)
  const id = useId()
  return (
    <div className="ask">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="writing" dir="auto" rows={3} maxLength={MAX_QUESTION - room} value={text} onChange={(e) => write(e.target.value)} />
      <button
        className="btn primary"
        disabled={!text.trim()}
        onClick={() => {
          const ok = onAsk(text)
          setFailed(!ok)
          if (ok) write('')
        }}
      >
        {button}
      </button>
      {failed && (
        <p className="meta" role="alert">
          המכשיר לא שמר את השאלה. ייתכן שנגמר בו המקום.
        </p>
      )}
    </div>
  )
}

function Waiting({ turn, sent }: { turn: Turn; sent: boolean }) {
  const [, redraw] = useState(0)
  useEffect(() => {
    const t = setInterval(() => redraw((n) => n + 1), 60_000)
    return () => clearInterval(t)
  }, [])
  if (!sent) return <p className="meta">השאלה עוד לא נשלחה. היא תישלח לבד כשיהיה חיבור.</p>
  if (Date.now() - Date.parse(turn.at) < LATE) return <p className="meta">השאלה נשלחה. התשובה מגיעה בדרך כלל תוך דקה או שתיים, ובינתיים אפשר להמשיך ללמוד.</p>
  return (
    <div>
      <p className="meta">עוד לא הגיעה תשובה.</p>
      <button className="btn small" onClick={() => sendAgain(turn.id)}>
        לשלוח שוב
      </button>
    </div>
  )
}

/** One exchange: the question, the answer, and the follow-ups. What is shown is marked as read. */
function Exchange({ t, closed }: { t: Thread; closed?: string | null }) {
  const { sent } = useTeacher()
  const [more, setMore] = useState(false)
  const last = t.turns.at(-1)!
  const ids = t.turns.map((x) => x.id).join(' ')
  useEffect(() => {
    if (t.unread) markRepliesRead(ids.split(' '))
  }, [t.unread, ids])
  return (
    <article className="card exchange">
      {t.turns.map((turn) => (
        <div key={turn.id}>
          <div className="my-answer">
            <p className="verdict-line">השאלה שלך</p>
            <p className="meta turn-time">{timeOf(turn.at)}</p>
            <Paras text={turn.asked} />
          </div>
          {turn.reply ? (
            <div className="teacher-reply">
              <p className="verdict-line">תשובת המורה</p>
              <p className="meta turn-time">{timeOf(turn.reply.created)}</p>
              <Paras text={turn.reply.text} />
            </div>
          ) : (
            <Waiting turn={turn} sent={sent.includes(turn.id)} />
          )}
        </div>
      ))}
      {last.reply &&
        !closed &&
        answersReachReview() &&
        (more ? (
          <Ask
            label="שאלת המשך"
            button="שלח"
            onAsk={(text) => {
              const q = last.question
              const ok = askTeacher({ course: t.course, lesson: t.lesson, thread: t.id, text, place: q?.place ?? '', item: q?.item ?? null, answered: q?.answered ?? false })
              if (ok) setMore(false)
              return ok
            }}
          />
        ) : (
          <button className="btn small" onClick={() => setMore(true)}>
            שאלת המשך
          </button>
        ))}
    </article>
  )
}

/** An exam of the open course is under way: the exam stays independent. */
function useExamOpen(): boolean {
  const { tools } = useProgress()
  return exams.some((e) => {
    const s = examState(tools, e.id)
    const at = openSitting(s)
    return !!at && secondsLeft(s[at]!.start, e.minutes, Date.now()) > 0
  })
}

/** At the end of a lesson screen, and from its middle (AskAnywhere.tsx): a question to the teacher, and "not clear".
 * `inBar`: the owl is in the bar below, so the teacher has no button at the end. On a computer the owl is always in the bar at
 * the top. The teacher is closed in a test that was not handed in yet, and when nothing can be sent; "not clear" is always open. */
export function AskTeacher({ lesson, screen, inBar }: { lesson: Lesson; screen: Screen | null; inBar?: boolean }) {
  const p = useProgress()
  const s = useTeacher()
  const exam = useExamOpen()
  const teacher = answersReachReview() && (lesson.mode !== 'check' || !!p.submitted[lesson.id])
  const [asked, setAsked] = useState<Asked | null>(null)
  const [screenUnclear, setScreenUnclear] = useState(false)
  const [said, setSaid] = useState(0)
  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(0), 2500)
    return () => clearTimeout(t)
  }, [said])
  const draft = useRef('')
  const open = !!asked
  const quote = asked?.quote ?? null
  const close = useCallback(() => setAsked(null), [])
  useOpener(teacher ? setAsked : null)
  useEffect(() => {
    if (open) void checkForReview(true)
  }, [open])
  const threads = threadsOf(s).filter((t) => t.course === courseMeta.id && t.lesson === lesson.id)
  const unread = threads.reduce((n, t) => n + t.unread, 0)
  const q = screen?.kind === 'practice' ? lesson.questions[screen.q] : null
  const tries = q ? (p.tries[q.id] ?? []) : []
  // An answer is out in the open once the screen shows it: solved, or both tries used. In a table, once it is checked.
  const answered = !!q && (lesson.mode === 'check' || (q.type === 'choice' ? tries.at(-1) === q.answerId || tries.length >= 2 : tries.length > 0 && isAnswered(q, p.choices[q.id])))
  const placeAt = (heading: string | null) => (screen ? (q ? `${STEP_LABEL[screenStep(screen)]}, שאלה ${lesson.questions.indexOf(q) + 1}` : placeOf(STEP_LABEL[screenStep(screen)], heading)) : 'סוף השיעור')
  const at: Place = {
    course: courseMeta.id,
    lesson: lesson.id,
    place: placeAt(asked?.heading ?? null),
    item: q?.id ?? null,
    answered,
  }
  return (
    <>
      <div className="screen-foot">
        {!inBar && teacher && (
          <button className="btn small ask-teacher" onClick={() => setAsked({ quote: null, heading: null })}>
            {unread ? 'המורה ענה לך' : 'שאלה למורה'}
            {unread > 0 && <span className="count">חדש</span>}
          </button>
        )}
        {screen && (
          <button
            className="btn small"
            disabled={screenUnclear}
            onClick={() => {
              logUnclearIn(lesson, placeAt(headingInView()), q?.id ?? null, null)
              setScreenUnclear(true)
            }}
          >
            {screenUnclear ? 'סומן כלא ברור' : 'לא ברור'}
          </button>
        )}
      </div>
      <MarkedText
        onAsk={teacher ? setAsked : null}
        onUnclear={(m) => {
          logUnclearIn(lesson, placeAt(m.heading), q?.id ?? null, m.quote)
          setSaid(Date.now())
        }}
      />
      {said > 0 &&
        createPortal(
          <div className="toast" role="status">
            <span>הקטע סומן כלא ברור.</span>
          </div>,
          document.body,
        )}
      {createPortal(
        <Sheet open={open} onClose={close} typing={false} title={`שאלה למורה · שיעור ${lesson.number}`}>
          {exam ? (
            <p>יש לך מבחן פתוח בקורס, ולכן המורה סגור עד שתגיש אותו.</p>
          ) : (
            <>
              {quote && (
                <div className="my-answer ask-quote">
                  <p className="verdict-line">הקטע שסימנת</p>
                  <p dir="auto">{quote}</p>
                </div>
              )}
              <Ask
                label={quote ? 'מה לשאול על הקטע?' : 'מה לא ברור, או מה מעניין אותך לדעת?'}
                button="שלח למורה"
                draft={draft}
                room={withQuote('', quote).length}
                onAsk={(text) => {
                  const ok = askTeacher({ ...at, text: withQuote(text, quote) })
                  if (ok) setAsked({ quote: null, heading: asked?.heading ?? null })
                  return ok
                }}
              />
            </>
          )}
          {!exam && threads.map((t) => <Exchange key={t.id} t={t} />)}
        </Sheet>,
        document.body,
      )}
    </>
  )
}

/**
 * On every screen: a notice at the top once an answer arrives. It is read in a sheet over the screen, so the place is kept.
 * `quiet`: a screen that shows the answers itself, or a test that was not handed in. An open exam is quiet too.
 */
export function TeacherNotice({ quiet, at }: { quiet: boolean; at: string }) {
  const s = useTeacher()
  const exam = useExamOpen()
  const [reading, setReading] = useState<string[]>([])
  const [later, setLater] = useState<string[]>([])
  const close = useCallback(() => setReading([]), [])
  useEffect(() => setReading([]), [at])
  if (quiet || exam) return null
  const threads = threadsOf(s)
  const fresh = threads.filter((t) => t.turns.some((x) => x.reply && !x.reply.read && !later.includes(x.id)))
  return (
    <>
      {fresh.length > 0 && !reading.length && (
        <div className="toast teacher-notice" role="status">
          <span>{fresh.length === 1 ? 'המורה ענה לך' : `המורה ענה לך על ${fresh.length} שאלות`}</span>
          <button className="btn primary" onClick={() => setReading(fresh.map((t) => t.id))}>
            לתשובה
          </button>
          <button className="link" onClick={() => setLater(s.replies.filter((r) => !r.read).map((r) => r.question))}>
            אחר כך
          </button>
        </div>
      )}
      <Sheet open={reading.length > 0} onClose={close} typing={false} title="המורה ענה לך">
        {threads
          .filter((t) => reading.includes(t.id))
          .map((t) => (
            <Exchange key={t.id} t={t} />
          ))}
      </Sheet>
    </>
  )
}

/** #/feedback/questions: every exchange; #/feedback/ask-<id>: one of them. */
export function TeacherPage({ open }: { open?: string }) {
  const s = useTeacher()
  useEffect(() => void checkForReview(true), [])
  useEffect(() => {
    scrollTo(0, 0) // in braces: some browsers return a promise here, and React would take it for a cleanup
  }, [open])
  const threads = threadsOf(s)
  const one = open ? threads.find((t) => t.id === open) : undefined
  if (one)
    return (
      <main className="page tool feedback-page">
        <BackBar title="שאלה למורה" top />
        <div className="feedback-head">
          <BackLink to="feedback/questions">לכל השאלות</BackLink>
          <a className="btn small go" href={`#/${one.course}/lesson/${one.lesson}`}>
            לשיעור <span aria-hidden="true">←</span>
          </a>
        </div>
        <Exchange t={one} />
      </main>
    )
  return (
    <main className="page tool feedback-page">
      <BackBar title="השאלות שלי" top />
      <BackLink to="feedback">לכל המשובים</BackLink>
      {!threads.length && <Empty>עוד לא שאלת. לחיצה על הינשוף שבשיעור פותחת שאלה למורה, ואפשר גם לסמן טקסט ולשאול עליו.</Empty>}
      <ul className="row-list">
        {threads.map((t) => (
          <li key={t.id}>
            <a href={`#/feedback/ask-${encodeURIComponent(t.id)}`}>
              <span className="row-main">
                <span className="meta">
                  {findCourse(t.course)?.title ?? t.course} · {dateOf(t.turns.at(-1)!.at)}
                </span>
                <span className="row-title feedback-q">{t.turns[0].asked}</span>
                <span className="meta">{t.turns.at(-1)!.reply ? 'המורה ענה' : 'מחכה לתשובה'}</span>
              </span>
              {t.unread > 0 && <span className="count">חדש</span>}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}

/** On the feedback screen: the way to the questions, once there is one. */
export function QuestionsLink() {
  const s = useTeacher()
  const n = unreadReplies(s)
  if (!s.questions.length && !s.replies.length) return null
  return (
    <ul className="row-list">
      <li>
        <a href="#/feedback/questions">
          <span className="row-main">
            <span className="row-title">השאלות שלי למורה</span>
          </span>
          {n > 0 && <span className="count">{n}</span>}
        </a>
      </li>
    </ul>
  )
}
