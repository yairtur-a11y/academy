// An inbox after everything in it was opened. The app marks one item at a time (markOne).
import type { FeedbackEntry, ReviewInbox } from '../../src/teacher/review-channel-core.ts'

export function markRead(i: ReviewInbox): ReviewInbox {
  const feedback: Record<string, FeedbackEntry> = {}
  for (const [k, f] of Object.entries(i.feedback)) feedback[k] = f.read ? f : { ...f, read: true }
  return { ...i, latest: i.latest ? { ...i.latest, read: true } : null, feedback, explain: Object.fromEntries(Object.entries(i.explain).map(([k, x]) => [k, { ...x, read: true }])) }
}
