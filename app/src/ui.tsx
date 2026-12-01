import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { setTextSize, useProgress } from './progress'

export const go = (path: string) => {
  location.hash = '#/' + path
}

export function TextSizeButton() {
  const p = useProgress()
  const labels = ['קטן', 'רגיל', 'גדול']
  return (
    <button
      className="icon-btn"
      onClick={() => setTextSize(((p.textSize + 1) % 3) as 0 | 1 | 2)}
      aria-label={`גודל טקסט: ${labels[p.textSize]}. לחץ לשינוי`}
      title="גודל טקסט"
    >
      <span aria-hidden="true" className="aa">
        א<small>א</small>
      </span>
    </button>
  )
}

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

export function BackBar({ title, to = '' }: { title: string; to?: string }) {
  return (
    <header className="topbar">
      <button className="link back" onClick={() => go(to)}>
        <span aria-hidden="true">→</span> {to === 'syllabus' ? 'סילבוס' : 'בית'}
      </button>
      <h1>{title}</h1>
      <TextSizeButton />
    </header>
  )
}
