import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { loadedCourseId } from './content'

// Routes inside a course start with its id: #/logic/syllabus. App-wide pages don't: #/settings.

/** A path inside the open course: coursePath('syllabus') → 'logic/syllabus'. */
const coursePath = (path: string) => [loadedCourseId(), path].filter(Boolean).join('/')

/** Navigates inside the open course. go('') is the course home. */
export const go = (path: string) => {
  location.hash = '#/' + coursePath(path)
}

/** Navigates to an app-wide page, outside any course. */
export const goApp = (path: string) => {
  location.hash = '#/' + path
}

/** Link target inside the open course. */
export const href = (path: string) => '#/' + coursePath(path)

/** Square icon button used in the top bars. */
export function IconButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button className={`icon-btn${active ? ' active' : ''}`} onClick={onClick} aria-label={label} title={label}>
      <span aria-hidden="true">{children}</span>
    </button>
  )
}

export const HomeButton = () => (
  <IconButton label="בית" onClick={() => go('')}>
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11 12 4l9 7" />
      <path d="M5 10v10h5v-6h4v6h5V10" />
    </svg>
  </IconButton>
)

export const SettingsButton = () => (
  <IconButton label="הגדרות" onClick={() => goApp('settings')}>
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  </IconButton>
)

export const SyllabusButton = () => (
  <IconButton label="סילבוס" onClick={() => go('syllabus')}>
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" />
      <circle cx="4.5" cy="18" r="1" fill="currentColor" />
    </svg>
  </IconButton>
)

// ---------- which glossary term is open (one sheet for the whole app) ----------

let openTermValue: string | null = null
const termListeners = new Set<() => void>()
export function openTerm(term: string | null) {
  openTermValue = term
  termListeners.forEach((l) => l())
}
export const useOpenTerm = () =>
  useSyncExternalStore(
    (cb) => {
      termListeners.add(cb)
      return () => termListeners.delete(cb)
    },
    () => openTermValue,
  )

/** Bottom sheet: slides over the page, closes on the backdrop, the close button or Escape. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    // Put the cursor in the sheet's text field when it has one, otherwise focus the sheet itself.
    const field = ref.current?.querySelector<HTMLElement>('textarea, input')
    ;(field ?? ref.current)?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 id="sheet-title">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="סגירה">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

const LEVELS = { 1: 'בסיסי', 2: 'בינוני', 3: 'מאתגר' } as const

/** Difficulty as three small bars plus a word, e.g. ▮▮▯ בינוני. */
export function LevelBadge({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span className={`level level-${level}`}>
      <span className="level-bars" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <i key={i} className={i <= level ? 'on' : ''} />
        ))}
      </span>
      <span>
        <span className="sr-only">רמת קושי: </span>
        {LEVELS[level]}
      </span>
    </span>
  )
}

/** Top bar for the tool pages: home on the right, title, settings on the left. */
export function BackBar({ title, settings = true }: { title: string; settings?: boolean }) {
  return (
    <header className="topbar">
      <HomeButton />
      <h1>{title}</h1>
      {settings ? <SettingsButton /> : <span className="icon-spacer" aria-hidden="true" />}
    </header>
  )
}
