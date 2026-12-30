import celebrate from '../assets/owl/celebrate.svg?raw'
import correct from '../assets/owl/correct.svg?raw'
import encourage from '../assets/owl/encourage.svg?raw'
import graduate from '../assets/owl/graduate.svg?raw'
import review from '../assets/owl/review.svg?raw'
import thinking from '../assets/owl/thinking.svg?raw'
import welcome from '../assets/owl/welcome.svg?raw'
import type { Move } from './owl-moves.ts'

const drawings = { celebrate, correct, encourage, graduate, review, thinking, welcome }
export type LiveMood = keyof typeof drawings

/** Wings in front of the body: one pair covers the eyes and one claps, and each is seen only then. */
const FRONT = [
  '<path class="o-arm" opacity="0" fill="#a8633a" stroke="#8a4f2c" stroke-width="4" d="M124 313Q122 441 244 331Q178 302 124 313"/>',
  '<path class="o-hand" opacity="0" fill="#a8633a" stroke="#8a4f2c" stroke-width="4" d="M138 398C100 372 100 304 138 262C176 304 176 372 138 398Z"/>',
].join('')
const EXTRA = `<g>${FRONT}</g><g transform="translate(512 0) scale(-1 1)">${FRONT}</g>`

/** To turn its head, the owl gets a round head with separate ears, and feathers on the back of it. At rest it looks the same. */
const BODY =
  '<path d="M150 116 C204 136 232 146 256 148 C280 146 308 136 362 116 C384 170 402 232 400 302 C398 392 338 448 256 448 C174 448 114 392 112 302 C110 232 128 170 150 116 Z" fill="#d38b4f"/>'
const TURNING_BODY =
  '<clipPath id="owl-round"><path d="M113 261C116 196 172 148 256 148C340 148 396 196 399 261L400 302C398 392 338 448 256 448C174 448 114 392 112 302Z"/></clipPath><path fill="#d38b4f" d="M113 261C116 196 172 148 256 148C340 148 396 196 399 261L400 302C398 392 338 448 256 448C174 448 114 392 112 302Z"/><path class="o-ears" fill="#d38b4f" d="M150 116C204 136 232 146 256 148C280 146 308 136 362 116C382 165 398 214 399 262L113 262C114 214 130 165 150 116Z"/>'
const NAPE =
  '<path class="o-nape" opacity="0" fill="none" stroke="#a8633a" stroke-width="9" stroke-linecap="round" d="M212 196q16 16 32 0M268 196q16 16 32 0M184 232q16 16 32 0M240 232q16 16 32 0M296 232q16 16 32 0M212 268q16 16 32 0M268 268q16 16 32 0M240 304q16 16 32 0"/>'
const turning = (svg: string) => svg.replace(BODY, TURNING_BODY).replace('<g class="o-head">', `<g class="o-head" clip-path="url(#owl-round)">${NAPE}`)

/** The owl drawn in the page itself and not as a picture, so that its parts can move. It makes `move` once, when it appears, and then only blinks. */
export function LiveOwl({ mood, move, size }: { mood: LiveMood; move?: Move; size: number }) {
  const at = drawings[mood].lastIndexOf('</g>')
  const whole = drawings[mood].slice(0, at) + EXTRA + drawings[mood].slice(at)
  const html = move === 'turn' ? turning(whole) : whole
  return (
    <span
      className={`owl-live${move ? ` do-${move}` : ''}`}
      style={{ inlineSize: size, blockSize: size }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
