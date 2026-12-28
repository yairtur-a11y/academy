import { getLesson, type Lesson } from '../content'
import { setNote, useProgress } from '../storage/progress'
import { Owl, owlLine } from '../ui/Owl'
import { BackBar, Sheet, href } from '../ui/ui'

// ---------- notes ----------

export function NoteSheet({ lesson, open, onClose }: { lesson: Lesson; open: boolean; onClose: () => void }) {
  const p = useProgress()
  return (
    <Sheet open={open} onClose={onClose} title={`הערה · שיעור ${lesson.number}`}>
      <label className="sr-only" htmlFor="note">
        הערה אישית לשיעור
      </label>
      <textarea
        id="note"
        className="writing"
        dir="rtl"
        rows={7}
        value={p.notes[lesson.id] ?? ''}
        placeholder="מה חשוב לזכור, מה לא ברור, שאלה לבדוק..."
        onChange={(e) => setNote(lesson.id, e.target.value)}
      />
      <p className="meta">נשמר במכשיר תוך כדי כתיבה. כל ההערות מופיעות גם במסך ״הערות״.</p>
    </Sheet>
  )
}

export function NotesPage() {
  const p = useProgress()
  const withNotes = Object.entries(p.notes).filter(([id, t]) => t.trim() && getLesson(id))
  withNotes.sort((a, b) => getLesson(a[0])!.number - getLesson(b[0])!.number)
  return (
    <main className="page tool">
      <BackBar title="ההערות שלי" />
      <Owl mood="curious" size={80} line={owlLine('Your notes.', 'ההערות שלך.')} />
      {withNotes.length === 0 ? (
        <p className="empty">
          עדיין אין הערות. בתוך שיעור, לחץ על <span aria-hidden="true">✎</span> בראש המסך כדי לכתוב הערה.
        </p>
      ) : (
        withNotes.map(([id, text]) => {
          const l = getLesson(id)!
          return (
            <article key={id} className="card note">
              <a className="btn small go" href={href(`lesson/${id}/0`)}>
                שיעור {l.number}: {l.title}
              </a>
              <p className="note-text">{text}</p>
            </article>
          )
        })
      )}
    </main>
  )
}
