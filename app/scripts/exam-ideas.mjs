/**
 * "**מיומנות** · …" of an exam question: the idea (a practice label of the lessons it covers) that each answer checks.
 * One for the whole question, or one per answer with " | " between them; "-" says on purpose that none fits.
 * Kept in `ideas`, apart from `skill`, so it changes neither the screen nor the marking.
 */
export function examIdeas(text, answers, known) {
  if (text === undefined) return { ideas: [], problem: 'missing "**מיומנות** · …" (the idea it checks, or "-" when none fits)' }
  const ideas = text.split(/\s*\|\s*/).map((t) => (t.trim() === '-' ? '' : t.trim()))
  if (ideas.length !== 1 && ideas.length !== answers) return { ideas, problem: `"**מיומנות** ·" needs one idea, or one for each of the ${answers} answers` }
  const odd = text.split('|').some((t) => !t.trim()) ? 'an empty idea (write "-" when none fits)' : ideas.find((t) => t && !known.has(t))
  return { ideas, problem: odd ? `no practice question in the lessons the exam covers has the idea "${odd}"` : null }
}
