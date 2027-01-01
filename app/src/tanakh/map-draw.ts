// Draws the one map of the Tanakh: a fixed base, the fixed places, and the layer of the chapter above them.
// A name is written only where there is room for it, and the names of the chapter come first.
import core from '../assets/map/core.json'
import corePlain from '../assets/map/core-plain.png'
import coreRelief from '../assets/map/core-relief.jpg'
import placesData from '../assets/map/places.json'
import wide from '../assets/map/wide.json'
import widePlain from '../assets/map/wide-plain.png'
import wideRelief from '../assets/map/wide-relief.jpg'
import type { MapLayer, MapLine } from './library'

/** A place: its name, where it is, its kind (water, region, mountain, city), how soon its name shows (1 first), how often
 *  the Tanakh names it, whether the location is only approximate, and where else it is named. */
type Place = { h: string; x: number; y: number; k: string; t: number; n: number; a: number; r: [string, string[]][] }
type Base = { z: number; d: number; x0: number; y0: number; W: number; H: number; rivers: { n: string; w: number; s: number[][][] }[] }
type BaseId = MapLayer['base']
type Look = 'relief' | 'plain'
/** What is seen: the base, its look, the middle of the screen on it, and the scale. */
export type View = { base: BaseId; look: Look; marks: boolean; x: number; y: number; k: number }
type Rect = [number, number, number, number]
/** A name on the screen, for finding what was tapped. */
export type Hit = { place: Place; mark?: string; rect: Rect; x: number; y: number; point: boolean }

export const BASES = { core, wide } as unknown as Record<BaseId, Base>
const PLACES = placesData as unknown as Record<BaseId, Place[]>
const URLS = { core: { relief: coreRelief, plain: corePlain }, wide: { relief: wideRelief, plain: widePlain } }
const FONT = 'Rubik, "Segoe UI", Arial, sans-serif'

const images = new Map<string, HTMLImageElement>()
function imageOf(base: BaseId, look: Look, ready: () => void) {
  const url = URLS[base][look]
  let img = images.get(url)
  if (!img) {
    img = new Image()
    img.src = url
    images.set(url, img)
  }
  if (img.complete && img.naturalWidth) return img
  img.addEventListener('load', ready, { once: true })
  return null
}

