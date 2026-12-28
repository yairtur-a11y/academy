// Package ה: the personal packs that arrived with the weekly review (review-channel.ts). Shown in the settings only
// when there are any; each pack that works now can be cancelled. Nothing is imported by hand (the owner, 28.12.2026).
import { useState } from 'react'
import { rollback, usePacks } from '../memory/packs'

const STATUS: Record<string, string> = { active: 'פעילים', replaced: 'הוחלפו', 'rolled-back': 'בוטלו' }
const date = (at: string) => new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' })

export function PackList() {
  const state = usePacks()
  const [now] = useState(() => Date.now())
  const entries = Object.entries(state.packs).sort(([, a], [, b]) => (a.pack.created < b.pack.created ? 1 : -1))
  if (entries.length === 0) return null
  return (
    <div className="packs">
      <p className="meta">תרגילים שהוכנו לך אחרי סקירה שבועית:</p>
      <ul className="packs-list">
        {entries.map(([id, e]) => (
          <li key={id}>
            <span>
              {e.pack.reason} · עד {date(e.pack.validUntil)} · {Date.parse(e.pack.validUntil) <= now ? 'פג תוקף' : STATUS[e.status]}
            </span>
            {e.status === 'active' && (
              <button className="btn small" onClick={() => rollback(id)}>
                ביטול
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
