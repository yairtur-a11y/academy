# שאלות המשך סוקרטיות ביחידה 2 (שיעורים 5-8)

הקובץ מגדיר כרטיסי המשך לשיעורי התרגול של יחידה 2. בכל כרטיס יש שאלה אחת בלבד. הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים.

- **שיעור 5 (to ואחריה פועל):** אחרי טעות שבה הלומד שינה רק את הזמן של look forward, צעד אחורה אל הבדיקה עצמה: אפשר לשים כאן דבר? בסוף השאלה השלישית, תיקון פסקה ממייל שבה יש גם מקום תקין שמפתה לתקן (agreed to check).
- **שיעור 6 (used to):** אחרי טעות שבה הלומד מחק את am, שאלה על מה שצריך לבוא לפני used. בסוף השאלה השלישית, כתיבה של שלושה משפטים על לקוח שעבר למערכת חדשה.
- **שיעור 7 (suggest ו-recommend):** אחרי טעות של suggest to, שאלה איזו דרך משאירה במשפט את מי שיעשה. בסוף השאלה השלישית, שכתוב של recommend the buyer to בשתי דרכים.
- **שיעור 8 (צורת הבסיס):** לשיעור כבר יש כרטיס (`en.base.why`). נוסף כרטיס אחד, בסוף השאלה השלישית: כתיבה של שני משפטים עם insist that, אחד של דרישה ואחד של טענה.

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
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה. במשפט שבחרת השתנה הזמן של הצירוף, אבל מה שקובע את צורת הפועל הוא הסוג של to. נבדוק איזו to באה כאן.",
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
              "feedback": "נכון. ״אנחנו מצפים לתשובה שלך״ הוא משפט שלם ותקין. לכן ה-to באה כאן לפני דבר, בכל זמן שבו כותבים את הצירוף. עכשיו בדוק שוב את האפשרויות, ושאל באיזו מהן ה-to נשארה במקומה, והפועל שאחריה בא בצורה שמתאימה ל-to כזו."
            },
            {
              "id": "b",
              "text": "לא. אחרי to חייב לבוא פועל.",
              "valid": false,
              "feedback": "פועל חייב לבוא אחרי to רק כשה-to היא חלק מהפועל, כמו אחרי want. כאן המשפט תקין גם עם דבר, כי ״אנחנו מצפים לתשובה שלך״ הוא משפט שלם. לכן ה-to באה לפני דבר, ופועל שבא אחריה מקבל ing, בכל זמן שבו כותבים את הצירוף."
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
      "intro": "נעבור למקרה חדש: פסקה ממייל ללקוח. בכל מקום שבו מופיעה to צריך להחליט מחדש אם היא חלק מהפועל או באה לפני דבר.",
      "target": {
        "id": "en.infinitive-ing",
        "version": 1,
        "family": "legal-email"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "זו פסקה ממייל ללקוח. חלק מהפעלים שבאים בה אחרי to כתובים נכון, וחלקם שגויים:\n\nWe are committed to protect your interests in this deal. In addition to review the lease, we agreed to check the loan terms.\n\n1. איך נראית הפסקה המתוקנת?\n2. איך החלטת אילו פעלים לשנות ואיזה פועל להשאיר? ענה בעברית, במשפט אחד או שניים.",
          "model": "1. We are committed to protecting your interests in this deal. In addition to reviewing the lease, we agreed to check the loan terms.\n\n2. שיניתי את שני הפעלים הראשונים, כי ה-to שלפניהם באה לפני דבר. השארתי את check כמו שהוא, כי הוא בא אחרי agree, שהיא אחת מארבע המילים של הסכמה, זכות וחובה.",
          "rubric": [
            "כתבתי protecting אחרי committed to, כי אפשר לשים שם דבר, והצירוף הזה אינו אחת מארבע המילים של הסכמה, זכות וחובה.",
            "כתבתי reviewing אחרי in addition to, כי גם שם ה-to באה לפני דבר.",
            "השארתי את check כמו שהוא, ולא שיניתי אותו ל-checking.",
            "בהסבר כתבתי שמה שקובע הוא הצירוף שבא לפני to, ושאחרי agree הפועל בא כמו שהוא."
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
      "intro": "לפני הניסיון השני, נחזור למשפט שבחרת. קודם מחליטים מה רוצים לומר, ולפי זה בוחרים את המילה שבאה לפני used.",
      "steps": [
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "במשפט שבחרת אין שום מילה בין I לבין used:\n\nI used to drive in this city.\n\nלכן הוא אומר ״פעם נהגתי בעיר הזאת, והיום כבר לא״.\n\nמה צריך לבוא לפני used, כדי שהמשפט יאמר ״אני כבר רגיל ל-״?",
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
      "intro": "נעבור למקרה חדש, על לקוח של המשרד. לפני כל משפט, החלט מה הוא צריך לומר, ולפי זה בחר מה יבוא לפני used.",
      "target": {
        "id": "en.used-to",
        "version": 1,
        "family": "client-email"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "לקוח של המשרד עבר למערכת חדשה לחתימה על מסמכים. כתוב עליו באנגלית שלושה משפטים קצרים עם used to, ואחר כך הסבר בעברית את צורת הפועל.\n\nאפשר להיעזר במילים האלה: sign documents, on paper, online, the client's team, the CFO, work with the new system.\n\n1. מה הלקוח עשה פעם, והיום כבר לא? כתוב משפט באנגלית.\n2. מה הצוות של הלקוח כבר רגיל לעשות? כתוב משפט באנגלית.\n3. מה סמנכ״ל הכספים עדיין מתרגל לעשות? כתוב משפט באנגלית.\n4. מה קבע בכל משפט את הצורה של הפועל שאחרי to? ענה בעברית, במשפט אחד.",
          "model": "1. Our client used to sign documents on paper.\n\n2. The client's team is already used to signing documents online.\n\n3. The CFO is still getting used to working with the new system.\n\n4. בכל משפט, מה שבא לפני used קבע את הצורה: כשאין לפניו צורה של ״להיות״ או של get, הפועל בא כמו שהוא, וכשיש לפניו is או getting, הפועל מקבל ing.",
          "rubric": [
            "במשפט הראשון אין צורה של ״להיות״ לפני used, והפועל שאחרי to בא כמו שהוא.",
            "במשפט השני יש לפני used צורה של ״להיות״, כמו is או are, והפועל שאחרי to מקבל ing.",
            "במשפט השלישי יש לפני used צורה של get, כמו getting, והפועל שאחרי to מקבל ing.",
            "בהסבר כתבתי שמה שבא לפני used קובע את הצורה של הפועל."
          ],
          "alternatives": [
            {
              "text": "The client used to send us paper copies of every agreement.",
              "when": "גם משפט על הרגל אחר של הלקוח בעבר מתאים, כל עוד אין לפני used צורה של ״להיות״"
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
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה, ונבדוק מה הכותב רוצה לומר. בנוסח שבחרת נמחקה המילה you, ולכן כבר לא כתוב בו מי יתקשר.",
      "steps": [
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "זה המשפט המקורי שבמייל:\n\nI suggest you to call him tomorrow.\n\nהכותב רוצה שיהיה כתוב במשפט מי יתקשר. מה צריך לבוא אחרי suggest כדי לכתוב את זה נכון?",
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
            },
            {
              "id": "c",
              "text": "מי שיתקשר, ואחריו to והפועל.",
              "valid": false,
              "feedback": "המבנה הזה בא אחרי פעלים כמו advise, אבל הפועל suggest אינו אחד מהם. זו בדיוק הטעות שבמשפט המקורי. כדי לכתוב מי יתקשר, צריך that, ואחריו את האדם ואת הפועל כמו שהוא, בלי to."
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
      "intro": "נעבור למקרה חדש: מייל שבו המשרד נותן עצה ללקוח. כאן תכתוב את אותה העצה בשתי דרכים.",
      "target": {
        "id": "en.suggestions",
        "version": 1,
        "family": "advice-email"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "בטיוטה של מייל כתוב:\n\nWe recommend the buyer to inspect the property before signing.\n\nהמשפט הזה לא תקין. תקן אותו בשתי דרכים, והסבר מה היה שגוי.\n\n1. איך תכתוב את המשפט כשהפועל נשאר recommend, ואחריו בא that?\n2. איך תכתוב את המשפט עם פועל אחר, שבא עם אדם ואחריו to?\n3. מה לא היה תקין בטיוטה? ענה בעברית, במשפט אחד.",
          "model": "1. We recommend that the buyer inspect the property before signing.\n\n2. We advise the buyer to inspect the property before signing.\n\n3. בטיוטה כתוב אחרי recommend אדם ואחריו to, אבל הפועל recommend לא בא במבנה כזה.",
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
              "when": "המשפט תקין, אבל לא כתוב בו מי יבדוק את הנכס, ואין בו that כמו שביקשה המשימה. כדי להשאיר את הקונה במשפט, כותבים that"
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
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית שני משפטים עם insist that, ששניהם עוסקים באותו שוכר.\n\nאפשר להיעזר במילים האלה: the landlord, the tenant, leave the apartment, owe rent.\n\n1. מה בעל הבית דורש שהשוכר יעשה? כתוב משפט באנגלית.\n2. מה השוכר טוען בתוקף בעניין שכר הדירה? כתוב משפט באנגלית.\n3. מה קבע בכל משפט את הצורה של הפועל שאחרי that? ענה בעברית, במשפט אחד.",
          "model": "1. The landlord insists that the tenant leave the apartment by May 1.\n\n2. The tenant insists that he owes no rent.\n\n3. במשפט הראשון בעל הבית דורש שמשהו ייעשה, ולכן leave בא בצורת הבסיס, ובמשפט השני השוכר רק טוען מה נכון, ולכן owes נכתב כרגיל, עם s.",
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
