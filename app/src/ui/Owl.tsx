import { useState, type CSSProperties, type ReactNode } from 'react'
import { courseMeta } from '../content'
import celebrate from '../assets/owl/celebrate.svg'
import correct from '../assets/owl/correct.svg'
import curious from '../assets/owl/curious.svg'
import encourage from '../assets/owl/encourage.svg'
import graduate from '../assets/owl/graduate.svg'
import hint from '../assets/owl/hint.svg'
import reading from '../assets/owl/reading.svg'
import review from '../assets/owl/review.svg'
import thinking from '../assets/owl/thinking.svg'
import welcome from '../assets/owl/welcome.svg'
import { LiveOwl, type LiveMood } from './LiveOwl'
import { moveFor, type Move } from './owl-moves.ts'
import { afterAnswer, NEW_RUN, nextQuip, type Quip } from './owl-quips.ts'

export const art = { welcome, curious, reading, thinking, hint, celebrate, graduate, correct, encourage, review }
export type Mood = keyof typeof art

/** The academy owl: decorative (empty alt), with an optional short line in a bubble.
 *  English lines get lang="en" and dir="ltr"; Hebrew lines keep the page direction. */
export function Owl({ mood, line, size = 84, start }: { mood: Mood; line?: string; size?: number; start?: boolean }) {
  const en = !!line && !/[\u0590-\u05FF]/.test(line)
  return (
    // An English line reads left to right, so the owl stands on the left with the bubble after it.
    <div className={`owl${start ? ' owl-start' : ''}${en ? ' owl-en' : ''}`} dir={en ? 'ltr' : undefined} style={{ '--owl': `${size}px` } as CSSProperties}>
      <img src={art[mood]} alt="" width={size} height={size} />
      {line && (
        <p className="owl-bubble" lang={en ? 'en' : 'he'} dir={en ? 'ltr' : 'rtl'}>
          {line}
        </p>
      )}
    </div>
  )
}

/** A small owl beside a verdict: no words, the verdict already says it. */
export function VerdictOwl({ right }: { right: boolean }) {
  return <img className="verdict-owl" src={right ? art.correct : art.encourage} alt="" width={56} height={56} />
}

let run = NEW_RUN
let lastMove: Move | undefined
/** The owl at a moment of its own: it makes one movement that fits, when it appears. */
export function ActingOwl({ mood, kind, size }: { mood: LiveMood; kind: Quip; size: number }) {
  const [move] = useState(() => (lastMove = moveFor(kind, lastMove)))
  return <LiveOwl mood={mood} move={move} size={size} />
}

/**
 * The owl jumps in now and then after an answer, with a line of its own (owl-quips.ts). `react` is called once per answer, and
 * `says` is drawn between the options and the explanation. It is not kept: a question opened again later has no line.
 */
export function useOwl() {
  const [said, setSaid] = useState<{ line: string; ok: boolean; kind: Quip } | null>(null)
  const react = (ok: boolean, hard = false) => {
    const next = afterAnswer(run, ok, hard)
    run = next.run
    setSaid(next.quip && { line: nextQuip(next.quip), ok, kind: next.quip })
  }
  const says = said && (
    <div className="owl owl-start owl-says" key={said.line}>
      <ActingOwl mood={said.ok ? 'correct' : 'encourage'} kind={said.kind} size={56} />
      <p className="owl-bubble">{said.line}</p>
    </div>
  )
  return { react, says }
}

/** A line under the heading of a screen that already has its owl: the end of a round or of a lesson. */
export function OwlSays({ kind }: { kind: Quip }) {
  const [line] = useState(() => nextQuip(kind))
  return <p className="owl-bubble owl-under">{line}</p>
}

/** The owl speaks the language the course teaches (course.md, "שפת הלימוד"), and Hebrew otherwise. */
export function owlLine(en: string, he: string) {
  return courseMeta.language === 'en' ? en : he
}

/** A screen with nothing in it yet: the owl, and a short sentence on what will appear and when. */
export const Empty = ({ children, mood = 'curious' }: { children: ReactNode; mood?: Mood }) => (
  <div className="empty">
    <Owl mood={mood} size={96} />
    <p>{children}</p>
  </div>
)
