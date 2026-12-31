# תרגילים משולבים למיומנויות של יחידה 6

הקובץ מגדיר חמש תכניות, אחת לכל שיעור תרגול ביחידה 6 (שיעורים 25-29). הפורמט מתואר ב-`app/scripts/interludes.mjs`. רק גושי `academy-interludes` נקראים, והטקסט שמחוצה להם מיועד לכותבים.

- **הנקודות:** כולן ביחידה 7, במעבר מהדוגמה לתרגול. ביחידה 7 הלומד מגיה מיילים, ושם הוא פוגש שוב את כל נושאי יחידה 6. שיעור 31 (make ו-do) מקבל את המילים המחברות, כי יש בו שאלה על Despite. שיעור 32 (צירופים קבועים) מקבל את המילה הקטנה, כי גם בו בוחרים מילה לפי המילה שלידה. שיעור 33 מקבל את משפטי הזיקה. שיעור 34, שבו לומדים לעבור על מייל בשלבים לפני ששולחים, מקבל את הפסיקים ואת הזוגות.
- **המקורות:** שאלת בחירה אחת מכל שיעור, שבודקת את הטעות שהכי צפוי שתחזור: whose (שיעור 25), פסיק בסעיף (שיעור 26), מילה קטנה מיותרת (שיעור 27), On the contrary מול On the other hand (שיעור 28), ומילה קטנה לפני both (שיעור 29). אף אחת מהן לא משמשת מקור בתכנית אחרת.
- **הפריטים:** בכל תכנית תרגיל הוראה עם רמז, אחרי שתי טעויות, וניסיון חוזר בלי רמז, אחרי הצלחה שבאה רק אחרי משוב. בפסיקים אין הקלדה, כי הבדיקה מתעלמת מפסיקים, ולכן שני הפריטים שם פתוחים.

