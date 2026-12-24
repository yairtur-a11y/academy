# מפת המיומנויות של הקורס

המפה מונה את המיומנויות שהקורס מלמד, ואת השיעורים של כל אחת. דו״ח הכיסוי (`cd app && npm run coverage`) בודק מה כל מיומנות מרכזית קיבלה: נימוק, מקרה חדש, ראיה אחרי זמן וכתיבה. הכללים כתובים ב-`docs/adaptive-teaching.md`, סעיף 2. רק גוש `academy-skills` נקרא.

```academy-skills
{
  "skills": [
    {
      "id": "en.head-reason",
      "title": "מציאת הנושא ובחירת הפועל",
      "lessons": [
        "u01-l01"
      ],
      "labels": ["נושא ביחיד או ברבים", "משפט ארוך: מי הנושא"],
      "central": true
    },
    {
      "id": "en.quantity-agreement",
      "title": "כמויות וקבוצות",
      "lessons": [
        "u01-l02"
      ],
      "labels": ["מילים וצירופים כמו each ו-a number of", "קבוצה כמו the board או the company"],
      "central": true
    },
    {
      "id": "en.auxiliaries",
      "title": "פועלי עזר ו-shall",
      "lessons": [
        "u01-l03"
      ],
      "labels": ["shall או should", "הפועל אחרי פועל עזר"],
      "central": true
    },
    {
      "id": "en.infinitive-ing",
      "title": "שם הפועל או סיומת ing",
      "lessons": [
        "u02-l05"
      ],
      "labels": ["to: לפני פעולה או לפני דבר"],
      "central": true
    },
    {
      "id": "en.used-to",
      "title": "הרגלים בעבר ובהווה",
      "lessons": [
        "u02-l06"
      ],
      "labels": ["used to מול be used to"],
      "central": true
    },
    {
      "id": "en.suggestions",
      "title": "הצעות והמלצות",
      "lessons": [
        "u02-l07"
      ],
      "labels": ["suggest: מה בא אחריו", "מה בא אחרי הפועל: to, ing או that", "פעלים שבאים עם אדם ואחריו to"],
      "central": true
    },
    {
      "id": "en.base-reason",
      "title": "צורת הפועל בהמלצות ובדרישות",
      "lessons": [
        "u02-l08"
      ],
      "labels": ["הפועל אחרי suggest that ו-recommend that", "recommend that מול משפט רגיל"],
      "central": true
    },
    {
      "id": "en.passive",
      "title": "פעיל וסביל",
      "lessons": [
        "u03-l10"
      ],
      "labels": ["פעיל או סביל: מי עושה את הפעולה", "סביל: be והצורה השלישית"],
      "central": true
    },
    {
      "id": "en.past-perfect",
      "title": "עבר מושלם",
      "lessons": [
        "u03-l11"
      ],
      "labels": ["past perfect: מה קרה קודם", "מתי אין צורך ב-had", "לספר מה מישהו אמר"],
      "central": true
    },
    {
      "id": "en.future-perfect",
      "title": "עתיד מושלם",
      "lessons": [
        "u03-l12"
      ],
      "labels": ["עתיד מושלם: מי עושה את הפעולה", "עתיד מושלם: מה יהיה גמור"],
      "central": true
    },
    {
      "id": "en.reporting",
      "title": "דיווח והתרשמות",
      "lessons": [
        "u03-l13"
      ],
      "labels": ["is said to: קרה קודם או עכשיו", "is said to: ארבע הצורות"],
      "central": true
    },
    {
      "id": "en.indirect-questions",
      "title": "שאלות עקיפות ומדווחות",
      "lessons": [
        "u04-l15"
      ],
      "labels": ["שאלה בתוך משפט: סדר המילים", "דיווח על שאלה: צורת הפועל"],
      "central": true
    },
    {
      "id": "en.future-time-clauses",
      "title": "הווה אחרי if ומילות זמן",
      "lessons": [
        "u04-l16"
      ],
      "labels": ["הפועל אחרי if ו-as soon as", "המשמעות של unless"],
      "central": true
    },
    {
      "id": "en.if-when",
      "title": "״אם״ או ״האם״, ״כאשר״ או ״מתי״",
      "lessons": [
        "u04-l17"
      ],
      "labels": ["שאלת כן או לא בתוך משפט", "״אם״ או ״האם״, ״כאשר״ או ״מתי״"],
      "central": true
    },
    {
      "id": "en.tag-questions",
      "title": "״נכון?״ ובקשות לאישור",
      "lessons": [
        "u04-l18"
      ],
      "labels": ["״נכון?״ בסוף משפט: חיובי או שלילי", "בקשת מידע במייל: סימן שאלה או נקודה", "״נכון?״ או בקשה במייל רשמי"],
      "central": true
    },
    {
      "id": "en.second-conditional",
      "title": "תנאי דמיוני בהווה",
      "lessons": [
        "u05-l20"
      ],
      "labels": ["תנאי: will, would או would have"],
      "central": true
    },
    {
      "id": "en.third-conditional",
      "title": "תנאי שלא התקיים בעבר",
      "lessons": [
        "u05-l21"
      ],
      "labels": ["if על משהו שלא קרה: איזו צורה"],
      "central": true
    },
    {
      "id": "en.wishes",
      "title": "משאלות ותקוות",
      "lessons": [
        "u05-l22"
      ],
      "labels": ["wish: איזו צורה"],
      "central": true
    },
    {
      "id": "en.preferences",
      "title": "העדפות ובקשות מנומסות",
      "lessons": [
        "u05-l23"
      ],
      "labels": ["it's time ו-would rather: איזו צורה", "בקשה מנומסת: איזו צורה"],
      "central": true
    },
    {
      "id": "en.relative-clauses",
      "title": "משפטי זיקה",
      "lessons": [
        "u06-l25"
      ],
      "labels": ["who, which, that או whose: איזו מילה"],
      "central": true
    },
    {
      "id": "en.relative-commas",
      "title": "פסיקים במשפטי זיקה",
      "lessons": [
        "u06-l26"
      ],
      "labels": ["פסיקים סביב התיאור", "פסיק בחוזה: מה הוא משנה"],
      "central": true
    },
    {
      "id": "en.dependent-prepositions",
      "title": "מילות יחס אחרי פעלים ותארים",
      "lessons": [
        "u06-l27"
      ],
      "labels": ["המילה הקטנה שאחרי המילה", "פועל עם מילה קטנה או בלעדיה", "פועל אחרי מילה קטנה"],
      "central": true
    },
    {
      "id": "en.linking-words",
      "title": "מילות קישור בין רעיונות",
      "lessons": [
        "u06-l28"
      ],
      "labels": ["מילים שמחברות רעיונות: איזו מילה מתאימה"],
      "central": true
    },
    {
      "id": "en.parallel-structure",
      "title": "מבנים מקבילים",
      "lessons": [
        "u06-l29"
      ],
      "labels": ["not only ו-both: שני החצאים"],
      "central": true
    },
    {
      "id": "en.make-do",
      "title": "ההבדל בין make ל-do",
      "lessons": [
        "u07-l31"
      ],
      "labels": ["make או do"],
      "central": true
    },
    {
      "id": "en.collocations",
      "title": "צירופי מילים קבועים",
      "lessons": [
        "u07-l32"
      ],
      "labels": ["צירופים: איזה פועל", "take או have"],
      "central": true
    },
    {
      "id": "en.doubling-spelling",
      "title": "הכפלת אותיות וכללי איות",
      "lessons": [
        "u07-l33"
      ],
      "labels": ["איות: ie או ei", "איות: מתי כותבים אות כפולה"],
      "central": true
    },
    {
      "id": "en.american-spelling",
      "title": "איות אמריקאי ומילים דומות",
      "lessons": [
        "u07-l34"
      ],
      "labels": ["איות: מילים דומות", "איות: סיומות ומילים נפוצות"],
      "central": true
    }
  ]
}
```
