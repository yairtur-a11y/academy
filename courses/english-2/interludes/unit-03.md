# תרגילים משולבים למיומנויות של יחידה 3

הקובץ מגדיר ארבע תכניות, אחת לכל שיעור תרגול ביחידה 3. הפורמט מתואר ב-`app/scripts/interludes.mjs`. רק גושי `academy-interludes` נקראים. הטקסט שמחוצה להם מיועד לכותבים.

- **פעיל וסביל (`en.passive`):** המקורות הם שאלות 1 ו-5 בשיעור 10, אחת על be שחסר ואחת על הצורה השלישית. הנקודה היא שיעור 18, שבו מבקשים אישור על מסמך שנחתם (has been signed).
- **עבר מושלם (`en.past-perfect`):** המקורות הם שאלות 2 ו-4 בשיעור 11. הנקודה היא שיעור 15, שבו had חוזר כשמספרים מה מישהו שאל.
- **עתיד מושלם (`en.future-perfect`):** המקורות הם שאלות 2 ו-5 בשיעור 12, אחת על been ואחת על will מול will have. הנקודה היא שיעור 16, שבו כותבים משפטי זמן על העתיד, כמו by the time ואחריו הווה.
- **דיווח והתרשמות (`en.reporting`):** המקורות הם שאלות 1 ו-5 בשיעור 13. הנקודה היא שיעור 21, שבו have והצורה השלישית מסמנים שוב משהו שכבר קרה (would have).
- **הפריטים:** בכל תכנית תרגיל הוראה פתוח עם רמז, אחרי שתי טעויות, וניסיון חוזר בהקלדה, בלי רמז. כל המשפטים חדשים, ולא מופיעים בשיעורים או במבדק.

