# שאלות המשך סוקרטיות ביחידה 6

הקובץ מגדיר את הרצפים של שיעורי התרגול ביחידה 6 (שיעורים 25-29). הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא, והטקסט שמחוצה לו מיועד לכותבים. שיעור 30 הוא מבדק, ולכן אין בו רצפים.

- **שיעור 25, משפטי זיקה:** אחרי טעות בשאלה 3 (מי שבחר במשפט התקין על החברה), צעד אחורה: חברה היא גוף, ולכן which או that. אחרי שאלה 4, זוג מינימלי שבו who's דווקא נכון, ומשימת כתיבה עם whose ועם תיאור שלא חוזר על השם.
- **שיעור 26, פסיקים:** אחרי תשובה נכונה בשאלה 1, הנימוק (האם התיאור בוחר), ושינוי של עובדה אחת: אחות אחת בלבד. אחרי שאלה 4, הכוונה ההפוכה בסעיף (כל התיקונים), וניסוח של סעיף שמגביל.
- **שיעור 27, המילה הקטנה:** אחרי טעות entitled for בשאלה 1, צעד אחורה: לפי מה בוחרים את המילה הקטנה. אחרי שאלה 4, משפט עם שני פעלים בלי מילה קטנה, ותיקון של מייל.
- **שיעור 28, מילים מחברות:** אחרי טעות On the contrary בשאלה 1, צעד אחורה: האם המשפט הראשון דוחה רעיון. אחרי שאלה 4, מקרה שבו On the contrary נכון, וכתיבה של אותו משפט עם Despite ועם Although.
- **שיעור 29, זוגות:** אחרי טעות בשאלה 3 (not only לפני הפועל), צעד אחורה: מה בא מיד אחרי כל אחת משתי המילים. אחרי שאלה 4, מקרה שבו to כתובה אחרי both, ותיקון של שני משפטים.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.relative.body",
      "lesson": "u06-l25",
      "at": {
        "question": "u06-l25-q3",
        "on": "wrong",
        "option": "b"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה, אל המשפט על החברה. השאלה כאן לא בודקת איזה משפט שגוי, אלא איזו מילה יכולה לפתוח תיאור של חברה.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט שבחרת כתוב:\n\nThe company which supplies our software has moved.\n\nהתיאור במשפט הזה מתאר חברה. איזו מילה יכולה לפתוח תיאור של חברה?",
          "hints": [
            "שאל את עצמך אם חברה היא אדם או גוף."
          ],
          "options": [
            {
              "id": "a",
              "text": "which או that, כי חברה היא גוף.",
              "valid": true,
              "feedback": "נכון. חברה, בנק או רשות הם גופים ולא אנשים, ולכן כותבים עליהם which או that, כמו על כל דבר. המשפט על החברה תקין. עכשיו בדוק שוב את שאר המשפטים: בכל אחד מהם שאל אם התיאור מתאר אדם או דבר, ואם המילה שפותחת אותו מתאימה לזה."
            },
            {
              "id": "b",
              "text": "רק who, כי בחברה עובדים אנשים.",
              "valid": false,
              "feedback": "נכון שבחברה עובדים אנשים, אבל התיאור מתאר את החברה עצמה, ולא את העובדים שלה. חברה היא גוף, ולכן כותבים עליה which או that, כמו על כל דבר. את who כותבים רק כשמתארים אדם, כמו שופט או שותף."
            },
            {
              "id": "c",
              "text": "רק that, כי which פותחת תיאור רק אחרי פסיק.",
              "valid": false,
              "feedback": "זה הפוך. המילה that היא זו שלא פותחת תיאור אחרי פסיק. המילה which מתאימה לדברים גם בלי פסיקים, כמו בצירוף הזה:\n\nthe email which started the argument ✓\n\nלכן גם which וגם that נכונות כאן, כי חברה היא גוף ולא אדם."
            }
          ]
        }
      ]
    },
    {
      "id": "en.relative.whose-new",
      "lesson": "u06-l25",
      "at": {
        "question": "u06-l25-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נמשיך עם המילה whose, שפירושה ״ששלו״. נבדוק אותה מול הקיצור שנשמע בדיוק כמוה, ואחר כך תכתוב משפטים משלך.",
      "target": {
        "id": "en.relative-clauses",
        "version": 1,
        "family": "whose"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "change": "הפעם המשפט מתאר שותף שאנחנו צריכים.",
          "prompt": "השלם את המשפט:\n\nWe need a partner ___ available on Monday morning.",
          "options": [
            {
              "id": "a",
              "text": "who's",
              "valid": true,
              "feedback": "נכון. אנחנו צריכים שותף שהוא פנוי ביום שני בבוקר. אין כאן שייכות, ואם מחליפים את who's במילים who is, המשפט הגיוני:\n\nWe need a partner who is available on Monday morning. ✓\n\nלכן הקיצור who's נכון כאן."
            },
            {
              "id": "b",
              "text": "whose",
              "valid": false,
              "feedback": "המילה whose אומרת ״ששלו״, ומיד אחריה בא השם של מה ששייך, כמו בצירוף whose file. כאן לא בא אחריה שם, אלא המילה available, ״פנוי״. המשפט אומר ״שותף שהוא פנוי״, ולכן כותבים who's, הקיצור של who is."
            },
            {
              "id": "c",
              "text": "which",
              "valid": false,
              "feedback": "המילה which מתאימה לדברים, והשותף הוא אדם. חוץ מזה, במשפט חסר הפועל is, כי המשפט צריך לומר ״שותף שהוא פנוי״. לכן כותבים who's, הקיצור של who is."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו כתוב בעצמך. כתוב באנגלית שני משפטים קצרים למייל לעמית:\n\n1. איך תספר שהלקוח שהחברה שלו נמכרה בשבוע שעבר רוצה להיפגש איתנו?\n2. איך תספר שההסכם שחתמנו עליו במרץ נגמר ביוני?",
          "model": "The client whose company was sold last week wants to meet us.\n\nThe agreement that we signed in March ends in June.",
          "rubric": [
            "במשפט הראשון כתבתי whose, ומיד אחריה את מה ששייך ללקוח, company.",
            "לא כתבתי that ואחריה his, וגם לא את הקיצור who's.",
            "במשפט השני פתחתי את התיאור של ההסכם במילה that או which, או השמטתי אותה, ולא כתבתי what.",
            "לא הוספתי it אחרי signed, כמו המילה ״עליו״ בעברית."
          ],
          "alternatives": [
            {
              "text": "The agreement which we signed in March ends in June.",
              "when": "גם which נכונה, כי ההסכם הוא דבר"
            },
            {
              "text": "The agreement we signed in March expires in June.",
              "when": "אפשר להשמיט את that, כי מיד אחריה בא מי שעושה את הפעולה, we. גם expires, ״פוקע״, מתאים כאן"
            }
          ]
        }
      ]
    },
    {
      "id": "en.commas.brother",
      "lesson": "u06-l26",
      "at": {
        "question": "u06-l26-q1",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "בחרת במשפט הנכון. עכשיו נבדוק מה הכריע את הבחירה, כי את אותה בדיקה תצטרך בכל משפט שיש בו תיאור.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "יש לי שלושה אחים, ורק אחד מהם גר בדנבר. לכן כתבתי:\n\nMy brother who lives in Denver is a doctor.\n\nלמה התיאור במשפט הזה בא בלי פסיקים?",
          "options": [
            {
              "id": "a",
              "text": "כי התיאור אומר על איזה מהאחים מדובר.",
              "valid": true,
              "feedback": "נכון. אם מוחקים את התיאור, נשאר ״אחי הוא רופא״, ולא ברור על איזה משלושת האחים מדובר. לכן התיאור בוחר, ותיאור שבוחר בא בלי פסיקים."
            },
            {
              "id": "b",
              "text": "כי אחרי פסיק לא כותבים who.",
              "valid": false,
              "feedback": "המילה that היא זו שלא באה אחרי פסיק. המילה who באה גם אחרי פסיק, כמו במשפט הזה:\n\nMr. Shapiro, who signed the letter, is on leave. ✓\n\nמה שהכריע הוא שיש לי שלושה אחים, והתיאור בוחר אחד מהם."
            },
            {
              "id": "c",
              "text": "כי התיאור קצר, וסביב תיאור קצר לא שמים פסיקים.",
              "valid": false,
              "feedback": "האורך של התיאור לא קובע. גם תיאור קצר בא בין פסיקים כשהוא רק מוסיף מידע, למשל אילו היה לי רק אח אחד. מה שהכריע הוא שיש לי שלושה אחים, והתיאור בוחר אחד מהם."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "change": "עכשיו יש אחות אחת בלבד.",
          "prompt": "נניח שיש לך אחות אחת בלבד, והיא עובדת בשיקגו. איזה משפט מתאים?",
          "options": [
            {
              "id": "a",
              "text": "My sister, who works in Chicago, is an architect.",
              "valid": true,
              "feedback": "נכון. יש לך אחות אחת, ולכן ״אחותי״ כבר אומר על מי מדובר. אם מוחקים את התיאור, עדיין מדובר באותה אחות. לכן התיאור רק מוסיף מידע, ובא בין פסיקים. האחות היא אדם, ולכן כותבים who."
            },
            {
              "id": "b",
              "text": "My sister who works in Chicago is an architect.",
              "valid": false,
              "feedback": "בלי פסיקים התיאור בוחר, ויוצא כאילו יש לך כמה אחיות, ומדובר בזו שעובדת בשיקגו. אבל יש לך אחות אחת בלבד, ולכן התיאור רק מוסיף מידע, ובא בין פסיקים."
            },
            {
              "id": "c",
              "text": "My sister, that works in Chicago, is an architect.",
              "valid": false,
              "feedback": "הפסיקים נכונים, כי יש לך אחות אחת, והתיאור רק מוסיף עליה מידע. אבל אחרי פסיק תיאור לא מתחיל ב-that. האחות היא אדם, ולכן כותבים who."
            }
          ]
        }
      ]
    },
    {
      "id": "en.commas.clause",
      "lesson": "u06-l26",
      "at": {
        "question": "u06-l26-q4",
        "on": "done"
      },
      "purpose": "whatif",
      "intro": "בשאלה על המוכר והליקויים הכוונה הייתה להגביל את הסעיף לחלק מהליקויים. עכשיו נבדוק מה כותבים בחוזה כשהכוונה הפוכה. אחר כך תנסח סעיף בעצמך.",
      "target": {
        "id": "en.relative-commas",
        "version": 1,
        "family": "contract-comma"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "change": "הפעם הכוונה היא שהסעיף יחול על כל הדברים, ולא רק על חלק מהם.",
          "prompt": "בחוזה מוגדר המונח the Repairs, שפירושו כל התיקונים בדירה, וכולם מפורטים ברשימה שמצורפת לחוזה. המשכיר צריך לשלם על כל התיקונים האלה.\n\nאיזה נוסח מתאים לכוונה הזאת?",
          "options": [
            {
              "id": "a",
              "text": "The Landlord shall pay for the Repairs, which are listed in the attached schedule.",
              "valid": true,
              "feedback": "נכון. התיקונים הם מונח מוגדר בחוזה, ולכן כבר ברור על מה מדובר, והכוונה היא שהמשכיר ישלם על כולם. התיאור לא מגביל דבר. הוא רק מוסיף מידע, שכל התיקונים מפורטים ברשימה. לכן הוא בא אחרי פסיק, ומתחיל ב-which."
            },
            {
              "id": "b",
              "text": "The Landlord shall pay for the Repairs that are listed in the attached schedule.",
              "valid": false,
              "feedback": "הנוסח תקין דקדוקית, אבל בלי פסיק התיאור בוחר, ויוצא כאילו רק חלק מהתיקונים מפורטים ברשימה, והמשכיר ישלם רק עליהם. התיקונים כבר מוגדרים בחוזה, והכוונה היא שהמשכיר ישלם על כולם."
            },
            {
              "id": "c",
              "text": "The Landlord shall pay for the Repairs, that are listed in the attached schedule.",
              "valid": false,
              "feedback": "הפסיק מתאים לכוונה, כי התיאור רק מוסיף מידע. אבל אחרי פסיק תיאור לא מתחיל ב-that. התיקונים הם דברים, ולכן כותבים which."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו נסח סעיף בעצמך. הכוונה היא שהחברה תחזיר לעובד רק את ההוצאות שהמנהל אישר בכתב. אלה המונחים שתצטרך:\n\n- the Company, החברה\n- the Employee, העובד\n- the Manager, המנהל\n- reimburse, להחזיר הוצאות\n\nענה על שתי שאלות:\n\n1. איך תכתוב את הסעיף באנגלית, במשפט אחד?\n2. למה יש או אין בסעיף שכתבת פסיק לפני התיאור? ענה בעברית, במשפט אחד.",
          "model": "The Company shall reimburse the Employee for the expenses that the Manager has approved in writing.\n\nהתיאור בוחר רק חלק מההוצאות, אלה שהמנהל אישר, ולכן הוא בא בלי פסיק. עם פסיק הוא היה רק מוסיף מידע, והחברה הייתה צריכה להחזיר את כל ההוצאות.",
          "rubric": [
            "אין פסיק לפני התיאור של ההוצאות.",
            "התיאור מתחיל במילה that או which, או בא בלי מילה פותחת, אבל לא מתחיל במילה what.",
            "בסעיף כתוב shall, כי הוא מטיל חובה על החברה.",
            "המשפט בעברית אומר שהתיאור בוחר רק חלק מההוצאות, ולכן מגביל את הסעיף."
          ],
          "alternatives": [
            {
              "text": "The Company shall reimburse the Employee for expenses which the Manager has approved in writing.",
              "when": "גם which בלי פסיק נכונה בתיאור שבוחר, אבל בניסוח משפטי מעדיפים לרוב את that"
            },
            {
              "text": "The Company shall reimburse the Employee only for expenses that the Manager approved in writing.",
              "when": "המילה only, ״רק״, מדגישה את ההגבלה. היא לא חובה, כי התיאור בלי פסיק כבר מגביל את הסעיף"
            },
            {
              "text": "The Company shall reimburse the Employee for the expenses the Manager has approved in writing.",
              "when": "אפשר להשמיט את that, כי מיד אחריה בא מי שעושה את הפעולה, המנהל. בניסוח משפטי עדיף לכתוב אותה"
            }
          ]
        }
      ]
    },
    {
      "id": "en.preps.entitled",
      "lesson": "u06-l27",
      "at": {
        "question": "u06-l27-q1",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. השאלה כאן לא בודקת את המשפט עצמו, אלא את הדרך לבחור את המילה הקטנה.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "בחרת בצירוף entitled for. זה נשמע הגיוני, כאילו העובד זכאי ״בשביל״ משהו.\n\nאבל לפי מה בוחרים באנגלית את המילה הקטנה שבאה אחרי entitled?",
          "options": [
            {
              "id": "a",
              "text": "לפי המילה שלפניה. לומדים את entitled יחד עם המילה הקטנה שלו.",
              "valid": true,
              "feedback": "נכון. אחרי הרבה פעלים ותארים המילה הקטנה לא נבחרת לפי ההיגיון, אלא לפי המילה שלפניה, כמו בזוג depend on. עכשיו נסה שוב: איזו מילה קטנה באה בזוג אחד עם entitled?"
            },
            {
              "id": "b",
              "text": "לפי המשמעות: בודקים בשביל מה העובד זכאי, ובוחרים מילה קטנה שאומרת את זה.",
              "valid": false,
              "feedback": "כך בוחרים מילה קטנה כשהיא אומרת משהו בעצמה. למשל, המילה in יכולה לומר שהמפתחות נמצאים בתוך המגירה. אבל אחרי entitled המילה הקטנה קבועה, והיא לא נבחרת לפי המשמעות. לכן לומדים את entitled יחד עם המילה הקטנה שלו, כזוג אחד."
            },
            {
              "id": "c",
              "text": "לפי מה שנשמע טבעי, כי באנגלית אין כלל.",
              "valid": false,
              "feedback": "יש כלל, ולא צריך להסתמך על מה שנשמע טבעי: המילה הקטנה נקבעת לפי המילה שלפניה. לכן לומדים כל פועל ותואר כזה יחד עם המילה הקטנה שלו, כמו בזוג depend on, וכשלא בטוחים בודקים במילון."
            }
          ]
        }
      ]
    },
    {
      "id": "en.preps.email",
      "lesson": "u06-l27",
      "at": {
        "question": "u06-l27-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש. קודם תבחר משפט אחד, ואחר כך תתקן שני משפטים ממייל. בכל מקום צריך להחליט אם יש מילה קטנה, ואם כן, איזו.",
      "target": {
        "id": "en.dependent-prepositions",
        "version": 1,
        "family": "fixed-preposition"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "באיזה משפט כל המילים הקטנות במקומן?",
          "options": [
            {
              "id": "a",
              "text": "The buyer requested for a meeting to discuss the price.",
              "valid": false,
              "feedback": "הפועל request בא ישר לפני הדבר, בלי מילה קטנה, כמו ״ביקש פגישה״. לכן המילה for מיותרת כאן. החלק השני, discuss the price, תקין."
            },
            {
              "id": "b",
              "text": "The buyer requested a meeting to discuss the price.",
              "valid": true,
              "feedback": "נכון. שני הפעלים, request ו-discuss, באים ישר לפני הדבר, בלי מילה קטנה. המילה to שלפני discuss היא חלק מהפועל, ולא מילה קטנה שבאה לפני דבר. לכן זה הנוסח הנכון."
            },
            {
              "id": "c",
              "text": "The buyer requested a meeting to discuss about the price.",
              "valid": false,
              "feedback": "החלק הראשון תקין, אבל הפועל discuss בא ישר לפני הדבר, אף שבעברית ״דנים ב-״. לכן המילה about מיותרת כאן."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו תקן בעצמך. בשני המשפטים האלה, מתוך מייל לצד השני בעסקה, יש מילים קטנות שגויות:\n\nOur client is worried from the new terms. The final fee will depend in the number of hours, in accordance to clause 3.\n\n1. איך נראים שני המשפטים כשכל המילים הקטנות בהם נכונות?\n2. למה לא בוחרים את המילה הקטנה לפי העברית? ענה בעברית, במשפט אחד.",
          "model": "Our client is worried about the new terms. The final fee will depend on the number of hours, in accordance with clause 3.\n\nהמילה הקטנה נקבעת לפי המילה שלפניה, ולא לפי המשמעות או לפי העברית, ולכן לומדים כל מילה כזו יחד עם המילה הקטנה שלה.",
          "rubric": [
            "כתבתי worried about, ולא worried from.",
            "כתבתי depend on, ולא depend in.",
            "כתבתי in accordance with, ולא in accordance to.",
            "לא שיניתי מילים אחרות במשפטים.",
            "המשפט בעברית אומר שהמילה הקטנה נקבעת לפי המילה שלפניה."
          ],
          "alternatives": [
            {
              "text": "Our client is concerned about the new terms. The final fee will depend on the number of hours, in accordance with clause 3.",
              "when": "גם concerned about נכון, ובאותה מילה קטנה"
            }
          ]
        }
      ]
    },
    {
      "id": "en.linking.contrary",
      "lesson": "u06-l28",
      "at": {
        "question": "u06-l28-q1",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור למשפט על מיקום המשרד. בחרת בצירוף On the contrary, שפירושו ״להפך״. הצירוף הזה מתאים כשלפניו נדחה רעיון, ולכן כדאי לבדוק אם המשפט על המשרד דוחה רעיון.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "זה המשפט שבא לפני המקום החסר:\n\nThe new office is close to the court.\n\nהאם המשפט הזה דוחה רעיון כלשהו?",
          "options": [
            {
              "id": "a",
              "text": "לא. הוא רק אומר שהמשרד קרוב לבית המשפט.",
              "valid": true,
              "feedback": "נכון. אין במשפט not, ואין לפניו שאלה שעונים עליה ״לא״. הוא רק מתאר יתרון של המשרד, ולכן אין כאן ״להפך״. עכשיו בדוק שוב את האפשרויות: איזו מהן מוסיפה צד אחר, בלי לדחות שום רעיון?"
            },
            {
              "id": "b",
              "text": "כן. הוא דוחה את הרעיון ששכר הדירה נמוך.",
              "valid": false,
              "feedback": "המשפט על המשרד לא מדבר בכלל על שכר הדירה. שכר הדירה מופיע רק במשפט השני. המשפט הראשון רק אומר שהמשרד קרוב לבית המשפט, וזה יתרון. הוא לא דוחה שום רעיון, ולכן אין כאן ״להפך״."
            },
            {
              "id": "c",
              "text": "כן, כי המשפט שאחריו אומר משהו שלילי, ששכר הדירה גבוה.",
              "valid": false,
              "feedback": "המשפט השני אכן אומר משהו פחות טוב, אבל הוא לא ההפך של הראשון. שני הדברים נכונים יחד: המשרד קרוב לבית המשפט, ושכר הדירה גבוה. ״להפך״ מתאים כשלפניו נדחה רעיון, למשל עם not, או כשהוא עצמו עונה ״לא״ לאדם אחר. בשני המקרים בא אחריו ההפך של הרעיון, וזה לא קורה במשפטים על המשרד."
            }
          ]
        }
      ]
    },
    {
      "id": "en.linking.despite",
      "lesson": "u06-l28",
      "at": {
        "question": "u06-l28-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נמשיך עם המילים שמחברות רעיונות, במקרה חדש ממכתב לצד השני. בסוף תכתוב משפט אחד בשתי דרכים.",
      "target": {
        "id": "en.linking-words",
        "version": 1,
        "family": "although-despite"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "השלם את המשפט:\n\nThe company did not delay the payment. ___, it paid two weeks early.",
          "options": [
            {
              "id": "a",
              "text": "On the contrary",
              "valid": true,
              "feedback": "נכון. המשפט הראשון דוחה רעיון, ״החברה עיכבה את התשלום״. אחרי הצירוף בא ההפך שלו: החברה שילמה שבועיים מוקדם. לכן כותבים On the contrary."
            },
            {
              "id": "b",
              "text": "However",
              "valid": false,
              "feedback": "המילה However מוסיפה צד אחר, שמושך לכיוון אחר. אבל המשפט השני לא מושך לכיוון אחר. הוא מחזק את הראשון: החברה לא עיכבה את התשלום, ולהפך, היא שילמה מוקדם. לפני המקום החסר נדחה רעיון, ולכן כותבים On the contrary."
            },
            {
              "id": "c",
              "text": "Despite",
              "valid": false,
              "feedback": "אחרי Despite חייב לבוא דבר, ולכן היא לא עומדת לבד בתחילת משפט, עם פסיק אחריה. חוץ מזה, אין כאן ״למרות״. המשפט הראשון דוחה רעיון, ואחריו בא ההפך שלו, ולכן כותבים On the contrary."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו כתוב בעצמך. את המשפט הזה אפשר לכתוב באנגלית בשתי דרכים:\n\n״למרות העיכוב באישור של הבנק, נחתום ביום שני״.\n\n1. איך כותבים את המשפט באנגלית עם Despite?\n2. איך כותבים את אותו משפט באנגלית עם Although?",
          "model": "Despite the delay in the bank's approval, we will sign on Monday.\n\nAlthough the bank's approval was delayed, we will sign on Monday.",
          "rubric": [
            "אחרי Despite כתבתי דבר, למשל the delay, ולא משפט שלם. אם כתבתי משפט שלם, הוספתי לפניו את המילים the fact that.",
            "לא כתבתי of אחרי Despite.",
            "אחרי Although כתבתי משפט שלם: משהו, ואחריו פועל, כמו was delayed.",
            "אחרי החלק של ״למרות״ בא פסיק, ואחריו המשפט על החתימה ביום שני."
          ],
          "alternatives": [
            {
              "text": "Despite the bank's delay in giving its approval, we will sign on Monday.",
              "when": "גם במשפט הזה בא דבר אחרי Despite, והוא the bank's delay. הפועל giving מקבל ing, כי הוא בא אחרי המילה הקטנה in"
            },
            {
              "text": "Although the bank was late with its approval, we will sign on Monday.",
              "when": "אחרי Although בא משפט שלם, the bank was late, ולכן גם זה נכון"
            }
          ]
        }
      ]
    },
    {
      "id": "en.parallel.audit",
      "lesson": "u06-l29",
      "at": {
        "question": "u06-l29-q3",
        "on": "wrong",
        "option": "b"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נבדוק את המשפט שבחרת באותה דרך שבודקים כל זוג: מה בא מיד אחרי כל אחת משתי המילים.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט שבחרת כתוב:\n\nThe audit not only found errors in the invoices but also in the contracts.\n\nמה בא מיד אחרי not only, ומה בא מיד אחרי but also?",
          "options": [
            {
              "id": "a",
              "text": "אחרי not only בא פועל, found, ואחרי but also באה מילה קטנה, in.",
              "valid": true,
              "feedback": "נכון. פועל ומילה קטנה הם לא אותו סוג, ולכן שני החצאים לא נפתחים באותה צורה. עכשיו חפש את הנוסח שבו מה שבא אחרי not only, ומה שבא אחרי but also, הם מאותו סוג."
            },
            {
              "id": "b",
              "text": "אחרי שתיהן באה אותה מילה קטנה, in.",
              "valid": false,
              "feedback": "המילה in מופיעה בשני החצאים, אבל בחצי הראשון היא לא באה מיד אחרי not only. מיד אחרי not only בא הפועל found, ורק אחריו באות המילים errors in. לכן החצי הראשון נפתח בפועל, והחצי השני נפתח במילה קטנה."
            },
            {
              "id": "c",
              "text": "אחרי שתיהן בא דבר, החשבוניות בחצי הראשון והחוזים בחצי השני.",
              "valid": false,
              "feedback": "החשבוניות והחוזים הם אכן דברים, אבל הם לא באים מיד אחרי not only ומיד אחרי but also. מיד אחרי not only בא הפועל found, ומיד אחרי but also באה המילה הקטנה in. את הבדיקה עושים על המילה שבאה מיד אחרי כל אחת משתי המילים של הזוג."
            }
          ]
        }
      ]
    },
    {
      "id": "en.parallel.draft",
      "lesson": "u06-l29",
      "at": {
        "question": "u06-l29-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש עם זוג של מילים, ואחר כך תתקן בעצמך שני משפטים מטיוטה.",
      "target": {
        "id": "en.parallel-structure",
        "version": 1,
        "family": "pair-halves"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "השלם את המשפט מתוך חוזה שכירות:\n\nThe notice must be sent both to the tenant ___ the guarantor.",
          "options": [
            {
              "id": "a",
              "text": "and to",
              "valid": true,
              "feedback": "נכון. ההודעה נשלחת לשוכר וגם לערב שלו. אחרי both באה המילה הקטנה to, ולכן גם אחרי and באה to. כך שני החצאים נפתחים במילה קטנה."
            },
            {
              "id": "b",
              "text": "and",
              "valid": false,
              "feedback": "עם and לבד, החצי הראשון נפתח במילה קטנה, to, והחצי השני נפתח בדבר, the guarantor. שני החצאים לא באותה צורה. כאן המילה to כתובה אחרי both, ולא לפניה, ולכן צריך לכתוב אותה גם אחרי and."
            },
            {
              "id": "c",
              "text": "or to",
              "valid": false,
              "feedback": "המילה both באה עם and, ולא עם or. ההודעה נשלחת לשני האנשים, ולא רק לאחד מהם."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו תקן בעצמך. בכל אחד משני המשפטים האלה, מתוך טיוטה של מייל ללקוח, יש זוג ששני החצאים שלו לא נפתחים באותה צורה:\n\nThe court criticized both the seller's conduct and for his delay.\n\nThe buyer may either cancel the order or asking for a refund.\n\n1. איך תכתוב מחדש את המשפט על בית המשפט?\n2. מה תיקנת במשפט על בית המשפט, ולמה? ענה בעברית, במשפט אחד.\n3. איך תכתוב מחדש את המשפט על הקונה?\n4. מה תיקנת במשפט על הקונה, ולמה? ענה בעברית, במשפט אחד.",
          "model": "The court criticized both the seller's conduct and his delay.\n\nבמשפט על בית המשפט מחקתי את for, כי אחרי both בא דבר, ולכן גם אחרי and צריך לבוא דבר.\n\nThe buyer may either cancel the order or ask for a refund.\n\nבמשפט על הקונה כתבתי ask, כי אחרי either בא הפועל כמו שהוא, cancel, ולכן גם אחרי or בא הפועל כמו שהוא.",
          "rubric": [
            "במשפט על בית המשפט שני החצאים נפתחים באותה צורה. או שאחרי both ואחרי and בא דבר, או שכתבתי את המוכר מיד אחרי criticized, ואז שני החצאים נפתחים ב-for.",
            "במשפט על הקונה כתבתי אחרי or פועל בלי ing ובלי to, כמו cancel.",
            "שמרתי על הזוגות עצמם, ולא החלפתי את and או את or במילה אחרת.",
            "ההסבר בעברית אומר בכל משפט מה בא אחרי המילה הראשונה בזוג, ולכן מה צריך לבוא אחרי השנייה."
          ],
          "alternatives": [
            {
              "text": "The buyer may either cancel the order or request a refund.",
              "when": "גם request נכון, ובלי for אחריו, כמו שראית בשיעור 27"
            },
            {
              "text": "The court criticized both the seller's conduct and the seller's delay.",
              "when": "אפשר לחזור על the seller's במקום his. גם כך שני החצאים נפתחים בדבר"
            },
            {
              "text": "The court criticized the seller both for his conduct and for his delay.",
              "when": "גם זה נכון. כאן בית המשפט ביקר את המוכר, ושני החצאים נפתחים באותה מילה קטנה, for, שפירושה כאן ״על״"
            }
          ]
        }
      ]
    }
  ]
}
```
