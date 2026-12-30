import type { Block } from '../content'

const plain = (s: string) => s.replace(/\*\*|==|`/g, '').trim()

/**
 * Which paragraph of a prompt asks, so it can stand out from the facts before it: the last one that ends with a question
 * mark, and otherwise the last one in Hebrew ("השלם את המשפט:", and the sentence to complete comes after it).
 * -1 when the facts and the question are one paragraph: then nothing stands out.
 */
export function askAt(prompt: Block[]): number {
  const text = prompt.map((b) => (b.t === 'p' ? plain(b.text) : ''))
  if (prompt.length === 1) return /[.?!:]\s/.test(text[0]) ? -1 : text[0] ? 0 : -1
  const question = text.findLastIndex((x) => /\?["״”]*$/.test(x))
  return question >= 0 ? question : text.findLastIndex((x) => /[א-ת]/.test(x))
}