/** Longitude and latitude → a point on the image of the base (Web Mercator). */
export function project(b: Base, lon: number, lat: number): [number, number] {
  const size = 256 * 2 ** b.z
  return [(((lon + 180) / 360) * size - b.x0) / b.d, (((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * size - b.y0) / b.d]
}

/** The view that shows the whole area of the chapter in a window of this size. */
export function fit(layer: MapLayer, w: number, h: number) {
  const b = BASES[layer.base]
  const [x0, y0] = project(b, layer.box[0], layer.box[3])
  const [x1, y1] = project(b, layer.box[1], layer.box[2])
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(w / (x1 - x0), h / (y1 - y0)) }
}

const pathsOf = (l: MapLine, b: Base) => (l.points ? [l.points] : (b.rivers.find((r) => r.n === l.river)?.s ?? []))

export function draw(canvas: HTMLCanvasElement, layer: MapLayer, v: View, again: () => void): Hit[] {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const g = canvas.getContext('2d')
  if (!w || !h || !g) return []
  const ratio = Math.min(devicePixelRatio || 1, 3)
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  const b = BASES[v.base]
  const at = (lon: number, lat: number): [number, number] => {
    const p = project(b, lon, lat)
    return [(p[0] - v.x) * v.k + w / 2, (p[1] - v.y) * v.k + h / 2]
  }
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  g.direction = 'rtl'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = g.lineCap = 'round'
  g.fillStyle = '#b7d3e6'
  g.fillRect(0, 0, w, h)
  const img = imageOf(v.base, v.look, again)
  if (img) {
    g.imageSmoothingQuality = 'high'
    const top = -v.y * v.k + h / 2
    const end = top + b.H * v.k
    // Above the picture (behind the bars) its first line goes on, and below it (behind the legend) its last, so no edge is seen.
    if (top > 0) g.drawImage(img, 0, 0, img.width, 1, -v.x * v.k + w / 2, 0, b.W * v.k, top + 1)
    if (end < h) g.drawImage(img, 0, img.height - 1, img.width, 1, -v.x * v.k + w / 2, end - 1, b.W * v.k, h - end + 1)
    g.drawImage(img, -v.x * v.k + w / 2, top, b.W * v.k, b.H * v.k)
  }
  const stroke = (points: number[][], width: number, colour: string, dashed = false) => {
    g.lineWidth = width
    g.strokeStyle = colour
    g.setLineDash(dashed ? [8, 8] : [])
    g.beginPath()
    points.forEach((p, i) => (i ? g.lineTo(...at(p[0], p[1])) : g.moveTo(...at(p[0], p[1]))))
    g.stroke()
    g.setLineDash([])
  }
  for (const r of b.rivers) for (const s of r.s) stroke(s, Math.max(1, Math.min(r.w * 1.5, r.w * (0.7 + v.k * 0.5))), v.look === 'relief' ? '#4583b0' : '#6fa6cb')

  const on = v.marks && v.base === layer.base
  const taken: Rect[] = []
  const texts: (() => void)[] = []
  const free = (a: Rect) => a[0] > -20 && a[2] < w + 20 && a[1] > -10 && a[3] < h + 10 && !taken.some((t) => a[0] < t[2] && a[2] > t[0] && a[1] < t[3] && a[3] > t[1])
  const write = (text: string, x: number, y: number, font: string, colour: string, halo: number) =>
    texts.push(() => {
      g.font = font
      g.lineWidth = halo
      g.strokeStyle = '#fffdf5ee'
      g.strokeText(text, x, y)
      g.fillStyle = colour
      g.fillText(text, x, y)
    })
  const inside = (x: number, half: number) => Math.max(half + 3, Math.min(w - half - 3, x))

  if (on) {
    for (const l of layer.lines) {
      for (const points of pathsOf(l, b)) {
        stroke(points, 7, '#fffdf5cc')
        stroke(points, 3.5, l.colour, l.dashed)
        if (l.points && !l.still) arrowHead(g, at(...(points.at(-2) as [number, number])), at(...(points.at(-1) as [number, number])), l.colour)
      }
    }
    for (const p of PLACES[v.base])
      if (layer.marks[p.h] && (p.k === 'c' || p.k === 'm')) {
        const [x, y] = at(p.x, p.y)
        taken.push([x - 6, y - 6, x + 6, y + 6])
      }
    for (const l of layer.lines) {
      const font = `600 15px ${FONT}`
      g.font = font
      const half = g.measureText(l.label).width / 2 + 3
      const [x0, y] = at(l.at[0], l.at[1])
      if (x0 < 0 || x0 > w || y < 0 || y > h) continue
      const x = inside(x0, half)
      taken.push([x - half, y - 10, x + half, y + 10])
      write(l.label, x, y, font, l.colour, 4)
    }
  }

  const hits: Hit[] = []
  const named = new Set(on ? layer.lines.map((l) => l.label) : [])
  const scale = v.base === 'core' ? v.k : v.k * 0.55
  const list = PLACES[v.base]
    .filter((p) => !named.has(p.h)) // the label beside the line already says it
    .map((place) => ({ place, mark: on ? layer.marks[place.h] : undefined }))
    .sort((a, c) => Number(!!c.mark) - Number(!!a.mark) || a.place.t - c.place.t || c.place.n - a.place.n)
  for (const { place: p, mark } of list) {
    if (!mark && ((p.t === 2 && scale < 0.42) || (p.t === 3 && scale < 1) || (p.k === 'r' && scale > 3))) continue
    const [x, y] = at(p.x, p.y)
    if (x < -60 || y < -30 || x > w + 60 || y > h + 30) continue
    const point = p.k === 'c' || p.k === 'm'
    const size = mark ? 16 : p.k === 'r' ? (p.t === 1 ? 16 : 13) : p.t === 1 ? 14 : 13
    const font = `${mark ? 600 : 400} ${size}px ${FONT}`
    g.font = font
    const half = g.measureText(p.h).width / 2 + 3
    const tall = size * 0.62
    const colour = mark ? (p.k === 'w' ? '#1d5c8a' : '#8c2f10') : p.k === 'w' ? '#2f6b94' : p.k === 'r' ? (v.look === 'relief' ? '#5d4a2c' : '#8a744c') : on ? '#5b6670' : '#26323d'
    if (!mark && point && taken.some((t) => x + 3 > t[0] && x - 3 < t[2] && y + 3 > t[1] && y - 3 < t[3])) continue
    const spots: [number, number][] = point
      ? [[x, y - size * 1.05], [x, y + size * 1.1], [x - half - 8, y], [x + half + 8, y], [x - half * 0.7, y - size * 1.1], [x + half * 0.7, y - size * 1.1], [x - half * 0.7, y + size * 1.15], [x + half * 0.7, y + size * 1.15]]
      : mark
        ? [0, 18, -18, 34, -34, 50, -50].flatMap((d): [number, number][] => [[x, y + d], [x - 36, y + d], [x + 36, y + d]])
        : [[x, y]]
    const fits = (a: [number, number]) => free([a[0] - half, a[1] - tall, a[0] + half, a[1] + tall])
    const spot = (mark && x > 0 && x < w ? spots.map(([sx, sy]): [number, number] => [inside(sx, half), sy]) : spots).find(fits) ?? (mark ? spots[0] : null)
    if (!spot) continue
    const rect: Rect = [spot[0] - half, spot[1] - tall, spot[0] + half, spot[1] + tall]
    taken.push(rect)
    if (point) {
      taken.push([x - 5, y - 5, x + 5, y + 5])
      dot(g, p, x, y, mark ? 5.5 : 3.5, colour)
    }
    hits.push({ place: p, mark, rect, x, y, point })
    write(p.h, spot[0], spot[1], font, colour, mark ? 4.5 : 3.2)
  }
  for (const t of texts.reverse()) t()
  return hits
}

/** A city is a circle and a mountain a triangle. Empty inside: the location is only approximate. */
function dot(g: CanvasRenderingContext2D, p: Place, x: number, y: number, r: number, colour: string) {
  g.beginPath()
  if (p.k === 'm') {
    g.moveTo(x, y - r - 1)
    g.lineTo(x + r + 1, y + r - 1)
    g.lineTo(x - r - 1, y + r - 1)
    g.closePath()
  } else g.arc(x, y, r, 0, 7)
  g.fillStyle = p.a ? '#fffdf5' : colour
  g.fill()
  g.lineWidth = p.a ? 2 : 1.5
  g.strokeStyle = p.a ? colour : '#fffdf5'
  g.stroke()
}

function arrowHead(g: CanvasRenderingContext2D, from: [number, number], to: [number, number], colour: string) {
  const turn = Math.atan2(to[1] - from[1], to[0] - from[0])
  g.fillStyle = colour
  g.beginPath()
  for (const a of [0, 2.4, -2.4]) g.lineTo(to[0] + 9 * Math.cos(turn + a), to[1] + 9 * Math.sin(turn + a))
  g.fill()
}
