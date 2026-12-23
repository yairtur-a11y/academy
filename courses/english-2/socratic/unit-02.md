# שאלות המשך סוקרטיות ביחידה 2 (שיעורים 5-8)

הקובץ מגדיר רצפים קצרים לשיעורי התרגול של יחידה 2. הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים.

- **שיעור 5 (to ואחריה פועל):** אחרי טעות שבה הלומד שינה רק את הזמן של look forward, צעד אחורה אל הבדיקה עצמה: אפשר לשים כאן דבר? ואחריו שאלה אם הזמן משנה משהו. בסוף השאלה השלישית, מקרה חדש מסעיף בחוזה (be entitled to), ותיקון פסקה ממייל שבה יש גם מקום תקין שמפתה לתקן (agreed to check).
- **שיעור 6 (used to):** אחרי טעות שבה הלומד מחק את am, שאלה על מה שהמשפט שבחר אומר בפועל, ואחריה מה צריך לבוא לפני used. בסוף השאלה השלישית, המקרה של ״שימש כדי״ (was used to repay), וכתיבה של שלושה משפטים על לקוח שעבר למערכת חדשה.
- **שיעור 7 (suggest ו-recommend):** אחרי טעות של suggest to, שאלה על מה שיכול לבוא אחרי suggest, ואחריה איזו דרך משאירה במשפט את מי שיעשה. בסוף השאלה השלישית, בחירת פועל לפי המבנה שאחריו, ושכתוב של recommend the buyer to בשתי דרכים.
- **שיעור 8 (צורת הבסיס):** לשיעור כבר יש רצף (`en.base.why`). נוסף רצף אחד, בסוף השאלה השלישית: suggest במובן ״מעיד״, וכתיבה של שני משפטים עם insist that, אחד של דרישה ואחד של טענה.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.toing.tense",
      "lesson": "u02-l05",
      "at": {
        "question": "u02-l05-q1",
        "on": "wrong",
        "option": "b"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. במשפט שבחרת השתנה הזמן של הצירוף, ונבדוק אם הזמן הוא באמת מה שקובע כאן.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "כששמים דבר, כמו your reply, במקום הפועל ובמקום המילים שבאות אחריו, מקבלים את המשפט הזה:\n\nWe are looking forward to your reply.\n\nהאם המשפט הזה תקין?",
          "options": [
            {
              "id": "a",
              "text": "כן. אפשר לשים כאן דבר, ולכן ה-to באה לפני דבר.",
              "valid": true,
              "feedback": "נכון. ״אנחנו מצפים לתשובה שלך״ הוא משפט שלם ותקין. אפשר לשים דבר אחרי to. הצירוף look forward to גם אינו אחת מארבע המילים של הסכמה, זכות וחובה, וה-to שבו לא אומרת ״כדי״. לכן פועל שבא אחריה מקבל ing."
            },
            {
              "id": "b",
              "text": "לא. אחרי to חייב לבוא פועל.",
              "valid": false,
              "feedback": "זה נכון רק כשה-to היא חלק מהפועל, כמו אחרי want. כאן המשפט תקין גם עם דבר, כי ״אנחנו מצפים לתשובה שלך״ הוא משפט שלם. לכן ה-to באה לפני דבר, ופועל שבא אחריה מקבל ing."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "במשפט שבחרת השתנה הזמן של הצירוף, אבל הפועל שאחרי to נשאר כמו שהוא.\n\nהאם הזמן של הצירוף קובע את הצורה של הפועל שבא אחריו?",
          "options": [
            {
              "id": "a",
              "text": "לא. הצורה תלויה בסוג ה-to, ולא בזמן של הפועל שלפניה.",
              "valid": true,
              "feedback": "נכון. בכל זמן, ה-to שבצירוף ״מצפה ל-״ באה לפני דבר, ולכן הפועל שאחריה מקבל ing. עכשיו בדוק שוב את האפשרויות, ושאל באיזו מהן ה-to נשארה במקומה והפועל שאחריה מקבל ing."
            },
            {
              "id": "b",
              "text": "כן. בזמן הזה כבר יש ing במילה looking, ולכן הפועל שאחרי to נשאר כמו שהוא.",
              "valid": false,
              "feedback": "הסיומת ing שבמילה looking שייכת לזמן של הצירוף, ולא לפועל שבא אחרי to. הפועל שאחרי to מקבל ing משלו, בכל זמן, כי ה-to באה לפני דבר. כך כותבים, למשל, גם במשפט הזה:\n\nWe are looking forward to meeting you. ✓"
            }
          ]
        }
      ]
    },
    {
      "id": "en.toing.contract",
      "lesson": "u02-l05",
      "at": {
        "question": "u02-l05-q3",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש: סעיף בחוזה, ואחריו פסקה ממייל ללקוח. בכל מקום שבו מופיעה to צריך להחליט מחדש אם היא חלק מהפועל או באה לפני דבר.",
      "target": {
        "id": "en.infinitive-ing",
        "version": 1,
        "family": "legal-email"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "השלם את הסעיף בצורה הנכונה של הפועל receive:\n\nIf the seller does not deliver the goods, the buyer is entitled to ___ a full refund.",
          "options": [
            {
              "id": "a",
              "text": "receive",
              "valid": true,
              "feedback": "נכון. אחרי entitled to אפשר לשים דבר, כמו a refund. אבל be entitled to, ״זכאי ל-״, היא אחת מארבע המילים של הסכמה, זכות וחובה. לכן הפועל שאחריה בא כמו שהוא, והסעיף אומר שהקונה זכאי לקבל החזר מלא."
            },
            {
              "id": "b",
              "text": "receiving",
              "valid": false,
              "feedback": "הבדיקה אכן מראה שאפשר לשים כאן דבר, כמו a refund. אבל be entitled to, ״זכאי ל-״, היא אחת מארבע המילים של הסכמה, זכות וחובה. אחריהן הפועל בא כמו שהוא, גם כשאפשר לשים דבר. לכן כותבים receive."
            },
            {
              "id": "c",
              "text": "received",
              "valid": false,
              "feedback": "אחרי to לא בא פועל בעבר. וחוץ מזה, הסעיף מדבר על מה שהקונה זכאי לעשות אם המוכר לא יספק את הסחורה, כלומר על משהו שעוד לא קרה. אחרי be entitled to הפועל בא כמו שהוא: receive."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "ועכשיו פסקה ממייל ללקוח. יש בה שתי טעויות, ומקום אחד שנראה חשוד אבל תקין:\n\nWe are committed to protect your interests in this deal. In addition to review the lease, we agreed to check the loan terms.\n\n1. איך נראית הפסקה המתוקנת?\n2. למה המילה check נשארת כמו שהיא? ענה בעברית, במשפט אחד.",
          "model": "We are committed to protecting your interests in this deal. In addition to reviewing the lease, we agreed to check the loan terms.\n\nהמילה check נשארת כמו שהיא, כי היא באה אחרי agree, שהיא אחת מארבע המילים של הסכמה, זכות וחובה.",
          "rubric": [
            "כתבתי protecting אחרי committed to, כי אפשר לשים שם דבר, והצירוף הזה אינו אחת מארבע המילים של הסכמה, זכות וחובה.",
            "כתבתי reviewing אחרי in addition to, כי גם שם ה-to באה לפני דבר.",
            "השארתי את check כמו שהיא, ולא שיניתי אותה ל-checking.",
            "בהסבר כתבתי שהמילה שבאה לפני to, כלומר agree, היא שקובעת את הצורה."
          ],
          "alternatives": [
            {
              "text": "We are committed to protecting your interests in this deal. In addition to reviewing the lease, we have agreed to check the loan terms.",
              "when": "גם have agreed תקין. הזמן של agree לא משנה את הצורה של הפועל שבא אחרי to"
            }
          ]
        }
      ]
    },
    {
      "id": "en.usedto.meaning",
      "lesson": "u02-l06",
      "at": {
        "question": "u02-l06-q1",
        "on": "wrong",
        "option": "b"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נבדוק מה המשפט שבחרת באמת אומר. קודם מחליטים מה רוצים לומר, ולפי זה בוחרים את הצירוף. רק אחר כך קובעים את צורת הפועל שאחרי to.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט שבחרת אין שום מילה בין I לבין used:\n\nI used to drive in this city.\n\nמה המשפט הזה מספר על החבר?",
          "options": [
            {
              "id": "a",
              "text": "שפעם הוא נהג בעיר הזאת, והיום כבר לא.",
              "valid": true,
              "feedback": "נכון. כשאין לפני used צורה של ״להיות״, הפירוש הוא ״פעם, והיום כבר לא״. אבל החבר רצה לומר שהוא כבר רגיל לנהוג בעיר היום, וזה ההפך ממה שהמשפט אומר."
            },
            {
              "id": "b",
              "text": "שהוא רגיל לנהוג בעיר הזאת היום.",
              "valid": false,
              "feedback": "את זה החבר רצה לומר, אבל המשפט הזה לא אומר את זה. כשאין לפני used צורה של ״להיות״, הפירוש הוא ״פעם נהגתי בעיר הזאת, והיום כבר לא״."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "מה צריך לבוא לפני used, כדי שהמשפט יאמר ״אני כבר רגיל ל-״?",
          "options": [
            {
              "id": "a",
              "text": "צורה של ״להיות״, כמו am.",
              "valid": true,
              "feedback": "נכון. כשיש am לפני used, הפירוש הוא ״רגיל ל-״, וה-to באה לפני דבר. לכן הפועל שאחריה מקבל ing. עכשיו בדוק שוב את האפשרויות, וחפש את זו שיש בה גם am לפני used וגם פועל עם ing אחרי to."
            },
            {
              "id": "b",
              "text": "צורה של get, כמו getting.",
              "valid": false,
              "feedback": "כשיש getting לפני used, הפירוש הוא ״מתרגל ל-״, כלומר ההרגל עוד נבנה. החבר אמר שהוא כבר רגיל, כלומר ההרגל כבר קיים. לכן צריך צורה של ״להיות״, כמו am."
            },
            {
              "id": "c",
              "text": "שום מילה. מספיק להוסיף ing לפועל drive.",
              "valid": false,
              "feedback": "כשאין לפני used צורה של ״להיות״, הפירוש נשאר ״פעם״, ואחרי used to במובן הזה הפועל בא כמו שהוא. הסיומת ing לבדה לא הופכת את המשפט ל״רגיל ל-״. בשביל זה צריך צורה של ״להיות״ לפני used, כמו am."
            }
          ]
        }
      ]
    },
    {
      "id": "en.usedto.email",
      "lesson": "u02-l06",
      "at": {
        "question": "u02-l06-q3",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש, ממייל ללקוח. גם במקרה הזה, בדוק מה בא לפני used, ושאל מה המשפט אומר.",
      "target": {
        "id": "en.used-to",
        "version": 1,
        "family": "client-email"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "השלם את המשפט בצורה הנכונה של הפועל repay:\n\nThe money from the sale was used to ___ the bank loan.",
          "options": [
            {
              "id": "a",
              "text": "repay",
              "valid": true,
              "feedback": "נכון. הכסף לא ״היה רגיל לפרוע״. הוא שימש כדי לפרוע את ההלוואה. כאן used הוא פשוט הפועל use, ״להשתמש״, וה-to פירושה ״כדי״. אחרי to כזו הפועל בא כמו שהוא."
            },
            {
              "id": "b",
              "text": "repaying",
              "valid": false,
              "feedback": "יש was לפני used, ולכן מפתה לקרוא את המשפט כ״רגיל ל-״. אבל כסף לא יכול להיות רגיל לעשות משהו. המשפט אומר שהכסף שימש כדי לפרוע את ההלוואה, ואחרי to שפירושה ״כדי״ הפועל בא כמו שהוא: repay."
            },
            {
              "id": "c",
              "text": "repaid",
              "valid": false,
              "feedback": "אחרי to לא בא פועל בעבר. זמן העבר כבר מסומן במילה was. המשפט אומר שהכסף שימש כדי לפרוע את ההלוואה, ולכן אחרי to בא הפועל כמו שהוא: repay."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "ועכשיו כתוב בעצמך. לקוח של המשרד עבר למערכת חדשה לחתימה על מסמכים. כתוב עליו באנגלית שלושה משפטים קצרים, ואחר כך הסבר בעברית את צורת הפועל.\n\n1. מה הלקוח עשה פעם, והיום כבר לא? כתוב משפט באנגלית.\n2. מה הצוות של הלקוח כבר רגיל לעשות? כתוב משפט באנגלית.\n3. מה מישהו בחברה עדיין מתרגל לעשות? כתוב משפט באנגלית.\n4. מה קבע בכל משפט את הצורה של הפועל שאחרי to? ענה בעברית, במשפט אחד.",
          "model": "Our client used to sign every document on paper.\n\nThe client's team is already used to signing documents online.\n\nThe CFO is still getting used to working with the new system.\n\nבכל משפט, מה שבא לפני used קבע את הצורה: כשאין לפניו צורה של ״להיות״ או של get, הפועל בא כמו שהוא, וכשיש לפניו is או getting, הפועל מקבל ing.",
          "rubric": [
            "במשפט הראשון אין צורה של ״להיות״ לפני used, והפועל שאחרי to בא כמו שהוא.",
            "במשפט השני יש לפני used צורה של ״להיות״, כמו is או are, והפועל שאחרי to מקבל ing.",
            "במשפט השלישי יש לפני used צורה של get, כמו getting, והפועל שאחרי to מקבל ing.",
            "בהסבר כתבתי שמה שבא לפני used קובע את הצורה של הפועל."
          ],
          "alternatives": [
            {
              "text": "We used to send the client paper copies of every agreement.",
              "when": "גם משפט על מה שהמשרד עשה פעם מתאים, כל עוד אין לפני used צורה של ״להיות״"
            },
            {
              "text": "The CFO is slowly getting used to approving documents online.",
              "when": "גם מילה כמו slowly או still לפני getting לא משנה את הצירוף, והפועל שאחרי to מקבל ing"
            }
          ]
        }
      ]
    },
    {
      "id": "en.suggest.to",
      "lesson": "u02-l07",
      "at": {
        "question": "u02-l07-q1",
        "on": "wrong",
        "option": "c"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה, ונבדוק מה יכול לבוא אחרי suggest.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "מה אפשר לכתוב מיד אחרי suggest?",
          "options": [
            {
              "id": "a",
              "text": "דבר, פועל עם ing, או that ואחריו מי שיעשה.",
              "valid": true,
              "feedback": "נכון. אלה שלוש הדרכים, ואין ביניהן to ואחריו פועל. לכן אי אפשר לכתוב ״suggest to call״, גם כשבעברית אומרים ״מציע להתקשר״."
            },
            {
              "id": "b",
              "text": "המילה to, ואחריה הפועל, כמו אחרי want.",
              "valid": false,
              "feedback": "בעברית ״מציע להתקשר״ בנוי כמו ״רוצה להתקשר״, ולכן זה נשמע טבעי. אבל אחרי suggest לא בא to ואחריו פועל. אפשר לכתוב אחריו דבר, פועל עם ing, או that ואחריו מי שיעשה."
            },
            {
              "id": "c",
              "text": "אדם ואחריו to, כמו אחרי advise.",
              "valid": false,
              "feedback": "המבנה הזה בא רק אחרי פעלים מסוימים, כמו advise, והפועל suggest אינו אחד מהם. אחריו אפשר לכתוב דבר, פועל עם ing, או that ואחריו מי שיעשה."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "זה המשפט שבמייל:\n\nI suggest you to call him tomorrow.\n\nכתוב בו you, כלומר הכותב רוצה לומר מי יתקשר. איזו מבין הדרכים לכתוב משפט עם suggest משאירה במשפט את מי שיתקשר?",
          "options": [
            {
              "id": "a",
              "text": "המילה that, ואחריה מי שיתקשר והפועל.",
              "valid": true,
              "feedback": "נכון. כשרוצים לכתוב מי יעשה את הפעולה, כותבים that, ואחריו את האדם ואת הפועל כמו שהוא, בלי to. עכשיו בדוק שוב את האפשרויות לפי זה."
            },
            {
              "id": "b",
              "text": "פועל עם ing, מיד אחרי suggest.",
              "valid": false,
              "feedback": "פועל עם ing אחרי suggest הוא תקין, אבל כך לא כתוב במשפט מי יתקשר. הכותב רצה לכתוב שאתה תתקשר, ולכן צריך that, ואחריו את האדם ואת הפועל."
            }
          ]
        }
      ]
    },
    {
      "id": "en.suggest.client",
      "lesson": "u02-l07",
      "at": {
        "question": "u02-l07-q3",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש: מייל שבו המשרד נותן עצה ללקוח. כאן תבחר את הפועל לפי המבנה שבא אחריו.",
      "target": {
        "id": "en.suggestions",
        "version": 1,
        "family": "advice-email"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "איזה פועל מתאים למקום הריק?\n\nWe ___ the buyer to wait for the bank's final answer.",
          "options": [
            {
              "id": "a",
              "text": "advised",
              "valid": true,
              "feedback": "נכון. יעצנו לקונה לחכות לתשובה הסופית של הבנק. אחרי המקום הריק בא אדם, ואחריו to, והפועל advise בא בדיוק במבנה הזה."
            },
            {
              "id": "b",
              "text": "suggested",
              "valid": false,
              "feedback": "הפועל suggest לא בא עם אדם ואחריו to. כדי להשאיר אותו, היה צריך לכתוב that, ואחריו את הקונה ואת הפועל בלי to."
            },
            {
              "id": "c",
              "text": "recommended",
              "valid": false,
              "feedback": "הפועל recommend מתנהג כמו suggest, ולכן גם הוא לא בא עם אדם ואחריו to. כדי להשאיר אותו, היה צריך לכתוב that, ואחריו את הקונה ואת הפועל בלי to."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "ועכשיו כתוב בעצמך. בטיוטה של מייל כתוב:\n\nWe recommend the buyer to inspect the property before signing.\n\nהמשפט הזה לא תקין. תקן אותו בשתי דרכים, והסבר מה היה שגוי.\n\n1. איך תכתוב את המשפט כשהפועל נשאר recommend, ואחריו בא that?\n2. איך תכתוב את המשפט עם פועל אחר, שבא עם אדם ואחריו to?\n3. מה לא היה תקין בטיוטה? ענה בעברית, במשפט אחד.",
          "model": "We recommend that the buyer inspect the property before signing.\n\nWe advise the buyer to inspect the property before signing.\n\nבטיוטה כתוב אחרי recommend אדם ואחריו to, אבל הפועל recommend לא בא במבנה כזה.",
          "rubric": [
            "בדרך הראשונה כתבתי that אחרי recommend, ואחריו את הקונה ואת הפועל.",
            "אחרי that כתבתי את הפועל כמו שהוא, בלי to ובלי s.",
            "בדרך השנייה בחרתי פועל שבא עם אדם ואחריו to, כמו advise.",
            "בהסבר כתבתי שאחרי recommend לא בא אדם ואחריו to."
          ],
          "alternatives": [
            {
              "text": "We urge the buyer to inspect the property before signing.",
              "when": "גם urge בא עם אדם ואחריו to, וכך גם encourage"
            },
            {
              "text": "We recommend inspecting the property before signing.",
              "when": "זה תקין, אבל כך לא כתוב במשפט מי יבדוק את הנכס. אם רצית להשאיר את הקונה במשפט, צריך that"
            }
          ]
        }
      ]
    },
    {
      "id": "en.base.insist",
      "lesson": "u02-l08",
      "at": {
        "question": "u02-l08-q3",
        "on": "done"
      },
      "purpose": "counter",
      "intro": "נעבור למקרה חדש, שבו אותו פועל יכול לומר שני דברים שונים. כאן לא מספיק לזהות את הפועל. צריך לשאול מה המשפט אומר.",
      "target": {
        "id": "en.base-reason",
        "version": 1,
        "family": "inform-or-demand"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "השלם את המשפט בצורה הנכונה של הפועל suffer:\n\nThe medical report suggests that the driver ___ from back pain.",
          "options": [
            {
              "id": "a",
              "text": "suffers",
              "valid": true,
              "feedback": "נכון. הדו״ח הרפואי לא מציע לנהג לסבול. הוא מראה שהנהג סובל מכאבי גב, כלומר מוסר מידע. לכן suggest כאן פירושו ״מעיד״, והפועל שאחרי that מתאים לנושא שלו כרגיל. הנהג הוא נושא ביחיד, ולכן הפועל מקבל s."
            },
            {
              "id": "b",
              "text": "suffer",
              "valid": false,
              "feedback": "צורת הבסיס הייתה אומרת שהדו״ח ממליץ שהנהג יסבול, וזה לא הגיוני. הדו״ח רק מראה מה מצבו של הנהג, ולכן הפועל שאחרי that נכתב כרגיל, ומקבל s, כי הנהג הוא נושא ביחיד."
            },
            {
              "id": "c",
              "text": "to suffer",
              "valid": false,
              "feedback": "אחרי that בא מי שמדובר בו, ואחריו הפועל, בלי to. וחוץ מזה, הדו״ח רק מוסר מידע על הנהג, ולכן הפועל נכתב כרגיל: suffers."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "ועכשיו כתוב בעצמך באנגלית שני משפטים עם insist that, ששניהם עוסקים באותו שוכר.\n\n1. מה בעל הבית דורש שהשוכר יעשה? כתוב משפט באנגלית.\n2. מה השוכר טוען בתוקף שהוא נכון? כתוב משפט באנגלית.\n3. מה קבע בכל משפט את הצורה של הפועל שאחרי that? ענה בעברית, במשפט אחד.",
          "model": "The landlord insists that the tenant leave the apartment by May 1.\n\nThe tenant insists that he owes no rent.\n\nבמשפט הראשון בעל הבית דורש שמשהו ייעשה, ולכן leave בא בצורת הבסיס, ובמשפט השני השוכר רק טוען מה נכון, ולכן owes נכתב כרגיל, עם s.",
          "rubric": [
            "הפועל insist עצמו מתאים לנושא שלו: insists בהווה, או insisted בעבר.",
            "במשפט של הדרישה, הפועל שאחרי that בא בצורת הבסיס, בלי s, אף שהשוכר הוא נושא ביחיד.",
            "במשפט של הטענה, הפועל שאחרי that נכתב כרגיל, בזמן שמתאים לתוכן.",
            "בהסבר כתבתי שמה שקובע הוא אם המשפט דורש שמשהו ייעשה או מספר מה נכון, ולא הפועל insist עצמו."
          ],
          "alternatives": [
            {
              "text": "The tenant insists that he paid the rent on time.",
              "when": "גם עבר מתאים, כשהטענה היא על מה שכבר קרה"
            },
            {
              "text": "The landlord insists that the tenant should leave the apartment by May 1.",
              "when": "גם should לפני הפועל תקין במשפט של דרישה, אבל הצורה בלי should טבעית יותר"
            }
          ]
        }
      ]
    }
  ]
}
```
