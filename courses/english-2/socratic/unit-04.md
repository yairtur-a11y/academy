# שאלות המשך סוקרטיות ליחידה 4

הקובץ מגדיר רצפים קצרים לשיעורי התרגול 15-18. הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים. בשיעור 19, המבדק, אין רצפים.

- **בכל רצף יש צעד אחד.**
- **שיעור 15:** למה do נעלם בשאלה שבתוך משפט, וכתיבה של בקשה ושל דיווח על שאלה.
- **שיעור 16:** אחרי טעות בשאלה על unless, המשמעות של שלילה כפולה. אחר כך תרגום של שני משפטים, עם unless ועם as soon as.
- **שיעור 17:** למה יש will אחרי if שפירושה ״האם״, מול שתי סיבות שנשמעות נכונות. אחר כך כתיבה עם whether ועם when.
- **שיעור 18:** אחרי טעות ב-isn't it, בחירת הצורה של do. אחר כך כתיבה של שתי בקשות לאישור במייל רשמי.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.indq.why",
      "lesson": "u04-l15",
      "at": {
        "question": "u04-l15-q1",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "בחרת בתיקון הנכון. עכשיו נבדוק גם למה הוא נכון, כי ההסבר יעזור לך גם בבקשה הבאה שתכתוב.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט המתוקן אין do:\n\nCould you tell me where you keep the original agreement?\n\nמה הסיבה לכך?",
          "options": [
            {
              "id": "a",
              "text": "השאלה באה אחרי פתיחה, ולכן היא בנויה כמו משפט רגיל.",
              "valid": true,
              "feedback": "נכון. השאלה ״איפה אתם שומרים את ההסכם?״ באה אחרי הפתיחה Could you tell me, ולכן היא כבר לא בנויה כמו שאלה ישירה. לכן אין do, ו-you בא לפני keep, כמו במשפט רגיל."
            },
            {
              "id": "b",
              "text": "הפתיחה כבר שואלת שאלה, ובמשפט אחד אפשר לשאול רק שאלה אחת.",
              "valid": false,
              "feedback": "הכלל לא תלוי במספר השאלות. גם כשהפתיחה היא משפט רגיל, ולא שאלה, do לא מתווסף:\n\nI would like to know where you keep the original agreement. ✓\n\nמה שקובע הוא שהשאלה ״איפה?״ נמצאת בתוך משפט אחר, ולכן היא בנויה כמו משפט רגיל."
            },
            {
              "id": "c",
              "text": "אחרי המילה where לא כותבים do, גם בשאלה שעומדת לבד.",
              "valid": false,
              "feedback": "בשאלה שעומדת לבד do דווקא מתווסף אחרי where:\n\nWhere do you keep the original agreement? ✓\n\nמה שגורם ל-do להיעלם הוא לא where, אלא הפתיחה שלפני השאלה. אחרי הפתיחה השאלה בנויה כמו משפט רגיל."
            }
          ]
        }
      ]
    },
    {
      "id": "en.indq.client",
      "lesson": "u04-l15",
      "at": {
        "question": "u04-l15-q6",
        "on": "done"
      },
      "purpose": "transfer",
      "target": {
        "id": "en.indirect-questions",
        "version": 1,
        "family": "reported-question"
      },
      "intro": "עכשיו תכתוב בעצמך: בקשה מנומסת לעורך הדין של הצד השני, ומשפט שמספר על שאלה של הלקוח שלך.",
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית שני משפטים למייל לעורך הדין של הצד השני. ההסכם עוד לא נחתם, והלקוח שלך שאל אתמול על המסמכים המקוריים.\n\nאפשר להיעזר במילים האלה: let me know, sign the agreement, the original documents.\n\n1. איך תבקש ממנו בנימוס לדעת מתי הלקוח שלו יחתום על ההסכם?\n2. איך תספר לו שהלקוח שלך שאל אתמול איפה המסמכים המקוריים?",
          "model": "1. Could you let me know when your client will sign the agreement?\n\n2. Yesterday our client asked where the original documents were.",
          "rubric": [
            "במשפט הראשון, אחרי when, בא קודם your client, ואחריו will sign.",
            "במשפט הראשון אין do או did אחרי when, ו-will לא נעלם.",
            "במשפט השני, אחרי asked, הפועל עבר לזמן מוקדם יותר: are הפך ל-were.",
            "במשפט השני the original documents בא לפני were, ולא אחריו."
          ],
          "alternatives": [
            {
              "text": "Do you know when your client will sign the agreement?",
              "when": "גם פתיחה זו מתאימה לבקשה. אחריה השאלה בנויה באותו סדר רגיל"
            },
            {
              "text": "Yesterday our client asked where the original documents are.",
              "when": "מותר להשאיר are כשהמסמכים עדיין שם ברגע שאתה כותב, כמו בהעמקה של השיעור. הבחירה הבטוחה היא were"
            }
          ]
        }
      ]
    },
    {
      "id": "en.future.unless",
      "lesson": "u04-l16",
      "at": {
        "question": "u04-l16-q2",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. השאלה כאן היא על משפט אחר, שגם בו יש שלילה אחרי unless.",
      "steps": [
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "קרא את המשפט:\n\nUnless the client doesn't sign, we will cancel the meeting.\n\nמה המשפט אומר?",
          "options": [
            {
              "id": "a",
              "text": "שנבטל את הפגישה אם הלקוח יחתום.",
              "valid": true,
              "feedback": "נכון. המילה unless פירושה ״אם לא״, ו-doesn't מוסיף שלילה שנייה. יחד הן אומרות שנבטל אם לא יקרה שהלקוח לא יחתום, כלומר אם הלקוח יחתום. עכשיו חזור לטיוטה על השוכר, ובדוק אם היא אומרת את מה שהכותב רוצה לומר."
            },
            {
              "id": "b",
              "text": "שנבטל את הפגישה אם הלקוח לא יחתום.",
              "valid": false,
              "feedback": "קל לקרוא את המשפט כך, אבל לא זה מה שכתוב בו. המילה unless כבר אומרת ״אם לא״, ו-doesn't מוסיף שלילה שנייה. שתי השלילות הופכות את המשמעות: נבטל דווקא אם הלקוח יחתום. עכשיו חזור לטיוטה על השוכר, ובדוק אם היא אומרת את מה שהכותב רוצה לומר."
            },
            {
              "id": "c",
              "text": "שנבטל את הפגישה בכל מקרה.",
              "valid": false,
              "feedback": "יש כאן תנאי, ולכן הביטול לא יקרה בכל מקרה. המילה unless פירושה ״אם לא״, ו-doesn't מוסיף שלילה שנייה. שתי השלילות מבטלות זו את זו, ולכן התנאי הוא חיובי: נבטל אם הלקוח יחתום. עכשיו חזור לטיוטה על השוכר, ובדוק אם היא אומרת את מה שהכותב רוצה לומר."
            }
          ]
        }
      ]
    },
    {
      "id": "en.future.contract",
      "lesson": "u04-l16",
      "at": {
        "question": "u04-l16-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "target": {
        "id": "en.future-time-clauses",
        "version": 1,
        "family": "time-clause"
      },
      "intro": "עכשיו תכתוב בעצמך שני משפטים על העתיד, למייל ללקוח.",
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "תרגם לאנגלית שני משפטים ממייל ללקוח. את המשפט על ההלוואה כתוב עם unless.\n\nאפשר להיעזר במילים האלה: approve the loan, ask for an extension, the signed contract, the buyer.\n\n1. ״אם הבנק לא יאשר את ההלוואה עד יום שישי, נבקש דחייה״.\n2. ״נשלח לך את החוזה החתום ברגע שהקונה יחתום עליו״.",
          "model": "1. Unless the bank approves the loan by Friday, we will ask for an extension.\n\n2. We will send you the signed contract as soon as the buyer signs it.",
          "rubric": [
            "אחרי unless הפועל בהווה, approves, ובלי שלילה, כי unless כבר אומרת ״אם לא״.",
            "אחרי as soon as הפועל בהווה, signs, עם s, כי הקונה הוא אדם אחד.",
            "המילה will מופיעה רק בחלק שאומר מה נעשה: we will ask ו-We will send.",
            "כשהחלק של unless בא ראשון, יש אחריו פסיק."
          ],
          "alternatives": [
            {
              "text": "We will ask for an extension unless the bank approves the loan by Friday.",
              "when": "גם הסדר ההפוך תקין. כשהתוצאה באה ראשונה, בדרך כלל לא שמים פסיק"
            },
            {
              "text": "We will send you the signed contract once the buyer signs it.",
              "when": "גם once אומרת מתי משהו יקרה, ואחריה כותבים הווה"
            },
            {
              "text": "We will send you the signed contract as soon as the buyer has signed it.",
              "when": "הצורה has signed מדגישה שהחתימה תהיה גמורה לפני השליחה, כמו בהעמקה של השיעור"
            }
          ]
        }
      ]
    },
    {
      "id": "en.ifwhen.why",
      "lesson": "u04-l17",
      "at": {
        "question": "u04-l17-q2",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "ענית נכון. עכשיו נבדוק מה הוביל אותך לתשובה, כי יש שתי סיבות אחרות שנשמעות סבירות, אבל הן מובילות לטעות במשפטים אחרים.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "מה מראה שבמשפט הזה צריך will אחרי if?\n\nWe don't know yet if the court will grant the appeal next month.",
          "options": [
            {
              "id": "a",
              "text": "אפשר לשים ״האם״ במקום if, ויוצא משפט הגיוני.",
              "valid": true,
              "feedback": "נכון. ״אנחנו עוד לא יודעים האם בית המשפט יקבל את הערעור״ הוא משפט הגיוני. לכן if פותחת כאן שאלה, ובשאלה על העתיד כותבים will."
            },
            {
              "id": "b",
              "text": "המשפט נפתח בשלילה, don't know, ואחרי שלילה כותבים will.",
              "valid": false,
              "feedback": "השלילה לא קובעת אם כותבים will. במשפט הבא יש שלילה, ובכל זאת אחרי if בא הווה:\n\nWe won't sign if the bank rejects the loan. ✓\n\nכאן ״האם״ במקום if לא יוצר משפט הגיוני, ולכן if פותחת תנאי. מה שקובע הוא הפירוש של if, ולא השלילה."
            },
            {
              "id": "c",
              "text": "המילים next month מראות שמדובר בעתיד, ולכן כותבים will.",
              "valid": false,
              "feedback": "גם בתנאי מדברים לפעמים על העתיד, ובכל זאת כותבים בו הווה:\n\nIf the court grants the appeal next month, the client will get his money back. ✓\n\nהעתיד לבדו לא מכריע. מה שמכריע הוא הפירוש של if: כשפירושה ״האם״ היא פותחת שאלה, וכותבים will, וכשהיא פותחת תנאי כותבים הווה."
            }
          ]
        }
      ]
    },
    {
      "id": "en.ifwhen.email",
      "lesson": "u04-l17",
      "at": {
        "question": "u04-l17-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "target": {
        "id": "en.if-when",
        "version": 1,
        "family": "if-when-meaning"
      },
      "intro": "עכשיו תכתוב בעצמך שני משפטים למייל, אחד עם ״האם״ ואחד עם ״כאשר״.",
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "אתה כותב מייל לעורך הדין של הצד השני, ורוצה לכתוב בו שני משפטים באנגלית: שאלה מנומסת והבטחה.\n\nאפשר להיעזר במילים האלה: attend the meeting, send, the minutes, end.\n\n1. איך תשאל אותו באנגלית, בנימוס, האם הלקוח שלו יגיע לפגישה ביום שלישי?\n2. איך תבטיח לו באנגלית שתשלח לו את הפרוטוקול כאשר הפגישה תסתיים?\n3. מה פירוש המילה שקבעה את צורת הפועל בכל אחד משני המשפטים שכתבת? ענה בעברית, במשפט אחד.",
          "model": "1. Could you let me know whether your client will attend the meeting on Tuesday?\n\n2. I will send you the minutes when the meeting ends.\n\n3. במשפט הראשון whether פירושה ״האם״, ולכן כותבים will attend, ובמשפט השני when פירושה ״כאשר״, ולכן כותבים אחריה הווה, ends.",
          "rubric": [
            "במשפט הראשון יש whether או if שפירושה ״האם״, ואחריה צורה שמתאימה לעתיד: will attend, או is attending.",
            "במשפט הראשון your client בא לפני הפועל, בסדר של משפט רגיל.",
            "במשפט השני, אחרי when במובן ״כאשר״, הפועל בהווה: ends, ולא will end.",
            "ההסבר בעברית אומר מה פירוש המילה בכל משפט, ״האם״ או ״כאשר״, ולא רק את הכלל."
          ],
          "alternatives": [
            {
              "text": "Do you know if your client will attend the meeting on Tuesday?",
              "when": "גם if מתאימה כאן, כי אחרי Do you know ברור שפירושה ״האם״. במייל whether מונעת כל ספק"
            },
            {
              "text": "Could you let me know whether your client is attending the meeting on Tuesday?",
              "when": "הצורה is attending מתאימה כאן, כי באנגלית כותבים כך גם על דבר שכבר מתוכנן לעתיד, כמו הגעה לפגישה"
            },
            {
              "text": "I will send you the minutes when the meeting has ended.",
              "when": "הצורה has ended מדגישה שהפגישה תסתיים לפני השליחה, כמו בהעמקה של שיעור 16"
            },
            {
              "text": "I'll send you the minutes as soon as the meeting is over.",
              "when": "הצירוף as soon as פירושו ״ברגע ש״, ולכן כותבים אחריו הווה, כמו אחרי when שפירושה ״כאשר״"
            }
          ]
        }
      ]
    },
    {
      "id": "en.tags.court",
      "lesson": "u04-l18",
      "at": {
        "question": "u04-l18-q7",
        "on": "wrong",
        "option": "c"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה, ונבדוק ממה בונים את ה״נכון?״ של המשפט הזה.",
      "steps": [
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "הנה החלק שלפני הפסיק:\n\nThe court rejected the motion.\n\nלפני rejected אין מילה קטנה כמו is או have, ולכן אין מה להעתיק אל ה״נכון?״, ומוסיפים צורה של do.\n\nאיזו צורה של do מתאימה כאן?",
          "options": [
            {
              "id": "a",
              "text": "הצורה did, כי rejected הוא פועל בעבר.",
              "valid": true,
              "feedback": "נכון. הדחייה כבר קרתה, ולכן כותבים did. עכשיו בדוק שוב את האפשרויות: המשפט חיובי, ועל בית המשפט כותבים it."
            },
            {
              "id": "b",
              "text": "הצורה does, כי בית המשפט הוא גוף אחד.",
              "valid": false,
              "feedback": "את does כותבים כשהפועל בהווה:\n\nShe works here, doesn't she? ✓\n\nבמשפט על בית המשפט הפועל rejected הוא בעבר, ולכן כותבים did. עכשיו בדוק שוב את האפשרויות: המשפט חיובי, ועל בית המשפט כותבים it."
            },
            {
              "id": "c",
              "text": "הצורה do, כי זו צורת הבסיס של הפועל.",
              "valid": false,
              "feedback": "המילה do משתנה לפי הזמן ולפי מי שמדובר בו. הפועל rejected הוא בעבר, ולכן כותבים did. עכשיו בדוק שוב את האפשרויות: המשפט חיובי, ועל בית המשפט כותבים it."
            }
          ]
        }
      ]
    },
    {
      "id": "en.tags.letter",
      "lesson": "u04-l18",
      "at": {
        "question": "u04-l18-q5",
        "on": "done"
      },
      "purpose": "recommend",
      "target": {
        "id": "en.tag-questions",
        "version": 1,
        "family": "tag-to-confirm"
      },
      "intro": "עכשיו תכתוב בעצמך שתי בקשות לאישור במייל רשמי.",
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "אתה כותב מייל רשמי לעורכת הדין של הקונה. אתה חושב שהקונה כבר קיבל את טיוטת החוזה, ואתה רק רוצה אישור לכך. לעומת זאת, אתה לא יודע אם הקונה כבר שילם את המקדמה.\n\nכתוב באנגלית שתי בקשות. את הבקשה על המקדמה פתח במילים We would be grateful if you could confirm.\n\nאפשר להיעזר במילים האלה: confirm, receive, the draft agreement, pay the deposit.\n\n1. איך תבקש אישור לכך שהקונה קיבל את טיוטת החוזה?\n2. איך תשאל אם הקונה כבר שילם את המקדמה?",
          "model": "1. Could you please confirm that your client received the draft agreement?\n\n2. We would be grateful if you could confirm whether your client has paid the deposit.",
          "rubric": [
            "בבקשה הראשונה כתוב confirm that, כי אתה חושב שאתה יודע את התשובה.",
            "בבקשה השנייה כתוב confirm whether, כי אתה באמת לא יודע.",
            "אחרי that ואחרי whether בא סדר של משפט רגיל: קודם your client, ואחריו הפועל, בלי did.",
            "כל בקשה מסתיימת לפי הפתיחה שלה: בסימן שאלה כשהפתיחה היא שאלה, כמו Could you, ובנקודה כשהפתיחה היא משפט רגיל, כמו We would be grateful."
          ],
          "alternatives": [
            {
              "text": "Please confirm that your client received the draft agreement.",
              "when": "הפתיחה כאן היא משפט רגיל, ולכן המשפט מסתיים בנקודה"
            },
            {
              "text": "Could you please confirm that your client has received the draft agreement?",
              "when": "גם has received תקין. הצורה מדגישה שהטיוטה כבר אצלו עכשיו"
            },
            {
              "text": "We would be grateful if you could confirm whether your client paid the deposit.",
              "when": "גם עבר פשוט תקין. הצורה has paid מדגישה שהשאלה היא אם התשלום נעשה עד עכשיו"
            }
          ]
        }
      ]
    }
  ]
}
```