```academy-interludes
{
  "point": {
    "lesson": "u07-l33",
    "at": "example-practice"
  },
  "target": {
    "id": "en.relative-clauses",
    "version": 1
  },
  "sources": [
    {
      "question": "u06-l25-q4",
      "family": "whose"
    }
  ],
  "items": [
    {
      "id": "en.relative-clauses.expert",
      "purpose": "teach",
      "family": "whose",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: איך אומרים באנגלית ״ששלו״ או ״ששלה״. כזכור, המילה whose כוללת גם את ״ש-״ וגם את ״שלו״, ומיד אחריה בא השם של מה ששייך.",
      "task": "הקלד את המילה שחסרה. התשובה היא מילה אחת.",
      "prompt": "We are still waiting for the expert ___ report was due last week.",
      "answer": {
        "kind": "typed",
        "accept": [
          "whose"
        ]
      },
      "hint": "של מי הדו״ח? אם הוא שייך למומחה, איזו מילה אומרת גם ״ש-״ וגם ״שלו״?",
      "explanation": "התשובה היא whose. הדו״ח שייך למומחה: ״המומחה שהדו״ח שלו היה אמור להגיע בשבוע שעבר״. לכן כותבים whose, ומיד אחריה את מה ששייך, report:\n\nWe are still waiting for the expert whose report was due last week. ✓\n\nלא כותבים that ואחריה his, כי whose כבר כוללת את ״שלו״. גם הקיצור who's לא מתאים, כי הוא אומר ״שהוא״, ולא ״ששלו״.",
      "followUp": {
        "question": "ועכשיו משפט דומה, שבו אין שייכות. איזו מילה מתאימה כאן?",
        "prompt": "We are still waiting for the expert ___ prepared the report.",
        "accept": [
          "who",
          "that"
        ],
        "answer": "הפעם התשובה היא who, ובסגנון פחות רשמי גם that. המומחה הוא אדם, והתיאור אומר מה הוא עשה: הוא הכין את הדו״ח. שום דבר לא שייך כאן למומחה, ולכן לא כותבים whose:\n\nWe are still waiting for the expert who prepared the report. ✓"
      }
    },
    {
      "id": "en.relative-clauses.license",
      "purpose": "retry",
      "family": "whose",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: המילה שפותחת תיאור שבא אחרי שם.",
      "task": "הקלד את המילה שחסרה. התשובה היא מילה אחת.",
      "prompt": "We cannot work with a supplier ___ license has expired.",
      "answer": {
        "kind": "typed",
        "accept": [
          "whose"
        ]
      },
      "explanation": "התשובה היא whose. הרישיון שייך לספק: ״ספק שהרישיון שלו פג״. לכן כותבים whose, ומיד אחריה את מה ששייך, license:\n\nWe cannot work with a supplier whose license has expired. ✓\n\nהמילה whose מתאימה גם לחברות ולדברים, ולא רק לאנשים. לא כותבים that ואחריה its, וגם לא את הקיצור who's, שפירושו ״שהוא״."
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
    "id": "en.relative-commas",
    "version": 1
  },
  "sources": [
    {
      "question": "u06-l26-q4",
      "family": "contract-comma"
    }
  ],
  "items": [
    {
      "id": "en.relative-commas.receipts",
      "purpose": "teach",
      "family": "contract-comma",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: איך פסיק אחד בסעיף בחוזה קובע על מה הסעיף חל. כזכור, תיאור בלי פסיק בוחר רק חלק מהדברים, ולכן מגביל את הסעיף. תיאור אחרי פסיק רק מוסיף מידע, והסעיף חל על כל הדברים.",
      "task": "כוונת הצדדים היא שהמעסיק יחזיר לעובד רק את הוצאות הנסיעה שיש עליהן קבלות, ולא כל הוצאה.\n\n1. איך ייראה הסעיף באנגלית, אחרי שתתאים אותו לכוונה?\n2. מה שינית בסעיף, ולמה? ענה בעברית, במשפט אחד.",
      "prompt": "The Employer shall reimburse the Employee for travel expenses, which are supported by receipts.",
      "answer": {
        "kind": "open",
        "model": "1. The Employer shall reimburse the Employee for travel expenses that are supported by receipts.\n\n2. מחקתי את הפסיק, כי התיאור צריך לבחור רק את ההוצאות שיש עליהן קבלות, וכך להגביל את הסעיף.",
        "rubric": [
          "אין פסיק לפני התיאור.",
          "התיאור מתחיל ב-that, או ב-which בלי פסיק.",
          "לא שיניתי שום דבר אחר בסעיף.",
          "ההסבר אומר שבלי פסיק התיאור בוחר רק חלק מההוצאות, ולכן מגביל את הסעיף."
        ]
      },
      "hint": "מחק בדמיון את התיאור. האם הסעיף עדיין חל בדיוק על אותן הוצאות שהתכוונו אליהן?",
      "explanation": "בסעיף שבשאלה יש פסיק לפני which, ולכן התיאור רק מוסיף מידע: כל הוצאות הנסיעה מגובות בקבלות. לפי הנוסח הזה המעסיק יחזיר את כל ההוצאות. כדי שהסעיף יחול רק על ההוצאות שיש עליהן קבלות, התיאור צריך לבחור אותן, ותיאור שבוחר בא בלי פסיק:\n\nThe Employer shall reimburse the Employee for travel expenses that are supported by receipts. ✓\n\nאחרי שמוחקים את הפסיק, אפשר להשאיר which או לכתוב that. בניסוח משפטי מעדיפים לרוב את that."
    },
    {
      "id": "en.relative-commas.deposits",
      "purpose": "retry",
      "family": "contract-comma",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: מה פסיק אחד משנה בסעיף בחוזה.",
      "task": "כוונת הצדדים היא שהמוכר יחזיר רק את הפיקדונות ששולמו בהעברה בנקאית. קרא את הסעיף, וענה:\n\n1. האם הסעיף מתאים לכוונה, ולמה? ענה בעברית.\n2. אם הסעיף לא מתאים לכוונה, מה הנוסח הנכון באנגלית?",
      "prompt": "The Seller shall refund the deposits, which were paid by bank transfer.",
      "answer": {
        "kind": "open",
        "model": "1. הסעיף לא מתאים לכוונה. בגלל הפסיק, התיאור רק מוסיף מידע, ולכן המוכר יחזיר את כל הפיקדונות.\n\n2. כדי שהסעיף יחול רק על הפיקדונות ששולמו בהעברה בנקאית, מוחקים את הפסיק:\n\nThe Seller shall refund the deposits that were paid by bank transfer.",
        "rubric": [
          "כתבתי שהסעיף לא מתאים לכוונה.",
          "הסברתי שעם הפסיק הסעיף חל על כל הפיקדונות.",
          "בנוסח המתוקן אין פסיק לפני התיאור.",
          "התיאור בנוסח המתוקן מתחיל ב-that, או ב-which בלי פסיק."
        ]
      },
      "explanation": "הפסיק לפני which אומר שהתיאור רק מוסיף מידע, כאילו כל הפיקדונות שולמו בהעברה בנקאית. לכן לפי הנוסח הזה המוכר יחזיר את כולם. אבל הכוונה היא להחזיר רק חלק מהם, ולכן התיאור צריך לבחור רק את הפיקדונות ששולמו בהעברה בנקאית, ולבוא בלי פסיק:\n\nThe Seller shall refund the deposits that were paid by bank transfer. ✓\n\nכך הסעיף לא חל על פיקדון ששולם בדרך אחרת, למשל בצ׳ק."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u07-l32",
    "at": "example-practice"
  },
  "target": {
    "id": "en.dependent-prepositions",
    "version": 1
  },
  "sources": [
    {
      "question": "u06-l27-q3",
      "family": "extra-preposition"
    }
  ],
  "items": [
    {
      "id": "en.dependent-prepositions.partners",
      "purpose": "teach",
      "family": "extra-preposition",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: יש פעלים שבאים באנגלית ישר לפני הדבר, בלי מילה קטנה, אף שבעברית יש אחריהם מילה כזו.",
      "task": "בכל אחד משני החלקים של המשפט יש מילה קטנה מיותרת. כתוב את המשפט מחדש, בלי המילים המיותרות.",
      "prompt": "The partners discussed about the offer and then contacted to the bank.",
      "answer": {
        "kind": "open",
        "model": "The partners discussed the offer and then contacted the bank.",
        "rubric": [
          "מחקתי את about שאחרי discussed.",
          "מחקתי את to שאחרי contacted.",
          "לא שיניתי מילים אחרות במשפט."
        ]
      },
      "hint": "בעברית ״דנים ב-״ ו״פונים אל״. האם גם באנגלית באה מילה קטנה אחרי הפעלים discuss ו-contact?",
      "explanation": "השותפים דנו בהצעה, ואחר כך פנו לבנק. בעברית יש אחרי שני הפעלים מילה קטנה, ״ב-״ ו״אל״. באנגלית שני הפעלים באים ישר לפני הדבר:\n\nThe partners discussed the offer and then contacted the bank. ✓\n\nהמילה הקטנה נקבעת לפי הפועל באנגלית, ולא לפי העברית. יש פעלים שחייבים מילה קטנה, ויש פעלים שבאים בלעדיה.",
      "followUp": {
        "question": "ועכשיו פועל שכן צריך מילה קטנה. איזו מילה קטנה חסרה כאן?",
        "prompt": "Your fee will depend ___ the length of the trial.",
        "accept": [
          "on"
        ],
        "answer": "התשובה היא on. שכר הטרחה יהיה תלוי באורך המשפט. הפועל depend חייב מילה קטנה, והיא on, אף שבעברית אומרים ״תלוי ב-״:\n\nYour fee will depend on the length of the trial. ✓"
      }
    },
    {
      "id": "en.dependent-prepositions.hearing",
      "purpose": "retry",
      "family": "extra-preposition",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: המילים הקטנות שבאות אחרי פעלים, והפעלים שבאים בלעדיהן.",
      "task": "כוונת הכותב היא לומר שנשיב ללקוח אחרי הדיון. בדוק את המשפט. אם יש בו מילה מיותרת, כתוב אותו מחדש בלעדיה, והסבר בעברית למה היא מיותרת. אם הוא תקין, כתוב שהוא תקין.",
      "prompt": "We will answer to the client after we attend the hearing.",
      "answer": {
        "kind": "open",
        "model": "We will answer the client after we attend the hearing.\n\nהמילה to מיותרת, כי הפועל answer בא ישר לפני הדבר, אף שבעברית ״עונים ל-״.",
        "rubric": [
          "מחקתי את to שאחרי answer.",
          "השארתי את החלק attend the hearing כמו שהוא, בלי מילה קטנה.",
          "לא שיניתי מילים אחרות במשפט.",
          "ההסבר אומר שהפועל answer בא בלי מילה קטנה, אף שבעברית יש."
        ]
      },
      "explanation": "נענה ללקוח אחרי שנשתתף בדיון. בעברית ״עונים ל-״ ו״משתתפים ב-״, אבל באנגלית שני הפעלים, answer ו-attend, באים ישר לפני הדבר. לכן המילה to מיותרת, והחלק השני כתוב נכון:\n\nWe will answer the client after we attend the hearing. ✓"
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u07-l31",
    "at": "example-practice"
  },
  "target": {
    "id": "en.linking-words",
    "version": 1
  },
  "sources": [
    {
      "question": "u06-l28-q1",
      "family": "contrary"
    }
  ],
  "items": [
    {
      "id": "en.linking-words.office",
      "purpose": "teach",
      "family": "contrary",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: המילה שמחברת בין שני רעיונות אומרת לקורא מה היחס ביניהם. כזכור, ״להפך״ בא אחרי רעיון שנדחה, או עונה ״לא״ לשאלה או לטענה של אדם אחר. הצירוף ״מצד שני״ מוסיף צד אחר, בלי לדחות שום רעיון.",
      "task": "תרגם את שני המשפטים לאנגלית. שים לב במיוחד לצירוף ״לעומת זאת״.",
      "prompt": "״המשרד החדש גדול. לעומת זאת, הוא רחוק מתחנת הרכבת״.",
      "answer": {
        "kind": "open",
        "model": "The new office is big. On the other hand, it is far from the train station.",
        "rubric": [
          "כתבתי On the other hand, However או but, שמוסיפים צד אחר של אותו משרד. לא כתבתי On the contrary, וגם לא In contrast או In addition.",
          "כתבתי שני משפטים עם נקודה ביניהם, או משפט אחד עם פסיק ו-but.",
          "אחרי הצירוף בא פסיק, ואחריו משפט שלם."
        ]
      },
      "hint": "האם המשפט הראשון, על גודל המשרד, דוחה רעיון כלשהו? אם לא, הצירוף ״להפך״ לא מתאים כאן.",
      "explanation": "המשרד גדול, וזה יתרון. הוא רחוק מהרכבת, וזה חיסרון. שני הדברים נכונים, ואין כאן רעיון שנדחה. לכן ״לעומת זאת״ מוסיף צד אחר, ובאנגלית כותבים On the other hand או However:\n\nThe new office is big. On the contrary, it is far from the train station. ✗\n\nThe new office is big. On the other hand, it is far from the train station. ✓\n\nהצירוף On the contrary פירושו ״להפך״, והוא בא אחרי משפט שדוחה רעיון, למשל עם not, או כתשובה ״לא״ לשאלה או לטענה של אדם אחר. אפשר גם לחבר את שני החלקים למשפט אחד, עם פסיק ו-but:\n\nThe new office is big, but it is far from the train station. ✓\n\nבמילון תמצא ל״לעומת זאת״ גם את התרגום In contrast. אבל הצירוף הזה משווה בין שני דברים שונים, למשל בין המשרד הישן למשרד החדש:\n\nThe old office was small. In contrast, the new office is big. ✓\n\nכאן שני המשפטים מדברים על אותו משרד, ולכן כותבים On the other hand או However. גם In addition לא מתאים כאן, כי הוא מוסיף עוד משהו באותו כיוון, ולא צד אחר."
    },
    {
      "id": "en.linking-words.rules",
      "purpose": "retry",
      "family": "contrary",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: המילה שמחברת בין שני רעיונות.",
      "task": "השלם את המשפט באחד משני הצירופים, On the contrary או On the other hand. הקלד את הצירוף כולו, בלי הפסיק.",
      "prompt": "The new rules did not slow us down. ___, they made the whole process faster.",
      "answer": {
        "kind": "typed",
        "accept": [
          "on the contrary"
        ]
      },
      "explanation": "התשובה היא On the contrary. המשפט הראשון דוחה רעיון: ״הכללים החדשים האטו אותנו״. אחרי הצירוף בא ההפך שלו, שהכללים דווקא האיצו את התהליך:\n\nThe new rules did not slow us down. On the contrary, they made the whole process faster. ✓\n\nהצירוף On the other hand היה מתאים אילו המשפט השני הוסיף צד אחר, בלי לדחות רעיון שנאמר לפניו."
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
    "id": "en.parallel-structure",
    "version": 1
  },
  "sources": [
    {
      "question": "u06-l29-q4",
      "family": "both-preposition"
    }
  ],
  "items": [
    {
      "id": "en.parallel-structure.letter",
      "purpose": "teach",
      "family": "both-preposition",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: בזוג כמו both ו-and, שני החצאים נפתחים באותה צורה. כזכור, מילה קטנה שבאה לפני both חלה על שני החצאים.",
      "task": "במשפט יש מילה אחת מיותרת. כתוב אותו מחדש בלעדיה.",
      "prompt": "The warning letter was addressed to both the bank and to the auditors.",
      "answer": {
        "kind": "open",
        "model": "The warning letter was addressed to both the bank and the auditors.",
        "rubric": [
          "מחקתי את to שאחרי and.",
          "השארתי את to לפני both, והיא חלה על שני החצאים.",
          "אחרי both ואחרי and בא דבר."
        ]
      },
      "hint": "המילה to כבר כתובה לפני both. על אילו חצאים היא חלה?",
      "explanation": "מכתב האזהרה נשלח לבנק וגם לרואי החשבון. המילה to כתובה לפני both, ולכן היא חלה על שני החצאים. אחרי both בא דבר, the bank, ולכן גם אחרי and צריך לבוא דבר, בלי to:\n\nThe warning letter was addressed to both the bank and the auditors. ✓\n\nגם הדרך השנייה נכונה, עם to אחרי both ואחרי and:\n\nThe warning letter was addressed both to the bank and to the auditors. ✓\n\nהטעות היא לערבב בין שתי הדרכים."
    },
    {
      "id": "en.parallel-structure.fee",
      "purpose": "retry",
      "family": "both-preposition",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת ביחידה 6: זוגות של מילים שמחברים שני חלקים במשפט.",
      "task": "בדוק אם שני החצאים של הזוג נפתחים באותה צורה. אם לא, כתוב את המשפט מחדש, והסבר בעברית מה תיקנת. אם כן, כתוב שהוא תקין.",
      "prompt": "The fee is payable both by the buyer and the seller.",
      "answer": {
        "kind": "open",
        "model": "שני החצאים לא נפתחים באותה צורה. אחרי both באה המילה הקטנה by, ואחרי and בא דבר, the seller. אפשר לתקן בשתי דרכים:\n\nThe fee is payable by both the buyer and the seller.\n\nThe fee is payable both by the buyer and by the seller.",
        "rubric": [
          "זיהיתי שאחרי both באה מילה קטנה, ואחרי and בא דבר.",
          "בנוסח המתוקן by כתובה פעם אחת לפני both, או פעמיים, אחרי both ואחרי and.",
          "לא כתבתי by גם לפני both וגם אחרי and."
        ]
      },
      "explanation": "במשפט שבשאלה החצי הראשון נפתח במילה הקטנה by, והחצי השני נפתח בדבר, the seller. כדי ששני החצאים ייפתחו באותה צורה, כותבים את by פעם אחת לפני both, או כותבים אותה בשני החצאים:\n\nThe fee is payable by both the buyer and the seller. ✓\n\nThe fee is payable both by the buyer and by the seller. ✓"
    }
  ]
}
```
