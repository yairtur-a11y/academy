# שאלות המשך סוקרטיות ביחידה 6

הקובץ מגדיר את הרצפים של שיעורי התרגול ביחידה 6 (שיעורים 25-29). הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא, והטקסט שמחוצה לו מיועד לכותבים. שיעור 30 הוא מבדק, ולכן אין בו רצפים.

- **שיעור 25, משפטי זיקה:** אחרי טעות בשאלה 3 (מי שבחר במשפט התקין על החברה), צעד אחורה: חברה היא גוף, ולכן which או that. אחרי שאלה 4, משימת כתיבה עם whose ועם תיאור שלא חוזר על השם.
- **שיעור 26, פסיקים:** אחרי תשובה נכונה בשאלה 1, שינוי של עובדה אחת (אחות אחת בלבד), והנימוק לפסיקים. אחרי שאלה 4, ניסוח של סעיף שמגביל.
- **שיעור 27, המילה הקטנה:** אחרי טעות entitled for בשאלה 1, צעד אחורה: לפי מה בוחרים את המילה הקטנה. אחרי שאלה 4, תיקון של מייל.
- **שיעור 28, מילים מחברות:** אחרי טעות On the contrary בשאלה 1, צעד אחורה: האם המשפט הראשון דוחה רעיון. אחרי שאלה 4, כתיבה של אותו משפט עם Despite ועם Although.
- **שיעור 29, זוגות:** אחרי טעות בשאלה 3 (not only לפני הפועל), צעד אחורה: מה בא מיד אחרי כל אחת משתי המילים. אחרי שאלה 4, תיקון של שני משפטים.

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
              "feedback": "הכלל הפוך: דווקא המילה that היא זו שלא פותחת תיאור אחרי פסיק. המילה which מתאימה לדברים גם בלי פסיקים, כמו בצירוף הזה:\n\nthe email which started the argument ✓\n\nלכן גם which וגם that נכונות כאן, כי חברה היא גוף ולא אדם."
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
      "intro": "עכשיו תכתוב בעצמך שני משפטים שיש בהם תיאור, אחד על לקוח ואחד על הסכם.",
      "target": {
        "id": "en.relative-clauses",
        "version": 1,
        "family": "whose"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית שני משפטים קצרים למייל לעמית:\n\n1. איך תספר שהלקוח שהחברה שלו נמכרה בשבוע שעבר רוצה להיפגש איתנו?\n\n2. איך תספר שההסכם שחתמנו עליו במרץ נגמר ביוני?\n\nאפשר להיעזר במילים האלה: client, company, sell, want, meet, agreement, sign, end.",
          "model": "1. The client whose company was sold last week wants to meet with us.\n\n2. The agreement that we signed in March ends in June.",
          "rubric": [
            "במשפט הראשון כתבתי whose, ומיד אחריה את מה ששייך ללקוח, company.",
            "לא כתבתי that ואחריה his, וגם לא את הקיצור who's.",
            "במשפט השני פתחתי את התיאור של ההסכם במילה that או which, או השמטתי אותה, ולא כתבתי what.",
            "לא הוספתי it אחרי signed, אף שבעברית אומרים ״שחתמנו עליו״."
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
      "intro": "בחרת במשפט הנכון על האח. עכשיו נשנה עובדה אחת, ונבדוק מה מכריע אם צריך פסיקים.",
      "steps": [
        {
          "id": "s2",
          "kind": "choice",
          "change": "עכשיו מדובר באחות, ויש רק אחת.",
          "prompt": "נניח שיש לך אחות אחת בלבד. לכן כתבת עליה עם פסיקים:\n\nMy sister, who works in Chicago, is an architect.\n\nלמה הפעם צריך פסיקים סביב התיאור?",
          "options": [
            {
              "id": "a",
              "text": "כי ״אחותי״ כבר אומר על מי מדובר, והתיאור רק מוסיף מידע.",
              "valid": true,
              "feedback": "נכון. יש לך אחות אחת. אם מוחקים את התיאור, עדיין מדובר באותה אחות, ולכן התיאור רק מוסיף מידע ובא בין פסיקים. לעומת זאת, במשפט על האח שגר בדנבר היו לך שלושה אחים, ובלי התיאור לא היה ברור על איזה אח מדובר."
            },
            {
              "id": "b",
              "text": "כי התיאור נמצא באמצע המשפט, ולא בסופו.",
              "valid": false,
              "feedback": "המקום של התיאור לא קובע אם צריך פסיקים. הוא קובע רק אם יהיה פסיק אחד או שניים, במשפט שכבר ידוע שצריך בו פסיקים. גם התיאור של האח בדנבר היה באמצע המשפט, ולא היו סביבו פסיקים. מה שהכריע הוא שיש לך אחות אחת, ולכן התיאור רק מוסיף מידע."
            },
            {
              "id": "c",
              "text": "כי בלי הפסיקים המשפט לא היה תקין מבחינה דקדוקית.",
              "valid": false,
              "feedback": "גם בלי הפסיקים המשפט תקין דקדוקית, אבל הוא אומר משהו אחר: שיש לך כמה אחיות, ושמדובר בזו שעובדת בשיקגו. הפסיקים נחוצים כי יש לך אחות אחת, והתיאור רק מוסיף עליה מידע."
            },
            {
              "id": "d",
              "text": "כי התיאור הוא על אדם, ולכן הוא מתחיל ב-who.",
              "valid": false,
              "feedback": "המילה who מתאימה לאדם גם בלי פסיקים, כמו במשפט על האח שגר בדנבר. היא לא קובעת אם יש פסיקים. מה שהכריע הוא שיש לך אחות אחת, ולכן התיאור רק מוסיף מידע."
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
      "intro": "בשאלה על המוכר והליקויים ראית שהפסיק קובע על מה הסעיף חל. עכשיו תנסח סעיף בעצמך.",
      "target": {
        "id": "en.relative-commas",
        "version": 1,
        "family": "contract-comma"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כוונת הצדדים היא שהחברה תחזיר לעובד רק את ההוצאות שהמנהל אישר בכתב, ולא כל הוצאה.\n\n1. איך תכתוב את הסעיף באנגלית, במשפט אחד?\n\n2. למה יש או אין בסעיף שכתבת פסיק לפני התיאור? ענה בעברית, במשפט אחד.\n\nאפשר להיעזר במילים האלה: the Company, the Employee, the Manager, reimburse, expenses, approve, in writing.",
          "model": "1. The Company shall reimburse the Employee for the expenses that the Manager has approved in writing.\n\n2. התיאור בוחר רק חלק מההוצאות, אלה שהמנהל אישר, ולכן הוא בא בלי פסיק. עם פסיק הוא היה רק מוסיף מידע, והחברה הייתה צריכה להחזיר את כל ההוצאות.",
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
      "intro": "נעבור למקרה חדש. הפעם תתקן בעצמך שני משפטים ממייל.",
      "target": {
        "id": "en.dependent-prepositions",
        "version": 1,
        "family": "fixed-preposition"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "בשני המשפטים האלה, מתוך מייל לצד השני בעסקה, יש מילים קטנות שגויות:\n\nOur client is worried from the new terms. The final fee will depend in the number of hours, in accordance to clause 3.\n\n1. איך נראים שני המשפטים כשכל המילים הקטנות בהם נכונות?\n2. למה לא בוחרים את המילה הקטנה לפי העברית? ענה בעברית, במשפט אחד.",
          "model": "1. Our client is worried about the new terms. The final fee will depend on the number of hours, in accordance with clause 3.\n\n2. המילה הקטנה נקבעת לפי המילה שלפניה, ולא לפי המשמעות או לפי העברית, ולכן לומדים כל מילה כזו יחד עם המילה הקטנה שלה.",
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
              "when": "גם concerned about נכון, והמילה הקטנה היא אותה מילה"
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
      "intro": "נמשיך עם ״למרות״, במשפט חדש ממכתב לצד השני. הפעם תכתוב אותו בעצמך, בשתי דרכים.",
      "target": {
        "id": "en.linking-words",
        "version": 1,
        "family": "although-despite"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "זה המשפט שאתה רוצה לכתוב:\n\n״למרות העיכוב באישור של הבנק, נחתום ביום שני״.\n\n1. איך כותבים את המשפט באנגלית עם Despite?\n\n2. איך כותבים את אותו משפט באנגלית עם Although?\n\nאפשר להיעזר במילים האלה: the bank, approval, delay, sign, Monday.",
          "model": "1. Despite the delay in the bank's approval, we will sign on Monday.\n\n2. Although the bank's approval was delayed, we will sign on Monday.",
          "rubric": [
            "אחרי Despite כתבתי דבר, למשל the delay, ולא משפט שלם. אם כתבתי משפט שלם, הוספתי לפניו את המילים the fact that.",
            "לא כתבתי of אחרי Despite.",
            "אחרי Although כתבתי משפט שלם, שיש בו גם נושא וגם פועל, כמו was delayed.",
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
      "intro": "נעבור למקרה חדש. הפעם תתקן בעצמך שני משפטים מטיוטה של מייל ללקוח.",
      "target": {
        "id": "en.parallel-structure",
        "version": 1,
        "family": "pair-halves"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "בכל אחד משני המשפטים האלה, מתוך טיוטה של מייל ללקוח, יש זוג ששני החצאים שלו לא נפתחים באותה צורה:\n\nThe court criticized both the seller's conduct and for his delay.\n\nThe buyer may either cancel the order or asking for a refund.\n\n1. איך תכתוב מחדש את המשפט על בית המשפט?\n2. מה תיקנת במשפט על בית המשפט, ולמה? ענה בעברית, במשפט אחד.\n3. איך תכתוב מחדש את המשפט על הקונה?\n4. מה תיקנת במשפט על הקונה, ולמה? ענה בעברית, במשפט אחד.",
          "model": "1. The court criticized both the seller's conduct and his delay.\n\n2. במשפט על בית המשפט מחקתי את for, כי אחרי both בא דבר, ולכן גם אחרי and צריך לבוא דבר.\n\n3. The buyer may either cancel the order or ask for a refund.\n\n4. במשפט על הקונה כתבתי ask, כי אחרי either בא הפועל כמו שהוא, cancel, ולכן גם אחרי or בא הפועל כמו שהוא.",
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
