// "מצב ספר": the lesson read as pages, one topic per page, turned with buttons, arrow keys or a swipe.
// A page is a unit of meaning, not a screenful: a long page scrolls. The split follows the lesson's own
// structure (see explainParts), so an example stays with its explanation and a question with its feedback.
import { splitLeadIn } from '../ui/lead-in.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { lessonScreens, type Block, type Lesson } from '../content'
import { art } from '../ui/Owl'
import { Blocks, Inline } from '../ui/Text'
import { setSetting, useProgress, type Settings } from '../storage/progress'

// ---------- the pages ----------

/** One page of the explanation: one section, or several neighbouring sections read as one topic.
 *  The enrichment cards ride on the last page, where the scrolling lesson shows them too. */
export type ExplainPart = { pieces: { s: number; from: number; to: number }[]; enrich: boolean }

/** Words in some blocks, counting the text inside tables, lists, quotes and cards too. */
export function words(x: unknown): number {
  if (typeof x === 'string') return x.split(/\s+/).filter(Boolean).length
  if (Array.isArray(x)) return x.reduce((n: number, y) => n + words(y), 0)
  if (x && typeof x === 'object') return Object.entries(x).reduce((n, [k, v]) => n + (k === 't' ? 0 : words(v)), 0)
  return 0
}

// The split (Yair, 15.12.2026): pages follow the topics, and scrolling inside a page is fine.
// The learning part of a lesson (opening, explanation, worked example) aims at 3-6 pages, so the
// explanation gets at most MAX_LEARNING minus the opening and the example. Each "###" section is a
// topic; when there are too many, the two neighbouring sections that are shortest together are read
// as one page, again and again (a short step such as "get used to" joins the step beside it).
// A section is never cut, and examples, "נסה עכשיו", answers and "להעמקה" stay inside it.
const MAX_LEARNING = 6

export function explainParts(lesson: Lesson): ExplainPart[] {
  const around = (lesson.opening.length || lesson.recall ? 1 : 0) + (lesson.example ? 1 : 0)
  const max = Math.max(1, MAX_LEARNING - around)
  let groups = lesson.explain.map((s, i) => ({ sections: [i], size: words(s.blocks) }))
  while (groups.length > max) {
    let best = 0
    for (let k = 1; k < groups.length - 1; k++)
      if (groups[k].size + groups[k + 1].size < groups[best].size + groups[best + 1].size) best = k
    const a = groups[best]
    const b = groups[best + 1]
    groups = [...groups.slice(0, best), { sections: [...a.sections, ...b.sections], size: a.size + b.size }, ...groups.slice(best + 2)]
  }
  // A split set by hand for this lesson (courses/<id>/book-cards.md) wins over the automatic one.
  const parts: ExplainPart[] = lesson.bookCards
    ? lesson.bookCards.map((pieces) => ({ pieces, enrich: false }))
    : groups.map((g) => ({ pieces: g.sections.map((s) => ({ s, from: 0, to: lesson.explain[s].blocks.length })), enrich: false }))
  if (lesson.enrichments.length) {
    if (parts.length) parts[parts.length - 1].enrich = true
    else parts.push({ pieces: [], enrich: true })
  }
  return parts
}

/** Every page of a lesson in book mode, in order: which screen, and which part of it. */
export type BookPage = { step: number; part: number }
export function bookPages(lesson: Lesson): BookPage[] {
  return lessonScreens(lesson).flatMap((s, step) =>
    s.kind === 'explain' ? explainParts(lesson).map((_, part) => ({ step, part })) : [{ step, part: 0 }],
  )
}

// ---------- where the reader stopped, per lesson, on this device ----------
// Kept in a way both layouts understand: the screen, and inside the explanation the section at the top of the
// window and how far into it the reader was. So switching between cards and scrolling, or reopening the app,
// lands on the same sentence. Sections carry data-sec in the page (Explain in LessonScreen.tsx).

