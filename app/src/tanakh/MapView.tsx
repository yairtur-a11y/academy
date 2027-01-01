// The map over the whole screen: move, zoom, tap a place. One map for all the chapters; `layer` is what this chapter adds.
import { useEffect, useRef, useState, type PointerEvent as Pointer } from 'react'
import { keep, kept, type MapLayer } from './library'
import { BASES, draw, fit, project, type Hit, type View } from './map-draw.ts'

/** The height of the buttons above the map. */
const BARS = 115
const NAMES = { core: 'הארץ', wide: 'האזור כולו' } as const

export default function MapView({ layer, onClose }: { layer: MapLayer; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const legend = useRef<HTMLDivElement>(null)
  const covered = useRef(0) // how much of the bottom the legend hides
  const hits = useRef<Hit[]>([])
  const [view, setView] = useState<View>(() => ({ base: layer.base, look: kept().map ?? 'relief', marks: true, x: 0, y: 0, k: 1 }))
  const [chosen, setChosen] = useState<Hit | null>(null)

  /** The map never leaves the screen: the scale and the middle stay inside the picture. Only its top edge may come down to the bars and its bottom edge up to the legend, or what is there would stay hidden behind them. */
  const inside = (v: View): View => {
    const b = BASES[v.base]
    const w = canvas.current?.clientWidth || 1
    const h = canvas.current?.clientHeight || 1
    const k = Math.max(w / b.W, (h - BARS - covered.current) / b.H, Math.min(4, v.k))
    const mid = (at: number, half: number, size: number, above = 0, below = 0) => Math.max(half - above, Math.min(size - half + below, at))
    return { ...v, k, x: mid(v.x, w / 2 / k, b.W), y: mid(v.y, h / 2 / k, b.H, BARS / k, covered.current / k) }
  }
  const change = (next: (v: View) => View) => setView((v) => inside(next(v)))
  const home = () => {
    setChosen(null)
    const { clientWidth: w, clientHeight: h } = canvas.current!
    if (legend.current) covered.current = h - legend.current.offsetTop
    // The chapter goes in the middle of what is left between the bars and the legend.
    const area = fit(layer, w, h - BARS - covered.current)
    change((v) => ({ ...v, base: layer.base, ...area, y: area.y + (covered.current - BARS) / 2 / area.k }))
  }
  const zoom = (by: number, x?: number, y?: number) =>
    change((v) => {
      const k = inside({ ...v, k: v.k * by }).k
      const dx = (x ?? canvas.current!.clientWidth / 2) - canvas.current!.clientWidth / 2
      const dy = (y ?? canvas.current!.clientHeight / 2) - canvas.current!.clientHeight / 2
      return { ...v, k, x: v.x + dx / v.k - dx / k, y: v.y + dy / v.k - dy / k }
    })

  useEffect(() => {
    dialog.current!.showModal()
    canvas.current!.focus()
    home()
    const on = () => change((v) => ({ ...v }))
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY)
    }
    const c = canvas.current!
    addEventListener('resize', on)
    c.addEventListener('wheel', wheel, { passive: false })
    return () => {
      removeEventListener('resize', on)
      c.removeEventListener('wheel', wheel)
    }
    // Once, when the map opens.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (canvas.current) hits.current = draw(canvas.current, layer, view, () => setView((v) => ({ ...v })))
    })
    return () => cancelAnimationFrame(frame)
  }, [layer, view])

  // One finger moves the map, two zoom it, and a touch that did not move is a tap on a place.
  const fingers = useRef(new Map<number, [number, number]>())
  const moved = useRef(0)
  const spread = useRef(0)
  const where = (e: Pointer): [number, number] => {
    const r = canvas.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const apart = () => {
    const [a, b] = [...fingers.current.values()]
    return { far: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }
  }
  const down = (e: Pointer<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, where(e))
    if (fingers.current.size === 1) moved.current = 0
    if (fingers.current.size === 2) {
      spread.current = apart().far
      moved.current = 99
    }
  }
  const move = (e: Pointer) => {
    const was = fingers.current.get(e.pointerId)
    if (!was) return
    const now = where(e)
    fingers.current.set(e.pointerId, now)
    const [dx, dy] = [now[0] - was[0], now[1] - was[1]]
    const share = fingers.current.size
    moved.current += Math.abs(dx) + Math.abs(dy)
    change((v) => ({ ...v, x: v.x - dx / share / v.k, y: v.y - dy / share / v.k }))
    if (share === 2) {
      const { far, x, y } = apart()
      zoom(far / (spread.current || far), x, y)
      spread.current = far
    }
  }
  const up = (e: Pointer) => {
    const one = fingers.current.size === 1
    fingers.current.delete(e.pointerId)
    if (!one || moved.current > 8) return
    const [x, y] = where(e)
    const far = (h: Hit) => {
      const name = Math.hypot(Math.max(h.rect[0] - x, 0, x - h.rect[2]), Math.max(h.rect[1] - y, 0, y - h.rect[3]))
      return h.point ? Math.min(name, Math.hypot(h.x - x, h.y - y)) : name
    }
    const nearest = [...hits.current].sort((a, b) => far(a) - far(b))[0]
    setChosen(nearest && far(nearest) < 22 ? nearest : null)
  }

  const other = chosen?.place.r ?? []
  const routes = layer.lines.some((l) => l.points && !l.still)
  return (
    <dialog ref={dialog} className="tn-map" aria-label="מפה" onClose={onClose}>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="application"
        aria-label={`מפת הפרק: ${[...Object.keys(layer.marks), ...layer.lines.map((l) => l.label)].join(', ')}. חצים להזזה, פלוס ומינוס להגדלה`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]
          if (step) change((v) => ({ ...v, x: v.x + step[0] / v.k, y: v.y + step[1] / v.k }))
          else if (e.key === '+' || e.key === '=') zoom(1.5)
          else if (e.key === '-') zoom(1 / 1.5)
          else return
          e.preventDefault()
        }}
      />
      <div className="tn-map-top">
        <div className="segmented" role="group" aria-label="סוג המפה">
          {(['relief', 'plain'] as const).map((look) => (
            <button
              key={look}
              aria-pressed={view.look === look}
              onClick={() => {
                keep({ map: look })
                change((v) => ({ ...v, look }))
              }}
            >
              {look === 'relief' ? 'תבליט' : 'פשוטה'}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="אזור">
          {(['core', 'wide'] as const).map((base) => (
            <button
              key={base}
              aria-pressed={view.base === base}
              onClick={() => {
                if (base === layer.base) return home()
                setChosen(null)
                const [x, y] = base === 'wide' ? project(BASES.wide, 37, 33) : project(BASES.core, 35.3, 32)
                change((v) => ({ ...v, base, x, y, k: base === 'wide' ? 0.6 : 0.5 }))
              }}
            >
              {NAMES[base]}
            </button>
          ))}
        </div>
        <button className="btn small" aria-pressed={view.marks} onClick={() => change((v) => ({ ...v, marks: !v.marks }))}>
          סימוני הפרק
        </button>
      </div>
      <button className="icon-btn tn-map-close" onClick={() => dialog.current!.close()} aria-label="סגירה">
        ✕
      </button>
      <div className="tn-map-zoom">
        <button className="icon-btn" onClick={() => zoom(1.5)} aria-label="להגדיל">
          +
        </button>
        <button className="icon-btn" onClick={() => zoom(1 / 1.5)} aria-label="להקטין">
          −
        </button>
        <button className="btn small" onClick={home}>
          לפרק
        </button>
      </div>
      {view.marks && view.base === layer.base && !chosen && (layer.lines.length > 0 || layer.note) && (
        <div ref={legend} className="tn-map-box tn-legend">
          {/* The name of an area is written on it, so it needs no row here. */}
          {layer.lines.filter((l) => l.still !== 'area').map((l) => (
            <p key={l.label}>
              <svg width="30" height="10" aria-hidden="true">
                <path d="M1 5H29" stroke={l.colour} strokeWidth="3.5" strokeDasharray={l.dashed ? '6 5' : undefined} />
              </svg>
              <span>{l.legend}</span>
            </p>
          ))}
          {layer.note && <p className="meta">{layer.note}</p>}
          {routes && <p className="meta">המסלולים משוערים.</p>}
        </div>
      )}
      {chosen && (
        <div className="tn-map-box tn-place" aria-live="polite">
          <button className="icon-btn" onClick={() => setChosen(null)} aria-label="סגירת המקום">
            ✕
          </button>
          <h2>{chosen.place.h}</h2>
          {chosen.place.a === 1 && <p className="meta">המיקום משוער.</p>}
          {chosen.mark && (
            <p>
              <strong>בפרק הזה:</strong> {chosen.mark}
            </p>
          )}
          {other.length > 0 && (
            <p className="meta">
              איפה בתנ״ך: {other.slice(0, 6).map(([book, chapters]) => `${book} ${chapters.slice(0, 6).join(', ')}${chapters.length > 6 ? ' ועוד' : ''}`).join('; ')}
              {other.length > 6 ? `; ועוד ${other.length - 6} ספרים` : ''}.
            </p>
          )}
        </div>
      )}
      <p className="tn-map-credit">
        גבהים: <bdi>Terrain Tiles</bdi> · מקומות: <bdi>OpenBible.info (CC BY)</bdi>
      </p>
    </dialog>
  )
}
