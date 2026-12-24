# מפת המיומנויות של הקורס

המפה מונה את המיומנויות שהקורס מלמד, ואת השיעורים של כל אחת. דו״ח הכיסוי (`cd app && npm run coverage`) בודק מה כל מיומנות מרכזית קיבלה: נימוק, מקרה חדש, ראיה אחרי זמן וכתיבה. הכללים כתובים ב-`docs/adaptive-teaching.md`, סעיף 2. רק גוש `academy-skills` נקרא.

```academy-skills
{
  "skills": [
    {
      "id": "logic.premise-conclusion",
      "title": "הנחה ומסקנה",
      "lessons": [
        "u01-l01"
      ],
      "labels": ["הנחה או היסק", "הנחה ומסקנה", "מסקנת ביניים", "זיהוי של טענה"],
      "central": true
    },
    {
      "id": "logic.argument-vs-explanation",
      "title": "טיעון, הסבר ורקע",
      "lessons": [
        "u01-l02"
      ],
      "labels": ["טיעון או הסבר", "רקע או ראיה", "בדיקה של הסבר"],
      "central": true
    },
    {
      "id": "logic.standard-form",
      "title": "שחזור במבנה תקני",
      "lessons": [
        "u01-l03"
      ],
      "labels": ["שחזור נאמן", "פיצול לשורות"],
      "central": true
    },
    {
      "id": "logic.assume-reason",
      "title": "הנחה סמויה ונימוק",
      "lessons": [
        "u01-l04"
      ],
      "labels": ["איתור של הנחה סמויה", "בדיקה של גשר"],
      "central": true
    },
    {
      "id": "logic.ded-reason",
      "title": "דדוקציה ואינדוקציה",
      "lessons": [
        "u02-l06"
      ],
      "labels": ["דדוקציה ואינדוקציה", "מסקנה לפי התמיכה"],
      "central": true
    },
    {
      "id": "logic.valid-reason",
      "title": "תקפות ונאותות",
      "lessons": [
        "u02-l07"
      ],
      "labels": ["תקפות", "נאותות", "השלמה של היסק"],
      "central": true
    },
    {
      "id": "logic.cond-reason",
      "title": "תנאי הכרחי ותנאי מספיק",
      "lessons": [
        "u02-l08"
      ],
      "labels": ["תנאי הכרחי ותנאי מספיק", "אם ורק אם"],
      "central": true
    },
    {
      "id": "logic.quant-reason",
      "title": "כמתים ושלילה",
      "lessons": [
        "u02-l09"
      ],
      "labels": ["שלילה של ״כל״ ו״יש״", "הסדר של ״לכל״ ו״יש״"],
      "central": true
    },
    {
      "id": "logic.induct-reason",
      "title": "עוצמת התמיכה בהיסק אינדוקטיבי",
      "lessons": [
        "u03-l11"
      ],
      "labels": ["הכללה ממדגם", "עדכון של תחזית"],
      "central": true
    },
    {
      "id": "logic.sample-bias",
      "title": "מדגם מייצג והטיית בחירה",
      "lessons": [
        "u03-l12"
      ],
      "labels": ["הטיה בבחירת המדגם", "שקלול של קבוצות"],
      "central": true
    },
    {
      "id": "logic.source-quality",
      "title": "איכות המקור ועצמאות בין מקורות",
      "lessons": [
        "u03-l13"
      ],
      "labels": ["עצמאות בין מקורות", "איכות של מקור"],
      "central": true
    },
    {
      "id": "logic.analogy",
      "title": "כוח וגבולות של אנלוגיה",
      "lessons": [
        "u03-l14"
      ],
      "labels": ["דמיון רלוונטי", "הבנה של מקרה המקור"],
      "central": true
    },
    {
      "id": "logic.base-rate",
      "title": "שיעורי בסיס",
      "lessons": [
        "u04-l16"
      ],
      "labels": ["שיעור ומכנה", "שיעור בסיס וקבוצת ייחוס"],
      "central": true
    },
    {
      "id": "logic.cond-direction",
      "title": "כיוון התנאי",
      "lessons": [
        "u04-l17"
      ],
      "labels": ["מכנה לפי מה שידוע", "היפוך של כיוון התנאי"],
      "central": true
    },
    {
      "id": "logic.update-count",
      "title": "עדכון בספירה",
      "lessons": [
        "u04-l18"
      ],
      "labels": ["ספירה של המסומנים", "כיוון העדכון"],
      "central": true
    },
    {
      "id": "logic.confidence",
      "title": "מידת הביטחון",
      "lessons": [
        "u04-l19"
      ],
      "labels": ["כיול של תחזיות", "אומדן והחלטה", "ניסוח של תחזית"],
      "central": true
    },
    {
      "id": "logic.correlation-cause",
      "title": "קשר סטטיסטי וטענה סיבתית",
      "lessons": [
        "u05-l21"
      ],
      "labels": ["ממצא או טענה סיבתית", "השוואה שבודקת סיבה"],
      "central": true
    },
    {
      "id": "logic.confounder",
      "title": "גורם מערפל וחלופות לקשר",
      "lessons": [
        "u05-l22"
      ],
      "labels": ["גורם מערפל", "כיוון הפוך", "צירוף מקרים"],
      "central": true
    },
    {
      "id": "logic.controlled-comparison",
      "title": "השוואה מבוקרת והגרלה",
      "lessons": [
        "u05-l23"
      ],
      "labels": ["הגרלה לקבוצות", "הבדל שנוצר אחרי ההגרלה", "גבולות של ניסוי"],
      "central": true
    },
    {
      "id": "logic.best-explanation",
      "title": "היסק להסבר הטוב ביותר",
      "lessons": [
        "u05-l24"
      ],
      "labels": ["תצפית שמבחינה בין הסברים", "הסבר טוב כמסקנה זמנית"],
      "central": true
    },
    {
      "id": "logic.ambiguity",
      "title": "עמימות ושינוי משמעות",
      "lessons": [
        "u06-l26"
      ],
      "labels": ["שתי קריאות אפשריות", "מילה עם גבול לא חד", "שינוי משמעות בטיעון"],
      "central": true
    },
    {
      "id": "logic.relevance",
      "title": "רלוונטיות וביקורת על מקור",
      "lessons": [
        "u06-l27"
      ],
      "labels": ["רלוונטיות", "ביקורת על מקור", "ראיה חלשה אינה הפרכה"],
      "central": true
    },
    {
      "id": "logic.false-dilemma",
      "title": "ברירה כוזבת והנחת המבוקש",
      "lessons": [
        "u06-l28"
      ],
      "labels": ["ברירה כוזבת", "הנחת המבוקש"],
      "central": true
    },
    {
      "id": "logic.charity",
      "title": "שחזור הוגן ואיש קש",
      "lessons": [
        "u06-l29"
      ],
      "labels": ["איש קש", "שחזור הוגן", "התנגדות הוגנת"],
      "central": true
    },
    {
      "id": "logic.claim-scope",
      "title": "היקף הטענה",
      "lessons": [
        "u07-l31"
      ],
      "labels": ["היקף של טענה", "טענה שאפשר לבדוק", "סוג הטענה", "מסקנה בגבולות הנתונים"],
      "central": true
    },
    {
      "id": "logic.evidence-bridge",
      "title": "גשר בין ממצא להמלצה",
      "lessons": [
        "u07-l32"
      ],
      "labels": ["גשר בין ממצא להמלצה", "השוואה לחלופה"],
      "central": true
    },
    {
      "id": "logic.linked-premises",
      "title": "הנחות מקושרות ונימוקים עצמאיים",
      "lessons": [
        "u07-l33"
      ],
      "labels": ["הנחות מקושרות ונימוקים עצמאיים", "נימוק שנפל"],
      "central": true
    },
    {
      "id": "logic.objection-reply",
      "title": "התנגדות, תשובה וסייג",
      "lessons": [
        "u07-l34"
      ],
      "labels": ["התנגדות חזקה", "סייג שאפשר לבדוק", "תשובה להתנגדות"],
      "central": true
    },
    {
      "id": "logic.public-debate",
      "title": "ניתוח דיון ציבורי",
      "lessons": [
        "u08-l36"
      ],
      "labels": ["סוג המחלוקת", "מדד שמתאים לטענה"],
      "central": true
    },
    {
      "id": "logic.evidence-science",
      "title": "בדיקת ראיה מחקרית",
      "lessons": [
        "u08-l37"
      ],
      "labels": ["שינוי יחסי והפרש", "מדד שנבחר אחרי התוצאות", "כותרת שנאמנה למחקר"],
      "central": true
    },
    {
      "id": "logic.contract-dispute",
      "title": "פרשנות סעיף במחלוקת",
      "lessons": [
        "u08-l38"
      ],
      "labels": ["פרשנות או עובדה", "ניסוח של סעיף"],
      "central": true
    },
    {
      "id": "logic.choice-uncertainty",
      "title": "החלטה תחת אי-ודאות",
      "lessons": [
        "u08-l39"
      ],
      "labels": ["עלות צפויה", "מגבלה וסיכון", "ערך של מידע"],
      "central": true,
      "why": "אחרי שיעור 39 אין שיעור תרגול שנזקק לעלות צפויה או לנקודת איזון: שיעור 40 הוא מבדק, ויחידה 9 עוסקת בלוגיקה פורמלית. הראיה אחרי זמן היא החזרה המרווחת ומבדק הסיום."
    },
    {
      "id": "logic.connectives",
      "title": "פסוקים וקשרים לוגיים",
      "lessons": [
        "u09-l41"
      ],
      "labels": ["הקשר הראשי", "ערך של פסוק", "מה השלילה שוללת"],
      "central": true
    },
    {
      "id": "logic.translate-symbols",
      "title": "תרגום לסימנים",
      "lessons": [
        "u09-l42"
      ],
      "labels": ["תרגום של תנאי", "תרגום של ״וגם״ ו״או״"],
      "central": true
    },
    {
      "id": "logic.truth-tables",
      "title": "טבלאות אמת",
      "lessons": [
        "u09-l43"
      ],
      "labels": ["בנייה של טבלת אמת", "סיווג של פסוק"],
      "central": true
    },
    {
      "id": "logic.equivalence",
      "title": "שקילות לוגית",
      "lessons": [
        "u09-l44"
      ],
      "labels": ["שלילה של פסוק מורכב", "פסוקים שקולים"],
      "central": true
    },
    {
      "id": "logic.validity-table",
      "title": "תקפות בטבלת אמת",
      "lessons": [
        "u09-l45"
      ],
      "labels": ["בדיקת תקפות בטבלה"],
      "central": true
    },
    {
      "id": "logic.inference-rules",
      "title": "כללי היסק והוכחות",
      "lessons": [
        "u09-l46"
      ],
      "labels": ["כללי היסק", "צעד בהוכחה"],
      "central": true
    },
    {
      "id": "logic.quantifiers",
      "title": "כמתים ופרדיקטים",
      "lessons": [
        "u09-l47"
      ],
      "labels": ["תרגום עם כמתים", "הצבה והכללה"],
      "central": true,
      "why": "זה שיעור התרגול האחרון בקורס, ולכן אין שיעור מאוחר יותר שבו אפשר להציג תרגיל משולב. הראיה אחרי זמן היא החזרה המרווחת."
    }
  ]
}
```
