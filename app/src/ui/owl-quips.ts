// What the owl says when something happens: an answer, the end of a round or of a lesson, the screen before an exam, a tap on it.
// Rules for a new line: up to 90 characters, understood at once, true in every place its kind is shown, and with no fact about
// the question itself. It may tease the owl, the question and also the learner (the owner allowed it, 30.12.2026), in a friendly
// way: never about giving up, about days without learning or about ability. During an exam or a test the owl is silent.

export type Quip =
  | 'right' | 'hard' | 'three' | 'five' | 'ten' | 'back' | 'wrong' | 'wrongs' // after an answer
  | 'perfect' | 'good' | 'fair' | 'low' // the end of a round
  | 'lesson' | 'unit' | 'lowTest' // the end of a lesson
  | 'exam' | 'poke' | 'nag' // before an exam; taps on the owl at home

export const OWL_QUIPS: Record<Quip, string[]> = {
  right: [
    'ההגנה יכולה לנוח.',
    'רשמתי לפרוטוקול: נכון.',
    'הנהנתי עוד לפני שלחצת.',
    'בדיוק. הייתי אומר אותו דבר, רק עם נוצות.',
    'התשובה התקבלה. אין התנגדויות.',
    'מדויק. אפילו הענף הנהן.',
    'כן. ככה נראה מי שקרא את השאלה עד הסוף.',
    'הראיה קבילה. גם התשובה.',
    'סובבתי את הראש 270 מעלות. זה נכון מכל כיוון.',
    'פסק הדין: נכון. אין צורך בערעור.',
    'תשובה יפה. אני תולה אותה על הענף.',
    'קלעת. ואני בכלל התכוננתי לתת רמז.',
    'צדקת. תרשום את התאריך.',
    'נכון. ידעת, או שלאצבע שלך יש תואר?',
    'נכון. עכשיו תעשה פרצוף כאילו זה היה ברור.',
    'יפה. לרגע חשבתי שתבקש ארכה.',
  ],
  hard: [
    'זו הייתה שאלה קשה. עכשיו היא קצת פחות בטוחה בעצמה.',
    'שאלה מתקדמת, ועברת אותה. אני הייתי מבקש ארכה.',
    'את השאלה הזאת כתבו כדי להקשות. לא עבד להם.',
    'שאלה מתקדמת. תשובה מתקדמת. ינשוף מתרשם.',
    'את זה פתרת? מצוין. אני מעדכן את כל מה שחשבתי עליך.',
  ],
  three: [
    'שלוש ברצף. אני מתחיל לחשוש למשרה שלי.',
    'שלוש ברצף. שמישהו יביא לו נוצה.',
    'שלוש ברצף. זה כבר לא מקרה, כבוד השופט.',
    'שלוש ברצף. רק אל תתחיל לספר על זה בארוחת ערב.',
  ],
  five: [
    'חמש ברצף. אפשר חתימה?',
    'חמש ברצף. הודעתי לשאר היער.',
    'חמש ברצף. השאלות הבאות כבר לחוצות.',
    'חמש ברצף. תישאר צנוע. מישהו מאיתנו חייב.',
  ],
  ten: ['עשר ברצף. אני מפנה לך את הענף.', 'עשר ברצף. מעכשיו אתה שואל ואני עונה.', 'עשר ברצף. מי אתה, ומה עשית ליאיר?'],
  back: [
    'הערעור התקבל.',
    'הטעות הקודמת כבר עברה התיישנות.',
    'חזרת לעניינים. לא דאגתי, רק הלכתי הלוך ושוב על הענף.',
    'זוכר את הטעות מקודם? גם אני לא.',
    'טעות אחת, תיקון אחד, אפס דרמה.',
    'ידעתי שזה שם בפנים. היה צריך רק לנער קצת.',
  ],
  wrong: [
    'מוקש ידוע. גם אני דרכתי עליו, עם שתי הרגליים.',
    'טעות יפה. כזאת שלומדים ממנה.',
    'השאלה הזאת ערמומית. אני מכיר את המשפחה שלה.',
    'קורה. אני פעם ניהלתי שיחה שלמה עם מטאטא נוצות.',
    'לא נורא. אני פעם עפתי לתוך חלון סגור. פעמיים.',
    'אף נוצה לא נפלה. ממשיכים.',
    'השאלה ניצחה בסיבוב הזה. יהיה סיבוב נוסף.',
    'נו, גם לשאלות מגיע לנצח לפעמים.',
    'ענית בביטחון מלא. את זה אני מעריך.',
    'קראת את השאלה, או רק נופפת לה לשלום?',
    'עורך דין היה מבקש למחוק את זה מהפרוטוקול. רגע, אתה עורך דין.',
    'תשובה מקורית. לא נכונה, אבל מקורית.',
    'האצבע הייתה מהירה מהמוח. המוח בדרך.',
    'הייתי אומר ״כמעט״, אבל נשבעתי לומר אמת.',
    'טיעון מעניין. בית המשפט דוחה אותו בחיוך.',
  ],
  wrongs: [
    'אולי נשימה, אולי מים. אני שומר על המקום.',
    'השאלות התארגנו נגדנו. לא נורא, אנחנו שניים.',
    'רצף כזה קורה לכולם. אצלי הוא התחיל בביצה.',
    'גם רצף של טעויות הוא רצף. בוא נחליף סוג.',
    'אתה מנחש או שזו שיטה? אם זו שיטה, נחליף אותה.',
  ],
  perfect: [
    'בלי אף טעות. בדקתי פעמיים, כי זה התפקיד שלי.',
    'הכול נכון. לא השארת לי עבודה.',
    'מושלם. אני מוחא כנפיים, תתעלם מהרוח.',
    'אפס טעויות. השאלות מבקשות לפתוח במשא ומתן.',
    'הכול נכון. בסדר, הבנו, אתה חכם.',
  ],
  good: [
    'סבב יפה. קצת טעויות, בשביל הטעם.',
    'יפה מאוד. הטעויות נשארו במיעוט.',
    'כמעט הכול נכון. גם לי נושרת נוצה מדי פעם.',
    'תוצאה טובה. השארת קצת מקום לשיפור, מתוך נימוס.',
  ],
  fair: [
    'סבב הוגן. עכשיו ברור על מה כדאי לחזור.',
    'יש נקודות זכות, ויש על מה לערער.',
    'רוב התשובות לטובתך. את השאר נזמן לחקירה.',
    'לא רע. גם לא מושלם. בקיצור, אנושי.',
  ],
  low: [
    'סבב קשה. דווקא בסבבים כאלה לומדים הכי הרבה.',
    'השאלות לקחו את הסיבוב. אנחנו לוקחים את ההסברים.',
    'לא היה קל. תזכיר לי לספר לך על הנחיתות הראשונות שלי.',
    'זה תרגול, לא פסק דין.',
    'בוא נסכם שזה היה סבב חימום. אני לא אספר לאף אחד.',
  ],
  lesson: [
    'עוד שיעור נכנס לראש. בדקתי, נשאר מקום.',
    'חתמתי על השיעור. עם הטופר.',
    'השיעור נגמר. מה שהבנת נשאר איתך, בלי דמי שמירה.',
    'עוד מסמך בתיק, והתיק הולך ומתחזק.',
    'יפה. עכשיו אתה יודע משהו שלא ידעת קודם.',
    'עוד שיעור מאחוריך. לא הסתכלתי בשעון, נשבע.',
    'סיימת. מותר לבהות רגע בתקרה בסיפוק.',
    'סיימת, ולא נרדמת. לפחות לא שמתי לב.',
  ],
  unit: [
    'יחידה שלמה. בשביל זה לבשתי את הכובע החגיגי.',
    'סיימת יחידה. זה כבר לא במקרה.',
    'יחידה שלמה מאחוריך. גם אני צריך רגע לעכל.',
    'היחידה נסגרה. התיק שלך נראה מצוין.',
    'יחידה שלמה! ועוד אמרו שיש לך סבלנות רק לחוזים.',
  ],
  lowTest: [
    'המבדק עשה את שלו: עכשיו ברור על מה לחזור.',
    'מבדק הוא מפה. וזו מפה שימושית מאוד.',
    'היה מבדק קשוח. ההסברים נחמדים יותר, מבטיח.',
    'המבדק ניצח בנקודות. אנחנו מבקשים דיון נוסף.',
  ],
  exam: [
    'תנשום. אני אחכה בחוץ ולא אציץ.',
    'את החומר כבר פגשת. היום הוא פוגש אותך.',
    'קוראים, חושבים, עונים. אני אסתדר לבד בינתיים.',
    'בזמן המבחן אני שותק. זה קשה לי יותר מאשר לך.',
    'ציון הוא מספר. את זה אומר לך מישהו שסופר נוצות.',
    'שאלה קשה? ממשיכים וחוזרים אליה. גם אני נוחת בסיבוב שני.',
    'כן, מותר להתרגש. לא, אי אפשר לבקש דחייה.',
  ],
  poke: [
    'זה מדגדג.',
    'שוב אתה? יופי.',
    'כן, אני אמיתי. פחות או יותר.',
    'זהירות, בדיוק סידרתי את הנוצות.',
    'לחצת. אני מניח שמדובר במקרה דחוף.',
    'קפצתי. זה כל מה שיש לי להציע בתחום הספורט.',
    'זה לא כפתור. טוב, עכשיו כן.',
    'הקשבתי לך כל הזמן. אני ינשוף, זה מה שאנחנו עושים.',
  ],
  nag: [
    'אני מתחיל לחשוד שאתה דוחה משהו.',
    'בסדר, בסדר. אתה אוהב אותי. זה הדדי.',
    'עוד לחיצה, ואני מחייב לפי שעה.',
    'אם תלחץ שוב, אקפוץ שוב. זה כל הסיפור.',
    'בתור עורך דין, אתה מכיר את המושג ״הטרדה״?',
  ],
}