const POS_KEY = 'academy:read-pos'
const OLD_POS_KEY = 'academy:book-pos' // until 15.12.2026: { step, part, y }, cards only
export type ReadPos = { step: number; part: number; sec: number | null; off: number; y: number; cards: boolean }
const readAll = (key: string): Record<string, ReadPos> => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
export function readPos(key: string): ReadPos | null {
  const pos = readAll(POS_KEY)[key]
  if (pos) return pos
  const old = readAll(OLD_POS_KEY)[key] as unknown as { step: number; part: number; y: number } | undefined
  return old ? { ...old, sec: null, off: 0, cards: true } : null
}
function savePos(key: string, pos: ReadPos) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify({ ...readAll(POS_KEY), [key]: pos }))
  } catch {
    /* storage full or blocked: the position is a convenience */
  }
}

/** Where the reading line sits: below the sticky header and tabs. */
const PROBE = 150
/** The explanation section at the reading line, and how far into it the reader is. */
function sectionAtProbe(): { sec: number | null; off: number } {
  let found: { sec: number | null; off: number } = { sec: null, off: 0 }
  for (const el of document.querySelectorAll<HTMLElement>('[data-sec]')) {
    const top = el.getBoundingClientRect().top
    if (top <= PROBE) found = { sec: Number(el.dataset.sec), off: PROBE - top }
  }
  return found
}
export function captureReadPos(key: string, step: number, part: number, cards: boolean) {
  savePos(key, { step, part, cards, y: Math.round(scrollY), ...sectionAtProbe() })
}
/** Scrolls back to a saved place, once the page has been drawn. */
export function restoreReadPos(pos: ReadPos, cards: boolean) {
  const go = () => {
    const el = pos.sec === null ? null : document.querySelector<HTMLElement>(`[data-sec="${pos.sec}"]`)
    if (el) scrollTo(0, Math.max(0, scrollY + el.getBoundingClientRect().top - PROBE + pos.off))
    else scrollTo(0, pos.cards === cards ? pos.y : 0)
  }
  requestAnimationFrame(() => requestAnimationFrame(go))
}
/** Saves the place while the reader scrolls. */
export function useSaveReadPos(key: string, step: number | null, part: number, cards: boolean) {
  useEffect(() => {
    if (step === null) return
    let timer = 0
    const onScroll = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => captureReadPos(key, step, part, cards), 250)
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      removeEventListener('scroll', onScroll)
    }
  }, [key, step, part, cards])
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
      if (r.current.off || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || typing(e.target) || menuOpen()) return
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
      if (!start || r.current.off || menuOpen()) return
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

/** Paper, font, size, line spacing and column width. Used in the lesson's display menu and in the settings page. */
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

// ---------- the "תצוגה" menu: layout and look, chosen separately, from inside the lesson ----------

const menuOpen = () => !!document.querySelector('.view-pop')
/** A choice made in the menu can swap the whole lesson screen (and its header); the menu then opens again in the new one. */
let reopen = false

