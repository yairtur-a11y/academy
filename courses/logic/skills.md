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
      "central": true
    },
    {
      "id": "logic.argument-vs-explanation",
      "title": "טיעון, הסבר ורקע",
      "lessons": [
        "u01-l02"
      ],
      "central": true
    },
    {
      "id": "logic.standard-form",
      "title": "שחזור במבנה תקני",
      "lessons": [
        "u01-l03"
      ],
      "central": true
    },
    {
      "id": "logic.assume-reason",
      "title": "הנחה סמויה ונימוק",
      "lessons": [
        "u01-l04"
      ],
      "central": true
    },
    {
      "id": "logic.ded-reason",
      "title": "דדוקציה ואינדוקציה",
      "lessons": [
        "u02-l06"
      ],
      "central": true
    },
    {
      "id": "logic.valid-reason",
      "title": "תקפות ונאותות",
      "lessons": [
        "u02-l07"
      ],
      "central": true
    },
    {
      "id": "logic.cond-reason",
      "title": "תנאי הכרחי ותנאי מספיק",
      "lessons": [
        "u02-l08"
      ],
      "central": true
    },
    {
      "id": "logic.quant-reason",
      "title": "כמתים ושלילה",
      "lessons": [
        "u02-l09"
      ],
      "central": true
    },
    {
      "id": "logic.induct-reason",
      "title": "עוצמת התמיכה בהיסק אינדוקטיבי",
      "lessons": [
        "u03-l11"
      ],
      "central": true
    },
    {
      "id": "logic.sample-bias",
      "title": "מדגם מייצג והטיית בחירה",
      "lessons": [
        "u03-l12"
      ],
      "central": true
    },
    {
      "id": "logic.source-quality",
      "title": "איכות המקור ועצמאות בין מקורות",
      "lessons": [
        "u03-l13"
      ],
      "central": true
    },
    {
      "id": "logic.analogy",
      "title": "כוח וגבולות של אנלוגיה",
      "lessons": [
        "u03-l14"
      ],
      "central": true
    },
    {
      "id": "logic.base-rate",
      "title": "שיעורי בסיס",
      "lessons": [
        "u04-l16"
      ],
      "central": true
    },
    {
      "id": "logic.cond-direction",
      "title": "כיוון התנאי",
      "lessons": [
        "u04-l17"
      ],
      "central": true
    },
    {
      "id": "logic.update-count",
      "title": "עדכון בספירה",
      "lessons": [
        "u04-l18"
      ],
      "central": true
    },
    {
      "id": "logic.confidence",
      "title": "מידת הביטחון",
      "lessons": [
        "u04-l19"
      ],
      "central": true
    },
    {
      "id": "logic.correlation-cause",
      "title": "קשר סטטיסטי וטענה סיבתית",
      "lessons": [
        "u05-l21"
      ],
      "central": true
    },
    {
      "id": "logic.confounder",
      "title": "גורם מערפל וחלופות לקשר",
      "lessons": [
        "u05-l22"
      ],
      "central": true
    },
    {
      "id": "logic.controlled-comparison",
      "title": "השוואה מבוקרת והגרלה",
      "lessons": [
        "u05-l23"
      ],
      "central": true
    },
    {
      "id": "logic.best-explanation",
      "title": "היסק להסבר הטוב ביותר",
      "lessons": [
        "u05-l24"
      ],
      "central": true
    },
    {
      "id": "logic.ambiguity",
      "title": "עמימות ושינוי משמעות",
      "lessons": [
        "u06-l26"
      ],
      "central": true
    },
    {
      "id": "logic.relevance",
      "title": "רלוונטיות וביקורת על מקור",
      "lessons": [
        "u06-l27"
      ],
      "central": true
    },
    {
      "id": "logic.false-dilemma",
      "title": "ברירה כוזבת",
      "lessons": [
        "u06-l28"
      ],
      "central": true
    },
    {
      "id": "logic.charity",
      "title": "שחזור הוגן ואיש קש",
      "lessons": [
        "u06-l29"
      ],
      "central": true
    },
    {
      "id": "logic.claim-scope",
      "title": "היקף הטענה",
      "lessons": [
        "u07-l31"
      ],
      "central": true
    },
    {
      "id": "logic.evidence-bridge",
      "title": "גשר בין ממצא להמלצה",
      "lessons": [
        "u07-l32"
      ],
      "central": true
    },
    {
      "id": "logic.linked-premises",
      "title": "הנחות מקושרות ונימוקים עצמאיים",
      "lessons": [
        "u07-l33"
      ],
      "central": true
    },
    {
      "id": "logic.objection-reply",
      "title": "התנגדות, תשובה וסייג",
      "lessons": [
        "u07-l34"
      ],
      "central": true
    },
    {
      "id": "logic.public-debate",
      "title": "ניתוח דיון ציבורי",
      "lessons": [
        "u08-l36"
      ],
      "central": true
    },
    {
      "id": "logic.evidence-science",
      "title": "בדיקת ראיה מחקרית",
      "lessons": [
        "u08-l37"
      ],
      "central": true
    },
    {
      "id": "logic.contract-dispute",
      "title": "פרשנות סעיף במחלוקת",
      "lessons": [
        "u08-l38"
      ],
      "central": true
    },
    {
      "id": "logic.choice-uncertainty",
      "title": "החלטה תחת אי-ודאות",
      "lessons": [
        "u08-l39"
      ],
      "central": true,
      "why": "אחרי שיעור 39 אין שיעור תרגול שנזקק לעלות צפויה או לנקודת איזון: שיעור 40 הוא מבדק, ויחידה 9 עוסקת בלוגיקה פורמלית. הראיה אחרי זמן היא החזרה המרווחת ומבדק הסיום."
    },
    {
      "id": "logic.connectives",
      "title": "פסוקים וקשרים לוגיים",
      "lessons": [
        "u09-l41"
      ],
      "central": true
    },
    {
      "id": "logic.translate-symbols",
      "title": "תרגום לסימנים",
      "lessons": [
        "u09-l42"
      ],
      "central": true
    },
    {
      "id": "logic.truth-tables",
      "title": "טבלאות אמת",
      "lessons": [
        "u09-l43"
      ],
      "central": true
    },
    {
      "id": "logic.equivalence",
      "title": "שקילות לוגית",
      "lessons": [
        "u09-l44"
      ],
      "central": true
    },
    {
      "id": "logic.validity-table",
      "title": "תקפות בטבלת אמת",
      "lessons": [
        "u09-l45"
      ],
      "central": true
    },
    {
      "id": "logic.inference-rules",
      "title": "כללי היסק והוכחות",
      "lessons": [
        "u09-l46"
      ],
      "central": true
    },
    {
      "id": "logic.quantifiers",
      "title": "כמתים ופרדיקטים",
      "lessons": [
        "u09-l47"
      ],
      "central": true,
      "why": "זה שיעור התרגול האחרון בקורס, ולכן אין שיעור מאוחר יותר שבו אפשר להציג תרגיל משולב. הראיה אחרי זמן היא החזרה המרווחת."
    }
  ]
}
```