```academy-interludes
{
  "point": {
    "lesson": "u04-l18",
    "at": "example-practice"
  },
  "target": {
    "id": "en.passive",
    "version": 1
  },
  "sources": [
    {
      "question": "u03-l10-q1",
      "family": "missing-be"
    },
    {
      "question": "u03-l10-q5",
      "family": "third-form"
    }
  ],
  "items": [
    {
      "id": "en.passive.guarantee",
      "purpose": "teach",
      "family": "missing-be",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 10: משפט שבו מישהו אחר עושה את הפעולה לנושא. גם כשמבקשים אישור כותבים הרבה משפטים כאלה, למשל כששואלים אם מסמך כבר נחתם. כזכור, שואלים אם הנושא עושה את הפעולה בעצמו. אם לא, כותבים צורה של be, ואחריה את הצורה השלישית של הפועל.",
      "task": "תקן את המשפט כך שהנושא שלו יישאר הערבות, וכתוב בעברית במשפט אחד למה היה צריך לתקן אותו.",
      "prompt": "The new guarantee will sign by the bank's lawyers on Thursday.",
      "hint": "מי חותם על הערבות: הערבות עצמה, או מישהו אחר? סוף המשפט אומר את זה.",
      "answer": {
        "kind": "open",
        "model": "The new guarantee will be signed by the bank's lawyers on Thursday.\n\nהערבות לא חותמת על כלום. עורכי הדין של הבנק חותמים עליה, ולכן אחרי will צריך be, ואחריו את הצורה השלישית, signed.",
        "rubric": [
          "הוספת be אחרי will.",
          "אחרי be כתבת את הצורה השלישית, signed, ולא את צורת הבסיס.",
          "ההסבר אומר שהערבות לא עושה את הפעולה בעצמה, ושמישהו אחר עושה אותה."
        ]
      },
      "explanation": "הנוסח הנכון:\n\nThe new guarantee will be signed by the bank's lawyers on Thursday. ✓\n\nהנושא הוא הערבות, והיא לא חותמת על כלום: עורכי הדין של הבנק חותמים עליה, ומי שעושה את הפעולה בא אחרי המילה by. בלי be, המשפט אומר שהערבות עצמה תחתום. לכן אחרי will כותבים be, כי אחרי will הפועל בא כמו שהוא, ואחרי be כותבים את הצורה השלישית, signed.",
      "followUp": {
        "question": "ועכשיו אותו מבנה בעבר, עם פועל שהצורה השלישית שלו שונה מצורת העבר. הקלד מילה אחת.",
        "prompt": "The first draft of the guarantee was ___ by the seller's lawyers. (write)",
        "accept": [
          "written"
        ],
        "answer": "התשובה היא written. הטיוטה לא כתבה את עצמה, ואחרי was באה הצורה השלישית של write. הצורה wrote היא צורת העבר, והיא לא באה אחרי be."
      }
    },
    {
      "id": "en.passive.taken",
      "purpose": "retry",
      "family": "third-form",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 10: משפט שבו מישהו אחר עושה את הפעולה לנושא. גם כשמבקשים אישור כותבים הרבה משפטים כאלה, למשל כששואלים אם מסמך כבר נחתם.",
      "task": "הקלד את הצורה המתאימה של הפועל שבסוגריים. התשובה היא שתי מילים.",
      "prompt": "The signed documents ___ to the bank yesterday afternoon. (take)",
      "answer": {
        "kind": "typed",
        "accept": [
          "were taken"
        ]
      },
      "explanation": "הנוסח הנכון:\n\nThe signed documents were taken to the bank yesterday afternoon. ✓\n\nהמסמכים לא לקחו את עצמם לבנק: מישהו לקח אותם. לכן כותבים צורה של be, ואחריה את הצורה השלישית. המסמכים הם נושא ברבים, והפעולה הייתה אתמול, ולכן כותבים were. הצורה השלישית של take היא taken, ולא צורת העבר took."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u04-l15",
    "at": "example-practice"
  },
  "target": {
    "id": "en.past-perfect",
    "version": 1
  },
  "sources": [
    {
      "question": "u03-l11-q2",
      "family": "reference-moment"
    },
    {
      "question": "u03-l11-q4",
      "family": "had-third-form"
    }
  ],
  "items": [
    {
      "id": "en.past-perfect.loan",
      "purpose": "teach",
      "family": "reference-moment",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 11: איך מסמנים מה כבר היה גמור לפני רגע אחר בעבר. גם בשיעור הזה המילה had חוזרת, כשמספרים מה מישהו שאל. כזכור, מוצאים במשפט רגע בעבר שמשווים אליו, ושואלים מה כבר היה גמור לפניו.",
      "task": "כוונת הכותב היא לומר שהבנק ביטל את ההלוואה עוד לפני שהלקוח פנה אליו. תקן את המשפט, וכתוב בעברית מהו הרגע בעבר שמשווים אליו.",
      "prompt": "When the client contacted the bank, the bank already canceled the loan.",
      "hint": "המילה already לבדה לא מספיקה כשיש במשפט רגע בעבר. מה כבר היה גמור כשהלקוח פנה לבנק?",
      "answer": {
        "kind": "open",
        "model": "When the client contacted the bank, the bank had already canceled the loan.\n\nהרגע בעבר הוא הפנייה של הלקוח לבנק. הביטול כבר היה גמור ברגע הזה, ולכן הוא מקבל had.",
        "rubric": [
          "הוספת had לפני הביטול, ואחריו את הצורה השלישית, canceled.",
          "השארת את הפנייה לבנק, contacted, בעבר פשוט, בלי had.",
          "ההסבר מזהה את הפנייה של הלקוח לבנק כרגע בעבר שמשווים אליו."
        ]
      },
      "explanation": "הנוסח הנכון:\n\nWhen the client contacted the bank, the bank had already canceled the loan. ✓\n\nיש במשפט רגע בעבר שמשווים אליו: הפנייה של הלקוח. הביטול קרה לפני הרגע הזה, ולכן כותבים had, ואחריו את הצורה השלישית. המילה already לבדה לא מספיקה: כשיש במשפט רגע בעבר שמשווים אליו, מה שקרה לפניו מקבל had, גם כשכתוב already."
    },
    {
      "id": "en.past-perfect.auditors",
      "purpose": "retry",
      "family": "had-third-form",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 11: איך מסמנים מה כבר היה גמור לפני רגע אחר בעבר. גם בשיעור הזה המילה had חוזרת, כשמספרים מה מישהו שאל.",
      "task": "הקלד את הצורה המתאימה של הפועל שבסוגריים. התשובה היא שלוש מילים.",
      "prompt": "By the time the auditors found the problem, the CFO ___ the company. (already / leave)",
      "answer": {
        "kind": "typed",
        "accept": [
          "had already left",
          "already had left"
        ]
      },
      "explanation": "הנוסח הנכון:\n\nBy the time the auditors found the problem, the CFO had already left the company. ✓\n\nהרגע בעבר הוא הרגע שבו המבקרים מצאו את הבעיה. סמנכ״ל הכספים עזב לפני כן, ולכן כותבים had, ואחריו את הצורה השלישית של leave, כלומר left. הצירוף שבתחילת המשפט פירושו ״עד הרגע ש-״, ולכן מה שכבר היה גמור ברגע הזה מקבל had."
    }
  ]
}
```

