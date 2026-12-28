import { useState } from 'react'
import { continuePoint, courseMeta, exams, getLesson, lessons, timeline, units } from '../content'
import { setCompleted, useProgress } from '../storage/progress'
import { ContinueCard, dueIn } from './Academy'
import { badge, questionsLeft } from '../practice/due-core'
import { Owl, owlLine } from '../ui/Owl'
import { ExamRow, ExamTiles } from '../practice/Exam'
import { ReinforceRow } from '../practice/Reinforce'
import { HomeButton, HomeOwl, LevelBadge, SettingsButton, go, href } from '../ui/ui'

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

export function Syllabus() {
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
