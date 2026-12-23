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
