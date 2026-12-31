# תרגילים משולבים ליחידה 4

הקובץ מגדיר ארבע תכניות, אחת לכל שיעור תרגול ביחידה 4 (שיעורים 15-18). הפורמט מתואר ב-`app/scripts/interludes.mjs`. רק גושי `academy-interludes` נקראים. הטקסט שמחוצה להם מיועד לכותבים.

- **שאלות בתוך משפט (שיעור 15):** הנקודה היא שיעור 20, כי בתרגול שלו יש שוב שאלה בתוך בקשה. המקור הוא שאלה 1 של שיעור 15.
- **הווה אחרי if ומילים של זמן (שיעור 16):** הנקודה היא שיעור 21, שמשווה בין שלושה סוגים של משפט ״אם״, ואחד מהם הוא משפט ״אם״ על משהו שבאמת יכול לקרות, הנושא של שיעור 16. המקור הוא שאלה 4 של שיעור 16.
- **if שפירושה ״האם״ (שיעור 17):** הנקודה היא שיעור 23, שבו if באה אחרי was wondering ופירושה ״האם״. המקור הוא שאלה 2 של שיעור 17.
- **ה״נכון?״ שבסוף משפט (שיעור 18):** ה״נכון?״ לא חוזר באף שיעור ביחידות 5-7, ולכן אין שיעור שבאמת צריך אותו. הנקודה היא שיעור 22, השיעור על משאלות ותקוות, כדי לפזר את החזרות בין השיעורים, ולא לשים שתי תכניות בשיעור 23. התכנית נשמרת כי ה״נכון?״ הוא מיומנות מרכזית שקל לשכוח. המקור הוא שאלה 7 של שיעור 18.
- **הפריטים:** בכל תכנית תרגיל הוראה עם רמז אחרי שתי טעויות, וניסיון חוזר בלי רמז אחרי הצלחה שבאה רק אחרי משוב.

