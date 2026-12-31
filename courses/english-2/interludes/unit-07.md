# תרגילים משולבים ביחידה 7

הקובץ מגדיר את התכניות של מיומנויות יחידה 7. הפורמט מתואר ב-`app/scripts/interludes.mjs`. רק גושי `academy-interludes` נקראים. הטקסט שמחוצה להם מיועד לכותבים.

- **make או do (שיעור 31):** הנקודה היא שיעור 33, במעבר מהדוגמה לתרגול. זה שיעור תרגול מאוחר יותר ביחידה האחרונה, ולכן התרגיל הוא חזרה אחרי זמן על בחירת הפועל. המקורות: שאלה 1 (עסקים, do) ושאלה 3 (תשלום, make).
- **צירופים קבועים (שיעור 32):** הנקודה היא שיעור 34, במעבר מהדוגמה לתרגול. המקורות: שאלה 3 (פועל מיוחד, cast doubt) ושאלה 6 (הפסקה עם take).
- **שיעורים 33 ו-34 (איות):** אין להם תכנית, כי אחריהם אין עוד שיעור תרגול בקורס. שיעור 35 הוא מבדק, ותרגיל משולב לא מופיע במבדק.
- **ההקשר בנקודה:** שיעורים 33 ו-34 עוסקים באיות, ולכן כל פריט פותח במשפט שמחזיר את הלומד לשיעור שממנו הוא בא.

