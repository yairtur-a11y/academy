/**
 * A writing task that asks several numbered questions gets one answer field per question.
 * The answers are still kept as one text ("1. …\n\n2. …"), so saved answers, drafts, the weekly review
 * and backups keep their shape, and a text written before the fields existed opens in the first field.
 */

/** Splits "lead text\n\n1. first\n2. second" into the lead and the numbered questions (two or more). */
export function numberedTail(text: string): { lead: string; items: string[] } {
  const lines = text.split('\n')
  const items: string[] = []
  let i = lines.length - 1
  while (i >= 0 && !lines[i].trim()) i--
  for (; i >= 0; i--) {
    const m = /^\s*(\d+)\.\s+(.*\S)\s*$/.exec(lines[i])
    if (!m) break
    items.unshift(m[2])
    if (m[1] === '1') {
      i--
      break
    }
  }
  const numbered = items.length >= 2 && /^\s*1\.\s/.test(lines[i + 1] ?? '')
  if (!numbered) return { lead: text, items: [] }
  return { lead: lines.slice(0, i + 1).join('\n').trimEnd(), items }
}

/** One saved text to n fields. Text with no numbering (written before the fields) goes to the first field. */
export function splitAnswers(text: string, n: number): string[] {
  const parts = Array.from({ length: Math.max(n, 1) }, () => '')
  if (n < 2) return [text]
  const marks: { k: number; at: number; end: number }[] = []
  const re = /(^|\n\n)(\d+)\. ?/g
  let m: RegExpExecArray | null
  let next = 1
  while ((m = re.exec(text))) {
    const k = Number(m[2])
    if (k < next || k > n) continue
    marks.push({ k, at: m.index, end: m.index + m[0].length })
    next = k + 1
  }
  if (!marks.length) {
    parts[0] = text
    return parts
  }
  const lead = text.slice(0, marks[0].at).trim()
  marks.forEach((mk, j) => {
    parts[mk.k - 1] = text.slice(mk.end, j + 1 < marks.length ? marks[j + 1].at : text.length).trim()
  })
  if (lead) parts[0] = parts[0] ? `${lead}\n\n${parts[0]}` : lead
  return parts
}

/** n fields back to one text. Empty fields are left out; nothing written gives an empty text. */
export function joinAnswers(parts: string[]): string {
  if (parts.length < 2) return parts[0] ?? ''
  return parts
    .map((p, i) => (p.trim() ? `${i + 1}. ${p.trim()}` : ''))
    .filter(Boolean)
    .join('\n\n')
}
