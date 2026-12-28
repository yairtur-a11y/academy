// Switches for turning a learning feature off on one device, without a new version.
// Kept apart from the progress: not synced, not in backups, and not shown to the learner.
// To turn a feature off, set in the browser console, for example:
//   localStorage.setItem('academy:features', '{"reviewAlternates":false}')
// The sync write guard (sync-core.ts) has no switch: it always stays on.
const KEY = 'academy:features'

export type Features = {
  /** Spaced review may show a parallel question with the same skill instead of the due one. */
  reviewAlternates: boolean
}

const DEFAULTS: Features = { reviewAlternates: true }

export function features(): Features {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Features>
    return { ...DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) }
  } catch {
    return DEFAULTS
  }
}
