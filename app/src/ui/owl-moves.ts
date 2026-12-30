// Which movement the owl makes, and when. The drawing is in LiveOwl.tsx and the movements themselves in styles/owl.css.
// A movement lasts about a second and happens once. During an exam, a test or an explanation the owl does not move.
import type { Quip } from './owl-quips.ts'

export type Move =
  | 'hop' | 'tilt' | 'sway' | 'flip' | 'spin' | 'fall' | 'peek' // the whole owl
  | 'flap' | 'clap' | 'wave' | 'wink' | 'blink' | 'brow' | 'look' | 'turn' | 'cover' | 'cap' // a part of it

/** The flip is kept for the rare moments, so that it stays a prize. */
const MOVES: Record<Quip, Move[]> = {
  right: ['wink', 'clap', 'hop', 'flap', 'sway'],
  hard: ['clap', 'flap', 'wink'],
  three: ['flap', 'clap', 'sway'],
  five: ['flip'],
  ten: ['flip'],
  back: ['wink', 'clap', 'hop'],
  wrong: ['tilt', 'cover', 'brow', 'fall', 'look'],
  wrongs: ['tilt', 'cover', 'look'],
  perfect: ['flip'],
  good: ['clap', 'flap', 'hop'],
  fair: ['wink', 'tilt', 'sway'],
  low: ['tilt', 'cover', 'look'],
  lesson: ['clap', 'flap', 'sway', 'hop'],
  unit: ['cap'],
  lowTest: ['tilt', 'brow'],
  exam: ['tilt', 'blink'],
  poke: ['hop', 'wink', 'flap', 'tilt', 'flip', 'wave', 'peek', 'brow', 'turn', 'clap'],
  nag: ['spin', 'fall', 'cover', 'brow'],
}
/** What it does by itself at home, every few seconds. Mostly it blinks. */
const IDLE: Move[] = ['blink', 'blink', 'blink', 'look', 'tilt', 'turn', 'wave']

const pick = (moves: Move[], last: Move | undefined, random: () => number) => {
  const other = moves.filter((x) => x !== last)
  return (other.length ? other : moves)[Math.floor(random() * (other.length || moves.length))]
}
/** A movement that fits the moment, and not the one it has just made. */
export const moveFor = (quip: Quip, last?: Move, random: () => number = Math.random): Move => pick(MOVES[quip], last, random)
export const idleMove = (random: () => number = Math.random): Move => pick(IDLE, undefined, random)
