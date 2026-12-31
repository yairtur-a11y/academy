# תרגילים משולבים ליחידה 1

הקובץ מגדיר שלוש תכניות, אחת לכל שיעור תרגול ביחידה 1. כל תכנית נשענת על שאלת בחירה אחת מהשיעור שלה, ומופיעה בשיעור ביחידה 2 שבו המיומנות נדרשת שוב. רק גושי `academy-interludes` נקראים, והטקסט שמחוצה להם מיועד לכותבים.

- **שיעור 1 (en.subject-verb):** המקור הוא שאלה 3, משפט עם שני פעלים: אחד אחרי who ואחד אחרי כל התוספות. התכנית `en.head` שב-`interludes.md` כבר מתרגלת כיסוי של תוספת, ולכן כאן הדגש הוא על הפועל שאחרי who ועל הפועל העיקרי באותו משפט. הנקודה היא שיעור 7, שבו שאלה 6 שוב דורשת למצוא נושא אחרי פסוקית.
- **שיעור 2 (en.quantity-agreement):** המקור הוא שאלה 1, a number of מול the number of. הנקודה היא שיעור 6, שבו שאלה 6 שוב שואלת על each of.
- **שיעור 3 (en.auxiliaries):** המקור הוא שאלה 4, פועל עם s אחרי must. הנקודה היא שיעור 5, שעוסק ב-to ובצורת הבסיס, ושבו שאלה 6 שוב שואלת על הפועל אחרי shall.
- בכל תכנית יש תרגיל הוראה אחד, עם רמז ושאלת המשך בכיוון ההפוך, ומקרה חדש אחד בלי רמז. כל פריט פותח בהבהרה שהמשפט שלו אינו קשור לנושא של השיעור שבו הוא מופיע.

