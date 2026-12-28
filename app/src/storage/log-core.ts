// What the answer log keeps on the device and what it sends (log.ts wires it to the storage and the network).
// Each send carries only the answers the private repository does not have yet, and the device keeps the answers
// not sent yet plus the recent ones. The log shares its storage with the progress, so it must stay small.

export type Timed = { t: string }

/** Answers already sent leave the device after this long. They stay in the private repository. */
export const KEEP_SENT_DAYS = 60
/** The most answers kept here, sent or not. About 1.7 million characters, a third of what a phone gives a site. */
export const MAX_ENTRIES = 6000

/**
 * The answers after the last one sent. `mark` is that answer's time ('' when nothing was sent). The place in the
 * list decides, not the clock, so an answer given after the clock moved back is still sent.
 */
export function unsent<T extends Timed>(all: T[], mark: string): T[] {
  if (!mark) return all
  for (let i = all.length - 1; i >= 0; i--) if (all[i].t === mark) return all.slice(i + 1)
  return all.filter((e) => !(e.t <= mark))
}

/** The list to keep: every answer not sent, and the sent ones of the last KEEP_SENT_DAYS, up to `max`. */
export function trimLog<T extends Timed>(all: T[], mark: string, now: string, days = KEEP_SENT_DAYS, max = MAX_ENTRIES): T[] {
  const fresh = unsent(all, mark)
  const from = new Date(Date.parse(now) - days * 86_400_000).toISOString()
  const freshSet = new Set(fresh)
  // The last answer sent always stays: it marks where the next send begins.
  const kept = all.filter((e) => freshSet.has(e) || e.t === mark || e.t >= from)
  if (kept.length <= max) return kept
  // Too many: sent answers go first, the oldest before the others; an answer not sent goes only when nothing else is left.
  let extra = kept.length - max
  const some = kept.filter((e) => freshSet.has(e) || extra-- <= 0)
  return some.slice(-max)
}
