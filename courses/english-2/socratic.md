# שאלות המשך סוקרטיות בקורס (חבילה ו, פיילוט)

הקובץ מגדיר רצפים קצרים של שאלות המשך בתוך שיעורי תרגול. הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים.

- **שתי הבחנות בפיילוט:** מציאת הנושא במשפט ארוך (שיעור 1), וצורת הבסיס אחרי המלצה עם that (שיעור 8).
- **אחרי תשובה נכונה:** שאלת ״למה?״, שמבחינה בין תשובה נכונה לבין הנמקה נכונה, ואחריה שינוי של נתון אחד ומקרה חדש.
- **אחרי טעות צפויה:** צעד אחד אחורה, עם רמזים מדורגים, לפני הניסיון השני. השאלה לא מגלה את התשובה לשאלה המקורית.
- **לפני ההסבר:** ניבוי אחד, בלי ציון.
- **תשובה פתוחה:** הלומד כותב, משווה לתשובת מופת ומסמן בעצמו לפי מחוון. האפליקציה לא בודקת את מה שנכתב.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.head.predict",
      "lesson": "u01-l01",
      "at": {
        "explain": true
      },
      "purpose": "predict",
      "intro": "לפני שנתחיל, נסה לנחש. אין כאן ציון. בהסבר תראה איך מוצאים את המילה שקובעת את צורת הפועל.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "איזו צורה נראית לך נכונה במשפט הזה?\n\nThe box of old letters ___ in the closet.",
          "options": [
            {
              "id": "a",
              "text": "is",
              "valid": true,
              "feedback": "זה הניחוש הנכון. מה שנמצא בארון הוא הקופסה, קופסה אחת. בהסבר תראה איך מוצאים בכל משפט ארוך את המילה שקובעת את צורת הפועל."
            },
            {
              "id": "b",
              "text": "are",
              "valid": false,
              "feedback": "זה ניחוש טבעי, כי המילה letters, ברבים, באה ממש לפני המקום הריק. אבל מה שנמצא בארון הוא הקופסה, קופסה אחת, ולכן הפועל הוא is. בהסבר תראה איך מוצאים בכל משפט ארוך את המילה שקובעת את צורת הפועל."
            }
          ]
        }
      ]
    },
    {
      "id": "en.head.why",
      "lesson": "u01-l01",
      "at": {
        "question": "u01-l01-q2",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "בחרת במשפט הנכון. עכשיו נבדוק שגם הדרך שהובילה אותך אליו נכונה, כי אותה דרך תצטרך גם במשפט הבא.",
      "target": {
        "id": "en.head-reason",
        "version": 1,
        "family": "noun-preposition"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "מה קבע את הצורה is במשפט הנכון?\n\nThe list of documents that you sent us is incomplete.",
          "options": [
            {
              "id": "a",
              "text": "מה שלא שלם הוא הרשימה, ולא המסמכים, ולכן הפועל מתאים לרשימה אחת.",
              "valid": true,
              "feedback": "נכון. הפועל מתאים לנושא, ולא למילה שקרובה אליו. כשמכסים את of documents that you sent us נשאר The list, ולכן הפועל הוא is."
            },
            {
              "id": "b",
              "text": "הפועל מתאים תמיד למילה הראשונה במשפט, The list.",
              "valid": false,
              "feedback": "במשפט על רשימת המסמכים הנושא נמצא בתחילת המשפט, ולכן הכלל הזה הוביל לתשובה נכונה, אבל רק במקרה. בתרגיל הסימון ראית משפט שמתחיל בתוספת:\n\nIn the current draft, the terms of the lease are unclear.\n\nהמילה הראשונה בו היא In, והנושא הוא terms. הדרך הבטוחה היא לכסות את התוספות. במשפט על רשימת המסמכים נשאר The list, רשימה אחת, ולכן הפועל הוא is."
            },
            {
              "id": "c",
              "text": "המשפט נשמע טוב יותר עם is.",
              "valid": false,
              "feedback": "תחושה כזאת עוזרת לפעמים, אבל במשפט ארוך היא מטעה, כי האוזן נצמדת למילה הקרובה. הדרך הבטוחה היא לכסות את המילים שבאמצע. נשאר The list, רשימה אחת, ולכן הפועל הוא is."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "typed",
          "change": "הנושא השתנה, וגם התוספת שבאמצע השתנתה.",
          "prompt": "הקלד את הפועל be בזמן הווה, בצורה שמתאימה לנושא:\n\nThe lists in the file that the client sent us ___ incomplete.",
          "accept": [
            "are"
          ],
          "hints": [
            "כסה את המילים שבין The lists לבין המקום הריק. מה נשאר?"
          ],
          "explanation": "כשמכסים את in the file that the client sent us נשאר The lists, כלומר כמה רשימות. הנושא הוא ברבים, ולכן הפועל הוא are. המילה הקרובה למקום הריק, us, והמילה client שלפניה לא קובעות את הצורה. הן חלק מהתוספת."
        },
        {
          "id": "s3",
          "kind": "typed",
          "prompt": "ועכשיו משפט חדש. הקלד את הפועל be בזמן הווה, בצורה שמתאימה לנושא:\n\nThe quality of these reports ___ getting better.",
          "accept": [
            "is"
          ],
          "hints": [
            "על מה המשפט מדבר: על האיכות של הדו״חות, או על הדו״חות עצמם?",
            "כסה את המילים of these reports. מה שנשאר הוא The quality, איכות אחת."
          ],
          "explanation": "מה שמשתפר הוא האיכות, The quality. זה נושא ביחיד, ולכן הפועל הוא is. המילה reports היא ברבים, אבל היא רק תוספת שמסבירה של מה האיכות."
        }
      ]
    },
    {
      "id": "en.head.near",
      "lesson": "u01-l01",
      "at": {
        "question": "u01-l01-q2",
        "on": "wrong",
        "option": "c"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. השאלה הזאת לא בודקת את המשפט עצמו, אלא את הדרך למצוא את הנושא.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט שבחרת כתוב:\n\nThe list of documents that you sent us are incomplete.\n\nלפי המשפט, מה בדיוק לא שלם?",
          "hints": [
            "נסה לכסות את המילים of documents that you sent us, ולקרוא את מה שנשאר."
          ],
          "options": [
            {
              "id": "a",
              "text": "הרשימה, The list.",
              "valid": true,
              "feedback": "נכון. מה שלא שלם הוא הרשימה, והיא הנושא. עכשיו בדוק שוב את שלוש האפשרויות: איזה פועל מתאים לרשימה אחת?"
            },
            {
              "id": "b",
              "text": "המסמכים, documents.",
              "valid": false,
              "feedback": "המסמכים הם מה שנמצא ברשימה, אבל המשפט אומר שהרשימה עצמה לא שלמה: חסר בה משהו. כסה את המילים שבאמצע, ותראה שנשאר The list."
            }
          ]
        }
      ]
    },
    {
      "id": "en.base.why",
      "lesson": "u02-l08",
      "at": {
        "question": "u02-l08-q1",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "ענית נכון. נבדוק גם את הסיבה, כי יש כלל דומה שנשמע נכון ומוביל לטעות.",
      "target": {
        "id": "en.base-reason",
        "version": 1,
        "family": "recommend-that"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "למה כתוב accept, בלי s, אף שמדובר בלקוח אחד?",
          "options": [
            {
              "id": "a",
              "text": "המשפט מתאר מה אנחנו ממליצים שהלקוח יעשה, ולא מה שהוא עושה בפועל.",
              "valid": true,
              "feedback": "נכון. זו המלצה, ולכן הפועל בא בצורת הבסיס. במשפט שמתאר מה הלקוח עושה בפועל היה צריך accepts."
            },
            {
              "id": "b",
              "text": "אחרי המילה that הפועל בא תמיד בלי s.",
              "valid": false,
              "feedback": "זה כלל רחב מדי. כשהמילה that באה אחרי פועל כמו know או say, המשפט מתאר עובדה, והפועל מתאים לנושא כרגיל. צורת הבסיס באה רק כשהמילה that באה אחרי פועל של המלצה, הצעה או דרישה."
            },
            {
              "id": "c",
              "text": "כי הפעולה עוד לא קרתה. היא משהו שיקרה בעתיד.",
              "valid": false,
              "feedback": "גם במשפט הבא הפעולה עוד לא קרתה, ובכל זאת הפועל בא בו עם s, בצורה accepts. הנה המשפט:\n\nWe hope that the client accepts the offer.\n\nהמשפט הזה אומר מה אנחנו מקווים, ולא מה אנחנו ממליצים. לכן מה שקובע הוא לא אם הפעולה כבר קרתה, אלא אם המשפט ממליץ עליה. אחרי פעלים של המלצה, הצעה או דרישה הפועל בא בצורת הבסיס."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "typed",
          "change": "עכשיו הפועל הראשון הוא know במקום recommend, וגם סוף המשפט השתנה.",
          "prompt": "הקלד את הפועל accept בזמן הווה, בצורה שמתאימה למשפט:\n\nWe know that the client ___ every offer from this supplier.",
          "accept": [
            "accepts"
          ],
          "hints": [
            "האם המשפט אומר מה כדאי שהלקוח יעשה, או מה הוא עושה בפועל?"
          ],
          "explanation": "המשפט מתאר עובדה: הלקוח מקבל כל הצעה. זה משפט רגיל, שבו הלקוח הוא נושא ביחיד, ולכן הפועל הוא accepts, עם s. המילה that לבדה לא קובעת את הצורה. מה שקובע הוא אם המשפט ממליץ, מציע או דורש, או שהוא רק מתאר."
        },
        {
          "id": "s3",
          "kind": "open",
          "prompt": "כתוב משפט אחד באנגלית, שבו אתה ממליץ שהלקוח, the client, יעשה משהו. השתמש ב-recommend that.",
          "model": "We recommend that the client sign the agreement this week.",
          "rubric": [
            "אחרי that בא מי שיעשה את הפעולה, למשל the client.",
            "הפועל שאחריו בא בצורת הבסיס, בלי s ובלי to, למשל sign.",
            "הפועל recommend עצמו מתאים לנושא שלו: We recommend, או The firm recommends."
          ],
          "alternatives": [
            {
              "text": "We recommend that the board approve the budget.",
              "when": "גם board הוא נושא ביחיד, ובכל זאת approve בלי s"
            },
            {
              "text": "Our lawyer recommends that the client wait.",
              "when": "כאן recommends מקבל s, כי הנושא שלו הוא עורך דין אחד. אבל wait, שבא אחרי that, נשאר בלי s"
            },
            {
              "text": "We recommend that the client should sign the agreement.",
              "when": "גם זה תקין, אבל פחות נפוץ. הצורה בלי should טבעית יותר"
            }
          ]
        }
      ]
    }
  ]
}
```
