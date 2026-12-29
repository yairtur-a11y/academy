import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode, type RefObject } from 'react'
import homeOwl from '../assets/owl/welcome.svg'
import { loadedCourseId } from '../content'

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

/** Home was pressed while the academy home is already open: the address stays the same, so the screen answers by itself. */
export const HOME_AGAIN = 'academy:home-again'
export const homeAgain = () => {
  if (/^#?\/?$/.test(location.hash)) dispatchEvent(new Event(HOME_AGAIN))
}

/** Link target inside the open course. */
export const href = (path: string) => '#/' + coursePath(path)

/** Icon button used in the top bars. On a wide screen it is larger and shows its name (`text`, or the label). */
export function IconButton({
  label,
  text,
  onClick,
  children,
  active,
}: {
  label: string
  text?: string
  onClick: () => void
  children: ReactNode
  active?: boolean
}) {
  return (
    <button className={`icon-btn${active ? ' active' : ''}`} onClick={onClick} aria-label={label} title={label}>
      <span aria-hidden="true">{children}</span>
      <span className="icon-text" aria-hidden="true">
        {text ?? label}
      </span>
    </button>
  )
}

/** The academy's owl, the picture on every way home. */
export const HomeOwl = () => <img className="home-owl" src={homeOwl} alt="" width={32} height={32} />

/**
 * The owl goes one level up: from a page in a course to the course home, and from there (`top`) to the academy home.
 * The course home has its own owl at the same place (CourseHome.tsx), so two taps in a row reach the academy from anywhere.
 * The address is checked too: a very quick second tap comes before the course home is on screen.
 */
export const HomeButton = ({ top }: { top?: boolean }) => (
  <IconButton
    label="בית"
    onClick={() => {
      homeAgain()
      if (top || location.hash === href('')) goApp('')
      else go('')
    }}
  >
    <HomeOwl />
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
  <IconButton label="מפת הקורס" onClick={() => go('syllabus')}>
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" />
      <circle cx="4.5" cy="18" r="1" fill="currentColor" />
    </svg>
  </IconButton>
)

/** The lesson note button. On a computer it lives in the fixed bar, which asks the lesson to open its note. */
export const NoteButton = ({ hasNote, onClick }: { hasNote: boolean; onClick: () => void }) => (
  <IconButton label={hasNote ? 'ההערה שלך לשיעור' : 'הוספת הערה לשיעור'} text="הערה" onClick={onClick} active={hasNote}>
    ✎
  </IconButton>
)
export const OPEN_NOTE = 'academy:open-note'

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

/**
 * A finger pulling the sheet down closes it. Not while something under the finger is scrolled down (the pull scrolls it
 * back up), not from a text field, and not while text is being marked. A short pull lets the sheet go back up.
 */
function usePullDown(ref: RefObject<HTMLDivElement | null>, open: boolean, onClose: () => void) {
  useEffect(() => {
    const el = ref.current
    if (!open || !el) return
    let from: { x: number; y: number; at: number } | null = null
    let pulled = 0
    const start = (e: TouchEvent) => {
      from = null
      const target = e.target as Element
      if (e.touches.length !== 1 || target.closest('textarea, input')) return
      for (let n: Element | null = target; n && n !== el.parentElement; n = n.parentElement) if (n.scrollTop > 0) return
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: e.timeStamp }
      pulled = 0
    }
    const move = (e: TouchEvent) => {
      if (!from) return
      const down = e.touches[0].clientY - from.y
      const side = Math.abs(e.touches[0].clientX - from.x)
      if (!pulled && (down <= 0 || side > down || e.touches.length > 1 || !getSelection()?.isCollapsed)) {
        if (down < 0 || side > 10 || e.touches.length > 1) from = null // a scroll or a sideways move: left to the browser
        return
      }
      if (e.cancelable) e.preventDefault()
      pulled = Math.max(1, down)
      el.style.transition = 'none'
      el.style.transform = `translateY(${pulled}px)`
    }
    const end = (e: TouchEvent) => {
      if (!from || !pulled) return
      const fast = pulled > 30 && pulled / (e.timeStamp - from.at) > 0.5
      from = null
      if (e.type === 'touchend' && (pulled > 100 || fast)) return onClose()
      el.style.transition = ''
      el.style.transform = ''
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
    }
  }, [ref, open, onClose])
}

