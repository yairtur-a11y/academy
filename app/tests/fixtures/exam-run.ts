// A made-up copy of the private log repository, in which a learner handed in a sitting of the first logic midterm.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DEVICE = 'dev1'
export const Q = (n: number) => `exam-midterm-1-a-q${n}`
const RIGHT: Record<number, string> = { 1: 'b', 2: 'c', 3: 'b', 4: 'c', 5: 'a', 6: 'a', 7: 'b', 8: 'c', 9: 'a', 10: 'b' }
const BIAS = 'הטיה בבחירת המדגם'
export const WRITTEN = {
  [Q(11)]: `1. א. צוות המכירות פותח מינואר כל בוקר בפגישה קצרה.
ב. הצוות סגר 48 עסקאות בינואר עד מרץ, במקום 36 קודם.
ג. (סמויה) העלייה בעסקאות נגרמה מהפגישות.
לכן כדאי שכל הצוותים יעשו פגישת בוקר.
2. השארתי בחוץ את זה שהם יושבים בקומה השלישית. זה לא קשור.
3. בעצם נסגרו רק 30 עסקאות.`,
  [Q(12)]: `1. מניחים שמה שעבד בתמר יעבוד באותה צורה בשקד.
2. בתמר הרוכבים גרים עד 3 קילומטר מהתחנה, ובשקד רוב החונים באים מ-15 קילומטר ויותר. אף אחד כמעט לא ירכב מרחק כזה כל בוקר, אז פחות אנשים יעזבו את המכונית.
3. אולי חלק מהגרים בקרבת התחנה יעברו לאופניים, ויהיו קצת פחות מכוניות. אי אפשר לדעת כמה.
4. לעשות סקר בין מי שחונים בתחנה בשקד: איפה הם גרים, והאם היו באים באופניים.`,
}

/** `end`: when the exam was handed in. Question 4 is empty, 8 and 10 are wrong, and the idea of both went wrong on two earlier days. */
export function examRepo(dir: string, end: string) {
  const write = (path: string, v: unknown) => {
    mkdirSync(join(dir, path, '..'), { recursive: true })
    writeFileSync(join(dir, path), JSON.stringify(v))
  }
  const closed = Object.fromEntries(Object.entries({ ...RIGHT, 8: 'a', 10: 'a' }).filter(([n]) => n !== '4').map(([n, o]) => [Q(Number(n)), o]))
  const start = new Date(Date.parse(end) - 25 * 60_000).toISOString()
  write('progress/progress.json', {
    schemaVersion: 2,
    courses: { logic: { completed: [], choices: { ...closed, ...WRITTEN }, tools: { 'exam:midterm-1': { a: { start, end, score: 35 } } }, resetAt: '' } },
  })
  write(`review/inbox/${DEVICE}/answers.json`, {
    schema: 'academy-answers',
    version: 1,
    device: DEVICE,
    answers: Object.entries(WRITTEN).map(([item, text], i) => ({ id: `w${i + 1}`, course: 'logic', source: 'exam', item, lesson: null, at: end, text, ticked: null })),
  })
  const miss = (t: string, q: string, kind = 'practice') => ({ t, course: 'logic', lesson: null, kind, q, skill: BIAS, answer: 'א׳', correct: false })
  write(`logs/academy-log-${end.slice(0, 10)}T00-00-00-000Z.json`, {
    exported: end,
    entries: [miss('2026-12-21T08:00:00.000Z', 'earlier-1'), miss('2026-12-24T08:00:00.000Z', 'earlier-2', 'review'), miss(end, 'same-day'), miss('2026-12-23T08:00:00.000Z', 'after-exam', 'exam-practice')],
  })
}
