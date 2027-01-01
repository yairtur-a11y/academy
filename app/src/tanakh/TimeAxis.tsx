// The timeline of the Tanakh, from 1280 to 530 BCE: who ruled in Judah and in Israel, which empire, and what happened.
// The years follow Gershon Galil. The data is timeline.json, one for all the chapters.
import { useLayoutEffect, useRef, useState } from 'react'
import { Sheet } from '../ui/ui'
import data from './timeline.json'

const FIRST = 1280
const LAST = 530
const PX = 3.2
type Reign = (typeof data.reigns)[number]
const LANES = [
  { id: 'israel', name: 'ישראל', of: ['judges', 'united', 'israel'] },
  { id: 'judah', name: 'יהודה', of: ['judges', 'united', 'judah'] },
  { id: 'empire', name: 'אימפריות', of: ['empire'] },
]
const about = (r: Reign) => r.lane === 'judges' || r.lane === 'united' || r.from > 1100
const years = (r: Reign) => (r.from === r.to ? `${r.from}` : `${r.from}-${r.to}`)

/** Reigns that overlap the one before them are drawn lower, so both are seen. */
const bars = LANES.map((l) => {
  let end = Infinity
  return data.reigns
    .filter((r) => l.of.includes(r.lane))
    .map((r) => {
      const low = r.from > end
      end = Math.min(end, r.to)
      return { r, low }
    })
})

export default function TimeAxis({ at, onClose }: { at: { year: number; text: string }; onClose: () => void }) {
  const [y, setY] = useState(at.year)
  const go = (v: number) => setY(Math.max(LAST, Math.min(FIRST, Math.round(v))))
  const strip = useRef<HTMLDivElement>(null)
  const [half, setHalf] = useState(0)
  useLayoutEffect(() => {
    const on = () => setHalf((strip.current?.clientWidth ?? 0) / 2)
    on()
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  const drag = useRef<{ x: number; y: number } | null>(null)
  const place = (year: number) => half + (y - year) * PX

  const now = (...lanes: string[]) => data.reigns.filter((r) => lanes.includes(r.lane) && r.from >= y && r.to <= y)
  const near = data.events
    .filter((e) => Math.abs(e.year - y) <= 6)
    .sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y))
    .slice(0, 3)
  const before = data.events.filter((e) => e.year > y).at(-1)
  const after = data.events.find((e) => e.year < y)
  const prophets = data.prophets.filter((p) => p.from >= y && p.to <= y).map((p) => p.name)
  return (
    <Sheet open onClose={onClose} title="ציר הזמן" typing={false}>
      <div className="tn-time">
        <p>{at.text}</p>
        <p className="tn-year" aria-live="polite">
          <strong>{y}</strong> לפני הספירה
        </p>
        <div
          ref={strip}
          className="tn-strip"
          aria-hidden="true"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => drag.current && go(drag.current.y - (e.clientX - drag.current.x) / PX)}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {LANES.map((l, i) => (
            <div key={l.id} className="tn-lane">
              <em>{l.name}</em>
              {bars[i].map(({ r, low }) => {
                const wide = Math.max(r.from - r.to, 1) * PX
                return (
                  <span key={r.name + r.from} className={`tn-reign${low ? ' low' : ''}${r.from >= y && r.to <= y ? ' on' : ''}`} style={{ insetInlineStart: place(r.from), inlineSize: wide }}>
                    {wide > r.name.length * 7.5 ? r.name : ''}
                  </span>
                )
              })}
            </div>
          ))}
          <div className="tn-lane">
            <em>אירועים</em>
            {data.events.map((e) => (
              <span key={e.title} className={`tn-event${'where' in e ? '' : ' out'}`} style={{ insetInlineStart: place(e.year) }} />
            ))}
          </div>
          <i />
        </div>
        <input type="range" min={-FIRST} max={-LAST} value={-y} onChange={(e) => go(-Number(e.target.value))} aria-label="שנה" aria-valuetext={`${y} לפני הספירה`} />
        <div className="sheet-actions">
          <button className="btn small" disabled={!before} onClick={() => before && go(before.year)}>
            אירוע קודם
          </button>
          <button className="btn small" disabled={y === at.year} onClick={() => go(at.year)}>
            לזמן של הפרק
          </button>
          <button className="btn small" disabled={!after} onClick={() => after && go(after.year)}>
            אירוע הבא
          </button>
        </div>
        {near.map((e) => (
          <div key={e.title} className="tn-happened">
            <strong>
              {e.when}: {e.title}
            </strong>
            <p>{e.text}</p>
            <p className="meta">{'where' in e ? `במקרא: ${e.where}` : 'לא מוזכר במקרא'}</p>
          </div>
        ))}
        {y > 1040 && <Rulers title="מי מנהיג בישראל" list={now('judges')} none="עוד אין מנהיג שאנחנו יודעים לתארך. בסוף המאה ה-13 קבוצה בשם ישראל כבר נמצאת בארץ." />}
        {y <= 1040 && y >= 931 && <Rulers title="הממלכה המאוחדת" list={now('united')} none="" />}
        {y <= 931 && <Rulers title="מי מלך ביהודה" list={now('judah')} none={y <= 586 ? 'אין מלך. יהודה היא חלק מאימפריה זרה.' : 'חילופי שלטון.'} />}
        {y <= 931 && <Rulers title="מי מלך בישראל, בצפון" list={now('israel')} none={y <= 722 ? 'אין יותר ממלכה בצפון.' : 'חילופי שלטון.'} />}
        <Rulers title="המעצמה שמשפיעה" list={now('empire')} none="אין באזור אימפריה חזקה. זה מאפשר לממלכות קטנות לצמוח." />
        {prophets.length > 0 && (
          <>
            <h3>נביאים בתקופה, בערך</h3>
            <p>{prophets.join(', ')}.</p>
          </>
        )}
        <p className="meta">
          השנים לפי החישוב של גרשון גליל. חוקרים אחרים מגיעים לתאריכים שונים, לפעמים בהבדל של יותר מעשר שנים. לפני 931 הכול הערכה, ולימי השופטים אין תאריכים
          בכלל. עיגול מלא הוא אירוע שמוזכר במקרא, ועיגול ריק הוא אירוע שלא מוזכר בו.
        </p>
        <details className="tn-sources">
          <summary>מקורות</summary>
          <ul>
            {data.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </Sheet>
  )
}

const Rulers = ({ title, list, none }: { title: string; list: Reign[]; none: string }) => (
  <>
    <h3>{title}</h3>
    {list.length === 0 && <p>{none}</p>}
    {list.map((r) => (
      <p key={r.name}>
        <strong>{r.name}</strong> ({about(r) ? 'בערך ' : ''}
        {years(r)}). {r.text}
      </p>
    ))}
  </>
)
