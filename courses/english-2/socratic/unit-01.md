# שאלות המשך סוקרטיות ביחידה 1

הקובץ מוסיף רצפים לשיעורים 2 ו-3. לשיעור 1 כבר יש שלושה רצפים ב-`socratic.md`, ואין בהם צעד כתיבה, ולכן נוסף לו כאן רצף אחד של כתיבה. בכל רצף יש צעד אחד בלבד. רק גוש `academy-socratic` נקרא, והטקסט שמחוצה לו מיועד לכותבים.

- **שיעור 1, אחרי שאלה 6:** משימת כתיבה של שני משפטים עם נושא ארוך, עם הסבר בעברית איזו מילה קבעה את הפועל.
- **שיעור 2, אחרי טעות בשאלה 1 (אפשרות א׳):** צעד אחד אחורה, אל הפירוש של a number of, לפני הניסיון השני. הטעות הצפויה היא לסמוך על בדיקת הכיסוי, שמשאירה A number.
- **שיעור 2, אחרי שאלה 5:** משימת כתיבה של שני משפטים, עם each of ועם a number of, והסבר בעברית איזו מילה קבעה את הפועל.
- **שיעור 3, אחרי תשובה נכונה בשאלה 4:** למה pay בלי s אחרי must. המסיחים הם ״כי זה חוזה״ ו״כי זו חובה״.
- **שיעור 3, אחרי שאלה 2:** משימת כתיבה של מייל קצר עם shall, should ו-will.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.quantity.number-step",
      "lesson": "u01-l02",
      "at": {
        "question": "u01-l02-q1",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה, אל המשפט על הלקוחות שהתלוננו על התעריפים החדשים. שאלת ההמשך הזאת לא בודקת את כל המשפט, אלא רק את הצירוף שפותח אותו.",
      "target": {
        "id": "en.quantity-agreement",
        "version": 1,
        "family": "number-of-step"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "החלק הראשון של המשפט מתחיל במילים האלה:\n\nA number of clients\n\nמה פירוש הצירוף הזה, ועל מי הוא מדבר?",
          "hints": [
            "נסה לתרגם את הצירוף לעברית, ולשאול מי התלונן לפי החלק הראשון."
          ],
          "options": [
            {
              "id": "a",
              "text": "פירושו ״כמה לקוחות״, והוא מדבר על הלקוחות עצמם.",
              "valid": true,
              "feedback": "נכון. הצירוף a number of פירושו ״כמה״, ולכן מי שהתלוננו הם הלקוחות, כמה אנשים. עכשיו בדוק שוב את האפשרויות: איזה פועל מתאים לחלק הראשון, כשהנושא הוא הלקוחות?"
            },
            {
              "id": "b",
              "text": "פירושו ״המספר של הלקוחות״, והוא מדבר על מספר אחד.",
              "valid": false,
              "feedback": "״המספר של הלקוחות״ הוא הפירוש של צירוף אחר, the number of. במשפט על הלקוחות כתוב a לפני number, ולכן הצירוף פירושו ״כמה״. מי שהתלוננו הם הלקוחות, ולא מספר, ולכן המשפט מדבר על הלקוחות עצמם."
            },
            {
              "id": "c",
              "text": "אם מכסים את המילים שאחרי number, נשאר A number, ולכן הוא מדבר על מספר אחד.",
              "valid": false,
              "feedback": "בצירוף הזה בדיקת הכיסוי מטעה. הצירוף a number of הוא צירוף אחד, שפירושו ״כמה״, והפועל מתאים למילה שבאה אחריו. לכן המשפט מדבר על הלקוחות, ולא על המילה number."
            }
          ]
        }
      ]
    },
    {
      "id": "en.quantity.one-of-write",
      "lesson": "u01-l02",
      "at": {
        "question": "u01-l02-q5",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נמשיך מהשאלה על כל אחד מהשותפים. עכשיו תכתוב בעצמך שני משפטים על דירקטורים, ובכל אחד מהם תחליט איך כותבים את הפועל.",
      "target": {
        "id": "en.quantity-agreement",
        "version": 1,
        "family": "each-one-of"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב שני משפטים באנגלית למייל ללקוח, אחרי ישיבת הדירקטוריון. בשני המשפטים בחר בין has לבין have, ואחרי כל משפט כתוב בעברית איזו מילה קבעה את הבחירה.\n\nאפשר להיעזר במילים האלה: director, receive the draft, ask for changes.\n\n1. איך תספר שכל אחד מהדירקטורים קיבל את הטיוטה? השתמש בצירוף each of.\n2. איך תספר שכמה דירקטורים ביקשו שינויים? השתמש בצירוף a number of.",
          "model": "1. Each of the directors has received the draft.\n\nכל אחד מהדירקטורים קיבל את הטיוטה לחוד, ולכן has. את זה קבעה המילה each.\n\n2. A number of directors have asked for changes.\n\nהצירוף פירושו ״כמה״, והמשפט מדבר על הדירקטורים עצמם, ולכן have. את זה קבעה המילה a שלפני number.",
          "rubric": [
            "במשפט עם each of הפועל ביחיד, has, אף שאחרי of בא שם ברבים.",
            "במשפט עם a number of הפועל ברבים, have, כי הוא מתאים למילה שבאה אחרי of.",
            "בהסבר בעברית כתוב שבמשפט הראשון המילה each קבעה את הפועל. במשפט השני נכון לכתוב שקבעה המילה a שלפני number, וגם נכון לכתוב שקבעה המילה directors שבאה אחרי of.",
            "לא כתבת בטעות the number of במקום a number of, כי המשמעות הייתה משתנה ל״המספר של הדירקטורים״."
          ],
          "alternatives": [
            {
              "text": "Each of the directors received the draft.",
              "when": "גם זה תקין, אבל בעבר הפועל לא משתנה לפי הנושא, ולכן אין כאן בחירה בין has לבין have. כדאי לנסות גם נוסח עם has, כדי לתרגל את הבחירה"
            },
            {
              "text": "A number of the directors have requested changes.",
              "when": "גם כשהמילה the באה לפני הדירקטורים, וגם כשבוחרים פועל אחר, כמו requested, הצירוף עדיין פירושו ״כמה״, ולכן הפועל נשאר ברבים"
            }
          ]
        }
      ]
    },
    {
      "id": "en.aux.must-why",
      "lesson": "u01-l03",
      "at": {
        "question": "u01-l03-q4",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "בחרת במשפט שיש בו טעות. עכשיו נבדוק שגם הסיבה לטעות ברורה, כי אותה סיבה תעזור לך גם במשפטים אחרים.",
      "target": {
        "id": "en.auxiliaries",
        "version": 1,
        "family": "modal-base-reason"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט השגוי כתוב:\n\nThe tenant must pays the rent by the fifth of each month.\n\nלמה צריך pay, בלי s, אף שהשוכר הוא נושא ביחיד?",
          "options": [
            {
              "id": "a",
              "text": "כי הפועל בא אחרי must, ואחרי פועל עזר הנושא לא קובע את הצורה.",
              "valid": true,
              "feedback": "נכון. כשיש לפני הפועל פועל עזר, כמו must, הצורה של הפועל לא נקבעת לפי הנושא, אלא לפי פועל העזר. לכן כותבים pay בצורת הבסיס, גם כשמדובר בשוכר אחד."
            },
            {
              "id": "b",
              "text": "כי זה משפט מתוך חוזה, ובסעיף של חוזה הפועל לא מקבל s גם כשהנושא ביחיד.",
              "valid": false,
              "feedback": "גם בחוזה הפועל מקבל s כשאין לפניו פועל עזר. למשל, המשפט הזה תקין:\n\nThe tenant pays the rent by the fifth of each month. ✓\n\nהפועל בא בלי s בגלל המילה must שלפניו, ולא בגלל סוג המסמך."
            },
            {
              "id": "c",
              "text": "כי must מביעה חובה, ואחרי מילה של חובה הפועל בא בלי s.",
              "valid": false,
              "feedback": "החובה היא לא הסיבה. גם אחרי will, שאומרת שמשהו יקרה בעתיד ולא מטילה חובה, הפועל בא בלי s:\n\nShe will send the draft. ✓\n\nמה שקובע הוא שלפני הפועל בא פועל עזר כמו must או will. אחרי מילים כאלה הפועל בא בצורת הבסיס, גם כשהן לא מטילות חובה."
            }
          ]
        }
      ]
    },
    {
      "id": "en.aux.shall-email",
      "lesson": "u01-l03",
      "at": {
        "question": "u01-l03-q2",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נמשיך מהשאלה על המילה shall במייל יומיומי. עכשיו תכתוב בעצמך מייל מקצועי קצר, שיש בו גם חובה מתוך חוזה, גם המלצה וגם הודעה על מה שיקרה מחר.",
      "target": {
        "id": "en.auxiliaries",
        "version": 1,
        "family": "shall-should-will"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב מייל קצר באנגלית ללקוח ששוכר משרד ורוצה לעזוב אותו. כתוב משפט אחד לכל סעיף, ובכל משפט בחר את פועל העזר שמתאים למשמעות.\n\nאפשר להיעזר במילים האלה: under clause 6, the Tenant, the Landlord, give 60 days' notice, send the notice, a draft of the notice.\n\n1. איך תכתוב שלפי סעיף 6 השוכר חייב לתת לבעל הבית הודעה 60 יום מראש?\n2. איך תמליץ ללקוח לשלוח את ההודעה השבוע?\n3. איך תודיע לו שמחר תשלח לו טיוטה של ההודעה?",
          "model": "1. Under clause 6, the Tenant shall give the Landlord 60 days' notice.\n\n2. In my view, you should send the notice this week.\n\n3. We will send you a draft of the notice tomorrow.",
          "rubric": [
            "במשפט שמוסר את הסעיף כתבת shall, או must, כי הוא מטיל חובה על השוכר.",
            "במשפט שבו אתה ממליץ ללקוח כתבת should, או ניסוח אחר של המלצה, ולא shall.",
            "במשפט על מה שתעשה מחר כתבת will.",
            "אחרי shall או must, אחרי should ואחרי will כתבת את הפועל בצורת הבסיס, בלי s ובלי to, למשל give ו-send. אם המלצת בניסוח כמו I recommend that you, גם אחריו בא send בצורת הבסיס."
          ],
          "alternatives": [
            {
              "text": "Under clause 6, the Tenant must give the Landlord 60 days' notice.",
              "when": "גם must מקובלת בחוזים חדשים כדי לומר שזו חובה. אם החוזה עצמו כתוב עם shall, עדיף לשמור על המילה שלו"
            },
            {
              "text": "I recommend that you send the notice this week.",
              "when": "גם זו המלצה, אף שאין בה should. העיקר הוא שלא כתבת shall, כי אז ההמלצה נשמעת כמו הוראה. ובכל זאת, בשיעור הזה מתרגלים את should, ולכן כדאי לנסות גם נוסח איתה"
            },
            {
              "text": "I will send you a draft of the notice tomorrow.",
              "when": "גם בגוף ראשון ביחיד, I, הפועל שאחרי will בא בצורת הבסיס"
            },
            {
              "text": "Under clause 6, the Tenant shall give the Landlord notice 60 days in advance.",
              "when": "גם בניסוח הזה shall מטילה את החובה, והפועל give בא בצורת הבסיס"
            }
          ]
        }
      ]
    },
    {
      "id": "en.head.long-subject-write",
      "lesson": "u01-l01",
      "at": {
        "question": "u01-l01-q6",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נמשיך מהשאלה על המנהל שמאשר את החשבוניות. עכשיו תכתוב בעצמך שני משפטים עם נושא ארוך, ותסביר איזו מילה קבעה את הפועל בכל אחד מהם.",
      "target": {
        "id": "en.head-reason",
        "version": 1,
        "family": "head-write"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב שני משפטים באנגלית למייל ללקוח. בכל משפט צריך להיות נושא ארוך, עם תוספת בין הנושא לבין הפועל, והפועל be בזמן הווה.\n\nאפשר להיעזר במילים האלה: draft, agreement, the buyer's lawyers, send, incomplete, terms, loan, the bank, offer, clear.\n\n1. איך תכתוב באנגלית שהטיוטה של ההסכם, שעורכי הדין של הקונה שלחו אתמול, לא שלמה?\n2. איזו מילה קבעה את צורת הפועל במשפט על הטיוטה? הסבר בעברית.\n3. איך תכתוב באנגלית שהתנאים של ההלוואה, שהבנק הציע, ברורים?\n4. איזו מילה קבעה את צורת הפועל במשפט על תנאי ההלוואה? הסבר בעברית.",
          "model": "1. The draft of the agreement that the buyer's lawyers sent yesterday is incomplete.\n\n2. המילה draft קבעה את הפועל. מה שלא שלם הוא הטיוטה, טיוטה אחת, ולכן is.\n\n3. The terms of the loan that the bank offered are clear.\n\n4. המילה terms קבעה את הפועל. מה שברור הם התנאים, כמה דברים, ולכן are.",
          "rubric": [
            "במשפט הראשון כתבת is, כי הנושא הוא הטיוטה, טיוטה אחת, ולא עורכי הדין.",
            "במשפט השני כתבת are, כי הנושא הוא התנאים, ולא הבנק או ההלוואה.",
            "בהסבר בעברית ציינת את המילה שנשארת אחרי הכיסוי, draft או terms, ולא את המילה שקרובה לפועל.",
            "הפועל שבתוך התוספת, למשל sent או offered, לא השפיע על הבחירה בין is לבין are."
          ],
          "alternatives": [
            {
              "text": "The draft agreement that the buyer's lawyers sent us yesterday is incomplete.",
              "when": "גם בלי of הנושא הוא הטיוטה, ולכן is"
            },
            {
              "text": "The loan terms that the bank offered are clear.",
              "when": "גם כאן הנושא הוא התנאים, ברבים, ולכן are. המילה loan רק מתארת אותם"
            },
            {
              "text": "The draft of the agreement that the buyer's lawyers sent yesterday is not complete.",
              "when": "גם הניסוח הזה אומר שהטיוטה לא שלמה. הפועל עדיין is, כי הנושא הוא הטיוטה"
            }
          ]
        }
      ]
    }
  ]
}
```
