# תרגילים משולבים - יחידה 5 (שיעורים 20-23)

הערה לכותבים. ארבע תכניות, אחת לכל נושא של היחידה. כל תכנית נפתחת בשיעור מאוחר, ביחידה 6 או 7, במעבר מהדוגמה לתרגול:

- **תנאי דמיוני בהווה** (en.second-conditional): המקורות הם u05-l20-q3 ו-u05-l20-q4. הנקודה היא שיעור 28, שבתרגול שלו יש שוב משפט if.
- **תנאי שלא התקיים בעבר** (en.third-conditional): המקורות הם u05-l21-q1 ו-u05-l21-q3. הנקודה היא שיעור 32, שבתרגול שלו יש שוב משפט תנאי.
- **משאלות ותקוות** (en.wishes): המקורות הם u05-l22-q2 ו-u05-l22-q3. הנקודה היא שיעור 25, שבתרגול שלו יש שאלה על wish.
- **העדפות** (en.preferences): המקור הוא u05-l23-q1 בלבד, כי זו שאלת הבחירה היחידה בשיעור 23 על it's time ו-would rather. הנקודה היא שיעור 29.

בכל תכנית יש תרגיל הוראה אחד, שבו הלומד כותב ומשווה לתשובת מופת, ותרגיל חוזר אחד, שבו מקלידים צורה אחת ובודקים אוטומטית.

