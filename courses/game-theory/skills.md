# מפת המיומנויות של הקורס

המפה מונה את המיומנויות שהקורס מלמד, ואת השיעורים של כל אחת. דו״ח הכיסוי (`cd app && npm run coverage`) בודק מה כל מיומנות מרכזית קיבלה. הכללים כתובים ב-`docs/adaptive-teaching.md`, סעיף 2. רק גוש `academy-skills` נקרא.

```academy-skills
{
  "skills": [
    {
      "id": "gt.predict",
      "title": "לחזות את הצד השני מתוך התוצאות שלו",
      "lessons": [
        "u01-l01",
        "u01-l02",
        "u01-l04"
      ],
      "central": true
    },
    {
      "id": "gt.situation",
      "title": "לזהות את סוג המצב",
      "lessons": [
        "u01-l03",
        "u01-l05",
        "u02-l07"
      ],
      "central": true
    },
    {
      "id": "gt.expected",
      "title": "להשוות סיכוי לסכום בטוח",
      "lessons": [
        "u02-l06"
      ],
      "central": true
    },
    {
      "id": "gt.backward",
      "title": "לחשוב מהסוף להתחלה",
      "lessons": [
        "u03-l09",
        "u03-l11"
      ],
      "central": true
    },
    {
      "id": "gt.threat",
      "title": "לבדוק איום ולהפוך אותו לאמין",
      "lessons": [
        "u03-l10",
        "u03-l11"
      ],
      "central": true
    },
    {
      "id": "gt.cooperation",
      "title": "לשמור על שיתוף פעולה לאורך זמן",
      "lessons": [
        "u03-l12",
        "u03-l13"
      ],
      "central": true
    },
    {
      "id": "gt.infer",
      "title": "להסיק ממה שהצד השני עשה",
      "lessons": [
        "u04-l15",
        "u04-l16",
        "u04-l18"
      ],
      "central": true
    },
    {
      "id": "gt.range",
      "title": "לחשב טווח הסכמה, להציע ולהזיז אותו",
      "lessons": [
        "u05-l19",
        "u05-l20",
        "u05-l22",
        "u06-l23"
      ],
      "central": true
    },
    {
      "id": "gt.gap",
      "title": "להסביר למה אין הסכמה, ומה ייצור אותה",
      "lessons": [
        "u06-l24",
        "u06-l25"
      ],
      "central": true
    },
    {
      "id": "gt.mixed",
      "title": "להיות לא צפוי כשצריך",
      "lessons": [
        "u02-l08"
      ],
      "central": false
    },
    {
      "id": "gt.auction-rule",
      "title": "להתאים הצעה לכללי המכרז",
      "lessons": [
        "u04-l17"
      ],
      "central": false
    },
    {
      "id": "gt.fairness",
      "title": "להביא בחשבון תחושת הוגנות",
      "lessons": [
        "u05-l21"
      ],
      "central": false
    }
  ]
}
```