```academy-interludes
{
  "point": {
    "lesson": "u07-l33",
    "at": "example-practice"
  },
  "target": {
    "id": "en.make-do",
    "version": 1
  },
  "sources": [
    {
      "question": "u07-l31-q1",
      "family": "do-activity"
    },
    {
      "question": "u07-l31-q3",
      "family": "make-result"
    }
  ],
  "items": [
    {
      "id": "en.make-do.contract-mistake",
      "purpose": "teach",
      "family": "do-activity",
      "intro": "לפני התרגול של השיעור, נחזור לרגע לשיעור 31: איך בוחרים בין make לבין do. כזכור, הפועל נבחר לפי המילה שבאה אחריו. אם אחרי הפעולה נשאר משהו חדש שאפשר להצביע עליו, כותבים בדרך כלל make. אם נשארה רק עבודה שנעשתה, כותבים בדרך כלל do.",
      "task": "כתוב באנגלית את המשפט שבעברית. אחר כך השווה לתשובת המופת ולרשימת הבדיקה.",
      "prompt": "המוכר עשה טעות בחוזה, ולכן הצוות שלנו ערך שוב את בדיקת הנאותות.",
      "hint": "שאל על כל צירוף מה נשאר אחרי הפעולה. טעות נשארת בחוזה, ובדיקה היא עבודה שמבצעים.",
      "answer": {
        "kind": "open",
        "model": "The seller made a mistake in the contract, so our team did the due diligence again.",
        "rubric": [
          "עם הטעות כתבת make, ובעבר made, אף שבעברית ״עושים״ טעות.",
          "עם בדיקת הנאותות כתבת do, ובעבר did, כי זו עבודה שמבצעים.",
          "כתבת את שני הפעלים בעבר, כי שני הדברים כבר קרו."
        ]
      },
      "explanation": "בתשובת המופת יש שני צירופים:\n\nThe seller made a mistake in the contract, so our team did the due diligence again. ✓\n\nהטעות נשארת בחוזה גם אחרי שעשו אותה, ואפשר להצביע עליה, ולכן כותבים make. בדיקת נאותות היא שם של עבודה שמבצעים, גם אם בסופה כותבים דו״ח, ולכן כותבים do. בעברית אומרים ״עשה טעות״ ו״ערך בדיקה״, אבל התרגום של ״עשה״ ושל ״ערך״ לא אומר אם לכתוב make או do. מה שקובע הוא המילה שבאה אחרי הפועל.\n\nגם carried out the due diligence again תקין, בנוסח רשמי יותר, כמו שראית בשיעור 32. כאן תרגלנו את do."
    },
    {
      "id": "en.make-do.late-payments",
      "purpose": "retry",
      "family": "make-result",
      "intro": "לפני התרגול של השיעור, נחזור לרגע לשיעור 31: איך בוחרים בין make לבין do.",
      "task": "הקלד את הצורה הנכונה של make או do. התשובה היא מילה אחת.",
      "prompt": "Last year the tenant ___ three late payments. (make / do)",
      "answer": {
        "kind": "typed",
        "accept": [
          "made"
        ]
      },
      "explanation": "התשובה היא made. אחרי ששילמו, נשאר תשלום שאפשר להצביע עליו, ולכן כותבים make. התשלומים כבר בוצעו, ולכן כותבים את צורת העבר, made:\n\nLast year the tenant made three late payments. ✓"
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u07-l34",
    "at": "example-practice"
  },
  "target": {
    "id": "en.collocations",
    "version": 1
  },
  "sources": [
    {
      "question": "u07-l32-q3",
      "family": "special-verb"
    },
    {
      "question": "u07-l32-q6",
      "family": "take-have"
    }
  ],
  "items": [
    {
      "id": "en.collocations.objection",
      "purpose": "teach",
      "family": "special-verb",
      "intro": "לפני התרגול של השיעור, נחזור לרגע לשיעור 32: צירופים שבהם בא פועל מיוחד, שמתאים רק לכמה מילים. כזכור, בצירופים כאלה לא מתרגמים את הפועל מעברית, ולא מנחשים פועל נפוץ כמו put.",
      "task": "כתוב באנגלית את המשפט שבעברית. אחר כך השווה לתשובת המופת ולרשימת הבדיקה.",
      "prompt": "הדו״ח החדש מטיל ספק בדו״חות הכספיים, ולכן הקונה העלה התנגדות.",
      "hint": "בדרך כלל לא מתרגמים את הפועל, אבל בשני הצירופים האלה העברית עוזרת. עם ספק בא באנגלית פועל שפירושו ״לזרוק״, ועם התנגדות בא פועל שפירושו ״להעלות״.",
      "answer": {
        "kind": "open",
        "model": "The new report casts doubt on the financial statements, so the buyer raised an objection.",
        "rubric": [
          "עם ספק כתבת cast, ולא put.",
          "אחרי הצירוף cast doubt באה המילה on.",
          "עם התנגדות כתבת raise, ובעבר raised, ולא rose."
        ]
      },
      "explanation": "בתשובת המופת יש שני צירופים עם פועל מיוחד:\n\nThe new report casts doubt on the financial statements, so the buyer raised an objection. ✓\n\n״להטיל ספק״ הוא cast doubt. הפועל cast פירושו ״לזרוק״, ולכן הוא מתאים ל״מטילים״. מי שכותב put מנחש פועל נפוץ, שלא בא עם ספק. הדו״ח הוא נושא ביחיד, ולכן בהווה כותבים casts. גם cast בלי s נכון, אם כתבת את המשפט בעבר, כי העבר של cast הוא cast.\n\n״להעלות התנגדות״ הוא raise an objection. המילה rose היא העבר של rise, שפירושו שמשהו עולה בעצמו, ולכן היא לא מתאימה כשמישהו מעלה התנגדות. גם the buyer objected נכון, אבל בלי raise an objection לא תרגלת את הצירוף."
    },
    {
      "id": "en.collocations.problem",
      "purpose": "retry",
      "family": "take-have",
      "intro": "לפני התרגול של השיעור, נחזור לרגע לשיעור 32: הפעלים take ו-have.",
      "task": "בחר את הפועל המתאים מבין השניים שבסוגריים, והקלד אותו בצורה שמתאימה לזמן של המשפט. התשובה היא מילה אחת.",
      "prompt": "Last week the bank ___ a problem with the new guarantee. (take / have)",
      "answer": {
        "kind": "typed",
        "accept": [
          "had"
        ]
      },
      "explanation": "התשובה היא had. בעיה היא משהו שחווים, ולכן היא באה עם have. הצירוף ״יש בעיה״ הוא have a problem. הבעיה הייתה בשבוע שעבר, ולכן כותבים את העבר של have, שהוא had:\n\nLast week the bank had a problem with the new guarantee. ✓"
    }
  ]
}
```
