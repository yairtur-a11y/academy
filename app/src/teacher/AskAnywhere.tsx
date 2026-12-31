// "שאלה למורה" from the middle of a lesson screen (docs/teacher.md): a button in the bar that is always in view, and one that
// shows up once text is marked, together with "לא ברור". Both open the sheet of AskTeacher (Teacher.tsx), which says when a
// question may be asked.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import curiousOwl from '../assets/owl/curious.svg'
import { IconButton } from '../ui/ui'
import { quoteOf } from './teacher-core.ts'

/** What was marked (null: nothing), and the heading of the section in view. */
export type Asked = { quote: string | null; heading: string | null }
type Marked = Asked & { quote: string }

let opener: ((a: Asked) => void) | null = null
const listeners = new Set<() => void>()
const set = (f: typeof opener) => {
  opener = f
  listeners.forEach((l) => l())
}
/** Lets the buttons open this screen's sheet, for as long as it is on the screen. */
export function useOpener(open: ((a: Asked) => void) | null) {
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
      <img className="home-owl" src={curiousOwl} alt="" width={32} height={32} />
    </IconButton>
  )
}

/** The two buttons, as drawn (.marked-tools in cards.css), and the bars they stay away from. */
const TOOLS = { width: 54, height: 124, gap: 72, top: 64, bottom: 96 }

/**
 * The buttons for marked text, always at its left and away from it (the owner, 31.12.2026): on a computer outside the
 * page, on a phone at the very edge of the screen. They are level with the first marked line, so the phone's own menu (copy, look up), which opens above or under the text, stays free.
 * They leave a moment after the marking does, because a tap on them clears the marking first.
 */
export function MarkedText({ onAsk, onUnclear }: { /** Null when the teacher is closed here. */ onAsk: ((a: Asked) => void) | null; onUnclear: (a: Marked) => void }) {
  const [marked, setMarked] = useState<(Marked & { x: number; y: number }) | null>(null)
  const [said, setSaid] = useState(0)
  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(0), 2500)
    return () => clearTimeout(t)
  }, [said])
  const pressed = useRef(false)
  useEffect(() => {
    let timer = 0
    const read = () => {
      if (pressed.current) return
      const s = getSelection()
      const main = document.querySelector('main.lesson')
      const range = s && s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null
      const quote = range && main?.contains(range.commonAncestorContainer) ? quoteOf(s!.toString()) : null
      if (!main || !range || !quote) return setMarked(null)
      const box = range.getBoundingClientRect()
      const page = main.getBoundingClientRect()
      const from = range.startContainer
      const section = (from instanceof Element ? from : from.parentElement)?.closest('[data-sec]')
      const x = Math.max(0, page.left - TOOLS.width - TOOLS.gap)
      const y = Math.max(TOOLS.top, Math.min(box.top, innerHeight - TOOLS.height - TOOLS.bottom))
      setMarked({ quote, heading: headingIn(section), x: x + scrollX, y: y + scrollY })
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
  if (!marked)
    return said
      ? createPortal(
          <div className="toast" role="status">
            <span>הקטע סומן כלא ברור.</span>
          </div>,
          document.body,
        )
      : null
  const use = (f: (a: Marked) => void) => () => {
    pressed.current = false
    getSelection()?.removeAllRanges()
    setMarked(null)
    f({ quote: marked.quote, heading: marked.heading })
  }
  return createPortal(
    <div
      className="marked-tools"
      role="group"
      aria-label="הטקסט שסימנת"
      style={{ left: marked.x, top: marked.y }}
      onPointerDown={() => (pressed.current = true)}
      onPointerCancel={() => (pressed.current = false)}
      onPointerLeave={() => (pressed.current = false)}
    >
      {onAsk && (
        <button onClick={use(onAsk)} aria-label="לשאול את המורה על הקטע">
          <img src={curiousOwl} alt="" width={30} height={30} />
          <span className="marked-name">למורה</span>
        </button>
      )}
      <button
        onClick={use((a) => {
          onUnclear(a)
          setSaid(Date.now())
        })}
        aria-label="לסמן שהקטע לא ברור"
      >
        <span className="marked-sign" aria-hidden="true">
          ?
        </span>
        <span className="marked-name">לא ברור</span>
      </button>
    </div>,
    document.body,
  )
}
