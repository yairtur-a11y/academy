// The chapters of an explanation, in the paged view: where the reader is, what was read and what comes next.
// Each page of the explanation is a chapter, in every course. A lesson that names its chapters ("**פרק** · …",
// app/scripts/chapters.mjs) also gives the sentence to remember from each one.
import { useEffect, useState } from 'react'
import type { Lesson } from '../content'
import { Inline } from '../ui/Text'
import { Sheet } from '../ui/ui'
import { explainParts } from './Book'

type Chapter = { name: string; keep: string | null }

export function chaptersOf(lesson: Lesson): Chapter[] {
  return explainParts(lesson).map(({ pieces }, i) => {
    const first = pieces[0]
    const cut = first && first.from > 0 ? lesson.explain[first.s].blocks[first.from] : null
    const keep = pieces.flatMap(({ s, from, to }) => lesson.explain[s].blocks.slice(from, to)).find((b) => b.t === 'keep')
    return {
      name: lesson.chapters?.[i] ?? (cut?.t === 'h' ? cut.text : first ? lesson.explain[first.s].heading : 'העשרה'),
      keep: keep?.t === 'keep' ? keep.text : null,
    }
  })
}

// How many chapters of each lesson were read to their end, on this device: only for the marks in the bar.
const READ_KEY = 'academy:chapters-read'
const readAll = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(READ_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
/** Notes that the chapters before `n` are behind the reader. Returns how many are, now and from before. */
export function chaptersRead(key: string, n: number): number {
  const all = readAll()
  const read = Math.max(all[key] ?? 0, n)
  if (read !== all[key] && read > 0)
    try {
      localStorage.setItem(READ_KEY, JSON.stringify({ ...all, [key]: read }))
    } catch {
      /* storage full or blocked: the marks are a convenience */
    }
  return read
}

/** How far down the page the reader is, 0-100. A page that fits the screen is read at once. */
function useScrolled(at: number) {
  const [pct, setPct] = useState(0)
  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight
      setPct(max > 40 ? Math.min(100, Math.max(0, (scrollY / max) * 100)) : 100)
    }
    update()
    addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(document.body)
    return () => {
      removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [at])
  return pct
}

/** A phone: the chapter's name and a line of parts, and the whole map on a tap. A wide screen: the map, at the side. */
export function ChapterBar({ chapters, at, read, onGo }: { chapters: Chapter[]; at: number; read: number; onGo: (i: number) => void }) {
  const [open, setOpen] = useState(false)
  const pct = useScrolled(at)
  const map = (keeps: boolean) => (
    <ol className="chapter-map">
      {chapters.map((c, i) => {
        const done = i < read && i !== at
        return (
          <li key={i} className={i === at ? 'current' : done ? 'is-read' : undefined}>
            <button
              aria-current={i === at ? 'step' : undefined}
              onClick={() => {
                setOpen(false)
                if (i !== at) onGo(i)
              }}
            >
              <span className="chapter-n" aria-hidden="true">
                {done ? '✓' : i + 1}
              </span>
              <span>
                <span className="chapter-name">
                  <Inline text={c.name} />
                  {done && <span className="sr-only"> (נקרא)</span>}
                </span>
                {keeps && done && c.keep && (
                  <span className="chapter-keep">
                    <Inline text={c.keep} />
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
  return (
    <>
      <div className="chapter-strip">
        <button aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <span className="chapter-now">
            <Inline text={chapters[at].name} />
          </span>
          <span className="chapter-arrow" aria-hidden="true" />
          <span className="chapter-count">
            פרק {at + 1} מתוך {chapters.length}
          </span>
        </button>
        <div className="chapter-parts" aria-hidden="true">
          {chapters.map((_, i) => (
            <span key={i}>
              <span style={{ inlineSize: `${i === at ? pct : i < read ? 100 : 0}%` }} />
            </span>
          ))}
        </div>
      </div>
      <nav className="chapter-side" aria-label="פרקי ההסבר">
        {map(false)}
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="פרקי ההסבר">
        {map(true)}
      </Sheet>
    </>
  )
}
