# שאלות המשך סוקרטיות ליחידה 4

הקובץ מגדיר רצפים קצרים לשיעורי התרגול 15-18. הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים. בשיעור 19, המבדק, אין רצפים.

- **שיעור 15:** למה do נעלם בשאלה שבתוך משפט, ומה קורה ל-will. אחר כך מקרה חדש של שאלה מדווחת בעבר, וכתיבה של בקשה ושל דיווח על שאלה.
- **שיעור 16:** אחרי טעות בשאלה על unless, שתי שאלות צרות על המשמעות של unless ושל שלילה כפולה. אחר כך סעיף חוזה עם until, ותרגום של שני משפטים עם unless ועם as soon as.
- **שיעור 17:** למה יש will אחרי if שפירושה ״האם״, מול שתי סיבות שנשמעות נכונות. אחר כך if אחרי let me know, ומקרה חדש וכתיבה עם whether ועם when.
- **שיעור 18:** אחרי טעות ב-isn't it, שני הצעדים הראשונים בבניית ה״נכון?״. אחר כך ״נכון?״ אחרי seldom, ושתי בקשות לאישור במייל רשמי.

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
        },
        {
          "id": "s2",
          "kind": "choice",
          "change": "עכשיו הפתיחה היא משפט רגיל, ובשאלה יש will.",
          "prompt": "השלם את הבקשה:\n\nI would like to know when ___ the signed copy.",
          "options": [
            {
              "id": "a",
              "text": "you will send",
              "valid": true,
              "feedback": "נכון. השאלה ״מתי תשלח?״ נמצאת בתוך משפט, ולכן קודם you ואחריו will send. המילה will לא נעלמת כמו do. היא רק עוברת למקום שאחרי הנושא."
            },
            {
              "id": "b",
              "text": "will you send",
              "valid": false,
              "feedback": "הצירוף will you הוא סדר של שאלה שעומדת לבד. כאן השאלה באה אחרי I would like to know, ולכן you בא קודם, ואחריו will send."
            },
            {
              "id": "c",
              "text": "do you send",
              "valid": false,
              "feedback": "בשאלה שנמצאת בתוך משפט do לא מתווסף, ו-will לא נעלם. השאלה היא על העתיד, ולכן כותבים you will send."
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
      "intro": "נעבור למקרה חדש: לא בקשה, אלא סיפור על שאלה שהלקוח שאל בעבר.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "הלקוח שאל אתמול בטלפון:\n\nWhere will the closing take place?\n\nבמייל לשותפה אתה מספר על השאלה שלו. איזה נוסח מתאים?",
          "options": [
            {
              "id": "a",
              "text": "The client asked where the closing would take place.",
              "valid": true,
              "feedback": "נכון. מספרים על שאלה שנשאלה אתמול, ולכן will עובר לזמן מוקדם יותר, would. השאלה נמצאת בתוך משפט, ולכן the closing בא לפני would."
            },
            {
              "id": "b",
              "text": "The client asked where would the closing take place.",
              "valid": false,
              "feedback": "המעבר ל-would נכון, אבל would בא לפני the closing, וזה סדר של שאלה שעומדת לבד. כשמספרים על שאלה, היא בנויה כמו משפט רגיל: קודם the closing, ואחריו would take place."
            },
            {
              "id": "c",
              "text": "The client asked where did the closing take place.",
              "valid": false,
              "feedback": "הלקוח שאל על מה שיקרה, ולא על מה שכבר קרה, ולכן did משנה את המשמעות. וגם בלי זה, did לא בא בשאלה שנמצאת בתוך משפט. הנוסח הנכון הוא where the closing would take place."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית שני משפטים למייל לעורך הדין של הצד השני:\n\n1. בקשה מנומסת לדעת מתי הלקוח שלו יחתום על ההסכם.\n2. משפט שמספר שהלקוח שלך שאל אתמול איפה המסמכים המקוריים.",
          "model": "Could you let me know when your client will sign the agreement?\n\nYesterday our client asked where the original documents were.",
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
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. השאלות כאן לא בודקות את הטיוטה עצמה, אלא מה בדיוק אומרת המילה unless.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "קרא את המשפט:\n\nUnless the client signs, we will cancel the meeting.\n\nמתי נבטל את הפגישה?",
          "options": [
            {
              "id": "a",
              "text": "אם הלקוח לא יחתום.",
              "valid": true,
              "feedback": "נכון. המילה unless פירושה ״אם לא״, והשלילה כבר נמצאת בתוכה. לכן המשפט אומר: נבטל את הפגישה אם הלקוח לא יחתום."
            },
            {
              "id": "b",
              "text": "אם הלקוח יחתום.",
              "valid": false,
              "feedback": "אחרי unless כתוב signs, בלי שלילה, ולכן קל לקרוא ״אם יחתום״. אבל המילה unless עצמה פירושה ״אם לא״. לכן נבטל את הפגישה אם הלקוח לא יחתום."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "change": "עכשיו נוספה אחרי unless גם המילה doesn't.",
          "prompt": "ומה אומר המשפט הזה?\n\nUnless the client doesn't sign, we will cancel the meeting.",
          "options": [
            {
              "id": "a",
              "text": "שנבטל את הפגישה אם הלקוח יחתום.",
              "valid": true,
              "feedback": "נכון. יש כאן שתי שלילות, unless וגם doesn't, ויחד הן הופכות את המשמעות. המשפט אומר שנבטל אם לא יקרה שהלקוח לא יחתום, כלומר אם הלקוח יחתום. עכשיו חזור לטיוטה על השוכר, ובדוק אם היא אומרת את מה שהתכוונו."
            },
            {
              "id": "b",
              "text": "שנבטל את הפגישה אם הלקוח לא יחתום.",
              "valid": false,
              "feedback": "קל לקרוא את המשפט כך, אבל לא זה מה שכתוב בו. המילה unless כבר אומרת ״אם לא״, ו-doesn't מוסיף שלילה שנייה. שתי השלילות הופכות את המשמעות: נבטל דווקא אם הלקוח יחתום. עכשיו חזור לטיוטה על השוכר, ובדוק אם היא אומרת את מה שהתכוונו."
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
      "intro": "נעבור עכשיו לסעיף בחוזה, ואחר כך תכתוב בעצמך שני משפטים למייל ללקוח.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "סעיף בחוזה שכירות. השוכר עוד לא קיבל הסכמה, ואולי יקבל אותה בעתיד. השלם את הסעיף בצורה הנכונה של הפועל give:\n\nThe Tenant may not sublet the premises until the Landlord ___ its written consent.",
          "options": [
            {
              "id": "a",
              "text": "gives",
              "valid": true,
              "feedback": "נכון. ההסכמה תינתן רק בעתיד, אבל אחרי until כותבים את הפועל בהווה. המשכיר הוא צד אחד, ולכן כותבים gives, עם s. אפשר לכתוב גם has given, כדי להדגיש שההסכמה תינתן לפני שהשוכר ישכיר את הנכס לאדם אחר."
            },
            {
              "id": "b",
              "text": "will give",
              "valid": false,
              "feedback": "בעברית כותבים ״עד שהמשכיר ייתן״, בעתיד, ולכן קל לכתוב will. אבל until אומרת מתי משהו יקרה, ואחריה כותבים את הפועל בהווה: until the Landlord gives."
            },
            {
              "id": "c",
              "text": "would give",
              "valid": false,
              "feedback": "המילה would היא צורת העבר של will, כמו בשיעור 15, והיא באה למשל כשמספרים בעבר מה מישהו שאל. הסעיף מדבר על העתיד, ואחרי until כותבים את הפועל בהווה: gives."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "תרגם לאנגלית שני משפטים ממייל ללקוח:\n\n1. ״אם הבנק לא יאשר את ההלוואה עד יום שישי, נבקש דחייה״. כתוב את המשפט עם unless.\n2. ״נשלח לך את החוזה החתום ברגע שהקונה יחתום עליו״.",
          "model": "Unless the bank approves the loan by Friday, we will ask for an extension.\n\nWe will send you the signed contract as soon as the buyer signs it.",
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
          "prompt": "מה מראה שבמשפט הזה צריך will אחרי if?\n\nWe don't know yet if the court will accept the appeal next month.",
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
              "feedback": "השלילה לא קובעת את זה. במשפט הבא יש שלילה, ובכל זאת אחרי if בא הווה:\n\nWe won't sign if the bank rejects the loan. ✓\n\nכאן ״האם״ במקום if לא יוצר משפט הגיוני, ולכן if פותחת תנאי. מה שקובע הוא הפירוש של if, ולא השלילה."
            },
            {
              "id": "c",
              "text": "המילים next month מראות שמדובר בעתיד, ולכן כותבים will.",
              "valid": false,
              "feedback": "גם בתנאי מדברים לפעמים על העתיד, ובכל זאת כותבים בו הווה:\n\nIf the court accepts the appeal next month, the client will get his money back. ✓\n\nהעתיד לבדו לא מכריע. מה שמכריע הוא אם if פירושה ״האם״ או ״אם״."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "change": "עכשיו הפתיחה היא Please let me know, ואתה מבקש עדכון רק אם משהו יקרה.",
          "prompt": "אתה לא צריך תשובה עכשיו. אתה רוצה שיודיעו לך רק אם בית המשפט יקבל את הערעור. השלם את המשפט:\n\nPlease let me know if the court ___ the appeal.",
          "options": [
            {
              "id": "a",
              "text": "accepts",
              "valid": true,
              "feedback": "נכון. אתה מבקש עדכון רק אם בית המשפט יקבל את הערעור, ולכן if פותחת כאן תנאי. בתנאי על העתיד כותבים את הפועל בהווה, accepts."
            },
            {
              "id": "b",
              "text": "will accept",
              "valid": false,
              "feedback": "עם will המשפט מבקש תשובה כבר עכשיו: האם בית המשפט יקבל את הערעור, או לא? אחרי let me know שני הפירושים אפשריים, ומה שאתה רוצה לומר מכריע. במשפט הזה אתה רוצה עדכון רק אם הערעור יתקבל, ולכן כותבים accepts."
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
      "intro": "נעבור למקרה חדש, ואחר כך תכתוב שני משפטים למייל, אחד עם ״האם״ ואחד עם ״כאשר״.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "הקונה אמור להעביר את המקדמה בשבוע הבא, ועוד לא ברור אם יעשה את זה. השלם את המשפט:\n\nWe are still checking if the buyer ___ the deposit next week.",
          "options": [
            {
              "id": "a",
              "text": "will transfer",
              "valid": true,
              "feedback": "נכון. ״אנחנו עדיין בודקים האם הקונה יעביר את המקדמה״ הוא משפט הגיוני, ולכן if פירושה כאן ״האם״. זו שאלה בתוך משפט, ובשאלה על העתיד כותבים will."
            },
            {
              "id": "b",
              "text": "transfers",
              "valid": false,
              "feedback": "את ההווה כותבים כש-if פותחת תנאי. כאן אפשר לשים ״האם״ במקום if: ״אנחנו בודקים האם הקונה יעביר״. לכן if פותחת שאלה, וכותבים will transfer."
            },
            {
              "id": "c",
              "text": "would transfer",
              "valid": false,
              "feedback": "המילה would היא צורת העבר של will, והיא באה כשמספרים בעבר מה מישהו שאל. הפתיחה We are still checking היא בהווה, ולכן will לא משתנה: will transfer."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "אתה כותב מייל לעורך הדין של הצד השני, ורוצה לכתוב בו שני משפטים באנגלית: שאלה מנומסת והבטחה.\n\n1. איך תשאל אותו באנגלית, בנימוס, האם הלקוח שלו יגיע לפגישה ביום שלישי?\n2. איך תבטיח לו באנגלית שתשלח לו את הפרוטוקול כאשר הפגישה תסתיים?\n3. מה פירוש המילה שקבעה את צורת הפועל בכל אחד משני המשפטים שכתבת? ענה בעברית, במשפט אחד.",
          "model": "Could you let me know whether your client will attend the meeting on Tuesday?\n\nI will send you the minutes when the meeting ends.\n\nבמשפט הראשון whether פירושה ״האם״, ולכן כותבים will attend, ובמשפט השני when פירושה ״כאשר״, ולכן כותבים אחריה הווה, ends.",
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
      "intro": "לפני הניסיון השני, נחזור לצעד הראשון בבניית ה״נכון?״: למצוא את המילה הקטנה במשפט שלפניו.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "הנה החלק שלפני הפסיק:\n\nThe court rejected the motion.\n\nאיזו מילה קטנה יש בו לפני הפועל rejected?",
          "hints": [
            "חפש לפני rejected מילה קטנה, כמו is או have, וגם will או can."
          ],
          "options": [
            {
              "id": "a",
              "text": "אין בו מילה קטנה. יש רק פועל אחד, rejected.",
              "valid": true,
              "feedback": "נכון. לפני rejected אין מילה קטנה כמו is או have, וגם לא will או can. כשאין מילה קטנה, מוסיפים ב״נכון?״ צורה של do."
            },
            {
              "id": "b",
              "text": "המילה is, כי ב״נכון?״ כתוב isn't.",
              "valid": false,
              "feedback": "ה״נכון?״ נבנה מהמשפט שלפניו, ולא להפך. בחלק שלפני הפסיק אין is בכלל, יש רק rejected. לכן אין מה להעתיק, ומוסיפים צורה של do."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "באיזו צורה של do משתמשים ב״נכון?״ של המשפט הזה?",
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
              "feedback": "את does כותבים בהווה, כמו ב-She works here. במשפט הזה הפועל rejected הוא בעבר, ולכן כותבים did. עכשיו בדוק שוב את האפשרויות: המשפט חיובי, ועל בית המשפט כותבים it."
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
      "intro": "עכשיו נתרגל את שני הדברים שלמדת בשיעור: קודם ״נכון?״ אחד ברשימות לשיחה עם לקוח, ואחר כך שתי בקשות לאישור במייל רשמי, שתכתוב בעצמך.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "ברשימות לשיחה עם הלקוח כתוב:\n\nMr. Levy seldom answers emails on time, ___?\n\nאיזה ״נכון?״ מתאים?",
          "options": [
            {
              "id": "a",
              "text": "does he",
              "valid": true,
              "feedback": "נכון. המילה seldom, ״לעתים רחוקות״, הופכת את המשפט לשלילי, ולכן ה״נכון?״ בא בלי שלילה. אין מילה קטנה לפני answers, והפועל בהווה ומקבל s, ולכן משתמשים ב-does. על מר לוי כותבים he."
            },
            {
              "id": "b",
              "text": "doesn't he",
              "valid": false,
              "feedback": "הצורה does נכונה, אבל seldom הופכת את המשפט לשלילי: מר לוי כמעט אף פעם לא עונה בזמן. אחרי משפט שלילי ה״נכון?״ בא בלי שלילה: does he."
            },
            {
              "id": "c",
              "text": "isn't he",
              "valid": false,
              "feedback": "במשפט אין is, ולכן אין מה להעתיק ממנו. לפני answers אין מילה קטנה, ולכן מוסיפים צורה של do. חוץ מזה, המשפט שלילי בגלל seldom, ולכן ה״נכון?״ בא בלי שלילה: does he."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "עכשיו אתה כותב מייל רשמי לעורכת הדין של הקונה. אתה חושב שהקונה כבר קיבל את טיוטת החוזה, ואתה רק רוצה אישור לכך. אתה גם לא יודע אם הקונה כבר שילם את המקדמה.\n\nכתוב באנגלית שתי בקשות:\n\n1. איך תבקש אישור לכך שהקונה קיבל את טיוטת החוזה? כתוב את הבקשה עם confirm that.\n2. איך תשאל אם הקונה כבר שילם את המקדמה? כתוב את הבקשה עם confirm whether, ופתח אותה במילים We would be grateful if you could confirm.",
          "model": "Could you please confirm that your client received the draft agreement?\n\nWe would be grateful if you could confirm whether your client has paid the deposit.",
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
              "when": "גם עבר פשוט תקין. הצורה has paid מדגישה אם התשלום נעשה עד עכשיו"
            }
          ]
        }
      ]
    }
  ]
}
```
