# שאלות המשך סוקרטיות ביחידה 3

הקובץ מגדיר את הרצפים של שיעורי התרגול ביחידה 3 (שיעורים 10-13). הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים.

בכל כרטיסייה יש צעד אחד. במשימות הכתיבה המילים באנגלית נתונות, כי הן בודקות את בניית המשפט ולא את אוצר המילים.

- **שיעור 10, פעיל וסביל:** אחרי הבחירה ב-will send, צעד אחורה שבודק מה המשפט בלי be אומר. אחרי שאלה 5, משימת כתיבה של שני משפטים סבילים, בעבר ובעתיד.
- **שיעור 11, עבר מושלם:** אחרי שאלה 2, אותם שני אירועים על השופט, מסופרים לפי הסדר. אחרי שאלה 4, משימת כתיבה לתיאור עובדות.
- **שיעור 12, עתיד מושלם:** אחרי בחירה במשפט התקין עם been כאילו הוא שגוי, צעד אחורה: מי חותם על החוזה. אחרי שאלה 5, משימת כתיבה של לוח זמנים, עם been רק במשפט אחד.
- **שיעור 13, דיווח והתרשמות:** אחרי הבחירה ב-to breach, צעד אחורה על סדר הזמנים. אחרי שאלה 5, משימת כתיבה של דיווח על תביעה, עם to have ועם to be ו-ing.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.passive.self",
      "lesson": "u03-l10",
      "at": {
        "question": "u03-l10-q1",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. השאלה הבאה לא בודקת את צורת הפועל, אלא מה אומר המשפט שבחרת, כפי שהוא כתוב.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט שבחרת כתוב:\n\nThe documents will send to the buyer tomorrow.\n\nלפי המשפט הזה, כפי שהוא כתוב, מי ישלח משהו מחר?",
          "hints": [
            "כשאין be לפני הפועל, הנושא הוא זה שעושה את הפעולה. מי הנושא כאן?"
          ],
          "options": [
            {
              "id": "a",
              "text": "המסמכים עצמם, כאילו הם ישלחו משהו לקונה.",
              "valid": true,
              "feedback": "נכון. בלי be, המשפט אומר שהנושא, המסמכים, עושה את הפעולה בעצמו. אבל מסמכים לא שולחים כלום: מישהו שולח אותם. עכשיו בדוק שוב את האפשרויות: באיזו מהן יש be, ואחריו הצורה השלישית של send?"
            },
            {
              "id": "b",
              "text": "מישהו שלא מוזכר במשפט, וישלח את המסמכים לקונה.",
              "valid": false,
              "feedback": "זו הכוונה, אבל המשפט שבחרת לא אומר אותה. כשאין be לפני הפועל, הנושא הוא זה שעושה את הפעולה, ולכן המשפט אומר שהמסמכים עצמם ישלחו משהו. כדי לומר שמישהו ישלח אותם, צריך be אחרי will, ואחריו את הצורה השלישית."
            },
            {
              "id": "c",
              "text": "הקונה, כי המסמכים מגיעים אליו.",
              "valid": false,
              "feedback": "הקונה מוזכר במשפט רק כמי שהמסמכים מגיעים אליו, אחרי המילה to. הוא לא שולח דבר. המשפט כפי שהוא כתוב אומר שהמסמכים, שהם הנושא, ישלחו משהו בעצמם, וזה מה שלא הגיוני בו."
            }
          ]
        }
      ]
    },
    {
      "id": "en.passive.tense",
      "lesson": "u03-l10",
      "at": {
        "question": "u03-l10-q5",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "המשפט על הדו״ח שמישהו כתב בשבוע שעבר היה משפט סביל בעבר. עכשיו כתוב בעצמך משפטים סבילים על דברים אחרים, אחד בעבר ואחד בעתיד.",
      "target": {
        "id": "en.passive",
        "version": 1,
        "family": "tense-of-be"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב שני משפטים באנגלית למייל ללקוח.\n\nאפשר להיעזר במילים האלה: pay the deposit, transfer the shares, the buyer.\n\n1. איך תכתוב שהפיקדון שולם אתמול?\n2. איך תכתוב שהמניות יועברו לקונה מחר?\n3. איזו מילה בצורת הפועל מראה את הזמן בכל אחד משני המשפטים? ענה בעברית.",
          "model": "1. The deposit was paid yesterday.\n\n2. The shares will be transferred to the buyer tomorrow.\n\n3. במשפט הראשון המילה was מראה שהתשלום היה בעבר. במשפט השני המילה will, שבאה לפני be, מראה שההעברה תהיה בעתיד.",
          "rubric": [
            "בשני המשפטים יש צורה של be, כי הפיקדון והמניות לא עושים את הפעולה בעצמם.",
            "במשפט על הפיקדון כתוב was, ובמשפט על המניות כתוב will be.",
            "אחרי הצורה של be באה הצורה השלישית, paid במשפט הראשון ו-transferred במשפט השני.",
            "ההסבר בעברית מראה שאת הזמן מראים was ו-will, ולא הצורה השלישית."
          ],
          "alternatives": [
            {
              "text": "The deposit was paid yesterday, and the shares will be transferred to the buyer tomorrow.",
              "when": "גם משפט אחד, עם and באמצע, תקין"
            },
            {
              "text": "The deposit was paid by the buyer yesterday. The shares will be transferred tomorrow.",
              "when": "אפשר להוסיף את המילה by ואת מי ששילם, ואפשר להשמיט את מי שמקבל את המניות"
            }
          ]
        }
      ]
    },
    {
      "id": "en.past-perfect.why",
      "lesson": "u03-l11",
      "at": {
        "question": "u03-l11-q2",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "מצאת את המשפט השגוי, על השופט שכבר יצא כשהגענו לדיון. עכשיו נספר על אותם שני אירועים בדרך אחרת.",
      "steps": [
        {
          "id": "s2",
          "kind": "choice",
          "change": "הפעם האירועים מסופרים בסדר שבו קרו.",
          "prompt": "האם צריך had במשפט הזה?\n\nThe judge left the courtroom, and a few minutes later we arrived.",
          "options": [
            {
              "id": "a",
              "text": "לא. האירועים מסופרים בסדר שבו קרו, ולכן עבר פשוט מספיק.",
              "valid": true,
              "feedback": "נכון. השופט יצא, ורק אחר כך הגענו, וזה גם הסדר שבו המשפט מספר. הקורא מבין את הסדר מהמשפט עצמו, ולכן נכון לכתוב left, בלי had."
            },
            {
              "id": "b",
              "text": "כן. השופט יצא לפני שהגענו, ולכן היציאה שלו מקבלת had.",
              "valid": false,
              "feedback": "נכון שהשופט יצא קודם, אבל כאן הסדר כבר ברור מהמשפט: היציאה מסופרת ראשונה, ואחריה בא המשפט על ההגעה, עם המילה later. המילה had נחוצה כשיש במשפט רגע בעבר שמשווים אליו, למשל ״כשהגענו״, וצריך לומר מה כבר היה גמור ברגע הזה."
            },
            {
              "id": "c",
              "text": "כן. יש במשפט שני אירועים בעבר, ולכן אחד מהם מקבל had.",
              "valid": false,
              "feedback": "שני אירועים בעבר עדיין לא מחייבים had. כאן השופט יצא ואחר כך הגענו, והמשפט מספר את זה באותו סדר. הקורא מבין מה קרה קודם, ולכן עבר פשוט מספיק."
            }
          ]
        }
      ]
    },
    {
      "id": "en.past-perfect.order",
      "lesson": "u03-l11",
      "at": {
        "question": "u03-l11-q4",
        "on": "done"
      },
      "purpose": "whatif",
      "intro": "בשאלה הזאת העברת המניות כבר הייתה גמורה כשבדקנו ברישומי החברה. עכשיו נחליף את העובדות, ותכתוב בעצמך משפט שמראה מה קרה קודם.",
      "target": {
        "id": "en.past-perfect",
        "version": 1,
        "family": "reference-moment"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "לתיאור העובדות בתיק צריך לכתוב את הדבר הזה: הלקוח הגיש את התביעה ביוני, אבל כשהוא הגיש אותה, החברה כבר חילקה את כל הכסף לבעלי המניות.\n\nאפשר להיעזר במילים האלה: file the claim, distribute the money, shareholders.\n\n1. איך תכתוב את זה באנגלית, במשפט אחד?\n2. מהו הרגע בעבר שמשווים אליו במשפט שכתבת? ענה בעברית.",
          "model": "1. When the client filed the claim in June, the company had already distributed all the money to its shareholders.\n\n2. הרגע בעבר הוא הגשת התביעה ביוני. החלוקה לבעלי המניות כבר הייתה גמורה ברגע הזה, ולכן היא מקבלת had.",
          "rubric": [
            "הפעולה שקרתה קודם, החלוקה לבעלי המניות, כתובה עם had ואחריו הצורה השלישית, distributed.",
            "הגשת התביעה, שהיא הרגע שמשווים אליו, כתובה בעבר פשוט, filed, בלי had.",
            "אם כתבת already, היא באה יחד עם had, ולא במקומו.",
            "ההסבר בעברית מזהה את הגשת התביעה כרגע בעבר שמשווים אליו."
          ],
          "alternatives": [
            {
              "text": "By the time the client filed the claim in June, the company had already distributed all the money to its shareholders.",
              "when": "גם הפתיחה By the time מתאימה כאן, ופירושה ״עד הרגע ש-״"
            },
            {
              "text": "The client filed the claim in June. By then, the company had already distributed all the money to its shareholders.",
              "when": "אפשר לכתוב שני משפטים, כשהצירוף By then מצביע על הרגע בעבר"
            }
          ]
        }
      ]
    },
    {
      "id": "en.future-perfect.who",
      "lesson": "u03-l12",
      "at": {
        "question": "u03-l12-q2",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. השאלה הזאת לא בודקת את כל המשפטים, אלא רק את המשפט שבחרת.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט שבחרת כתוב:\n\nBy Monday, the contract will have been signed by both parties.\n\nמי חותם על החוזה?",
          "hints": [
            "קרא את סוף המשפט, אחרי המילה by."
          ],
          "options": [
            {
              "id": "a",
              "text": "שני הצדדים, והחוזה הוא מה שהם חותמים עליו.",
              "valid": true,
              "feedback": "נכון. החוזה לא חותם על כלום, ושני הצדדים חותמים עליו. לכן המילה been נחוצה, והמשפט תקין. עכשיו בדוק שוב את שלושת המשפטים האחרים: באיזה מהם הנושא לא עושה את הפעולה בעצמו, ובכל זאת חסר been?"
            },
            {
              "id": "b",
              "text": "החוזה, כי הוא הנושא של המשפט.",
              "valid": false,
              "feedback": "החוזה הוא אכן הנושא, כלומר מי שהמשפט מדבר עליו. אבל כמו שראית בשיעור 10, הנושא לא תמיד עושה את הפעולה. סוף המשפט אומר מי חותם: שני הצדדים. לכן המילה been נחוצה, והמשפט תקין."
            }
          ]
        }
      ]
    },
    {
      "id": "en.future-perfect.hearing",
      "lesson": "u03-l12",
      "at": {
        "question": "u03-l12-q5",
        "on": "done"
      },
      "purpose": "whatif",
      "intro": "בשאלה הזאת בדקת מתי צריך will have ומתי מספיק will. עכשיו כתוב בעצמך לוח זמנים, ושים לב גם מי עושה כל פעולה.",
      "target": {
        "id": "en.future-perfect",
        "version": 1,
        "family": "will-have-been"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב ללקוח, באנגלית, לוח זמנים של שני משפטים. כל משפט אומר מה כבר יהיה גמור כשהמועד יגיע.\n\nאפשר להיעזר במילים האלה: review the draft, transfer the shares, the buyer.\n\n1. איך תכתוב שעד יום רביעי נסיים לבדוק את הטיוטה?\n2. איך תכתוב שעד יום שישי המניות יועברו לקונה?\n3. מי עושה את הפעולה בכל אחד משני המשפטים, ואיך זה משפיע על צורת הפועל? ענה בעברית.",
          "model": "1. By Wednesday, we will have reviewed the draft.\n\n2. By Friday, the shares will have been transferred to the buyer.\n\n3. במשפט הראשון אנחנו בודקים את הטיוטה בעצמנו, ולכן אין been. במשפט השני המניות לא מעבירות את עצמן: מישהו מעביר אותן, ולכן כתוב been.",
          "rubric": [
            "בכל משפט יש מועד עם המילה by, שפירושה ״עד״, למשל by Wednesday, בתחילת המשפט או בסופו.",
            "אחרי will have באה הצורה השלישית, reviewed במשפט הראשון ו-transferred במשפט השני.",
            "רק במשפט על המניות כתוב been, כי המניות לא עושות את הפעולה בעצמן.",
            "ההסבר בעברית אומר על כל אחד משני המשפטים מי עושה בו את הפעולה."
          ],
          "alternatives": [
            {
              "text": "We will review the draft by Wednesday, and the shares will be transferred to the buyer by Friday.",
              "when": "האנגלית תקינה, כי כשיש by ואחריו תאריך אפשר לכתוב גם will רגיל. אבל המשפט אומר מה נעשה, ולא מה כבר יהיה גמור במועד, כפי שביקשה המשימה. כדי לומר את זה כותבים will have"
            },
            {
              "text": "By Wednesday, we will have finished reviewing the draft. By Friday, the shares will have been transferred to the buyer.",
              "when": "גם finished reviewing נכון, כי finished היא הצורה השלישית שאחרי will have"
            }
          ]
        }
      ]
    },
    {
      "id": "en.reporting.time",
      "lesson": "u03-l13",
      "at": {
        "question": "u03-l13-q1",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. השאלה הזאת לא בודקת את הצורה, אלא מה קרה קודם: ההפרה או הטענה עליה.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט שבחרת כתוב:\n\nThe defendant is alleged to breach the agreement last year.\n\nמתי הייתה ההפרה הנטענת, ביחס לרגע שבו התובע טוען אותה?",
          "hints": [
            "שים לב לשתי המילים האחרונות במשפט."
          ],
          "options": [
            {
              "id": "a",
              "text": "לפני הטענה, כי ההפרה הייתה בשנה שעברה והטענה נטענת עכשיו.",
              "valid": true,
              "feedback": "נכון. ההפרה קרתה לפני שהתובע טוען אותה. הצירוף to breach מתאר משהו שנכון עכשיו או קורה באופן קבוע, ולכן הוא לא מתאים לכאן. עכשיו בדוק שוב את האפשרויות: איזו מהן מסמנת שההפרה כבר קרתה?"
            },
            {
              "id": "b",
              "text": "באותו זמן כמו הטענה, כי הנתבע מפר את ההסכם גם עכשיו.",
              "valid": false,
              "feedback": "המשפט לא אומר שההפרה נמשכת עכשיו. המילים last year אומרות שהיא הייתה בשנה שעברה, כלומר לפני הטענה. כשהדבר קרה לפני שאומרים אותו, לא כותבים to ואחריו את הפועל כמו שהוא."
            }
          ]
        }
      ]
    },
    {
      "id": "en.reporting.seem",
      "lesson": "u03-l13",
      "at": {
        "question": "u03-l13-q5",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "המשפט על המסמכים שהושמדו דיווח על משהו שכבר קרה, במבנה הקצר. עכשיו כתוב בעצמך שני דיווחים באותו מבנה, על תביעה.",
      "target": {
        "id": "en.reporting",
        "version": 1,
        "family": "to-have-been"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית שני משפטים לדיווח ללקוח על תביעה. כתוב אותם במבנה הקצר שמתחיל במי שמדברים עליו, עם is alleged.\n\nאפשר להיעזר במילים האלה: the defendant, transfer the funds, a foreign account, negotiate with a new buyer.\n\n1. איך תדווח שנטען שהנתבע העביר את הכספים לחשבון בחו״ל בשנה שעברה?\n2. איך תדווח שנטען שהוא מנהל עכשיו משא ומתן עם קונה חדש?\n3. מה קבע בכל משפט את הצורה שאחרי to? ענה בעברית.",
          "model": "1. The defendant is alleged to have transferred the funds to a foreign account last year.\n\n2. He is also alleged to be negotiating with a new buyer.\n\n3. במשפט הראשון ההעברה קרתה לפני הטענה, ולכן כתוב to have, ואחריו הצורה השלישית. במשפט השני המשא ומתן מתנהל ממש עכשיו, ולכן כתוב to be, ואחריו הפועל עם ing.",
          "rubric": [
            "כל משפט מתחיל במי שמדברים עליו, הנתבע, ואחריו is alleged ו-to.",
            "במשפט על ההעברה כתוב to have, ואחריו הצורה השלישית, transferred.",
            "במשפט על המשא ומתן כתוב to be, ואחריו negotiating.",
            "אחרי to אין צורת עבר לבדה, כמו transferred בלי have.",
            "ההסבר בעברית אומר בכל משפט אם הדבר קרה לפני הטענה, או שהוא מתרחש עכשיו."
          ],
          "alternatives": [
            {
              "text": "The defendant is alleged to have moved the money to an account abroad last year. He is also alleged to be negotiating with a new buyer.",
              "when": "מילים אחרות לאותה העברה, עם אותן צורות"
            },
            {
              "text": "The defendant is alleged to have transferred the funds abroad last year, and he is also alleged to be negotiating with a new buyer.",
              "when": "גם משפט אחד, עם and באמצע, תקין"
            }
          ]
        }
      ]
    }
  ]
}
```
