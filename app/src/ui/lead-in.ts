// Two small rules of the page's typography, kept apart from the components so they can be tested.

/**
 * The sentence that introduces an example ("נניח שהמזכירה הייתה כותבת:") belongs inside the example's card.
 * Splits a paragraph that ends with a colon into what stays outside and that last sentence.
 * null when the paragraph does not lead into anything.
 */
export function splitLeadIn(text: string): { before: string; lead: string } | null {
  if (!/:(?:\*\*)?\s*$/.test(text)) return null
  let at = 0
  for (const m of text.matchAll(/[.?!][״”")]*(?:\*\*)?\s+/g)) {
    const cut = m.index + m[0].length
    // Never inside bold or a highlight: both halves must keep their marks in pairs.
    const head = text.slice(0, cut)
    if (cut < text.length && (head.match(/\*\*/g) ?? []).length % 2 === 0 && (head.match(/==/g) ?? []).length % 2 === 0) at = cut
  }
  return { before: text.slice(0, at).trim(), lead: text.slice(at).trim() }
}

/** A colon that ends a bold phrase is not bold itself: the phrase, and the colon that follows it. */
export function boldColon(part: string): [string, string] {
  const m = part.match(/^([\s\S]*[^\s:\u2069])([\u2069]?)(:\s*)(\u2069?)$/)
  return m ? [m[1] + m[2] + m[4], m[3]] : [part, '']
}

/**
 * A long English quotation that closes a Hebrew sentence (״Each Investor holding at least 5% …״.) stands on its own
 * line, so its lines start at the left. Inside the Hebrew line they would wrap to the right edge.
 * Returns the text in parts, or null when there is no such quotation. The Hebrew period after it goes with it.
 * A short quotation, or one the Hebrew sentence goes on after, stays in the line.
 */
export function splitEnglishQuotes(text: string): { text: string; english: boolean }[] | null {
  if (!/[\u05d0-\u05ea]/.test(text)) return null
  const out: { text: string; english: boolean }[] = []
  let last = 0
  for (const m of text.matchAll(/״([A-Za-z0-9$][^״\u0590-\u05ff\n]*)״(?:\.(?=\s|$)|(?=\s*$))/g)) {
    const head = text.slice(0, m.index)
    const inMarks = (head.match(/\*\*/g) ?? []).length % 2 === 1 || (head.match(/==/g) ?? []).length % 2 === 1
    if (inMarks || m[1].length < 40 || m[1].split(/\s+/).length < 6) continue
    const before = text.slice(last, m.index).trim()
    if (before) out.push({ text: before, english: false })
    out.push({ text: m[1], english: true })
    last = m.index + m[0].length
  }
  if (!last) return null
  const after = text.slice(last).trim()
  if (after) out.push({ text: after, english: false })
  return out
}