```academy-interludes
{
  "point": {
    "lesson": "u05-l20",
    "at": "example-practice"
  },
  "target": {
    "id": "en.indirect-questions",
    "version": 1
  },
  "sources": [
    {
      "question": "u04-l15-q1",
      "family": "embedded-do"
    }
  ],
  "items": [
    {
      "id": "en.indirect-questions.office",
      "purpose": "teach",
      "family": "embedded-do",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 15: שאלה שנכנסת לתוך בקשה. בתרגול של השיעור הזה תפגוש גם בקשה כזאת. כזכור, אחרי פתיחה כמו Could you tell me השאלה בנויה כמו משפט רגיל, ולא מוסיפים לה do, וגם לא does או did.",
      "task": "בבקשה הבאה יש טעות אחת. כתוב את הבקשה המתוקנת באנגלית, ואז השווה לתשובה ולרשימת הבדיקה.",
      "prompt": "Could you tell me when does the office close on Fridays?",
      "hint": "כסה את הפתיחה Could you tell me, והתעלם מ-when. האם מה שנשאר נשמע כמו משפט רגיל?",
      "answer": {
        "kind": "open",
        "model": "Could you tell me when the office closes on Fridays?",
        "rubric": [
          "המילה does נמחקה מהשאלה שבתוך הבקשה.",
          "המילים the office באות לפני הפועל.",
          "ה-s שהייתה ב-does עברה אל הפועל עצמו: closes.",
          "הבקשה מסתיימת בסימן שאלה, כי הפתיחה Could you tell me היא שאלה."
        ]
      },
      "explanation": "השאלה ״מתי המשרד נסגר?״ נמצאת בתוך הבקשה, אחרי Could you tell me. כשמכסים את הפתיחה ואת when, נשאר חלק שנשמע כמו שאלה:\n\ndoes the office close ✗\n\nבתוך משפט השאלה בנויה כמו משפט רגיל. לכן does נמחק, וה-s שלו עוברת אל הפועל:\n\nCould you tell me when the office closes on Fridays? ✓\n\nהמשרד הוא דבר אחד, ולכן כותבים closes, עם s, כמו במשפט רגיל בהווה.",
      "followUp": {
        "question": "ועכשיו בקשה אחרת, על משהו שכבר קרה. זו השאלה הישירה:\n\nWhen did the courier deliver the documents?\n\nהשלם את הבקשה בשלוש מילים:",
        "prompt": "Could you tell me when ___ the documents? (the courier / deliver)",
        "accept": [
          "the courier delivered"
        ],
        "answer": "התשובה היא the courier delivered. בתוך הבקשה did נעלם, והעבר עובר אל הפועל עצמו:\n\nCould you tell me when the courier delivered the documents? ✓"
      }
    },
    {
      "id": "en.indirect-questions.expert",
      "purpose": "retry",
      "family": "embedded-do",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 15: שאלה שנכנסת לתוך בקשה. בתרגול של השיעור הזה תפגוש גם בקשה כזאת.",
      "task": "השלם את הבקשה לפי השאלה הישירה, בשלוש מילים. המילים שבסוגריים הן המילים שמהן בונים את ההשלמה.",
      "prompt": "How long did the meeting last? → Do you know how long ___? (the meeting / last)",
      "answer": {
        "kind": "typed",
        "accept": [
          "the meeting lasted"
        ]
      },
      "explanation": "התשובה היא the meeting lasted. השאלה נמצאת בתוך בקשה, אחרי Do you know, ולכן היא בנויה כמו משפט רגיל: קודם the meeting, ואחריו הפועל. המילה did נעלמת, והעבר עובר אל הפועל עצמו:\n\nDo you know how long the meeting lasted? ✓\n\nהמילה Do שבתחילת הבקשה שייכת לפתיחה Do you know, ולא לשאלה שבתוכה."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u05-l21",
    "at": "example-practice"
  },
  "target": {
    "id": "en.future-time-clauses",
    "version": 1
  },
  "sources": [
    {
      "question": "u04-l16-q4",
      "family": "time-clause"
    }
  ],
  "items": [
    {
      "id": "en.future-time-clauses.balance",
      "purpose": "teach",
      "family": "time-clause",
      "intro": "לפני התרגול של השיעור, נחזור למשפט ״אם״ על משהו שבאמת יכול לקרות, ולמילים של זמן משיעור 16. כשמדברים על משהו שבאמת יכול לקרות בעתיד, כותבים את הפועל בהווה אחרי if, וגם אחרי מילים שאומרות מתי, כמו as soon as. את will כותבים רק בחלק שאומר מה נעשה.",
      "task": "תרגם את המשפט לאנגלית בעזרת המילים שבסוגריים, ואז השווה לתשובה ולרשימת הבדיקה.",
      "prompt": "״נעביר את היתרה ברגע שהקבלן יסיים את העבודות״.\n\n(transfer the balance / as soon as / the contractor / finish the work)",
      "hint": "שאל איזה חלק במשפט אומר מה נעשה, ואיזה חלק אומר מתי. המילה will באה רק באחד מהם.",
      "answer": {
        "kind": "open",
        "model": "We will transfer the balance as soon as the contractor finishes the work.",
        "rubric": [
          "בחלק שאומר מה נעשה, We will transfer the balance, כתובה המילה will.",
          "אחרי as soon as הפועל בהווה, finishes, ולא will finish.",
          "הפועל finishes מקבל es, כי הקבלן הוא אדם אחד."
        ]
      },
      "explanation": "במשפט יש שני חלקים. החלק We will transfer the balance אומר מה נעשה, ובו כותבים will. החלק שמתחיל ב-as soon as אומר מתי נעשה את זה. הקבלן יסיים רק בעתיד, ובכל זאת אחרי as soon as כותבים את הפועל בהווה:\n\nWe will transfer the balance as soon as the contractor finishes the work. ✓\n\nאפשר גם has finished, כדי להדגיש שהעבודות יהיו גמורות לפני ההעברה. מה שלא כותבים אחרי as soon as הוא will finish."
    },
    {
      "id": "en.future-time-clauses.keys",
      "purpose": "retry",
      "family": "time-clause",
      "intro": "לפני התרגול של השיעור, נחזור למשפט ״אם״ על משהו שבאמת יכול לקרות, ולמילים של זמן משיעור 16. המשפט כאן הוא סעיף בחוזה, על משהו שבאמת יקרה בעתיד.",
      "task": "הקלד את הצורה של הפועל שבסוגריים: מילה אחת, או שתיים כשצריך.",
      "prompt": "The Seller will deliver the keys once the Buyer ___ the full price. (pay)",
      "answer": {
        "kind": "typed",
        "accept": [
          "pays",
          "has paid"
        ]
      },
      "explanation": "התשובה היא pays. הקונה ישלם רק בעתיד, אבל once, ״לאחר ש-״, אומרת מתי המוכר ימסור את המפתחות, ואחריה כותבים את הפועל בהווה:\n\nThe Seller will deliver the keys once the Buyer pays the full price. ✓\n\nהקונה הוא צד אחד, ולכן pays, עם s. גם has paid נכון, והוא מדגיש שהתשלום יהיה גמור לפני המסירה. את will כותבים רק בחלק שאומר מה יקרה: The Seller will deliver."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u05-l23",
    "at": "example-practice"
  },
  "target": {
    "id": "en.if-when",
    "version": 1
  },
  "sources": [
    {
      "question": "u04-l17-q2",
      "family": "if-whether"
    }
  ],
  "items": [
    {
      "id": "en.if-when.landlord",
      "purpose": "teach",
      "family": "if-whether",
      "intro": "בשיעור הזה ראית את if אחרי was wondering, ושם היא פותחת שאלה בתוך משפט, ולא תנאי. במקרה כזה הפועל שאחריה בא בעבר, אף שלא מדברים על העבר. צורת העבר רק מרככת את הבקשה. לפני התרגול, נחזור למה שלמדת בשיעור 17: כש-if פירושה ״האם״ והשאלה עוסקת בעתיד, כותבים אחריה will.",
      "task": "תרגם את המשפט לאנגלית, עם if, ואז השווה לתשובה ולרשימת הבדיקה.",
      "prompt": "״אנחנו עוד לא יודעים האם המשכיר יאריך את החוזה״.\n\n(not know yet / if / the landlord / extend the lease)",
      "hint": "שים ״האם״ במקום if, ובדוק אם יוצא משפט הגיוני. אם כן, זו שאלה בתוך משפט, ולא תנאי.",
      "answer": {
        "kind": "open",
        "model": "We don't know yet if the landlord will extend the lease.",
        "rubric": [
          "אחרי if כתוב will extend, כי if פירושה כאן ״האם״, וההארכה תהיה בעתיד.",
          "המילים the landlord באות לפני will, בסדר של משפט רגיל.",
          "אין do או does אחרי if."
        ]
      },
      "explanation": "״אנחנו עוד לא יודעים האם המשכיר יאריך״ הוא משפט הגיוני, ולכן if פירושה כאן ״האם״. היא פותחת שאלה שנמצאת בתוך משפט, ולא תנאי. בשאלה על העתיד כותבים will, בסדר של משפט רגיל:\n\nWe don't know yet if the landlord will extend the lease. ✓\n\nאפשר לכתוב גם whether במקום if. במייל זו הבחירה הבטוחה, כי אחרי פועל כמו know המילה whether אומרת רק ״האם״, ולכן אין ספק בפירוש."
    },
    {
      "id": "en.if-when.board",
      "purpose": "retry",
      "family": "if-whether",
      "intro": "בשיעור הזה ראית את if אחרי was wondering, ושם היא פותחת שאלה בתוך משפט, ולא תנאי. לפני התרגול, נחזור למה שלמדת בשיעור 17 על if שפירושה ״האם״.",
      "task": "הדירקטוריון יחליט בישיבה של השבוע הבא, ואיש לא יודע מה יחליט. הקלד את הצורה של הפועל שבסוגריים: מילה אחת, או שתיים כשצריך.",
      "prompt": "I'm not sure if the board ___ the budget at next week's meeting. (approve)",
      "answer": {
        "kind": "typed",
        "accept": [
          "will approve",
          "is approving"
        ]
      },
      "explanation": "התשובה היא will approve. ״אני לא בטוח האם הדירקטוריון יאשר את התקציב״ הוא משפט הגיוני, ולכן if פירושה כאן ״האם״. זו שאלה בתוך משפט, ולא תנאי, ובשאלה על העתיד כותבים will:\n\nI'm not sure if the board will approve the budget at next week's meeting. ✓\n\nגם is approving מתקבל, כי כך מדברים לפעמים על משהו שמתוכנן לעתיד. אבל כאן איש לא יודע מה הדירקטוריון יחליט, ולכן will approve טבעי יותר. הצורה approves מתאימה כש-if פותחת תנאי, למשל כשאומרים מה נעשה אם הדירקטוריון יאשר את התקציב."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u05-l22",
    "at": "example-practice"
  },
  "target": {
    "id": "en.tag-questions",
    "version": 1
  },
  "sources": [
    {
      "question": "u04-l18-q7",
      "family": "tag-no-aux"
    }
  ],
  "items": [
    {
      "id": "en.tag-questions.partners",
      "purpose": "teach",
      "family": "tag-no-aux",
      "intro": "לפני התרגול של השיעור, נחזור רגע ל״נכון?״ שבסוף משפט, משיעור 18. כזכור, בונים אותו מהמשפט שלפניו: מוצאים את המילה הקטנה שלפני הפועל, כמו is או have, ואם אין כזאת, משתמשים ב-do, ב-does או ב-did. אחרי משפט חיובי מוסיפים לה שלילה, ואחרי משפט שלילי כותבים אותה בלי שלילה. בסוף מוסיפים את מי שמדובר בו, במילה כמו they או it.",
      "task": "הקלד את ה״נכון?״ המתאים, בשתי מילים.",
      "prompt": "The partners met the client yesterday, ___?",
      "hint": "האם יש מילה קטנה לפני met? אם אין, איזו צורה של do מתאימה לפועל בעבר?",
      "answer": {
        "kind": "typed",
        "accept": [
          "didn't they",
          "didnt they",
          "didn’t they"
        ]
      },
      "explanation": "התשובה היא didn't they. לפני met אין מילה קטנה, והפועל בעבר, ולכן משתמשים ב-did. המשפט חיובי, ולכן מוסיפים שלילה: didn't. השותפים הם כמה אנשים, ולכן כותבים they:\n\nThe partners met the client yesterday, didn't they? ✓\n\nקל לכתוב isn't it אחרי כל משפט, אבל הצירוף הזה מתאים רק אחרי משפט חיובי שיש בו is, ושמי שמדובר בו הוא it.",
      "followUp": {
        "question": "ועכשיו משפט על גוף, ולא על אנשים. הקלד את ה״נכון?״:",
        "prompt": "The bank sent the letter last week, ___?",
        "accept": [
          "didn't it",
          "didnt it",
          "didn’t it"
        ],
        "answer": "התשובה היא didn't it. גם כאן אין מילה קטנה לפני sent, והפועל בעבר, ולכן didn't. הבנק הוא גוף, ולא אדם, ולכן it:\n\nThe bank sent the letter last week, didn't it? ✓"
      }
    },
    {
      "id": "en.tag-questions.firm",
      "purpose": "retry",
      "family": "tag-no-aux",
      "intro": "לפני התרגול של השיעור, נחזור רגע ל״נכון?״ שבסוף משפט, משיעור 18.",
      "task": "הקלד את ה״נכון?״ המתאים, בשתי מילים.",
      "prompt": "The firm handles cases like this one, ___?",
      "answer": {
        "kind": "typed",
        "accept": [
          "doesn't it",
          "doesnt it",
          "doesn’t it"
        ]
      },
      "explanation": "התשובה היא doesn't it. לפני handles אין מילה קטנה. הפועל בהווה ומקבל s, ולכן משתמשים ב-does. המשפט חיובי, ולכן מוסיפים שלילה: doesn't. המשרד הוא גוף, ולא אדם, ולכן כותבים it:\n\nThe firm handles cases like this one, doesn't it? ✓"
    }
  ]
}
```
