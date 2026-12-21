// One rule for where a paragraph ends, shared by the screen (the Socratic card, the interlude card, the feedback)
// and by the proofreading check (scripts/proof.mjs), so a paragraph is checked exactly as it is shown: a blank line
// ends it, also when the blank line holds spaces or tabs; nothing is left as an empty paragraph.
export function paragraphs(text: string): string[] {
  return text
    .split(/\n[ \t]*(?:\n[ \t]*)+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
}
