// "שאלה למורה" from the middle of a lesson screen (docs/teacher.md): a button in the bar that is always in view, and one that
// shows up once text is marked. Both open the sheet of AskTeacher (Teacher.tsx), which says when a question may be asked.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from '../ui/ui'
import { quoteOf } from './teacher-core.ts'

/** What was marked (null: nothing), and the heading of the section in view. */
export type Asked = { quote: string | null; heading: string | null }

let opener: ((a: Asked) => void) | null = null
const listeners = new Set<() => void>()
const set = (f: typeof opener) => {
  opener = f
  listeners.forEach((l) => l())
}
/** Lets the buttons open this screen's sheet, for as long as it is on the screen. */
export function useOpener(open: (a: Asked) => void) {
  useEffect(() => {
    set(open)
    return () => set(null)
  }, [open])
}

const headingIn = (section: Element | null | undefined) => section?.querySelector('h2')?.textContent?.replace(' (המשך)', '').trim() || null
/** The section being read: the last one that starts above the middle of the window. */
const headingInView = () =>
  headingIn([...document.querySelectorAll('main.lesson [data-sec]')].filter((s) => s.getBoundingClientRect().top < innerHeight / 2).at(-1))

/** In the bar at the bottom on a phone, and in the fixed bar at the top on a computer. */
export function AskButton() {
  const open = useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => opener,
  )
  if (!open) return null
  return (
    <IconButton label="שאלה למורה" text="שאלה" onClick={() => open({ quote: null, heading: headingInView() })}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5z" />
        <path d="M10 9.3a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1.8-1.1 1.6M12.3 15.6v.1" />
      </svg>
    </IconButton>
  )
}

/**
 * The button for marked text. On a phone it is above the bottom bar, away from the phone's own menu (copy, look up); on a
 * computer it is under the marked text. It leaves a moment after the marking does, because a tap on it clears the marking first.
 */
export function AskAboutMarked({ onAsk }: { onAsk: (a: Asked) => void }) {
  const [marked, setMarked] = useState<(Asked & { x: number; y: number }) | null>(null)
  const pressed = useRef(false)
  useEffect(() => {
    let timer = 0
    const read = () => {
      if (pressed.current) return
      const s = getSelection()
      const main = document.querySelector('main.lesson')
      const range = s && s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null
      const quote = range && main?.contains(range.commonAncestorContainer) ? quoteOf(s!.toString()) : null
      if (!range || !quote) return setMarked(null)
      const box = range.getBoundingClientRect()
      const from = range.startContainer
      const section = (from instanceof Element ? from : from.parentElement)?.closest('[data-sec]')
      setMarked({ quote, heading: headingIn(section), x: box.left + box.width / 2 + scrollX, y: box.bottom + scrollY })
    }
    const later = () => {
      clearTimeout(timer)
      timer = window.setTimeout(read, 300)
    }
    document.addEventListener('selectionchange', later)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', later)
    }
  }, [])
  if (!marked) return null
  return createPortal(
    <button
      className="btn primary ask-marked"
      style={{ '--x': `${marked.x}px`, '--y': `${marked.y}px` } as React.CSSProperties}
      onPointerDown={() => (pressed.current = true)}
      onPointerCancel={() => (pressed.current = false)}
      onPointerLeave={() => (pressed.current = false)}
      onClick={() => {
        pressed.current = false
        getSelection()?.removeAllRanges()
        setMarked(null)
        onAsk({ quote: marked.quote, heading: marked.heading })
      }}
    >
      לשאול את המורה על הקטע
    </button>,
    document.body,
  )
}
