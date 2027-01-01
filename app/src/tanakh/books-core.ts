// The books of the Tanakh in their order, and Hebrew numbers. Shared by the screens and by the build (scripts/tanakh.mjs).

/** `english`: the name of the book in the addresses of Sefaria. */
type Book = { part: 'תורה' | 'נביאים' | 'כתובים'; id: string; name: string; english: string }

export const BOOKS: Book[] = [
  { part: 'תורה', id: 'genesis', name: 'בראשית', english: 'Genesis' },
  { part: 'תורה', id: 'exodus', name: 'שמות', english: 'Exodus' },
  { part: 'תורה', id: 'leviticus', name: 'ויקרא', english: 'Leviticus' },
  { part: 'תורה', id: 'numbers', name: 'במדבר', english: 'Numbers' },
  { part: 'תורה', id: 'deuteronomy', name: 'דברים', english: 'Deuteronomy' },
  { part: 'נביאים', id: 'joshua', name: 'יהושע', english: 'Joshua' },
  { part: 'נביאים', id: 'judges', name: 'שופטים', english: 'Judges' },
  { part: 'נביאים', id: '1-samuel', name: 'שמואל א׳', english: 'I_Samuel' },
  { part: 'נביאים', id: '2-samuel', name: 'שמואל ב׳', english: 'II_Samuel' },
  { part: 'נביאים', id: '1-kings', name: 'מלכים א׳', english: 'I_Kings' },
  { part: 'נביאים', id: '2-kings', name: 'מלכים ב׳', english: 'II_Kings' },
  { part: 'נביאים', id: 'isaiah', name: 'ישעיהו', english: 'Isaiah' },
  { part: 'נביאים', id: 'jeremiah', name: 'ירמיהו', english: 'Jeremiah' },
  { part: 'נביאים', id: 'ezekiel', name: 'יחזקאל', english: 'Ezekiel' },
  { part: 'נביאים', id: 'hosea', name: 'הושע', english: 'Hosea' },
  { part: 'נביאים', id: 'joel', name: 'יואל', english: 'Joel' },
  { part: 'נביאים', id: 'amos', name: 'עמוס', english: 'Amos' },
  { part: 'נביאים', id: 'obadiah', name: 'עובדיה', english: 'Obadiah' },
  { part: 'נביאים', id: 'jonah', name: 'יונה', english: 'Jonah' },
  { part: 'נביאים', id: 'micah', name: 'מיכה', english: 'Micah' },
  { part: 'נביאים', id: 'nahum', name: 'נחום', english: 'Nahum' },
  { part: 'נביאים', id: 'habakkuk', name: 'חבקוק', english: 'Habakkuk' },
  { part: 'נביאים', id: 'zephaniah', name: 'צפניה', english: 'Zephaniah' },
  { part: 'נביאים', id: 'haggai', name: 'חגי', english: 'Haggai' },
  { part: 'נביאים', id: 'zechariah', name: 'זכריה', english: 'Zechariah' },
  { part: 'נביאים', id: 'malachi', name: 'מלאכי', english: 'Malachi' },
  { part: 'כתובים', id: 'psalms', name: 'תהילים', english: 'Psalms' },
  { part: 'כתובים', id: 'proverbs', name: 'משלי', english: 'Proverbs' },
  { part: 'כתובים', id: 'job', name: 'איוב', english: 'Job' },
  { part: 'כתובים', id: 'song-of-songs', name: 'שיר השירים', english: 'Song_of_Songs' },
  { part: 'כתובים', id: 'ruth', name: 'רות', english: 'Ruth' },
  { part: 'כתובים', id: 'lamentations', name: 'איכה', english: 'Lamentations' },
  { part: 'כתובים', id: 'ecclesiastes', name: 'קהלת', english: 'Ecclesiastes' },
  { part: 'כתובים', id: 'esther', name: 'אסתר', english: 'Esther' },
  { part: 'כתובים', id: 'daniel', name: 'דניאל', english: 'Daniel' },
  { part: 'כתובים', id: 'ezra', name: 'עזרא', english: 'Ezra' },
  { part: 'כתובים', id: 'nehemiah', name: 'נחמיה', english: 'Nehemiah' },
  { part: 'כתובים', id: '1-chronicles', name: 'דברי הימים א׳', english: 'I_Chronicles' },
  { part: 'כתובים', id: '2-chronicles', name: 'דברי הימים ב׳', english: 'II_Chronicles' },
]

const LETTERS = 'אבגדהוזחט'
const TENS = 'יכלמנסעפצ'

/** 1 → א׳, 15 → ט״ו, 119 → קי״ט. */
export function hebrewNumber(n: number): string {
  const rest = n % 100
  const s = (n >= 100 ? 'ק' : '') + (rest === 15 ? 'טו' : rest === 16 ? 'טז' : (TENS[Math.floor(rest / 10) - 1] ?? '') + (LETTERS[(rest % 10) - 1] ?? ''))
  return s.length === 1 ? `${s}׳` : `${s.slice(0, -1)}״${s.slice(-1)}`
}

/** The other way. What is not a number written like this gives 0. */
export function numberOf(s: string): number {
  for (let n = 1; n <= 176; n++) if (hebrewNumber(n) === s) return n
  return 0
}
