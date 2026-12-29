import { useState } from 'react'
import { continuePoint, courseMeta, exams, getLesson, lessons, timeline, units, type Unit } from '../content'
import { useProgress } from '../storage/progress'
import { ContinueCard, dueIn } from './Academy'
import { examState, openSitting } from '../practice/exam-core'
import { ExamLine, ExamNote } from '../practice/Exam'
import { useReinforceReady, useReinforceStatus } from '../practice/Reinforce'
import { Icon, RowLink, Rows, type IconName } from '../ui/Rows'
import { HomeButton, SettingsButton, href } from '../ui/ui'

export function Home() {
  const p = useProgress()
  const done = p.completed.length
  const due = dueIn(courseMeta)
  const tools: { to: string; icon: IconName; name: string }[] = [
    { to: 'glossary', icon: 'book', name: 'מילון' },
    { to: 'summaries', icon: 'lines', name: 'סיכומים' },
    { to: 'notes', icon: 'pen', name: 'הערות' },
    ...(timeline ? [{ to: 'timeline', icon: 'time' as const, name: 'ציר הזמן' }] : []),
  ]
  return (
    <main className="page home">
      <header className="topbar">
        <HomeButton top />
        <SettingsButton />
      </header>
      <h1>{courseMeta.title}</h1>
      <section className="progress-summary" aria-label="התקדמות">
        <p className="meta">
          {done} מתוך {lessons.length} שיעורים
        </p>
        <div className="bar" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={lessons.length}>
          <span style={{ inlineSize: `${Math.round((done / lessons.length) * 100)}%` }} />
        </div>
      </section>

      <ContinueCard courseId={courseMeta.id} index={lessons} />
      <div className="map-unit">
        <Rows>
          <RowLink to={href('syllabus')} icon="map" title="מפת הקורס" sub={exams.length ? 'כל השיעורים והמבחנים' : 'כל השיעורים'} />
        </Rows>
      </div>

      <Waiting due={due} />

      <h2 className="group-h">עזרים</h2>
      <nav className={`tools${tools.length === 4 ? ' four' : ''}`} aria-label="עזרים">
        {tools.map((t) => (
          <a key={t.to} href={href(t.to)} className="tool-tile">
            <span className="tool-icon">
              <Icon name={t.icon} size={22} />
            </span>
            <span className="tool-name">{t.name}</span>
          </a>
        ))}
      </nav>
    </main>
  )
}

/** What can be done now besides the next lesson: an exam whose clock is running, the daily practice, reinforcement. */
function Waiting({ due }: { due: number }) {
  const p = useProgress()
  const running = exams.filter((e) => openSitting(examState(p.tools, e.id)))
  const weak = useReinforceReady()
  if (!due && !running.length && !weak.length) return null
  return (
    <>
      <h2 className="group-h">מחכה לך</h2>
      <div className="map-unit">
        <Rows>
          {running.map((e) => (
            <RowLink key={e.id} to={href(`exam/${e.id}`)} icon="exam" title={e.title} sub="בתהליך" go="להמשיך" />
          ))}
          {due > 0 && <RowLink to={href('review')} icon="again" title="תרגול יומי" sub={due === 1 ? 'שאלה אחת' : `${due} שאלות`} go="להתחיל" />}
          {weak.map((x) => (
            <RowLink key={x.unit.id} to={href(`reinforce/${x.unit.id}`)} mark={x.unit.number || '↻'} title={x.title} sub={x.text} go="להתחיל" />
          ))}
        </Rows>
      </div>
    </>
  )
}

/** One card per unit: its lessons, its reinforcement lesson, and the exam that comes after it. */
function UnitCard({ unit: u, next, isOpen, onToggle }: { unit: Unit; next?: string; isOpen: boolean; onToggle: () => void }) {
  const p = useProgress()
  const reinforcement = useReinforceStatus(u)
  const unitExams = exams.filter((e) => e.afterUnit === u.number)
  const total = u.lessonIds.length
  const done = u.lessonIds.filter((id) => p.completed.includes(id)).length
  const here = !!next && u.lessonIds.includes(next)
  const count = total === 1 ? 'שיעור אחד' : `${total} שיעורים`
  return (
    <section className={`map-unit${here ? ' here' : ''}`} aria-labelledby={`${u.id}-h`}>
      <h2 id={`${u.id}-h`} className="map-h">
        <button className="map-row" aria-expanded={isOpen} onClick={onToggle}>
          <span className={`map-mark${done === total ? ' learned' : ''}`} aria-hidden="true">
            {done === total ? '✓' : u.number}
          </span>
          <span className="map-text">
            <span className="map-title">{u.number === 0 ? 'מבוא' : `${u.number}. ${u.title}`}</span>
            <span className="meta">
              {here && 'אתה כאן · '}
              {done === total ? count : done > 0 || here ? `${done} מתוך ${count}` : count}
              {done === total && <span className="sr-only">, כולם נלמדו</span>}
              {reinforcement?.ready && <span className="map-weak"> · {reinforcement.text}</span>}
              {unitExams.map((e) => (
                <ExamNote key={e.id} exam={e} />
              ))}
            </span>
          </span>
          <span className="map-arrow" aria-hidden="true">
            ⌄
          </span>
        </button>
      </h2>
      {isOpen && (
        <>
          {u.note && <p className="unit-note">{u.note}</p>}
          <ol className="map-lessons">
            {u.lessonIds.map((id) => {
              const l = getLesson(id)!
              const learned = p.completed.includes(id)
              const active = p.active?.lessonId === id && !learned
              return (
                <li key={id}>
                  <a href={href(`lesson/${id}/${active ? p.active!.step : 0}`)} className={`map-lesson${id === next ? ' next' : ''}`}>
                    <span className="map-num">{l.number}</span>
                    <span className="map-text">
                      {l.title}
                    </span>
                    {(id === next || active) && <span className="map-go main">{active ? 'להמשיך' : 'להתחיל'}</span>}
                    {learned && (
                      <span className="map-done">
                        <span aria-hidden="true">✓</span>
                        <span className="sr-only">נלמד</span>
                      </span>
                    )}
                  </a>
                </li>
              )
            })}
            {reinforcement && (
              <li>
                <a href={href(`reinforce/${u.id}`)} className="map-lesson">
                  <span className="map-num" aria-hidden="true">
                    ↻
                  </span>
                  <span className="map-text">
                    שיעור חיזוק
                    <span className={reinforcement.ready ? 'meta map-weak' : 'meta'}>{reinforcement.text}</span>
                  </span>
                  {reinforcement.ready && <span className="map-go">להתחיל</span>}
                </a>
              </li>
            )}
            {unitExams.map((e) => (
              <li key={e.id}>
                <ExamLine exam={e} />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

export function Syllabus() {
  const p = useProgress()
  const next = continuePoint(lessons, p)?.lesson.id
  const here = next && getLesson(next)?.unitId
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
    const now = open.includes(id) ? open.filter((x) => x !== id) : [...open, id]
    setOpen(now)
    try {
      sessionStorage.setItem(key, JSON.stringify(now))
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
      <p className="meta map-sum">
        {p.completed.length} מתוך {lessons.length} שיעורים נלמדו
      </p>
      {units.map((u) => (
        <UnitCard key={u.id} unit={u} next={next} isOpen={open.includes(u.id)} onToggle={() => toggle(u.id)} />
      ))}
    </main>
  )
}
