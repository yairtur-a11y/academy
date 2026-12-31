# שאלות המשך סוקרטיות ביחידה 7

הקובץ מגדיר את הרצפים של שיעורי התרגול ביחידה 7. הפורמט מתואר ב-`app/scripts/socratic.mjs`. רק גוש `academy-socratic` נקרא. הטקסט שמחוצה לו מיועד לכותבים. שיעור 35 הוא מבדק, ולכן אין בו רצפים.

- **שיעור 31 (make או do):** אחרי תשובה נכונה, נימוק: משפט עם paperwork, שבו do נכון אף שיש במשפט תשלום. בסוף השיעור, משימת כתיבה של עדכון לשותפה במשרד.
- **שיעור 32 (צירופים קבועים):** אחרי הטעות arrived, צעד אחד אחורה אל התרגום של ״הגיעו להסכם״. בסוף השיעור, משימת כתיבה עם reach, pay attention ו-take place.
- **שיעור 33 (הכפלת אותיות ו-ie או ei):** אחרי תשובה נכונה, נימוק: מה מבדיל בין referred לבין offered. בסוף השיעור, הגהה של פסקה עם שלוש טעויות ומילה אחת תקינה.
- **שיעור 34 (איות אמריקאי ומילים דומות):** אחרי הטעות effects, צעד אחד אחורה: מה בא מיד אחרי הנושא. בסוף השיעור, הגהה של פסקה שבודק האיות לא יסמן בה אף מילה.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.make-do.payment-why",
      "lesson": "u07-l31",
      "at": {
        "question": "u07-l31-q3",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "מצאת את המשפט שצריך לתקן. עכשיו נסתכל על משפט דומה מאוד, שגם בו יש תשלום.",
      "steps": [
        {
          "id": "s2",
          "kind": "choice",
          "prompt": "האם צריך לתקן את הפועל במשפט הזה?\n\nThe client did the paperwork for the payment yesterday.",
          "options": [
            {
              "id": "a",
              "text": "לא. המילה שאחרי הפועל היא שם של משימה, ולכן do נכון.",
              "valid": true,
              "feedback": "נכון. הלקוח מילא את הטפסים של התשלום. המילה שבאה מיד אחרי הפועל היא paperwork, והיא אומרת איזו משימה עשו, ולא איזה דבר חדש נוצר. כשהמילה היא שם של משימה, כותבים do. לכן המשפט תקין כמו שהוא."
            },
            {
              "id": "b",
              "text": "כן. במשפט מדובר בתשלום, ותשלום בא עם make, ולכן צריך made.",
              "valid": false,
              "feedback": "המילה payment אכן מופיעה במשפט, אבל היא לא באה מיד אחרי הפועל, ולכן היא לא קובעת אותו. הפועל נבחר לפי המילה שבאה מיד אחריו, וכאן זו paperwork, שם של משימה. משימה באה עם do, ולכן המשפט תקין."
            },
            {
              "id": "c",
              "text": "לא. אחרי שממלאים את הטפסים נשארים טפסים מלאים, ולכן made היה נכון באותה מידה.",
              "valid": false,
              "feedback": "המשפט אכן תקין, אבל made לא נכון כאן. המילה paperwork היא שם של המשימה עצמה, כמו homework, ומשימה באה עם do, גם כשנשאר ממנה משהו."
            }
          ]
        }
      ]
    },
    {
      "id": "en.make-do.client-update",
      "lesson": "u07-l31",
      "at": {
        "question": "u07-l31-q6",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש: עסקה למכירה של חברה. הפעם תכתוב בעצמך עדכון קצר, ותבחר את הפועל של כל צירוף.",
      "target": {
        "id": "en.make-do",
        "version": 1,
        "family": "fixed-phrase"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית עדכון קצר לשותפה במשרד, לפי מה שכתוב כאן בעברית:\n\nביום שני הקונה הגיש הצעה. הצוות שלנו ערך בדיקת נאותות לחברה הנמכרת, ואנחנו מתקדמים יפה.\n\nאפשר להיעזר במילים האלה: the buyer, an offer, due diligence on the target, good progress.\n\nאחרי שתכתוב, הסבר לעצמך בעברית איזו מילה קבעה כל פועל.",
          "model": "On Monday the buyer made an offer. Our team did due diligence on the target, and we are making good progress.",
          "rubric": [
            "עם ההצעה כתבת make, ובעבר made, כי אחרי הפעולה יש הצעה על השולחן.",
            "עם בדיקת הנאותות כתבת do, ובעבר did, כי זו עבודה שמבצעים.",
            "את ההתקדמות כתבת עם make, כצירוף שלם, ולא עם do.",
            "הסברת לעצמך שבכל צירוף המילה שבאה אחרי הפועל קבעה אותו, ולא התרגום של ״עשה״ או ״ערך״."
          ],
          "alternatives": [
            {
              "text": "On Monday the buyer made a proposal.",
              "when": "גם המילה proposal מתאימה ל״הצעה״, והיא באה עם make, בדיוק כמו offer."
            },
            {
              "text": "Our team did due diligence, and we have made good progress.",
              "when": "גם הצורה have made מתאימה, כי מדובר בהתקדמות שכבר הושגה."
            },
            {
              "text": "On Monday the buyer submitted an offer. Our team conducted due diligence on the target.",
              "when": "גם הפעלים submitted ו-conducted תקינים, בנוסח רשמי יותר. ההנחיה לא ביקשה דווקא make ו-do, ולכן זו לא טעות. כדי לתרגל את השיעור, כתוב את המשפטים גם עם made ועם did."
            }
          ]
        }
      ]
    },
    {
      "id": "en.collocations.arrive-step",
      "lesson": "u07-l32",
      "at": {
        "question": "u07-l32-q1",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה, אל התרגום של ״הגיעו להסכם״.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "בעברית אומרים ״הצדדים הגיעו להסכם״. כשמתרגמים את ״הגיעו״ מילה במילה, יוצא המשפט הזה:\n\nThe parties finally arrived an agreement.\n\nמה לא תקין בו?",
          "hints": [
            "חשוב על המשפט הזה:\n\nWe arrived at the airport.\n\nמה בא אחרי arrived, לפני המקום שאליו מגיעים?"
          ],
          "options": [
            {
              "id": "a",
              "text": "אחרי arrive לא בא מיד הדבר שמגיעים אליו. צריך לפניו את המילה at, והיא חסרה.",
              "valid": true,
              "feedback": "נכון. למשל, כשמגיעים לשדה התעופה כותבים arrive at, ולא arrive לבד. גם עם הסכם אפשר לכתוב arrive at, אבל זה פחות נפוץ, ובמשפט הזה המילה at חסרה. עכשיו חפש פועל שאחריו בא ההסכם ישר, בלי מילה באמצע, ושנפוץ עם הסכם."
            },
            {
              "id": "b",
              "text": "הפועל arrive מתאר רק הגעה למקום, ולכן אסור להשתמש בו עם הסכם בשום צורה.",
              "valid": false,
              "feedback": "הקביעה הזאת גורפת מדי. גם עם הסכם אפשר לכתוב arrive, אם באה אחריו המילה at, אבל זה פחות נפוץ. הבעיה במשפט הזה היא שהמילה at חסרה, ושעם הסכם משתמשים בדרך כלל בפועל אחר, שאחריו בא ההסכם ישר."
            },
            {
              "id": "c",
              "text": "שום דבר לא חסר. הפועל arrived מתאים כאן בדיוק כמו ״הגיעו״ בעברית.",
              "valid": false,
              "feedback": "בעברית, אחרי ״הגיעו״ באה האות למ״ד, כמו במילה ׳להסכם׳. גם באנגלית, אחרי arrived צריכה לבוא המילה at לפני הדבר שמגיעים אליו, ובמשפט הזה היא חסרה. לכן המשפט לא שלם."
            }
          ]
        }
      ]
    },
    {
      "id": "en.collocations.partner-email",
      "lesson": "u07-l32",
      "at": {
        "question": "u07-l32-q6",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש: מייל קצר לשותף במשרד, אחרי משא ומתן עם הבנק. במייל כזה מופיעים כמה מהפעלים של השיעור, ולכן כל צירוף צריך בדיקה משלו.",
      "target": {
        "id": "en.collocations",
        "version": 1,
        "family": "take-have"
      },
      "steps": [
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית את המייל לשותף, לפי מה שכתוב כאן בעברית:\n\nהצדדים הגיעו להסכם על לוח הזמנים. בבקשה שים לב לתאריכים. החתימה תתקיים ביום שני.\n\nאפשר להיעזר במילים האלה: the parties, an agreement, the schedule, attention, the signing.\n\nאחרי שתכתוב, הסבר לעצמך בעברית איזו מילה קבעה כל פועל.",
          "model": "The parties reached an agreement on the schedule. Please pay attention to the dates. The signing will take place on Monday.",
          "rubric": [
            "עם ההסכם כתבת reached, ואחריו בא ההסכם ישר, בלי to.",
            "את ״שים לב״ כתבת עם pay, ולא עם put.",
            "את ״תתקיים״ כתבת עם הצירוף take place, והחתימה עצמה היא הנושא, שבא לפני הצירוף.",
            "הסברת לעצמך שבכל צירוף התחלת מהמילה שאחרי הפועל, ולא תרגמת את הפועל מעברית."
          ],
          "alternatives": [
            {
              "text": "The signing is on Monday.",
              "when": "גם המשפט הזה תקין, אבל בלי take place לא תרגלת את הצירוף שפירושו ״מתקיים״."
            },
            {
              "text": "The parties arrived at an agreement on the schedule.",
              "when": "גם זה תקין, אבל פחות נפוץ. עם הסכם כותבים בדרך כלל reach."
            },
            {
              "text": "The signing will be held on Monday.",
              "when": "גם זה תקין, אבל בלי take place לא תרגלת את הצירוף שפירושו ״מתקיים״."
            }
          ]
        }
      ]
    },
    {
      "id": "en.doubling-spelling.refer-why",
      "lesson": "u07-l33",
      "at": {
        "question": "u07-l33-q2",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "מצאת את המשפט עם הטעות. עכשיו נבדוק מה מכריע את האיות של המילה השגויה, כי יש מילה שנגמרת באותן אותיות, ובה לא מכפילים.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "שתי המילים האלה נגמרות באותן אותיות, ובכל זאת רק באחת מהן מכפילים את האות האחרונה:\n\nrefer → referred\n\noffer → offered\n\nמה מכריע את ההבדל?",
          "options": [
            {
              "id": "a",
              "text": "במילה refer ההברה החזקה היא האחרונה, ובמילה offer היא הראשונה.",
              "valid": true,
              "feedback": "נכון. אומרים re-FER, עם הדגש בסוף, ולכן מכפילים את ה-r. אומרים OF-fer, עם הדגש בהתחלה, ולכן כותבים r אחת. בשתי המילים הסוף הוא תנועה אחת ועיצור אחד, ולכן מה שמכריע ביניהן הוא הדגש."
            },
            {
              "id": "b",
              "text": "המילה refer מתחילה ב-re, ובמילה שמתחילה כך מכפילים את האות האחרונה.",
              "valid": false,
              "feedback": "תחילת המילה לא קובעת אם מכפילים. מה שקובע הוא איזו הברה נשמעת חזק. במילה refer זו ההברה האחרונה, re-FER, ולכן מכפילים. אילו הדגש היה בהתחלה, לא היו מכפילים, גם עם אותן אותיות בתחילת המילה."
            },
            {
              "id": "c",
              "text": "בסוף המילה refer יש תנועה אחת ועיצור אחד, ובסוף המילה offer אין.",
              "valid": false,
              "feedback": "בשתי המילים הסוף זהה: תנועה אחת, e, ואחריה עיצור אחד, r. התנאי הזה מתקיים בשתיהן, ולכן הוא לא יכול להסביר את ההבדל. ההבדל הוא בהברה החזקה: במילה refer היא האחרונה, ובמילה offer היא הראשונה."
            }
          ]
        }
      ]
    },
    {
      "id": "en.doubling-spelling.leak-email",
      "lesson": "u07-l33",
      "at": {
        "question": "u07-l33-q6",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש: פסקה ממייל ללקוח על נזילה בדירה. צריך לבדוק את האיות שלה לפני השליחה.",
      "target": {
        "id": "en.doubling-spelling",
        "version": 1,
        "family": "proofread"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "open",
          "prompt": "בפסקה הזאת יש כמה טעויות איות, וגם מילה אחת שנראית חשודה אבל כתובה נכון:\n\nThe inspection was canceled, and the landlord admited that the leak began in May. We have recieved his letter, and the repairs are planed for next week.\n\n1. איך נראית הפסקה באיות הנכון?\n2. איזו שאלה הכריעה את האיות של כל מילה שתיקנת? ענה בעברית.\n3. איזו מילה נראית חשודה אבל כתובה נכון, ולמה השארת אותה כמו שהיא? ענה בעברית.",
          "model": "1. The inspection was canceled, and the landlord admitted that the leak began in May. We have received his letter, and the repairs are planned for next week.\n\n2. במילים admitted ו-planned שאלתי אם הפועל נגמר בתנועה אחת ועיצור אחד, ואם ההברה האחרונה נשמעת חזק. התשובה לשתי השאלות היא כן, ולכן מכפילים את האות האחרונה. במילה received שאלתי איזו אות באה לפני i ו-e. זו c שנשמעת ׳ס׳, ולכן כותבים ei.\n\n3. המילה canceled נראית חשודה אבל כתובה נכון. ההברה החזקה בה היא הראשונה, CAN-cel, ולכן כותבים l אחת.",
          "rubric": [
            "כתבת admitted עם שתי t, כי ההברה החזקה היא האחרונה, ad-MIT.",
            "תיקנת את recieved, כי אחרי c שנשמעת ׳ס׳ כותבים ei.",
            "כתבת planned עם שתי n, כי במילה plan יש הברה אחת, והיא נגמרת בתנועה אחת ועיצור אחד.",
            "השארת את canceled עם l אחת, כי ההברה החזקה בה היא הראשונה, CAN-cel."
          ]
        }
      ]
    },
    {
      "id": "en.american-spelling.affect-step",
      "lesson": "u07-l34",
      "at": {
        "question": "u07-l34-q6",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נחזור צעד אחד אחורה: מה צריך לבוא במקום שנמצא מיד אחרי הנושא.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "במשפט הזה המילה החסרה באה מיד אחרי הנושא, המדיניות החדשה:\n\nThe new policy ___ each of the employees.\n\nמה צריך לבוא במקום הזה?",
          "options": [
            {
              "id": "a",
              "text": "פעולה, כלומר מה שהמדיניות עושה לעובדים.",
              "valid": true,
              "feedback": "נכון. מיד אחרי הנושא בא פועל: המדיניות משפיעה על העובדים. הפעולה ״להשפיע״ נכתבת affect, עם a. עכשיו חזור לאפשרויות, ובדוק גם אם הפועל מתאים לנושא ביחיד."
            },
            {
              "id": "b",
              "text": "דבר, כלומר ההשפעה שיש למדיניות על העובדים.",
              "valid": false,
              "feedback": "דבר, כמו ״השפעה״, בא אחרי מילים כמו the ו-a, וגם אחרי its. כאן המילה באה מיד אחרי הנושא, ושם צריך פועל, כלומר מה שהמדיניות עושה. לכן צריך את הפעולה ״להשפיע״, ולא את הדבר ״השפעה״, שנכתב effect."
            }
          ]
        }
      ]
    },
    {
      "id": "en.american-spelling.late-payment",
      "lesson": "u07-l34",
      "at": {
        "question": "u07-l34-q7",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש: פסקה ממייל ללקוח על תשלום שהתאחר. בודק האיות לא יסמן בה אף מילה, כי כל המילים בה קיימות באנגלית. ובכל זאת יש בה טעויות.",
      "target": {
        "id": "en.american-spelling",
        "version": 1,
        "family": "sound-alike"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "open",
          "prompt": "בפסקה הזאת יש כמה מילים שכתובות במקום מילים דומות, וגם מילה אחת שנראית חשודה אבל כתובה נכון:\n\nOur counsel has read the bank's letter. Its clear that the late payment will not effect the interest rate, and we advice you to pay the principle by June 1.\n\n1. איך נראית הפסקה בלי הטעויות?\n2. מה הכריע את הבחירה בכל מילה שתיקנת? ענה בעברית.\n3. איזו מילה נראית חשודה אבל כתובה נכון, ולמה השארת אותה כמו שהיא? ענה בעברית.",
          "model": "1. Our counsel has read the bank's letter. It's clear that the late payment will not affect the interest rate, and we advise you to pay the principal by June 1.\n\n2. כתבתי It's עם גרש, כי אפשר לקרוא במקומה it is, והמשפט הגיוני. אחרי will not צריך פעולה, ״להשפיע״, ולכן כתבתי affect. גם אחרי הנושא we צריך פעולה, ״מייעצים״, ולכן כתבתי advise. הלקוח צריך לשלם את הקרן, ולא עיקרון, ולכן כתבתי principal.\n\n3. המילה counsel נראית חשודה אבל כתובה נכון, כי מדובר בעורך הדין, ולא במועצה.",
          "rubric": [
            "כתבת It's עם גרש, כי אפשר לקרוא במקומה it is, והמשפט הגיוני.",
            "כתבת affect, כי אחרי will not צריך פעולה, ״להשפיע״.",
            "כתבת advise עם s, כי אחרי הנושא בא פועל, ״מייעצים״.",
            "כתבת principal, כי מדובר בקרן, הסכום העיקרי של ההלוואה, ולא בעיקרון.",
            "השארת את counsel כמו שהיא, כי מדובר בעורך הדין, ולא במועצה."
          ]
        }
      ]
    }
  ]
}
```
