import { useState } from 'react'
import { continuePoint, courseMeta, exams, getLesson, lessons, timeline, units, type Unit } from '../content'
import { useProgress } from '../storage/progress'
import { ContinueCard, dueIn } from './Academy'
import { badge, questionsLeft } from '../practice/due-core'
import { Owl, owlLine } from '../ui/Owl'
import { ExamLine, ExamNote, ExamTiles } from '../practice/Exam'
import { ReinforceRow, useReinforceStatus } from '../practice/Reinforce'
import { HomeButton, HomeOwl, SettingsButton, go, href } from '../ui/ui'

export function Home() {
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
        <ReinforceRow key={u.id} unit={u} />
      ))}

      <ExamTiles />

      <nav className="tools" aria-label="כלי למידה">
        <a href={href('review')} className="tool-tile">
          <span className="tool-icon" aria-hidden="true">↻</span>
          <span className="tool-name">תרגול יומי</span>
          <span className="meta">{due > 0 ? questionsLeft(due) : 'אין שאלות להיום'}</span>
          {due > 0 && <span className="badge" aria-hidden="true">{badge(due)}</span>}
        </a>
        <a href={href('glossary')} className="tool-tile">
          <span className="tool-icon" aria-hidden="true">א</span>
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
