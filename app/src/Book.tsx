// "מצב ספר": the lesson read as pages, one topic per page, turned with buttons, arrow keys or a swipe.
// A page is a unit of meaning, not a screenful: a long page scrolls. The split follows the lesson's own
// structure (see explainParts), so an example stays with its explanation and a question with its feedback.
import { useEffect, useRef } from 'react'
import { lessonScreens, type Block, type Lesson } from './content'
import { setSetting, useProgress, type Settings } from './progress'

// ---------- the pages ----------

/** One page of the explanation: a stretch of one section (its heading shows on the first stretch), or the enrichment cards. */
export type ExplainPart = { section: number; from: number; to: number; first: boolean } | { enrich: true }
type Range = { from: number; to: number }

/** Words in some blocks, counting the text inside tables, lists, quotes and cards too. */
function words(x: unknown): number {
  if (typeof x === 'string') return x.split(/\s+/).filter(Boolean).length
  if (Array.isArray(x)) return x.reduce((n: number, y) => n + words(y), 0)
  if (x && typeof x === 'object') return Object.entries(x).reduce((n, [k, v]) => n + (k === 't' ? 0 : words(v)), 0)
  return 0
}

// The split rule, from the learning-designer review (15.12.2026):
// - A section splits only when it is longer than SPLIT_WORDS, and only at its #### sub-headings.
// - Numbered sub-headings ("#### 1.", "#### 2.") are cards that are read side by side, so they stay with
//   what comes before them; a "#### נסה…" heading is a try-it step that belongs to its explanation.
// - A stretch shorter than MIN_WORDS joins the next one (the last joins the one before it).
// - The worked example splits before its "נסה בעצמך" part, when it is longer than EXAMPLE_WORDS:
//   first the solved example, then the learner's own try.
const SPLIT_WORDS = 450
const MIN_WORDS = 150
const EXAMPLE_WORDS = 300

const opensStretch = (b: Block) => b.t === 'h' && b.depth >= 4 && !/^\d+\./.test(b.text.trim()) && !b.text.trim().startsWith('נסה')

function stretches(blocks: Block[]): Range[] {
  if (words(blocks) <= SPLIT_WORDS) return [{ from: 0, to: blocks.length }]
  const cuts = [0, ...blocks.map((b, i) => (i > 0 && opensStretch(b) ? i : -1)).filter((i) => i > 0), blocks.length]
  let parts: Range[] = cuts.slice(0, -1).map((from, k) => ({ from, to: cuts[k + 1] }))
  const short = (r: Range) => words(blocks.slice(r.from, r.to)) < MIN_WORDS
  for (let k = 0; k < parts.length - 1; ) {
    if (short(parts[k])) parts = [...parts.slice(0, k), { from: parts[k].from, to: parts[k + 1].to }, ...parts.slice(k + 2)]
    else k++
  }
  if (parts.length > 1 && short(parts[parts.length - 1])) {
    const a = parts[parts.length - 2]
    parts = [...parts.slice(0, -2), { from: a.from, to: blocks.length }]
  }
  return parts
}

export function explainParts(lesson: Lesson): ExplainPart[] {
  const parts: ExplainPart[] = lesson.explain.flatMap((s, section) =>
    stretches(s.blocks).map((r, k) => ({ section, ...r, first: k === 0 })),
  )
  if (lesson.enrichments.length) parts.push({ enrich: true })
  return parts
}

/** The worked example: one page, or the solved example and then "נסה בעצמך". */
export function exampleParts(lesson: Lesson): Range[] {
  const b = lesson.example?.blocks ?? []
  const at = b.findIndex((x, i) => i > 0 && x.t === 'h' && x.text.trim().startsWith('נסה'))
  if (at < 0 || words(b) <= EXAMPLE_WORDS) return [{ from: 0, to: b.length }]
  return [
    { from: 0, to: at },
    { from: at, to: b.length },
  ]
}

/** Every page of a lesson in book mode, in order: which screen, and which part of it. */
export type BookPage = { step: number; part: number }
export function bookPages(lesson: Lesson): BookPage[] {
  return lessonScreens(lesson).flatMap((s, step) =>
    s.kind === 'explain'
      ? explainParts(lesson).map((_, part) => ({ step, part }))
      : s.kind === 'example'
        ? exampleParts(lesson).map((_, part) => ({ step, part }))
        : [{ step, part: 0 }],
  )
}

// ---------- where the reader stopped, per lesson, on this device ----------

