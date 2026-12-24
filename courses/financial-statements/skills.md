# מפת המיומנויות של הקורס

המפה מונה את המיומנויות שהקורס מלמד, ואת השיעורים של כל אחת. דו״ח הכיסוי (`cd app && npm run coverage`) בודק מה כל מיומנות מרכזית קיבלה: נימוק, מקרה חדש, ראיה אחרי זמן וכתיבה. הכללים כתובים ב-`docs/adaptive-teaching.md`, סעיף 2. רק גוש `academy-skills` נקרא.

```academy-skills
{
  "skills": [
    {
      "id": "fs.bottom-line",
      "title": "שורה תחתונה מנומקת",
      "lessons": [
        "u02-l09",
        "u03-l15",
        "u04-l20",
        "u06-l26",
        "u06-l28",
        "u07-l30"
      ],
      "labels": ["שורה תחתונה מנומקת", "קריאת דו״ח רווח והפסד", "קריאת מאזן"],
      "central": true
    },
    {
      "id": "fs.profit-cash",
      "title": "רווח מול מזומן",
      "lessons": [
        "u01-l03",
        "u01-l04",
        "u04-l17"
      ],
      "labels": ["רווח מול מזומן"],
      "central": true
    },
    {
      "id": "fs.margin-trend",
      "title": "מגמה ומרווח",
      "lessons": [
        "u02-l05",
        "u02-l06",
        "u02-l09"
      ],
      "labels": ["שורות הרווח", "מגמה ומרווח"],
      "central": true
    },
    {
      "id": "fs.recurring-profit",
      "title": "רווח שחוזר על עצמו",
      "lessons": [
        "u02-l07",
        "u02-l08",
        "u05-l24"
      ],
      "labels": ["רווח בלי אירוע חד-פעמי", "האם האירוע יחזור", "שימוש ברווח מתוקן", "רווח שחוזר על עצמו"],
      "central": true
    },
    {
      "id": "fs.liquidity",
      "title": "יכולת לשלם וכסף תקוע",
      "lessons": [
        "u03-l12",
        "u03-l13"
      ],
      "labels": ["יכולת לשלם וכסף תקוע"],
      "central": true
    },
    {
      "id": "fs.debt-load",
      "title": "עומס החוב",
      "lessons": [
        "u03-l14",
        "u05-l22"
      ],
      "labels": ["עומס החוב"],
      "central": true
    },
    {
      "id": "fs.funding-source",
      "title": "מי מממן את החברה",
      "lessons": [
        "u04-l16",
        "u04-l18",
        "u04-l19"
      ],
      "labels": ["מי מממן את החברה"],
      "central": true
    },
    {
      "id": "fs.changes-conclusion",
      "title": "מידע שמשנה מסקנה",
      "lessons": [
        "u05-l21",
        "u05-l22",
        "u05-l23",
        "u05-l25"
      ],
      "labels": ["מידע שמשנה מסקנה"],
      "central": true
    },
    {
      "id": "fs.finding-to-advice",
      "title": "מממצא לעצה",
      "lessons": [
        "u07-l29",
        "u07-l30"
      ],
      "labels": ["מממצא לעצה"],
      "central": true
    },
    {
      "id": "fs.statement-match",
      "title": "התאמת שאלה לדו״ח",
      "lessons": [
        "u01-l01"
      ],
      "labels": ["התאמת שאלה לדו״ח"],
      "central": false
    },
    {
      "id": "fs.assets-liabilities",
      "title": "נכסים, התחייבויות והון",
      "lessons": [
        "u01-l02",
        "u03-l10"
      ],
      "labels": ["נכסים, התחייבויות והון"],
      "central": false
    },
    {
      "id": "fs.ebitda",
      "title": "EBITDA והתאמות",
      "lessons": [
        "u02-l08"
      ],
      "labels": ["EBITDA"],
      "central": false
    },
    {
      "id": "fs.equity-goodwill",
      "title": "הון עצמי ומוניטין",
      "lessons": [
        "u03-l11"
      ],
      "labels": ["הון עצמי ומוניטין"],
      "central": false
    },
    {
      "id": "fs.business-type",
      "title": "התאמה לסוג העסק",
      "lessons": [
        "u06-l27"
      ],
      "labels": ["התאמה לסוג העסק"],
      "central": false
    }
  ]
}
```
