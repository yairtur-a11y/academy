# תרגילים משולבים למיומנויות של יחידה 2

הקובץ מגדיר ארבע תכניות, אחת לכל שיעור תרגול ביחידה 2. הפורמט מתואר ב-`app/scripts/interludes.mjs`. רק גושי `academy-interludes` נקראים. הטקסט מחוצה להם מיועד לכותבים.

- **שיעור 5, to ואחריה פועל (`en.infinitive-ing`):** המקורות הם שאלות 1 ו-3 של השיעור (look forward to, object to). הנקודה היא שיעור 10, שבתרגול שלו חוזר look forward to. תרגיל ההוראה הוא look forward to working, ושאלת ההמשך בו היא want to move, בכיוון ההפוך. הניסיון החוזר הוא committed to keeping, עם השוואה ל-obligation בהסבר.
- **שיעור 6, used to (`en.used-to`):** המקורות הם שאלות 1 ו-3 של השיעור. הנקודה היא שיעור 18, שבתרגול שלו חוזר be used to. תרגיל ההוראה הוא used to file לפני מיזוג, ושאלת ההמשך היא is used to filing אחריו. הניסיון החוזר הוא isn't used to reading.
- **שיעור 7, suggest ו-recommend (`en.suggestions`):** המקורות הם שאלות 1 ו-3 של השיעור. הנקודה היא שיעור 11, שבתרגול שלו חוזר suggest. תרגיל ההוראה הוא שכתוב פתוח של suggested me to. הניסיון החוזר הוא suggested that our client open.
- **שיעור 8, צורת הבסיס (`en.base-form`):** המקורות הם שאלות 1 ו-3 של השיעור. הנקודה היא שיעור 17, שבתרגול שלו חוזר recommend that. תרגיל ההוראה הוא recommends that the tenant keep, ושאלת ההמשך היא משפט שרק מוסר מידע על אותו שוכר. הניסיון החוזר בודק את הפועל הראשון, requires.
- **ההקשר בנקודות:** השיעורים בנקודות עוסקים בנושאים אחרים, ולכן כל פריט פותח בהפניה לשיעור שבו המיומנות נלמדה.