```academy-interludes
{
  "point": {
    "lesson": "u06-l28",
    "at": "example-practice"
  },
  "target": {
    "id": "en.second-conditional",
    "version": 1
  },
  "sources": [
    {
      "question": "u05-l20-q3",
      "family": "would-in-if"
    },
    {
      "question": "u05-l20-q4",
      "family": "result-would"
    }
  ],
  "items": [
    {
      "id": "en.second-conditional.tenant",
      "purpose": "teach",
      "family": "would-in-if",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: משפט ״אילו״ על מצב שאינו המצב עכשיו. בתנאי, החלק שמתחיל ב-if, כותבים את הפועל בעבר. בתוצאה כותבים would, ואחריו את הפועל בצורה הבסיסית.",
      "task": "במשפט השני יש טעות אחת. כתוב אותו מחדש באנגלית, ואחר כך כתוב בעברית, במשפט אחד, מה תיקנת ולמה.",
      "prompt": "The tenant never pays the rent on time. If he would pay on time, we would renew the lease.",
      "hint": "המילה would מופיעה במשפט פעמיים. באיזה חלק של המשפט היא לא צריכה להיות?",
      "answer": {
        "kind": "open",
        "model": "If he paid on time, we would renew the lease.\n\nהשוכר לא משלם בזמן, ואנחנו רק מדמיינים שהוא משלם. לכן בתנאי כתבתי עבר, paid, והמילה would נשארה רק בתוצאה.",
        "rubric": [
          "בחלק שמתחיל ב-if כתוב paid, בעבר, ואין בו would.",
          "התוצאה נשארה כמו שהייתה: we would renew the lease.",
          "בהסבר בעברית כתבת שהמילה would באה רק בתוצאה, ושהעבר בתנאי אומר שזה לא המצב."
        ]
      },
      "explanation": "השוכר אף פעם לא משלם בזמן, ולכן המשפט מתאר מצב דמיוני, שונה ממה שקורה באמת. בעברית אומרים ״אילו היה משלם בזמן״, ולכן קל לכתוב would גם בתנאי. אבל באנגלית would בא רק בתוצאה, ובתנאי כותבים את הפועל בעבר:\n\nIf he would pay on time, we would renew the lease. ✗\n\nIf he paid on time, we would renew the lease. ✓\n\nהעבר paid לא מספר על משהו שקרה. הוא אומר שזה לא המצב האמיתי.",
      "followUp": {
        "question": "ועכשיו המצב משתנה: השוכר הבטיח לשלם החודש בזמן, וייתכן שבאמת ישלם. איזו צורה מתאימה עכשיו בתנאי? הקלד מילה אחת.",
        "prompt": "If he ___ on time this month, we will renew the lease. (pay)",
        "accept": [
          "pays",
          "should pay",
          "has paid"
        ],
        "answer": "התשובה היא pays. עכשיו התנאי באמת יכול לקרות, ובתוצאה כתוב will. לכן בתנאי כותבים את הפועל בהווה, כמו בשיעור 16:\n\nIf he pays on time this month, we will renew the lease. ✓"
      }
    },
    {
      "id": "en.second-conditional.keys",
      "purpose": "retry",
      "family": "result-would",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: משפט ״אילו״ על מצב שאינו המצב עכשיו.",
      "task": "הקלד את הפועל שבסוגריים בצורה שמתאימה לתוצאה. התשובה היא שתי מילים.",
      "prompt": "We still don't have the signed lease. If we had it, we ___ the keys to the new tenant today. (give)",
      "answer": {
        "kind": "typed",
        "accept": [
          "would give",
          "could give",
          "might give"
        ]
      },
      "explanation": "התשובה היא would give. אין לנו עדיין את החוזה החתום, ואנחנו מדמיינים שיש לנו. בתנאי כתוב had, כלומר עבר, ולכן בתוצאה כותבים would ואחריו הפועל בצורה הבסיסית:\n\nIf we had it, we would give the keys to the new tenant today. ✓\n\nגם could give נכון, ופירושו ״היינו יכולים לתת״. גם might give נכון, ופירושו ״אולי היינו נותנים״. הצורה will give לא מתאימה, כי will בא רק כשהתנאי באמת יכול לקרות, ואז כותבים בתנאי הווה. במשפט הזה הפועל שבתנאי כתוב בעבר, had."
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
    "id": "en.third-conditional",
    "version": 1
  },
  "sources": [
    {
      "question": "u05-l21-q1",
      "family": "had-done"
    },
    {
      "question": "u05-l21-q3",
      "family": "would-have-in-if"
    }
  ],
  "items": [
    {
      "id": "en.third-conditional.register",
      "purpose": "teach",
      "family": "had-done",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: משפט ״אילו״ על משהו שלא קרה בעבר. בתנאי כותבים had ואחריו הצורה השלישית של הפועל. בתוצאה כותבים would have, ואחריו שוב הצורה השלישית.",
      "task": "כתוב באנגלית משפט ״אילו״ אחד שמתאר את המצב. השתמש בפעלים check ו-find.",
      "prompt": "המצב: לא בדקנו את רישום המשכונות, the register, לפני החתימה, ולכן לא גילינו את השעבוד.",
      "hint": "שני הדברים לא קרו, וזה היה בעבר. מה כותבים בתנאי, ומה בתוצאה?",
      "answer": {
        "kind": "open",
        "model": "If we had checked the register before signing, we would have found the lien.",
        "rubric": [
          "בתנאי כתוב had ואחריו הצורה השלישית, had checked.",
          "בתוצאה כתוב would have, או could have, ואחריו הצורה השלישית, למשל would have found.",
          "אין would בחלק שמתחיל ב-if."
        ]
      },
      "explanation": "לא בדקנו את הרישום ולא גילינו את השעבוד, ושני הדברים שייכים לעבר. לכן בתנאי כותבים had ואחריו הצורה השלישית של check, כלומר had checked. בתוצאה כותבים would have ואחריו הצורה השלישית של find, כלומר would have found:\n\nIf we had checked the register before signing, we would have found the lien. ✓\n\nבעברית אומרים ״אילו היינו בודקים״, ולכן קל לכתוב would גם בתנאי. אבל would בא רק בתוצאה:\n\nIf we would have checked the register, we would have found the lien. ✗\n\nלכן כותבים:\n\nIf we had checked the register, we would have found the lien. ✓",
      "followUp": {
        "question": "ועכשיו התוצאה מדברת על היום: השעבוד עדיין רשום על הנכס, ולכן הלקוח לא יכול למכור אותו היום. אילו היינו מגלים את השעבוד בזמן, היינו דורשים להסיר אותו לפני החתימה. השלם את התוצאה. הקלד שתי מילים, והראשונה בהן היא would.",
        "prompt": "If we had found the lien, the client ___ able to sell the property today. (be)",
        "accept": [
          "would be"
        ],
        "answer": "התשובה היא would be. התנאי מדבר על העבר, ולכן כתוב בו had found. התוצאה מדברת על היום, today, ולכן כותבים בה would ואחריו הפועל בצורה הבסיסית:\n\nIf we had found the lien, the client would be able to sell the property today. ✓\n\nכשהתנאי והתוצאה מדברים על זמנים שונים, כל חלק מקבל את הצורה לפי הזמן שלו."
      }
    },
    {
      "id": "en.third-conditional.expert",
      "purpose": "retry",
      "family": "would-have-in-if",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: משפט ״אילו״ על משהו שלא קרה בעבר.",
      "task": "הקלד את הפועל שבסוגריים בצורה שמתאימה לתנאי. התשובה היא שתי מילים.",
      "prompt": "The expert didn't send the report in time, so we couldn't file it. If the expert ___ the report in time, we would have filed it. (send)",
      "answer": {
        "kind": "typed",
        "accept": [
          "had sent"
        ]
      },
      "explanation": "התשובה היא had sent. המומחה לא שלח את חוות הדעת בזמן, כלומר זה משהו שלא קרה בעבר. בתוצאה כתוב would have filed, ולכן בתנאי כותבים had ואחריו הצורה השלישית של send, כלומר sent:\n\nIf the expert had sent the report in time, we would have filed it. ✓\n\nהצורה would have sent שגויה כאן, כי would בא רק בתוצאה. גם sent לבדו לא מתאים, כי עבר פשוט אחרי if מתאר משהו שלא קורה עכשיו."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u06-l25",
    "at": "example-practice"
  },
  "target": {
    "id": "en.wishes",
    "version": 1
  },
  "sources": [
    {
      "question": "u05-l22-q2",
      "family": "regret-past"
    },
    {
      "question": "u05-l22-q3",
      "family": "wish-hope"
    }
  ],
  "items": [
    {
      "id": "en.wishes.offer",
      "purpose": "teach",
      "family": "wish-hope",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: מתי כותבים wish, ״הלוואי״, ומתי hope, ״אני מקווה״. כותבים wish כשהמציאות שונה ממה שרוצים, או כשמתחרטים על משהו שכבר קרה. כותבים hope כשהדבר עוד יכול לקרות, או כשהוא כבר קרה ועוד לא יודעים איך הוא הסתיים.",
      "task": "כתוב באנגלית שני משפטים קצרים למייל ללקוח, אחד לכל מצב.\n\n1. איך תכתוב שאתה מקווה שהקונה יקבל את ההצעה?\n2. איך תכתוב שחבל ששלחנו את ההצעה בלי הדו״חות הכספיים?",
      "prompt": "אתמול שלחנו לקונה את ההצעה של הלקוח, והקונה עוד לא ענה. ההצעה נשלחה בלי הדו״חות הכספיים.",
      "hint": "על כל משפט שאל: האם זה עוד יכול לקרות, או שזה כבר קרה וחבל?",
      "answer": {
        "kind": "open",
        "model": "1. I hope the buyer accepts the offer.\n\n2. I wish we had sent the financial statements with it.",
        "rubric": [
          "במשפט הראשון כתוב hope, ואחריו הפועל בזמן האמיתי שלו, accepts או will accept.",
          "במשפט השני כתוב wish, ואחריו had והצורה השלישית, למשל had sent או had included.",
          "במשפט הראשון לא כתוב עבר, כמו accepted. אחרי hope עבר מתאים רק למשהו שכבר היה, והקונה עוד לא ענה."
        ]
      },
      "explanation": "הקונה עוד יכול לקבל את ההצעה, ולכן זו תקווה. אחרי hope כותבים את הפועל בזמן האמיתי שלו:\n\nI hope the buyer accepts the offer. ✓\n\nאת ההצעה כבר שלחנו בלי הדו״חות, וזה כבר קרה. זו חרטה, ולכן אחרי wish כותבים had ואחריו הצורה השלישית:\n\nI wish we had sent the financial statements with it. ✓\n\nאילו כתבת wish במשפט הראשון, הלקוח היה מבין שכבר ברור שהקונה לא יקבל את ההצעה."
    },
    {
      "id": "en.wishes.deadline",
      "purpose": "retry",
      "family": "regret-past",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: משאלה וחרטה עם wish.",
      "task": "הקלד את הפועל שבסוגריים בצורה שמתאימה למשפט. התשובה היא שתי מילים.",
      "prompt": "The client missed the filing deadline last week. I wish she ___ us earlier. (call)",
      "answer": {
        "kind": "typed",
        "accept": [
          "had called"
        ]
      },
      "explanation": "התשובה היא had called. הלקוחה פספסה את המועד בשבוע שעבר, ולא התקשרה אלינו בזמן. זו חרטה על משהו שכבר קרה, ולכן אחרי wish כותבים had ואחריו הצורה השלישית:\n\nI wish she had called us earlier. ✓\n\nעבר פשוט, called, היה מדבר על המצב עכשיו, ולא על מה שקרה בשבוע שעבר."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u06-l29",
    "at": "example-practice"
  },
  "target": {
    "id": "en.preferences",
    "version": 1
  },
  "sources": [
    {
      "question": "u05-l23-q1",
      "family": "after-expression"
    }
  ],
  "items": [
    {
      "id": "en.preferences.bank-reply",
      "purpose": "teach",
      "family": "after-expression",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: הצורה של הפועל אחרי it's time, ״הגיע הזמן״, ואחרי would rather, ״הייתי מעדיף״. שואלים מה בא מיד אחרי הביטוי. כשבא הנושא, כמו we או they, הפועל בעבר פשוט. כשלא בא אף אחד, כותבים אחרי it's time את to ופועל, ואחרי would rather את הפועל בלי to.",
      "task": "בכל אחד משני המשפטים האחרונים יש טעות אחת.\n\n1. איך צריך לכתוב את המשפט שמתחיל במילים It's high time?\n2. איך צריך לכתוב את המשפט שמתחיל במילים I'd rather?\n3. מה בדקת בכל אחד משני המשפטים האלה? ענה בעברית, במשפט אחד.",
      "prompt": "The bank has not replied to our request for two weeks. It's high time they will reply. I'd rather to call them myself.",
      "hint": "בכל משפט שאל: מה בא מיד אחרי הביטוי, מישהו או אף אחד?",
      "answer": {
        "kind": "open",
        "model": "1. It's high time they replied.\n\n2. I'd rather call them myself.\n\n3. בדקתי מה בא מיד אחרי הביטוי: במשפט 1 בא הנושא, they, ולכן הפועל בעבר פשוט, ובמשפט 2 לא בא אף אחד, כי אני גם מי שיתקשר, ולכן הפועל בא בלי to.",
        "rubric": [
          "במשפט הראשון כתוב It's high time they replied, עם הפועל בעבר פשוט, בלי will.",
          "במשפט השני כתוב I'd rather call them myself, עם הפועל בלי to.",
          "בהסבר בעברית כתבת שבדקת מה בא מיד אחרי הביטוי."
        ]
      },
      "explanation": "במשפט עם it's high time בא מיד אחרי הביטוי they, הנושא. לכן הפועל בעבר פשוט, אף שהבנק עוד לא ענה:\n\nIt's high time they will reply. ✗\n\nIt's high time they replied. ✓\n\nבמשפט עם would rather לא בא אף אחד אחרי הביטוי, כי מי שמעדיף הוא גם מי שיתקשר. במקרה כזה כותבים אחרי would rather את הפועל בלי to:\n\nI'd rather to call them myself. ✗\n\nI'd rather call them myself. ✓"
    },
    {
      "id": "en.preferences.witness",
      "purpose": "retry",
      "family": "after-expression",
      "intro": "לפני התרגול של השיעור, נחזור למשהו שלמדת ביחידה 5: הצורה של הפועל אחרי it's time.",
      "task": "הקלד את הפועל שבסוגריים בצורה שמתאימה למשפט. התשובה היא מילה אחת.",
      "prompt": "The hearing is next week, and we haven't met the witness yet. It's time we ___ her. (meet)",
      "answer": {
        "kind": "typed",
        "accept": [
          "met"
        ]
      },
      "explanation": "התשובה היא met. מיד אחרי it's time בא we, הנושא, ולכן הפועל בעבר פשוט, אף שהפגישה עוד לא קרתה:\n\nIt's time we met her. ✓\n\nהפועל בעבר מראה שזה עדיין לא המצב: עוד לא נפגשנו איתה, וצריך שזה יקרה. אילו לא היה אף אחד אחרי הביטוי, היינו כותבים to ופועל:\n\nIt's time to meet her. ✓"
    }
  ]
}
```