const POS_KEY = 'academy:book-pos'
type Pos = { step: number; part: number; y: number }
const readAll = (): Record<string, Pos> => {
  try {
    return JSON.parse(localStorage.getItem(POS_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
export const bookPos = (key: string): Pos | null => readAll()[key] ?? null
export function saveBookPos(key: string, pos: Pos) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify({ ...readAll(), [key]: pos }))
  } catch {
    /* storage full or blocked: the position is a convenience */
  }
}

// ---------- turning pages: arrow keys on a computer, a swipe on a phone ----------

/** Hebrew reads right to left, so the next page lies to the left: the left arrow, or a finger moving
 *  to the right (as when turning a page of a Hebrew book), goes forward. */
export function usePageTurn(next: () => void, prev: () => void, off: boolean) {
  const r = useRef({ next, prev, off })
  r.current = { next, prev, off }
  useEffect(() => {
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
    const onKey = (e: KeyboardEvent) => {
      if (r.current.off || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || typing(e.target)) return
      if (e.key === 'ArrowLeft') r.current.next()
      else if (e.key === 'ArrowRight') r.current.prev()
      else return
      e.preventDefault()
    }
    let start: { x: number; y: number; t: number } | null = null
    // A swipe that starts inside something that scrolls sideways (a wide table) or a field scrolls that instead.
    const sideways = (t: EventTarget | null) => {
      for (let el = t instanceof Element ? t : null; el && el !== document.body; el = el.parentElement) {
        if (typing(el)) return true
        if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true
      }
      return false
    }
    const onStart = (e: TouchEvent) => {
      start = e.touches.length === 1 && !sideways(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null
    }
    const onEnd = (e: TouchEvent) => {
      if (!start || r.current.off) return
      const dx = e.changedTouches[0].clientX - start.x
      const dy = e.changedTouches[0].clientY - start.y
      const quick = Date.now() - start.t < 700
      start = null
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return
      if (getSelection()?.toString()) return // selecting text, not turning a page
      if (dx > 0) r.current.next()
      else r.current.prev()
    }
    addEventListener('keydown', onKey)
    addEventListener('touchstart', onStart, { passive: true })
    addEventListener('touchend', onEnd, { passive: true })
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('touchstart', onStart)
      removeEventListener('touchend', onEnd)
    }
  }, [])
}

// ---------- the reading settings ----------

export const PAPERS: [Settings['bookPaper'], string, string, string][] = [
  ['warm', 'נייר חם', '#f3efe4', '#272621'],
  ['white', 'לבן', '#fbfaf7', '#272621'],
  ['sepia', 'ספיה', '#e9ddc4', '#3a2f22'],
  ['night', 'לילה', '#1e1d1a', '#d8d2c4'],
]
export const BOOK_FONTS: [Settings['bookFont'], string][] = [
  ['david', 'David'],
  ['times', 'Times New Roman'],
  ['frank', 'Frank Ruhl'],
]
export const BOOK_SIZES = [18, 20, 22, 24, 26, 28, 30] as const
export const BOOK_LEADINGS: [Settings['bookLeading'], string][] = [
  [1.5, 'צפוף'],
  [1.8, 'רגיל'],
  [2.1, 'מרווח'],
]
export const BOOK_WIDTHS: [Settings['bookWidth'], string][] = [
  [520, 'צר'],
  [610, 'רגיל'],
  [720, 'רחב'],
]

/** Paper, font, size, line spacing and column width. Used in the lesson's "Aa" panel and in the settings page. */
export function BookControls() {
  const p = useProgress()
  const i = BOOK_SIZES.indexOf(p.bookSize as (typeof BOOK_SIZES)[number])
  return (
    <div className="book-controls">
      <div className="bc-row" role="radiogroup" aria-label="גוון הנייר">
        <span className="bc-label">נייר</span>
        <div className="bc-papers">
          {PAPERS.map(([value, name, bg, ink]) => (
            <button
              key={value}
              role="radio"
              aria-checked={p.bookPaper === value}
              aria-label={name}
              title={name}
              className="bc-paper"
              style={{ background: bg, color: ink }}
              onClick={() => setSetting('bookPaper', value)}
            >
              א
            </button>
          ))}
        </div>
      </div>
      <div className="bc-row" role="radiogroup" aria-label="גופן">
        <span className="bc-label">גופן</span>
        <div className="bc-seg">
          {BOOK_FONTS.map(([value, name]) => (
            <button
              key={value}
              role="radio"
              aria-checked={p.bookFont === value}
              className={`bc-font bf-${value}`}
              onClick={() => setSetting('bookFont', value)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="bc-row">
        <span className="bc-label">גודל</span>
        <div className="bc-seg bc-size">
          <button
            aria-label="טקסט קטן יותר"
            disabled={i <= 0}
            onClick={() => setSetting('bookSize', BOOK_SIZES[Math.max(0, i - 1)])}
          >
            <span style={{ fontSize: '0.8em' }}>א</span>−
          </button>
          <output aria-live="polite">{p.bookSize}</output>
          <button
            aria-label="טקסט גדול יותר"
            disabled={i >= BOOK_SIZES.length - 1}
            onClick={() => setSetting('bookSize', BOOK_SIZES[Math.min(BOOK_SIZES.length - 1, i + 1)])}
          >
            <span style={{ fontSize: '1.15em' }}>א</span>+
          </button>
        </div>
      </div>
      <div className="bc-row" role="radiogroup" aria-label="ריווח שורות">
        <span className="bc-label">שורות</span>
        <div className="bc-seg">
          {BOOK_LEADINGS.map(([value, name]) => (
            <button key={value} role="radio" aria-checked={p.bookLeading === value} onClick={() => setSetting('bookLeading', value)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="bc-row bc-width" role="radiogroup" aria-label="רוחב הטור">
        <span className="bc-label">טור</span>
        <div className="bc-seg">
          {BOOK_WIDTHS.map(([value, name]) => (
            <button key={value} role="radio" aria-checked={p.bookWidth === value} onClick={() => setSetting('bookWidth', value)}>
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Switches between book mode and the regular scrolling lesson. */
export function BookToggle({ compact = false }: { compact?: boolean }) {
  const p = useProgress()
  return (
    <button
      className={`icon-btn book-toggle${p.book ? ' on' : ''}`}
      aria-pressed={p.book}
      aria-label={p.book ? 'מעבר לגלילה רגילה' : 'מעבר למצב ספר'}
      title={p.book ? 'מעבר לגלילה רגילה' : 'מעבר למצב ספר'}
      onClick={() => setSetting('book', !p.book)}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {p.book ? (
          <path d="M4 6h16M4 12h16M4 18h16" />
        ) : (
          <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" />
        )}
      </svg>
      {!compact && <span className="icon-text">{p.book ? 'גלילה' : 'מצב ספר'}</span>}
    </button>
  )
}