```academy-interludes
{
  "point": {
    "lesson": "u03-l10",
    "at": "example-practice"
  },
  "target": {
    "id": "en.infinitive-ing",
    "version": 1
  },
  "sources": [
    {
      "question": "u02-l05-q1",
      "family": "look-forward"
    },
    {
      "question": "u02-l05-q3",
      "family": "preposition-to"
    }
  ],
  "items": [
    {
      "id": "en.infinitive-ing.work",
      "purpose": "teach",
      "family": "look-forward",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 5: באיזו צורה בא הפועל אחרי המילה to. כזכור, כשלא בטוחים, שמים דבר במקום הפועל ובמקום המילים שבאות אחריו, ובודקים אם המשפט עדיין תקין.",
      "task": "הקלד את הצורה הנכונה של הפועל שבסוגריים. התשובה היא מילה אחת.",
      "prompt": "Thank you for your help on this deal. We look forward to ___ with you again. (work)",
      "answer": {
        "kind": "typed",
        "accept": [
          "working"
        ]
      },
      "hint": "נסה למחוק את הפועל ואת המילים שאחריו, ולשים במקומם דבר, למשל the next deal. האם המשפט עדיין תקין?",
      "explanation": "התשובה היא working. אפשר לשים כאן דבר במקום הפועל:\n\nWe look forward to the next deal. ✓\n\nהמשפט תקין, ולכן ה-to באה כאן לפני דבר, ופועל שבא אחריה מקבל ing:\n\nWe look forward to working with you again. ✓\n\nבעברית ״מצפים לעבוד״ בנוי כמו ״רוצים לעבוד״, ולכן קל לכתוב את הפועל כמו שהוא. אבל מה שקובע הוא הצירוף שבא לפני to, ולא העברית.",
      "followUp": {
        "question": "ועכשיו משפט שבו ה-to באה אחרי פועל אחר. איזו צורה מתאימה כאן?",
        "prompt": "Our client wants to ___ the meeting to Thursday. (move)",
        "accept": [
          "move"
        ],
        "answer": "הפעם התשובה היא move. כששמים דבר במקום הפועל, המשפט לא תקין:\n\nOur client wants to the meeting. ✗\n\nלכן ה-to היא כאן חלק מהפועל, כמו ״להעביר״ בעברית, והפועל בא אחריה כמו שהוא:\n\nOur client wants to move the meeting to Thursday. ✓"
      }
    },
    {
      "id": "en.infinitive-ing.keep",
      "purpose": "retry",
      "family": "preposition-to",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 5: באיזו צורה בא הפועל אחרי המילה to.",
      "task": "הקלד את הצורה הנכונה של הפועל שבסוגריים. התשובה היא מילה אחת.",
      "prompt": "Our firm is committed to ___ clients informed at every stage. (keep)",
      "answer": {
        "kind": "typed",
        "accept": [
          "keeping"
        ]
      },
      "explanation": "התשובה היא keeping. אפשר לשים כאן דבר במקום הפועל:\n\nOur firm is committed to its clients. ✓\n\nלכן ה-to באה לפני דבר, והפועל שאחריה מקבל ing:\n\nOur firm is committed to keeping clients informed at every stage. ✓\n\nהצירוף be committed to, ״מחויב ל-״, נשמע כמו חובה, אבל הוא לא אחת מארבע המילים של הסכמה, זכות וחובה משיעור 5, שאחריהן הפועל בא כמו שהוא: המילה agree, המילה right, המילה obligation והצירוף be entitled to. אחרי obligation, לעומת זאת, הפועל היה בא כמו שהוא:\n\nOur firm has an obligation to keep clients informed. ✓"
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u04-l18",
    "at": "example-practice"
  },
  "target": {
    "id": "en.used-to",
    "version": 1
  },
  "sources": [
    {
      "question": "u02-l06-q1",
      "family": "used-to-meaning"
    },
    {
      "question": "u02-l06-q3",
      "family": "be-used-to-ing"
    }
  ],
  "items": [
    {
      "id": "en.used-to.merger",
      "purpose": "teach",
      "family": "used-to-meaning",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 6: ההבדל בין ״פעם עשיתי״ לבין ״אני רגיל לעשות״. כזכור, בודקים מה בא בין מי שהמשפט מדבר עליו לבין used.",
      "task": "הקלד את הצורה הנכונה של הפועל שבסוגריים. התשובה היא מילה אחת.",
      "prompt": "Before the merger, the two companies used to ___ separate annual reports. (file)",
      "answer": {
        "kind": "typed",
        "accept": [
          "file"
        ]
      },
      "hint": "האם יש צורה של ״להיות״ בין the two companies לבין used?",
      "explanation": "התשובה היא file. לפני המיזוג כל חברה הגישה דו״ח שנתי משלה, והיום כבר לא. בין החברות לבין used אין צורה של ״להיות״, ולכן הפירוש הוא ״פעם״. ה-to היא כאן חלק מהפועל, והפועל בא אחריה כמו שהוא:\n\nBefore the merger, the two companies used to file separate annual reports. ✓",
      "followUp": {
        "question": "ועכשיו אותו נושא, אחרי המיזוג. איזו צורה מתאימה כאן?",
        "prompt": "Today the finance team is used to ___ one joint report. (file)",
        "accept": [
          "filing"
        ],
        "answer": "הפעם התשובה היא filing. לפני used בא is, ולכן הפירוש הוא ״רגיל ל-״. ה-to באה כאן לפני דבר, ולכן הפועל שאחריה מקבל ing:\n\nToday the finance team is used to filing one joint report. ✓"
      }
    },
    {
      "id": "en.used-to.associate",
      "purpose": "retry",
      "family": "be-used-to-ing",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 6: ההבדל בין ״פעם עשיתי״ לבין ״אני רגיל לעשות״.",
      "task": "הקלד את הצורה הנכונה של הפועל שבסוגריים. התשובה היא מילה אחת.",
      "prompt": "Our new associate isn't used to ___ such long contracts yet. (read)",
      "answer": {
        "kind": "typed",
        "accept": [
          "reading"
        ]
      },
      "explanation": "התשובה היא reading. בין עורך הדין החדש לבין used בא isn't, כלומר is ואחריה not. זו צורה של ״להיות״, ולכן הפירוש הוא ״הוא עוד לא רגיל ל-״. אחרי הצירוף הזה אפשר לכתוב דבר, כמו the pressure, ולכן ה-to באה לפני דבר, והפועל שאחריה מקבל ing:\n\nOur new associate isn't used to reading such long contracts yet. ✓"
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u03-l11",
    "at": "example-practice"
  },
  "target": {
    "id": "en.suggestions",
    "version": 1
  },
  "sources": [
    {
      "question": "u02-l07-q1",
      "family": "suggest-that"
    },
    {
      "question": "u02-l07-q3",
      "family": "person-to"
    }
  ],
  "items": [
    {
      "id": "en.suggestions.bank",
      "purpose": "teach",
      "family": "person-to",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 7: מה כותבים אחרי suggest. כזכור, אחרי suggest לא בא אדם ואחריו to, אף שבעברית אומרים ״הציעה לי ל-״.",
      "task": "כתוב את המשפט מחדש באנגלית, בנוסח נכון. אפשר לשמור על suggest, ואפשר לבחור פועל אחר.",
      "prompt": "She suggested me to contact the bank before Friday.",
      "answer": {
        "kind": "open",
        "model": "She suggested that I contact the bank before Friday.\n\nShe advised me to contact the bank before Friday.",
        "rubric": [
          "לא כתבתי אחרי suggest אדם ואחריו to.",
          "אם שמרתי על suggest, כתבתי אחריו את מי שיפנה לבנק ואת הפועל בלי to. אפשר לכתוב לפניהם that, ואפשר גם לוותר עליה.",
          "אם בחרתי פועל אחר, בחרתי פועל שבא עם אדם ואחריו to, כמו advise.",
          "אם כתבתי suggested contacting, הנוסח תקין, אבל הוא כבר לא אומר מי יפנה לבנק."
        ]
      },
      "hint": "שאל את עצמך אם אתה רוצה להשאיר במשפט את מי שיפנה לבנק. אם כן, איזו מילה באה אחרי suggest?",
      "explanation": "אחרי suggest לא בא אדם ואחריו to, אף שבעברית אומרים ״היא הציעה לי לפנות לבנק״. יש שתי דרכים לתקן. אפשר לשמור על suggest, ולכתוב that, ואחריו את מי שיפנה ואת הפועל, בלי to:\n\nShe suggested that I contact the bank before Friday. ✓\n\nואפשר לבחור פועל שכן בא עם אדם ואחריו to:\n\nShe advised me to contact the bank before Friday. ✓\n\nגם הנוסח שבלי האדם תקין, אבל הוא כבר לא אומר מי יפנה לבנק:\n\nShe suggested contacting the bank before Friday. ✓"
    },
    {
      "id": "en.suggestions.account",
      "purpose": "retry",
      "family": "suggest-that",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 7: מה כותבים אחרי suggest.",
      "task": "הקלד את הצורה הנכונה של הפועל שבסוגריים. התשובה היא מילה אחת.",
      "prompt": "The bank suggested that our client ___ a separate account for the deposit. (open)",
      "answer": {
        "kind": "typed",
        "accept": [
          "open"
        ]
      },
      "explanation": "התשובה היא open. במשפט כתוב מי יפתח את החשבון: הלקוח שלנו. לכן אחרי suggest בא that, אחריו כתוב מי יעשה את הפעולה, ואחר כך בא הפועל. הפועל בא כמו שהוא, בלי to, וגם בלי s, אף שמדובר בלקוח אחד, כי המשפט אומר מה צריך לקרות:\n\nThe bank suggested that our client open a separate account for the deposit. ✓"
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u04-l17",
    "at": "example-practice"
  },
  "target": {
    "id": "en.base-form",
    "version": 1
  },
  "sources": [
    {
      "question": "u02-l08-q1",
      "family": "recommend-that"
    },
    {
      "question": "u02-l08-q3",
      "family": "first-verb"
    }
  ],
  "items": [
    {
      "id": "en.base-form.deposit",
      "purpose": "teach",
      "family": "recommend-that",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 8: צורת הפועל שבא אחרי that במשפט של המלצה. כזכור, שואלים אם המשפט ממליץ או דורש שמישהו יעשה משהו, או רק מספר מה קורה.",
      "task": "הקלד את הצורה הנכונה של הפועל שבסוגריים. התשובה היא מילה אחת.",
      "prompt": "Our lawyer recommends that the tenant ___ the deposit in a separate account. (keep)",
      "answer": {
        "kind": "typed",
        "accept": [
          "keep"
        ]
      },
      "hint": "האם המשפט מספר מה השוכר עושה, או מה עורך הדין ממליץ שיעשה?",
      "explanation": "התשובה היא keep. עורך הדין לא מספר מה השוכר עושה. הוא ממליץ מה השוכר צריך לעשות. לכן הפועל שאחרי that בא בצורת הבסיס, בלי s, אף שהשוכר הוא נושא ביחיד:\n\nOur lawyer recommends that the tenant keep the deposit in a separate account. ✓\n\nשים לב שהפועל הראשון, recommends, כן מקבל s, כי מי שממליץ הוא עורך דין אחד.",
      "followUp": {
        "question": "ועכשיו משפט שרק מוסר מידע על אותו שוכר. איזו צורה מתאימה כאן?",
        "prompt": "The bank's records show that the tenant currently ___ the deposit in a separate account. (keep)",
        "accept": [
          "keeps"
        ],
        "answer": "הפעם התשובה היא keeps. רשומות הבנק לא ממליצות דבר. הן מראות מה השוכר עושה בפועל, ולכן הפועל שאחרי that נכתב כרגיל, ומקבל s, כי השוכר הוא נושא ביחיד:\n\nThe bank's records show that the tenant currently keeps the deposit in a separate account. ✓"
      }
    },
    {
      "id": "en.base-form.hours",
      "purpose": "retry",
      "family": "first-verb",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 8: משפט של המלצה או דרישה עם that.",
      "task": "הקלד את הצורה הנכונה של הפועל שבסוגריים, בזמן הווה. התשובה היא מילה אחת.",
      "prompt": "The new office policy ___ that every lawyer record billable hours daily. (require)",
      "answer": {
        "kind": "typed",
        "accept": [
          "requires"
        ]
      },
      "explanation": "התשובה היא requires. במשפט יש שני פעלים. הפועל הראשון הוא הדרישה עצמה. מי שדורשת היא המדיניות, וזו מדיניות אחת, כלומר נושא ביחיד, ולכן הפועל מתאים לנושא שלו כרגיל ומקבל s. רק הפועל record, שבא אחרי that, בא בצורת הבסיס:\n\nThe new office policy requires that every lawyer record billable hours daily. ✓"
    }
  ]
}
```