function Seg<T extends string | boolean>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="bc-row" role="radiogroup" aria-label={label}>
      <span className="bc-label">{label}</span>
      <div className="bc-seg">
        {options.map(([v, name]) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={value === v}
            onClick={() => {
              reopen = !!document.querySelector('.view-pop')
              onPick(v)
              setTimeout(() => (reopen = false), 400)
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}

/** The two choices: how the lesson is laid out, and how it looks. Used in the menu and in the settings page. */
export function ViewChoices() {
  const p = useProgress()
  return (
    <div className="book-controls view-choices">
      <Seg label="מבנה" value={p.cards} options={[[false, 'גלילה רציפה'], [true, 'כרטיסיות']]} onPick={(v) => setSetting('cards', v)} />
      <Seg label="סגנון" value={p.bookLook} options={[[false, 'רגיל'], [true, 'ספר']]} onPick={(v) => setSetting('bookLook', v)} />
    </div>
  )
}

/** The "תצוגה" button that opens the lesson's display menu: in the computer's top bar ("bar") and in the book look's
 *  header ("pill"). The regular look on a phone has none: the same choices are in the settings page (Yair, 23.12.2026). */
export function ViewMenu({ variant }: { variant: 'pill' | 'bar' }) {
  const p = useProgress()
  const [open, setOpen] = useState(reopen)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // only the menu whose button is on screen (a computer and a phone each show one) opens again
    if (open && btn.current?.offsetParent === null) setOpen(false)
    setTimeout(() => (reopen = false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <button
        ref={btn}
        className={variant === 'pill' ? 'book-exit view-btn' : 'icon-btn view-btn'}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="תצוגה: מבנה, סגנון והגדרות קריאה"
        title="תצוגה"
        onClick={() => setOpen((x) => !x)}
      >
        <span className={variant === 'bar' ? 'icon-text' : undefined}>תצוגה</span>
      </button>
      {open && (
        <>
          <div className="view-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="view-pop book-panel" role="dialog" aria-label="תצוגה">
            <ViewChoices />
            {p.bookLook && (
              <>
                <p className="view-sub">הגדרות הקריאה בסגנון ספר</p>
                <BookControls />
              </>
            )}
            <div className="book-panel-foot">
              <span />
              <button className="btn" onClick={() => setOpen(false)}>
                סגור
              </button>
            </div>
          </div>
        </>
      )}
    </>
  )
}

// ---------- the kinds of content, marked on the page (approved design: docs/design/academy-owl/book-sections) ----------
// Explanation stays plain on the paper. An example, a "try it" step and a "להעמקה" card each open with an owl
// and a speech-bubble label, on a soft tint with a thin line at the start of the line. One label per unit, however
// many sentences it holds; nothing is boxed twice; when a stretch is not clearly one of the three, it stays plain.

type Unit =
  | { k: 'plain'; b: Block }
  | { k: 'example'; blocks: Block[]; label?: string }
  | { k: 'try'; label: string; lead: Block[]; body: Block[]; answer: Block | null }
  | { k: 'extra'; title: string; blocks: Block[] }

const TRY_P = /^\*\*(נסה (?:עכשיו|בעצמך))[.:]?\*\*\s*/
const isAnswer = (b: Block) => b.t === 'details' && b.summary.trim().startsWith('הצג')
const isExtra = (b: Block) => b.t === 'details' && b.summary.trim().startsWith('להעמקה')
/** Quoted text with no Hebrew in it: an example sentence in the studied language. */
const inLatin = (blocks: Block[]) => !/[א-ת]/.test(JSON.stringify(blocks))
const isTryHead = (b: Block) => b.t === 'h' && /^נסה (עכשיו|בעצמך)/.test(b.text.trim())

function units(blocks: Block[], worked: string | null): Unit[] {
  const out: Unit[] = []
  let i = 0
  // The worked example: everything before its "נסה בעצמך" is one example unit.
  if (worked !== null) {
    const at = blocks.findIndex(isTryHead)
    const end = at < 0 ? blocks.length : at
    if (end > 0) out.push({ k: 'example', blocks: blocks.slice(0, end), label: worked })
    i = end
  }
  while (i < blocks.length) {
    const b = blocks[i]
    // "**נסה עכשיו.** ..." then its sentences, up to and including "הצג תשובה" (no answer found: stays plain)
    if (b.t === 'p' && TRY_P.test(b.text)) {
      let j = i + 1
      while (j < blocks.length && !isAnswer(blocks[j]) && blocks[j].t !== 'h' && !(blocks[j].t === 'p' && TRY_P.test((blocks[j] as { text: string }).text))) j++
      if (j < blocks.length && isAnswer(blocks[j])) {
        const label = b.text.match(TRY_P)![1]
        const rest = b.text.replace(TRY_P, '')
        out.push({ k: 'try', label, lead: rest ? [{ t: 'p', text: rest }] : [], body: blocks.slice(i + 1, j), answer: blocks[j] })
        i = j + 1
        continue
      }
    }
    // "#### נסה בעצמך - איזו שורה שגויה?" and what follows it, up to the next heading
    if (isTryHead(b) && b.t === 'h') {
      let j = i + 1
      while (j < blocks.length && blocks[j].t !== 'h') j++
      const [label, ...rest] = b.text.split(/\s+-\s+/)
      const ans = j - 1 > i && isAnswer(blocks[j - 1]) ? blocks[j - 1] : null
      out.push({
        k: 'try',
        label: label.trim(),
        lead: rest.length ? [{ t: 'p', text: `**${rest.join(' - ')}**` }] : [],
        body: blocks.slice(i + 1, ans ? j - 1 : j),
        answer: ans,
      })
      i = j
      continue
    }
    if (isExtra(b) && b.t === 'details') {
      out.push({ k: 'extra', title: b.summary.replace(/^להעמקה\s*[:：]?\s*/, ''), blocks: b.blocks })
      i++
      continue
    }
    // Example sentences: a run of quoted sentences, under one label
    if (b.t === 'quote') {
      let j = i
      while (j < blocks.length && blocks[j].t === 'quote') j++
      const run = blocks.slice(i, j)
      // The sentence that introduces it ("נניח שהמזכירה הייתה כותבת:") goes into the card with it. Before sentences
      // in the studied language that line is usually the rule itself, so there it stays in the explanation.
      const prev = out.at(-1)
      const split = prev?.k === 'plain' && prev.b.t === 'p' && !inLatin(run) ? splitLeadIn(prev.b.text) : null
      if (split && prev?.k === 'plain' && prev.b.t === 'p') {
        out.pop()
        if (split.before) out.push({ k: 'plain', b: { ...prev.b, text: split.before } })
        run.unshift({ ...prev.b, text: split.lead })
      }
      out.push({ k: 'example', blocks: run })
      i = j
      continue
    }
    out.push({ k: 'plain', b })
    i++
  }
  return out
}

const LOOK = {
  example: { mood: 'reading', label: 'דוגמה' },
  try: { mood: 'thinking', label: 'נסה בעצמך' },
  extra: { mood: 'hint', label: 'להעמקה' },
} as const

function Label({ kind, text, children }: { kind: keyof typeof LOOK; text?: string; children?: ReactNode }) {
  return (
    <span className="bu-label">
      <img src={art[LOOK[kind].mood]} alt="" width={54} height={54} />
      <span className="bu-bubble">{text ?? LOOK[kind].label}</span>
      {children}
    </span>
  )
}

/** Book mode's reading of some blocks: plain text on the paper, with examples, try-it steps and deepening cards marked. */
export function BookBlocks({ blocks, worked = null }: { blocks: Block[]; worked?: string | null }) {
  const list = units(blocks, worked)
  const plain: Block[] = []
  const nodes: ReactNode[] = []
  const flush = () => {
    if (plain.length) nodes.push(<Blocks key={`p${nodes.length}`} blocks={plain.splice(0)} />)
  }
  list.forEach((u, n) => {
    if (u.k === 'plain') return plain.push(u.b)
    flush()
    if (u.k === 'example')
      nodes.push(
        <div key={n} className="bu bu-example">
          <Label kind="example" text={u.label} />
          <Blocks blocks={u.blocks} />
        </div>,
      )
    else if (u.k === 'try')
      nodes.push(
        <div key={n} className="bu bu-try">
          <Label kind="try" text={u.label} />
          <Blocks blocks={[...u.lead, ...u.body]} />
          {u.answer && u.answer.t === 'details' && (
            <details className="bu-answer">
              <summary>
                <span className="when-closed">הצג תשובה והסבר ＋</span>
                <span className="when-open">הסתר תשובה −</span>
              </summary>
              <div className="bu-answer-body">
                <Blocks blocks={u.answer.blocks} />
              </div>
            </details>
          )}
        </div>,
      )
    else
      nodes.push(
        <details key={n} className="bu bu-extra">
          <summary>
            <Label kind="extra">
              <span className="bu-topic">
                <Inline text={u.title} />
              </span>
              <span className="bu-arrow" aria-hidden="true">
                ⌄
              </span>
            </Label>
          </summary>
          <Blocks blocks={u.blocks} />
        </details>,
      )
  })
  flush()
  return <>{nodes}</>
}