/** Bottom sheet: slides over the page, closes by pulling it down, on the backdrop, the close button or Escape. */
export function Sheet({
  open,
  onClose,
  title,
  typing = true,
  children,
}: {
  open: boolean
  onClose: () => void
  /** False: opening it does not start writing, so a phone shows no keyboard until the field is tapped. */
  typing?: boolean
  title: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    // Put the cursor in the sheet's text field when it has one, otherwise focus the sheet itself.
    const field = typing && ref.current?.querySelector<HTMLElement>('textarea, input')
    ;(field || ref.current)?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.({ preventScroll: true }) // the page stays where the reader was
    }
  }, [open, onClose, typing])
  usePullDown(ref, open, onClose)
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

// Gauge geometry: a half circle from easy (bottom left) to hard (bottom right), centre (12,12), radius 9.
const GAUGE_ARCS = ['M3 12A9 9 0 0 1 7.5 4.2', 'M7.5 4.2A9 9 0 0 1 16.5 4.2', 'M16.5 4.2A9 9 0 0 1 21 12']
const GAUGE_NEEDLE = { 1: '6 8.5', 2: '12 5', 3: '18 8.5' } as const

/** Difficulty as a small gauge plus a word: the needle points left for basic, up for medium, right for hard. */
export function LevelBadge({ level }: { level: 1 | 2 | 3 }) {
  const [x, y] = GAUGE_NEEDLE[level].split(' ')
  return (
    <span className={`level level-${level}`}>
      <svg className="level-gauge" viewBox="0 0 24 14" width="34" height="20" aria-hidden="true">
        {GAUGE_ARCS.map((d, i) => (
          <path key={i} d={d} className={`arc arc-${i + 1}${i + 1 === level ? ' on' : ''}`} />
        ))}
        <line x1="12" y1="12" x2={x} y2={y} className="needle" />
        <circle cx="12" cy="12" r="1.6" className="hub" />
      </svg>
      <span>
        <span className="sr-only">רמת קושי: </span>
        {LEVELS[level]}
      </span>
    </span>
  )
}

/** Top bar for the tool pages: home on the right, title, settings on the left. */
export function BackBar({ title, settings = true, top }: { title: string; settings?: boolean; top?: boolean }) {
  return (
    <header className="topbar">
      <HomeButton top={top} />
      <h1>{title}</h1>
      {settings ? <SettingsButton /> : <span className="icon-spacer" aria-hidden="true" />}
    </header>
  )
}

/** The way back from an inner screen to the one that lists it: the same button, at the same place, everywhere. */
export const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <a className="btn small go back-link" href={`#/${to}`}>
    <span aria-hidden="true">→</span> {children}
  </a>
)

// ---------- answering: the tabs at the bottom leave the screen (App.tsx) ----------

let answering = 0
const answeringListeners = new Set<() => void>()
const setAnswering = (by: 1 | -1) => {
  answering += by
  answeringListeners.forEach((l) => l())
}
/** Called by a screen where questions are answered. Its opening and closing screens pass false, and keep the tabs. */
export function useAnswering(on = true) {
  useLayoutEffect(() => {
    if (!on) return
    setAnswering(1)
    return () => setAnswering(-1)
  }, [on])
}
export const useIsAnswering = () =>
  useSyncExternalStore(
    (cb) => {
      answeringListeners.add(cb)
      return () => answeringListeners.delete(cb)
    },
    () => answering > 0,
  )
