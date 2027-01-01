import { getLesson, getUnit } from '../content'
import { useProgress } from '../storage/progress'
import { ViewMenu } from '../lesson/Book'
import { AskButton } from '../teacher/AskAnywhere'
import { HomeButton, NoteButton, OPEN_NOTE, SettingsButton, SyllabusButton } from './ui'

/**
 * On a computer: one bar fixed at the top of every screen, with the same buttons in the same places
 * (home, lesson list and settings on the right; in a lesson, settings moves to the left beside the note). The screens' own top buttons are
 * hidden there by the CSS; on a phone this bar is hidden and the screens keep their buttons.
 */
export function DeskBar({ isAcademy, up, isCourseHome, lessonId, noteHere }: { isAcademy: boolean; up?: string; isCourseHome: boolean; lessonId: string | null; noteHere: boolean }) {
  const p = useProgress()
  const lesson = lessonId ? getLesson(lessonId) : null
  const unit = lesson ? getUnit(lesson.unitId) : null
  return (
    <nav className={`desk-bar${lesson ? ' in-lesson' : ''}`} aria-label="ניווט ראשי">
      <div className="top-actions">
        <HomeButton top={isAcademy || isCourseHome} up={up} />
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
        {lesson && <AskButton />}
        {lesson && noteHere && (
          <NoteButton hasNote={!!p.notes[lesson.id]?.trim()} onClick={() => dispatchEvent(new Event(OPEN_NOTE))} />
        )}
        {/* In a lesson: home and lesson list on the right, note and settings on the left. */}
        {lesson && <ViewMenu />}
        {lesson && <SettingsButton />}
      </div>
    </nav>
  )
}
