import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Block } from '../src/content.ts'
import { askAt } from '../src/lesson/prompt-core.ts'

const at = (...texts: string[]) => askAt(texts.map((text) => ({ t: 'p', text }) as Block))

test('the paragraph that asks stands out, and not the facts before it', () => {
  assert.equal(at('שני עיתונים פרסמו נתון.', 'מה תרם הפרסום השני?'), 1)
  assert.equal(at('מה נובע מהכלל?', 'כל החוזים נבדקו.'), 0)
  assert.equal(at('הכוונה היא למחר.', 'השלם את המשפט:', 'The documents ___ tomorrow.'), 1)
  assert.equal(at('מהי המסקנה?'), 0)
})

test('facts and a question in one paragraph stay as they are', () => {
  assert.equal(at('הדוח הוגש באיחור. מי אחראי?'), -1)
})