/** The answers so far since the app was opened: how many right in a row, how many wrong in a row, and how long the owl is silent. */
export type Run = { right: number; wrong: number; silent: number }
export const NEW_RUN: Run = { right: 0, wrong: 0, silent: 1 }

/**
 * What the owl says after an answer, if anything. About one answer in four gets a line, at no fixed rhythm: never two in a row,
 * and more often when there is something to say (a row of right answers, a right one after a mistake).
 */
export function afterAnswer(run: Run, ok: boolean, hard: boolean, random: () => number = Math.random): { run: Run; quip: Quip | null } {
  const right = ok ? run.right + 1 : 0
  const wrong = ok ? 0 : run.wrong + 1
  const [quip, chance]: [Quip, number] =
    right === 10 ? ['ten', 1]
    : right === 5 ? ['five', 0.8]
    : right === 3 ? ['three', 0.6]
    : ok && run.wrong > 0 ? ['back', 0.35]
    : ok && hard ? ['hard', 0.35]
    : ok ? ['right', 0.2]
    : wrong > 1 ? ['wrongs', 0.35]
    : ['wrong', 0.25]
  const says = run.silent > 0 && (run.silent >= 6 || random() < chance)
  return { run: { right, wrong, silent: says ? 0 : run.silent + 1 }, quip: says ? quip : null }
}

/** How a round of `n` questions went. */
export const roundQuip = (right: number, n: number): Quip => (right === n ? 'perfect' : right / n >= 0.8 ? 'good' : right / n >= 0.6 ? 'fair' : 'low')

/** A line of this kind that was not among the last ones said. */
export function pickQuip(kind: Quip, recent: string[], random: () => number = Math.random): string {
  const fresh = OWL_QUIPS[kind].filter((x) => !recent.includes(x))
  return fresh[Math.floor(random() * fresh.length)] ?? OWL_QUIPS[kind][0]
}

const KEY = 'academy:owl-quips'
/** The next line of this kind on this device. Most of its lines are said before one comes back. */
export function nextQuip(kind: Quip): string {
  let said: Partial<Record<Quip, string[]>> = {}
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (kept && typeof kept === 'object' && !Array.isArray(kept)) said = kept
  } catch {
    /* start again */
  }
  const recent = Array.isArray(said[kind]) ? said[kind] : []
  const line = pickQuip(kind, recent)
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...said, [kind]: [line, ...recent].slice(0, Math.floor(OWL_QUIPS[kind].length * 0.7)) }))
  } catch {
    /* a line may come back sooner */
  }
  return line
}
