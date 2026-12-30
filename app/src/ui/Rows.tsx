// Rows inside one card: a sign at the start, a name, a short line under it, and what a tap does at the end.
// The course home, the practice screen, the screen before an exam and the end of a lesson are built from them.
import type { ReactNode } from 'react'

const ICONS = {
  map: 'M4 6h2M10 6h10M4 12h2M10 12h10M4 18h2M10 18h10',
  again: 'M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5',
  exam: 'M8 4h8v3H8zM8 5H5v16h14V5h-3M9 14l2 2 4-4',
  book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  mix: 'M4 7h11M4 17h11M15 4l4 3-4 3M15 14l4 3-4 3',
  lines: 'M5 6h14M5 12h14M5 18h9',
  pen: 'M4 20l1-5L16 4l4 4L9 19z',
  question: 'M4 5h16v11H11l-5 4v-4H4z',
  time: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
} as const
export type IconName = keyof typeof ICONS

export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

/** `part`: how much of it is done, from 0 to 1, as a bar. */
type Row = { icon?: IconName; mark?: ReactNode; title: ReactNode; sub?: ReactNode; part?: number }

const Text = ({ icon, mark, title, sub, part }: Row) => (
  <>
    {(icon || mark !== undefined) && (
      <span className="map-mark" aria-hidden="true">
        {icon ? <Icon name={icon} /> : mark}
      </span>
    )}
    <span className="map-text">
      <span className="map-title">{title}</span>
      {sub && <span className="meta">{sub}</span>}
      {part !== undefined && (
        <span className="bar" aria-hidden="true">
          <span style={{ inlineSize: `${Math.round(part * 100)}%` }} />
        </span>
      )}
    </span>
  </>
)

/** At the end of a row that opens in place. Drawn, since the character for it looks like a letter on the phone. */
export const Chevron = () => (
  <span className="map-arrow" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9l6 6 6-6" />
    </svg>
  </span>
)

export const Rows = ({ children }: { children: ReactNode }) => <ul className="map-lessons">{children}</ul>

/** Opens a screen. With `go` the row shows a button that says what a tap does, and an arrow without it. */
export const RowLink = ({ to, go, main, label, ...row }: Row & { to: string; go?: string; main?: boolean; label?: string }) => (
  <li>
    <a className="map-lesson" href={to} aria-label={label}>
      <Text {...row} />
      {go ? (
        <span className={`map-go${main ? ' main' : ''}`}>{go}</span>
      ) : (
        <span className="row-arrow" aria-hidden="true">
          ←
        </span>
      )}
    </a>
  </li>
)

/** Two ways in one row: its name opens one screen, and the button beside it another. */
export const RowTwo = ({ to, go, goTo, goLabel, ...row }: Row & { to: string; go: string; goTo: string; goLabel: string }) => (
  <li className="row-two">
    <a className="map-lesson" href={to}>
      <Text {...row} />
    </a>
    <a className="map-go main" href={goTo} aria-label={goLabel}>
      {go}
    </a>
  </li>
)

/** Opens in place. */
export const RowFold = ({ children, ...row }: Row & { children: ReactNode }) => (
  <li>
    <details className="row-open">
      <summary className="map-lesson">
        <Text {...row} />
        <Chevron />
      </summary>
      <div className="row-open-body">{children}</div>
    </details>
  </li>
)