```academy-interludes
{
  "point": {
    "lesson": "u02-l07",
    "at": "example-practice"
  },
  "target": {
    "id": "en.subject-verb",
    "version": 1
  },
  "sources": [
    {
      "question": "u01-l01-q3",
      "family": "relative-verb"
    }
  ],
  "items": [
    {
      "id": "en.subject-verb.tenants",
      "purpose": "teach",
      "family": "relative-verb",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה הראשונה: משפט שיש בו שני פעלים בהווה, אחד מיד אחרי המילה who, ואחד אחרי כל החלק שמתחיל ב-who. לכל אחד מהם יש נושא משלו. המשפט כאן הוא משפט רגיל, ואין בו הצעה או המלצה.",
      "task": "במשפט הזה שני הפעלים כתובים לא נכון. כתוב את המשפט מחדש באנגלית, עם שני הפעלים בצורה הנכונה, ואל תשנה שום מילה אחרת.",
      "prompt": "The tenants who rents the top floor has asked for a new lock.",
      "answer": {
        "kind": "open",
        "model": "The tenants who rent the top floor have asked for a new lock.",
        "rubric": [
          "הפועל שאחרי who הוא rent, בלי s, כי who מתייחסת לשוכרים, שבאים מיד לפניה.",
          "הפועל העיקרי הוא have, כי כשמכסים את החלק שמתחיל ב-who נשאר The tenants, נושא ברבים.",
          "שאר המילים במשפט נשארו כמו שהן, כולל asked."
        ]
      },
      "hint": "המילה who מתייחסת למילה שבאה מיד לפניה. ומה נשאר לפני הפועל העיקרי כשמכסים את כל החלק שמתחיל ב-who?",
      "explanation": "שני הפעלים מתאימים לשוכרים, שהם כמה אנשים.\n\nהפועל rent בא מיד אחרי who, ולכן הוא מתאים למילה שלפני who, השוכרים. זה נושא ברבים, ולכן הפועל בא בלי s.\n\nאת הנושא של הפועל העיקרי מוצאים בבדיקת הכיסוי: מכסים את המילים שבין הנושא לבין הפועל, ובודקים מה נשאר. אלה המילים שמכסים:\n\nwho rent the top floor\n\nאחרי שמכסים אותן, נשאר המשפט הזה:\n\nThe tenants have asked for a new lock. ✓\n\nהשוכרים הם נושא ברבים, ולכן הפועל העיקרי הוא have. זה המשפט המתוקן:\n\nThe tenants who rent the top floor have asked for a new lock. ✓",
      "followUp": {
        "question": "ועכשיו אותו משפט, עם שוכר אחד בלבד. איזו צורה מתאימה כאן, בזמן הווה?",
        "prompt": "The tenant who ___ the top floor has asked for a new lock. (rent)",
        "accept": [
          "rents"
        ],
        "answer": "הפעם התשובה היא rents. המילה who מתייחסת עכשיו לשוכר אחד, ולכן הפועל שאחריה מקבל s:\n\nThe tenant who rents the top floor has asked for a new lock. ✓\n\nגם הפועל העיקרי, has, מתאים לשוכר אחד."
      }
    },
    {
      "id": "en.subject-verb.warehouses",
      "purpose": "retry",
      "family": "relative-verb",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה הראשונה: משפט שיש בו שני פעלים בהווה, וכל אחד מהם מתאים לנושא שלו. המשפט כאן הוא משפט רגיל, ואין בו הצעה או המלצה.",
      "task": "הקלד את הפועל שבסוגריים בזמן הווה, בצורה שמתאימה למשפט. התשובה היא מילה אחת.",
      "prompt": "The client who owns the two warehouses ___ to sell them by the end of the year. (want)",
      "answer": {
        "kind": "typed",
        "accept": [
          "wants"
        ]
      },
      "explanation": "התשובה היא wants. במשפט יש שני פעלים. הפועל owns בא מיד אחרי who, ולכן הוא מתאים למילה שלפני who, הלקוח.\n\nאת הנושא של הפועל החסר מוצאים בבדיקת הכיסוי: מכסים את המילים שבין הנושא לבין הפועל, ובודקים מה נשאר. אלה המילים שמכסים:\n\nwho owns the two warehouses\n\nאחרי שמכסים אותן, נשאר המשפט הזה:\n\nThe client wants to sell them by the end of the year. ✓\n\nהמילה them מתייחסת למחסנים, שהוזכרו בחלק שכיסינו.\n\nהלקוח הוא אדם אחד, כלומר נושא ביחיד, ולכן הפועל הוא wants, עם s. המילה warehouses, ברבים, באה ממש לפני המקום הריק, אבל היא רק חלק מהתיאור של הלקוח."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u02-l06",
    "at": "example-practice"
  },
  "target": {
    "id": "en.quantity-agreement",
    "version": 1
  },
  "sources": [
    {
      "question": "u01-l02-q1",
      "family": "number-of"
    }
  ],
  "items": [
    {
      "id": "en.quantity-agreement.shareholders",
      "purpose": "teach",
      "family": "number-of",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה הראשונה: שני צירופים עם המילה number, שנראים כמעט זהים. ההבדל ביניהם הוא המילה שבאה לפני number, והיא קובעת אם הפועל ביחיד או ברבים.",
      "task": "הקלד את הפועל שבסוגריים בזמן הווה, בצורה שמתאימה לנושא. התשובה היא מילה אחת.",
      "prompt": "A number of shareholders ___ voted against the merger. (have)",
      "answer": {
        "kind": "typed",
        "accept": [
          "have"
        ]
      },
      "hint": "האם הצירוף a number of פירושו ״המספר של״, או ״כמה״?",
      "explanation": "התשובה היא have. הצירוף a number of פירושו ״כמה״, ולכן המשפט מדבר על בעלי המניות עצמם: כמה בעלי מניות הצביעו נגד המיזוג. בעלי המניות הם נושא ברבים, ולכן כותבים have.\n\nביחידה הראשונה למדת את בדיקת הכיסוי: מכסים את המילים שבין הנושא לבין הפועל, ומתאימים את הפועל למה שנשאר. בצירוף a number of הבדיקה הזאת מטעה. אם מכסים את of shareholders, נשאר A number, שנראה כמו נושא ביחיד. לכן זוכרים את a number of כצירוף אחד, שפירושו ״כמה״, ומתאימים את הפועל למילה שבאה אחריו.",
      "followUp": {
        "question": "ועכשיו הצירוף השני, שמתחיל במילה the. איזו צורה של הפועל מתאימה כאן, בזמן הווה?",
        "prompt": "The number of shareholders who voted against the merger ___ higher than we expected. (be)",
        "accept": [
          "is"
        ],
        "answer": "הפעם התשובה היא is. הצירוף the number of פירושו ״המספר של״, והמשפט מדבר על המספר עצמו, מספר אחד. לכן הנושא ביחיד:\n\nThe number of shareholders who voted against the merger is higher than we expected. ✓"
      }
    },
    {
      "id": "en.quantity-agreement.two-sentences",
      "purpose": "retry",
      "family": "number-of",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה הראשונה: שני צירופים עם המילה number, שנראים כמעט זהים, אבל צורת הפועל שבא אחרי כל אחד מהם שונה.",
      "task": "כתוב שני משפטים באנגלית על המשרד שלך. המשפט הראשון יתחיל במילים שבשורה הראשונה, והשני במילים שבשורה השנייה. בכל משפט בחר בין has לבין have, ואחריו כתוב פועל נוסף, למשל grown או asked.",
      "prompt": "The number of ...\n\nA number of ...",
      "answer": {
        "kind": "open",
        "model": "The number of new clients has grown this year.\n\nA number of new clients have asked about our fees.",
        "rubric": [
          "במשפט הראשון כתבת has, כי הוא מדבר על המספר עצמו, מספר אחד.",
          "במשפט השני כתבת have, כי הצירוף פירושו ״כמה״, והפועל מתאים למילה שבאה אחרי of.",
          "המשמעות של כל משפט מתאימה לצירוף שלו: בראשון מספר שגדל או קטן, ובשני האנשים או הדברים עצמם."
        ]
      },
      "explanation": "בצירוף the number of, ״המספר של״, המשפט מדבר על המספר, ולכן כותבים has:\n\nThe number of new clients has grown this year. ✓\n\nבצירוף a number of, ״כמה״, המשפט מדבר על הלקוחות עצמם, ולכן כותבים have:\n\nA number of new clients have asked about our fees. ✓\n\nהמילה שבאה לפני number קובעת אם הפועל ביחיד או ברבים."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u02-l05",
    "at": "example-practice"
  },
  "target": {
    "id": "en.auxiliaries",
    "version": 1
  },
  "sources": [
    {
      "question": "u01-l03-q4",
      "family": "modal-base"
    }
  ],
  "items": [
    {
      "id": "en.auxiliaries.contractor",
      "purpose": "teach",
      "family": "modal-base",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה הראשונה: איך כותבים את הפועל שבא אחרי מילים כמו shall ו-must. בשיעור הזה ראית מילים שאחריהן בא to, אבל אחרי shall ואחרי must לא כותבים to.",
      "task": "בסעיף הזה יש שתי טעויות בפעלים. כתוב אותו מחדש באנגלית, ותקן רק את הטעויות.",
      "prompt": "The Contractor shall completes the work by May 1, and the Owner must to pay the final invoice within two weeks.",
      "answer": {
        "kind": "open",
        "model": "The Contractor shall complete the work by May 1, and the Owner must pay the final invoice within two weeks.",
        "rubric": [
          "אחרי shall כתבת complete, בלי s, אף שהקבלן הוא נושא ביחיד.",
          "אחרי must כתבת pay, בלי to לפניו.",
          "השארת את shall, כי זה סעיף בחוזה שמטיל חובה.",
          "שאר המילים בסעיף נשארו כמו שהן."
        ]
      },
      "hint": "לכל פועל בדוק איזו מילה באה מיד לפניו. אחרי פועל עזר, כמו shall או must, הפועל בא כמו שהוא מופיע במילון.",
      "explanation": "בסעיף יש שני פעלים שבאים אחרי פועל עזר.\n\nהפועל complete בא אחרי shall, ולכן הוא בצורת הבסיס, בלי s. הקבלן הוא נושא ביחיד, אבל אחרי פועל עזר הנושא לא קובע את צורת הפועל.\n\nהפועל pay בא אחרי must. בעברית אומרים ״חייב לשלם״, אבל באנגלית לא כותבים to בין must לבין הפועל.\n\nזה הסעיף המתוקן:\n\nThe Contractor shall complete the work by May 1, and the Owner must pay the final invoice within two weeks. ✓\n\nהמילה shall נשארת, כי זה סעיף בחוזה שמטיל חובה על הקבלן.",
      "followUp": {
        "question": "ועכשיו משפט בלי פועל עזר. איזו צורה מתאימה כאן, בזמן הווה?",
        "prompt": "The Owner ___ the Contractor's invoices at the end of each month. (pay)",
        "accept": [
          "pays"
        ],
        "answer": "התשובה היא pays. אין לפני הפועל פועל עזר, ולכן הוא מתאים לנושא שלו. בעל הנכס הוא נושא ביחיד, ולכן הפועל מקבל s:\n\nThe Owner pays the Contractor's invoices at the end of each month. ✓"
      }
    },
    {
      "id": "en.auxiliaries.cancel",
      "purpose": "retry",
      "family": "modal-base",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה הראשונה: מה בא אחרי מילים כמו must ו-will.",
      "task": "הקלד את הפועל שבסוגריים בצורה המתאימה. התשובה היא מילה אחת.",
      "prompt": "The buyer can ___ the agreement before the closing date. (cancel)",
      "answer": {
        "kind": "typed",
        "accept": [
          "cancel"
        ]
      },
      "explanation": "התשובה היא cancel. המילה can, ״יכול״, היא פועל עזר, ולכן הפועל שאחריה בא בצורת הבסיס, בלי s ובלי to, אף שהקונה הוא נושא ביחיד:\n\nThe buyer can cancel the agreement before the closing date. ✓\n\nאילו לא היה לפני הפועל פועל עזר, הוא היה מתאים לנושא ומקבל s."
    }
  ]
}
```