```academy-interludes
{
  "point": {
    "lesson": "u04-l16",
    "at": "example-practice"
  },
  "target": {
    "id": "en.future-perfect",
    "version": 1
  },
  "sources": [
    {
      "question": "u03-l12-q2",
      "family": "will-have-been"
    },
    {
      "question": "u03-l12-q5",
      "family": "will-or-will-have"
    }
  ],
  "items": [
    {
      "id": "en.future-perfect.leases",
      "purpose": "teach",
      "family": "will-have-been",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 12: איך כותבים מה כבר יהיה גמור עד מועד בעתיד. גם בשיעור הזה מדברים על מועדים בעתיד. כזכור, כשהנושא לא עושה את הפעולה בעצמו, כותבים will have been, ואחריו את הצורה השלישית.",
      "task": "תקן את המשפט כך שהנושא שלו יישאר חוזי השכירות הישנים, וכתוב בעברית במשפט אחד למה היה צריך לתקן אותו.",
      "prompt": "By the end of the month, all the old leases will have replaced with new ones.",
      "hint": "האם חוזי השכירות הישנים מחליפים משהו בעצמם?",
      "answer": {
        "kind": "open",
        "model": "By the end of the month, all the old leases will have been replaced with new ones.\n\nחוזי השכירות הישנים לא מחליפים כלום. מישהו מחליף אותם, ולכן אחרי will have צריך been, ואחריו את הצורה השלישית, replaced.",
        "rubric": [
          "הוספת been אחרי will have.",
          "השארת את replaced, שהיא הצורה השלישית.",
          "ההסבר אומר שחוזי השכירות לא עושים את הפעולה בעצמם."
        ]
      },
      "explanation": "הנוסח הנכון:\n\nBy the end of the month, all the old leases will have been replaced with new ones. ✓\n\nסוף החודש הוא מועד בעתיד, ועד אז ההחלפה כבר תהיה גמורה, ולכן כתוב will have. אבל חוזי השכירות לא מחליפים את עצמם: מישהו מחליף אותם. בלי been, המשפט אומר שהחוזים עצמם יחליפו משהו. לכן מוסיפים been, ואחריו באה הצורה השלישית.",
      "followUp": {
        "question": "ועכשיו משפט שבו הנושא כן עושה את הפעולה. הקלד שלוש מילים.",
        "prompt": "By then, our team ___ all the new leases. (prepare)",
        "accept": [
          "will have prepared"
        ],
        "answer": "הנוסח הנכון:\n\nBy then, our team will have prepared all the new leases. ✓\n\nהצוות שלנו הוא זה שמכין את החוזים החדשים, ולכן אין been. עד המועד ההכנה כבר תהיה גמורה, ולכן כותבים will have, ואחריו את הצורה השלישית."
      }
    },
    {
      "id": "en.future-perfect.comments",
      "purpose": "retry",
      "family": "will-or-will-have",
      "intro": "לפני התרגול של השיעור, נחזור רגע למשהו שלמדת בשיעור 12: איך כותבים מה כבר יהיה גמור עד מועד בעתיד. גם בשיעור הזה מדברים על מועדים בעתיד.",
      "task": "הקלד את הצורה המתאימה של הפועל שבסוגריים. התשובה היא ארבע מילים.",
      "prompt": "By the time the buyer's lawyers send their comments, we ___ the second draft. (already / finish)",
      "answer": {
        "kind": "typed",
        "accept": [
          "will already have finished",
          "will have already finished"
        ]
      },
      "explanation": "הנוסח הנכון:\n\nBy the time the buyer's lawyers send their comments, we will already have finished the second draft. ✓\n\nהמועד הוא אירוע בעתיד: הרגע שבו עורכי הדין של הקונה ישלחו את ההערות. המילה already אומרת שעד אז הטיוטה כבר תהיה גמורה, ולכן כותבים will have, ואחריו את הצורה השלישית, finished. אנחנו אלה שמסיימים את הטיוטה, ולכן אין been."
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
    "id": "en.reporting",
    "version": 1
  },
  "sources": [
    {
      "question": "u03-l13-q1",
      "family": "to-have-past"
    },
    {
      "question": "u03-l13-q5",
      "family": "to-have-been"
    }
  ],
  "items": [
    {
      "id": "en.reporting.supplier",
      "purpose": "teach",
      "family": "to-have-past",
      "intro": "לפני התרגול של השיעור, נחזור רגע למבנה משיעור 13, שבו כותבים ״נטען ש...״ או ״נראה ש...״, ומתחילים במי שמדברים עליו. גם במבנה הזה, כמו ב-would have, כותבים have ואחריו את הצורה השלישית כשמדברים על העבר. אבל would have מתאר משהו שלא קרה, ואילו to have מתאר משהו שלפי המשפט כבר קרה. כזכור, אם הדבר קרה לפני שאומרים אותו, כותבים to have, ואחריו את הצורה השלישית.",
      "task": "כתוב את המשפט במבנה הקצר, שמתחיל במי שמדברים עליו. אחר כך כתוב בעברית במשפט אחד למה בחרת בצורה שאחרי to.",
      "prompt": "It is believed that the supplier changed the figures before the audit.",
      "hint": "השינוי בנתונים קרה לפני הביקורת. האם הוא קרה גם לפני הרגע שבו אומרים את המשפט?",
      "answer": {
        "kind": "open",
        "model": "The supplier is believed to have changed the figures before the audit.\n\nהשינוי בנתונים קרה לפני שאומרים את המשפט, ואחרי to אי אפשר לכתוב צורת עבר. לכן כותבים to have, ואחריו את הצורה השלישית, changed.",
        "rubric": [
          "המשפט מתחיל בספק, The supplier, ואחריו is believed.",
          "אחרי is believed כתבת to have, ואחריו את הצורה השלישית, changed.",
          "ההסבר אומר שהשינוי קרה לפני שאומרים את המשפט."
        ]
      },
      "explanation": "הנוסח הנכון:\n\nThe supplier is believed to have changed the figures before the audit. ✓\n\nהספק, מי שמדברים עליו, עובר לתחילת המשפט, ואחרי is believed בא to. השינוי בנתונים קרה לפני שאומרים את המשפט, ואחרי to אי אפשר לכתוב צורת עבר כמו changed לבדה. לכן כותבים to have, ואחריו את הצורה השלישית. הצירוף to change היה מתאר משהו שקורה עכשיו או באופן קבוע."
    },
    {
      "id": "en.reporting.contract",
      "purpose": "retry",
      "family": "to-have-been",
      "intro": "לפני התרגול של השיעור, נחזור רגע למבנה משיעור 13, שבו כותבים ״נטען ש...״ או ״נראה ש...״, ומתחילים במי שמדברים עליו. גם במבנה הזה, כמו ב-would have, כותבים have ואחריו את הצורה השלישית כשמדברים על העבר. אבל would have מתאר משהו שלא קרה, ואילו to have מתאר משהו שלפי המשפט כבר קרה.",
      "task": "כוונת הכותב היא לומר שנראה שמישהו כתב את החוזה הישן בחיפזון. הקלד את הצורה המתאימה של הפועל שבסוגריים. התשובה היא ארבע מילים.",
      "prompt": "The old contract seems ___ in a hurry. (write)",
      "answer": {
        "kind": "typed",
        "accept": [
          "to have been written"
        ]
      },
      "explanation": "הנוסח הנכון:\n\nThe old contract seems to have been written in a hurry. ✓\n\nהכתיבה קרתה לפני שאומרים את זה, ולכן כותבים to have. החוזה לא כתב את עצמו: מישהו כתב אותו, ולכן מוסיפים been. אחריו באה הצורה השלישית של write, כלומר written, ולא צורת העבר wrote."
    }
  ]
}
```
