# שאלות המשך סוקרטיות ביחידה 3

הקובץ מגדיר את הרצפים של שיעורי התרגול ביחידה 3 (שיעורים 10-13). הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים.

- **שיעור 10, פעיל וסביל:** אחרי הבחירה ב-will send, צעד אחורה שבודק מה המשפט בלי be אומר. אחרי שאלה 5, אותו סביל בזמן אחר (has been), ומשימת כתיבה של שני משפטים בעבר ובעתיד.
- **שיעור 11, עבר מושלם:** אחרי שאלה 2, למה המשפט על השופט שגוי: הרגע שמשווים אליו, ולא already ולא ״שני אירועים״. אחר כך אותם אירועים לפי הסדר, ומשפט חדש עם by the time. אחרי שאלה 4, הסדר ההפוך של אותם אירועים, ומשימת כתיבה לתיאור עובדות.
- **שיעור 12, עתיד מושלם:** אחרי בחירה במשפט התקין עם been כאילו הוא שגוי, צעד אחורה: מי חותם על החוזה. אחרי שאלה 5, דיון שנגמר מעצמו (בלי been), ומשימת כתיבה של לוח זמנים, עם been רק במשפט אחד.
- **שיעור 13, דיווח והתרשמות:** אחרי הבחירה ב-to breach, צעד אחורה על סדר הזמנים. אחרי שאלה 5, אותו מבנה אחרי seem עם to have been, ומשימת כתיבה לכתב תביעה עם to have ועם to be ו-ing.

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
      "intro": "המשפט על הדו״ח שמישהו כתב בשבוע שעבר היה משפט סביל בעבר. עכשיו נעבור למשפטים סבילים על דברים אחרים, וגם בזמנים אחרים. במשפט סביל הצורה של be משתנה לפי הזמן, והצורה השלישית נשארת כמו שהיא.",
      "target": {
        "id": "en.passive",
        "version": 1,
        "family": "tense-of-be"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "change": "עכשיו המשפט לא אומר מתי הפעולה נעשתה, אלא רק שהיא כבר נעשתה, ולכן הוא נבנה עם has.",
          "prompt": "הכוונה: מישהו כבר שילם את החשבונית, והלקוח שואל אם לשלם אותה שוב. איזה משפט מתאים לתשובה?",
          "options": [
            {
              "id": "a",
              "text": "The invoice has been paid.",
              "valid": true,
              "feedback": "נכון. החשבונית לא שילמה את עצמה, ולכן צריך צורה של be. אחרי has, הצורה של be היא been, ואחריה באה הצורה השלישית של pay, כלומר paid."
            },
            {
              "id": "b",
              "text": "The invoice has paid.",
              "valid": false,
              "feedback": "בלי been, המשפט אומר שהחשבונית עצמה שילמה משהו. חשבונית לא משלמת, אלא משלמים אותה, ולכן אחרי has צריך been, ואחריו paid."
            },
            {
              "id": "c",
              "text": "The invoice has been pay.",
              "valid": false,
              "feedback": "יש כאן been, אבל אחריו באה צורת הבסיס, pay. אחרי צורה של be, וגם אחרי been, באה הצורה השלישית, paid."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו כתוב בעצמך שני משפטים באנגלית למייל ללקוח.\n\n1. איך תכתוב שהפיקדון שולם אתמול?\n2. איך תכתוב שהמניות יועברו לקונה מחר?\n3. איזו מילה או איזה צירוף מראים את הזמן בכל אחד משני המשפטים? ענה בעברית.",
          "model": "The deposit was paid yesterday. The shares will be transferred to the buyer tomorrow.\n\nבמשפט הראשון המילה was מראה שהתשלום היה בעבר. במשפט השני המילה will, שבאה לפני be, מראה שההעברה תהיה בעתיד.",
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
      "intro": "נחזור למשפט על השופט שכבר יצא מהדיון. כדאי לבדוק מה בדיוק הופך אותו לשגוי, כי תצטרך את אותה בדיקה בכל תיאור של אירועים בעבר.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "מה הופך את המשפט הזה לשגוי?\n\nWhen we arrived at the hearing, the judge already left.",
          "options": [
            {
              "id": "a",
              "text": "ההגעה שלנו היא רגע בעבר, והשופט יצא לפניו.",
              "valid": true,
              "feedback": "נכון. הרגע שמשווים אליו הוא ההגעה שלנו לדיון. מה שכבר היה גמור ברגע הזה מקבל had, ולכן כותבים had already left. המילה already לבדה לא מסמנת את הסדר."
            },
            {
              "id": "b",
              "text": "המילה already באה במשפט, ולכן צריך had.",
              "valid": false,
              "feedback": "המילה already תקינה גם עם עבר פשוט, כשאין במשפט רגע אחר בעבר שמשווים אליו. למשל:\n\nI already sent the email. ✓\n\nמה שמחייב had במשפט על השופט הוא הרגע שמשווים אליו, ההגעה שלנו לדיון, ולא המילה already."
            },
            {
              "id": "c",
              "text": "יש במשפט שני אירועים בעבר, ולכן צריך had.",
              "valid": false,
              "feedback": "יש משפטים עם כמה אירועים בעבר שלא צריכים had, כשמספרים אותם בסדר שבו קרו. למשל:\n\nI read the contract, signed it and sent it back. ✓\n\nבמשפט על השופט הסדר הפוך: ההגעה מוזכרת ראשונה, אבל השופט יצא קודם. לכן היציאה שלו מקבלת had."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "change": "עכשיו אותם שני אירועים מסופרים בסדר שבו קרו.",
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
            }
          ]
        },
        {
          "id": "s3",
          "kind": "typed",
          "prompt": "ועכשיו משפט חדש. הקלד את הצורה המתאימה של הפועל שבסוגריים. התשובה היא שלוש מילים.\n\nBy the time our lawyer called back, the bank ___ the offer. (already / reject)",
          "accept": [
            "had already rejected",
            "already had rejected"
          ],
          "hints": [
            "מהו הרגע בעבר שמשווים אליו? מה כבר היה גמור ברגע הזה?"
          ],
          "explanation": "הנוסח הנכון:\n\nBy the time our lawyer called back, the bank had already rejected the offer. ✓\n\nהרגע בעבר הוא הרגע שבו עורך הדין שלנו חזר אלינו. הבנק דחה את ההצעה עוד לפני כן, ולכן הדחייה מקבלת had, ואחריו את הצורה השלישית, rejected. הצירוף by the time פירושו ״עד הרגע ש-״, ולכן מה שכבר היה גמור ברגע הזה מקבל had."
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
      "intro": "נחזור להעברת המניות וליום שבו בדקנו ברישומי החברה, ונשנה עובדה אחת: את סדר האירועים.",
      "target": {
        "id": "en.past-perfect",
        "version": 1,
        "family": "reference-moment"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "change": "עכשיו ההעברה הייתה אחרי הבדיקה, ולא לפניה.",
          "prompt": "הכוונה: בדקנו ברישומי החברה, ורק אחרי הבדיקה המוכר העביר את המניות. איזה משפט מתאר את זה?",
          "options": [
            {
              "id": "a",
              "text": "We checked the company records, and then the seller transferred the shares.",
              "valid": true,
              "feedback": "נכון. האירועים מסופרים בסדר שבו קרו: קודם הבדיקה, ואחריה ההעברה. הסדר ברור מהמשפט, ולכן עבר פשוט מספיק בשני הפעלים."
            },
            {
              "id": "b",
              "text": "When we checked the company records, the seller had transferred the shares.",
              "valid": false,
              "feedback": "המילה had אומרת שההעברה כבר הייתה גמורה כשבדקנו. זה הסדר ההפוך: לפי הכוונה, ההעברה הייתה רק אחרי הבדיקה."
            },
            {
              "id": "c",
              "text": "When we checked the company records, the seller has transferred the shares.",
              "valid": false,
              "feedback": "הצירוף has transferred מחבר את ההעברה להווה, ולא לרגע בעבר. חוץ מזה, הוא לא אומר שההעברה הייתה אחרי הבדיקה."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו כתוב בעצמך, לתיאור העובדות בתיק. הלקוח הגיש את התביעה ביוני, אבל כשהוא הגיש אותה, החברה כבר חילקה את כל הכסף לבעלי המניות.\n\n1. איך תכתוב את זה באנגלית, במשפט אחד?\n2. מהו הרגע בעבר שמשווים אליו במשפט שכתבת? ענה בעברית.",
          "model": "When the client filed the claim in June, the company had already distributed all the money to its shareholders.\n\nהרגע בעבר הוא הגשת התביעה ביוני. החלוקה לבעלי המניות כבר הייתה גמורה ברגע הזה, ולכן היא מקבלת had.",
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
              "feedback": "נכון. החוזה לא חותם על כלום, ושני הצדדים חותמים עליו. לכן המילה been נחוצה, והמשפט תקין. עכשיו בדוק שוב את שני המשפטים האחרים: באיזה מהם הנושא לא עושה את הפעולה בעצמו, ובכל זאת חסר been?"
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
      "intro": "נחזור למועדים בעתיד, ונבדוק איך יודעים אם צריך been.",
      "target": {
        "id": "en.future-perfect",
        "version": 1,
        "family": "will-have-been"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "change": "עכשיו השאלה היא אם צריך been, והנושא הוא דיון בבית המשפט.",
          "prompt": "הכוונה: הדיון יסתיים בשש, כמתוכנן. אף אחד לא יפסיק אותו באמצע, והוא פשוט ייגמר בשעה שנקבעה. הטיסה של הלקוח נוחתת בשמונה.\n\nהשלם את המשפט:\n\nBy the time the client's flight lands, the hearing ___.",
          "options": [
            {
              "id": "a",
              "text": "will already have ended",
              "valid": true,
              "feedback": "נכון. הנחיתה היא מועד בעתיד, והדיון כבר ייגמר לפני כן, ולכן כותבים will have. דיון נגמר מעצמו, כמו פגישה, ולכן אין been."
            },
            {
              "id": "b",
              "text": "will already have been ended",
              "valid": false,
              "feedback": "המבנה הזה תקין, אבל המשמעות שלו לא מתאימה לכוונה. עם been, המשפט אומר שמישהו, למשל השופט, הפסיק את הדיון. לפי הכוונה, אף אחד לא מפסיק את הדיון, והוא מסתיים מעצמו בשעה המתוכננת. לכן אין been."
            },
            {
              "id": "c",
              "text": "had already ended",
              "valid": false,
              "feedback": "הצירוף had ended שייך לעבר, אבל הנחיתה היא מועד בעתיד. מה שיהיה גמור לפני מועד בעתיד מקבל will have."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו כתוב בעצמך ללקוח, באנגלית, לוח זמנים של שני משפטים.\n\n1. איך תכתוב שעד יום רביעי נסיים לבדוק את הטיוטה?\n2. איך תכתוב שעד יום שישי המניות יועברו לקונה?\n3. למה רק באחד משני המשפטים יש been? ענה בעברית.",
          "model": "By Wednesday, we will have reviewed the draft. By Friday, the shares will have been transferred to the buyer.\n\nבמשפט הראשון אנחנו בודקים את הטיוטה בעצמנו, ולכן אין been. במשפט השני המניות לא מעבירות את עצמן: מישהו מעביר אותן, ולכן כתוב been.",
          "rubric": [
            "בכל משפט יש מועד עם המילה by, שפירושה ״עד״, למשל by Wednesday, בתחילת המשפט או בסופו.",
            "אחרי will have באה הצורה השלישית, reviewed במשפט הראשון ו-transferred במשפט השני.",
            "רק במשפט על המניות כתוב been, כי המניות לא עושות את הפעולה בעצמן.",
            "ההסבר בעברית אומר על כל אחד משני המשפטים מי עושה בו את הפעולה."
          ],
          "alternatives": [
            {
              "text": "We will review the draft by Wednesday, and the shares will be transferred to the buyer by Friday.",
              "when": "גם זה נכון: כשיש by ואחריו תאריך, גם will רגיל תקין. המשפט הזה מתאר את הפעולות עצמן, ולא מה כבר יהיה גמור בכל מועד, ולכן אין בו been: במשפט על המניות כתוב be"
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
      "intro": "נחזור למסמכים שהושמדו לפני שהמשטרה הגיעה, ונעבור לאותו מבנה אחרי seem.",
      "target": {
        "id": "en.reporting",
        "version": 1,
        "family": "to-have-been"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "change": "הפועל הראשון הוא seem, ולא is reported.",
          "prompt": "הכוונה: נראה שמישהו פתח את המעטפה לפני שהיא הגיעה אלינו. השלם את המשפט:\n\nThe envelope seems ___ before it reached us.",
          "options": [
            {
              "id": "a",
              "text": "to have been opened",
              "valid": true,
              "feedback": "נכון. הפתיחה קרתה לפני שאומרים את זה, ולכן כותבים to have. המעטפה לא פתחה את עצמה, ולכן מוסיפים been, ואחריו את הצורה השלישית, opened."
            },
            {
              "id": "b",
              "text": "to have opened",
              "valid": false,
              "feedback": "הצירוף הזה מסמן נכון שהפתיחה כבר קרתה, אבל בלי been הוא אומר שהמעטפה עצמה פתחה משהו. מעטפה לא פותחת, אלא פותחים אותה."
            },
            {
              "id": "c",
              "text": "to be opened",
              "valid": false,
              "feedback": "הצירוף הזה לא מסמן שהפתיחה כבר קרתה, לפני שאומרים את זה. כדי לסמן את זה צריך have."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו כתוב בעצמך באנגלית שני משפטים לדיווח ללקוח על תביעה. כתוב אותם במבנה הקצר שמתחיל במי שמדברים עליו, עם is alleged.\n\n1. איך תדווח שנטען שהנתבע העביר את הכספים לחשבון בחו״ל בשנה שעברה?\n2. איך תדווח שנטען שהוא מנהל עכשיו משא ומתן עם קונה חדש?\n3. מה קבע בכל משפט את הצורה שאחרי to? ענה בעברית.",
          "model": "The defendant is alleged to have transferred the funds to a foreign account last year. He is also alleged to be negotiating with a new buyer.\n\nבמשפט הראשון ההעברה קרתה לפני הטענה, ולכן כתוב to have, ואחריו הצורה השלישית. במשפט השני המשא ומתן מתנהל ממש עכשיו, ולכן כתוב to be, ואחריו הפועל עם ing.",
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
