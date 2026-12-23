# שאלות המשך סוקרטיות - יחידה 5 (שיעורים 20-23)

הערה לכותבים. הרצפים כאן מתרגלים את ארבעת הנושאים של היחידה. בכל שיעור יש רצף נימוק, ורצף של מקרה חדש וכתיבה:

- **שיעור 20:** למה כותבים were אחרי I בעצה ״אילו הייתי במקומך״, והעברה לאותה צורה עם נושא אחר. אחר כך עצה במייל על חוזה שכירות, וכתיבה של שני משפטי ״אילו״.
- **שיעור 21:** אחרי בחירה בעבר פשוט בתנאי (u05-l21-q1, אפשרות ב׳), שאלה צרה על הזמן שעליו המצב מדבר. אחר כך עסקה שנפלה ותוצאה שמורגשת היום, וכתיבה של משפט על העבר ומשפט מעורב.
- **שיעור 22:** אחרי בחירה ב-wish (u05-l22-q3, אפשרות ב׳), שאלה צרה על מה שידוע על התוצאה. אחר כך תקווה מול משאלה במייל ללקוח, וכתיבה של חרטה, משאלה ותקווה.
- **שיעור 23:** אחרי בחירה בפועל כמו שהוא (u05-l23-q1, אפשרות א׳), שאלה צרה על מה שבא מיד אחרי הביטוי. אחר כך העדפה של לקוח במייל, וכתיבה עם it's time, would rather ו-would like.

שיעור 24 הוא מבדק, ואין בו רצפים.

```academy-socratic
{
  "sequences": [
    {
      "id": "en.second-cond.were-why",
      "lesson": "u05-l20",
      "at": {
        "question": "u05-l20-q2",
        "on": "right"
      },
      "purpose": "reason",
      "intro": "בחרת נכון ב-were. עכשיו נבדוק גם למה כותבים were, כי הסיבה הזאת תעזור לך גם במשפטים שהנושא שלהם הוא לא I.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "בעצה ״אילו הייתי במקומך, הייתי מקבל את ההצעה״ כותבים were, אף שהמשפט מדבר עליי. למה?",
          "options": [
            {
              "id": "a",
              "text": "אני לא באמת הלקוח, והמשפט מדמיין מצב שאינו המצב.",
              "valid": true,
              "feedback": "נכון. אני לא יכול באמת להיות הלקוח, ולכן זה משפט ״אילו״ על משהו שאינו המצב. בתנאי של משפט כזה כותבים עבר, וכשהפועל הוא be, כותבים were, גם אחרי I."
            },
            {
              "id": "b",
              "text": "המילה were היא צורת העבר הרגילה של be, גם אחרי I.",
              "valid": false,
              "feedback": "במשפט רגיל בעבר, שמספר מה קרה, אחרי I בא was:\n\nI was at the office yesterday. ✓\n\nהצורה were אחרי I באה רק במשפט ״אילו״, שמדמיין משהו שאינו המצב. זה מה שקורה בעצה: אני לא באמת הלקוח."
            },
            {
              "id": "c",
              "text": "העצה מדברת על מה שהלקוח יעשה בהמשך, ועל העתיד כותבים were.",
              "valid": false,
              "feedback": "המילה were היא לא צורה של עתיד. על משהו שבאמת יכול לקרות בעתיד כותבים בתנאי הווה, ובתוצאה will:\n\nIf I am free tomorrow, I will call you. ✓\n\nבעצה כותבים were מסיבה אחרת: אני לא באמת הלקוח, והמשפט מדמיין משהו שאינו המצב."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "typed",
          "change": "עכשיו הנושא של המשפט הוא לא אני, אלא המשרד, שהוא דבר אחד.",
          "prompt": "הקלד את הפועל be בצורה שמתאימה למשפט. התשובה היא מילה אחת.\n\nOur office is far from the train station. If it ___ closer, more clients would come to meetings.",
          "accept": [
            "were"
          ],
          "hints": [
            "האם המשרד באמת קרוב לתחנה? ומה כתוב בתוצאה, will או would?"
          ],
          "explanation": "התשובה היא were. המשרד רחוק מהתחנה, ואנחנו רק מדמיינים שהוא קרוב יותר. בתוצאה כתוב would, ולכן בתנאי כותבים עבר. כשהפועל הוא be, כותבים were גם אחרי it, שמחליף כאן את המשרד:\n\nIf it were closer, more clients would come to meetings. ✓\n\nבדיבור שומעים לפעמים was, אבל בכתיבה כותבים were."
        }
      ]
    },
    {
      "id": "en.second-cond.lease-advice",
      "lesson": "u05-l20",
      "at": {
        "question": "u05-l20-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש, מתוך מייל ללקוח שמתלבט אם לחתום על חוזה שכירות.",
      "target": {
        "id": "en.second-conditional",
        "version": 1,
        "family": "unreal-present"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "הלקוח שואל אם לחתום על חוזה שכירות לחמש שנים. אתה חושב שהתקופה ארוכה מדי, ונותן לו עצה.\n\nאיזה משפט מתאים למייל?",
          "options": [
            {
              "id": "a",
              "text": "If I were you, I would ask for a three-year term.",
              "valid": true,
              "feedback": "נכון. אתה לא באמת הלקוח, ולכן זה משפט ״אילו״ על משהו שאינו המצב. בתנאי כתוב were, גם אחרי I, ובתוצאה would ואחריו הפועל בצורה הבסיסית, ask."
            },
            {
              "id": "b",
              "text": "If I am you, I will ask for a three-year term.",
              "valid": false,
              "feedback": "הווה בתנאי ו-will בתוצאה מתאימים למשהו שבאמת יכול לקרות. אבל אתה לא יכול באמת להיות הלקוח. לכן כותבים בתנאי were, ובתוצאה would."
            },
            {
              "id": "c",
              "text": "If I would be you, I would ask for a three-year term.",
              "valid": false,
              "feedback": "המילה would באה רק בתוצאה. בחלק שמתחיל ב-if כותבים עבר, ולכן בעצה כותבים were, גם אחרי I."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "המשך את המייל ללקוח. בעל הנכס לא מוכן להוריד את שכר הדירה. כתוב באנגלית שני משפטים, ואחריהם הסבר קצר בעברית:\n\n1. מה העצה שלך ללקוח? כתוב באנגלית משפט שמתחיל ב״אילו הייתי במקומך״.\n2. מה היה קורה אילו בעל הנכס היה מוכן להוריד את שכר הדירה? כתוב באנגלית משפט ״אילו״.\n3. איזו מילה בתוצאה מראה שבתנאי צריך עבר? ענה בעברית, במשפט אחד.",
          "model": "If I were you, I would look for another property. If the landlord agreed to a lower rent, a five-year term would make sense.\n\nהמילה would בתוצאה מראה שמדובר במשהו שאינו המצב, ולכן בתנאי כתבתי עבר: were ו-agreed.",
          "rubric": [
            "במשפט העצה כתוב If I were you, עם were אחרי I.",
            "בתנאי של המשפט השני הפועל בעבר, למשל agreed, ואין בו would.",
            "בתוצאה של שני המשפטים כתוב would, או could או might, ואחריו הפועל בצורה הבסיסית.",
            "בהסבר בעברית כתבת שהמילה would בתוצאה מראה שבתנאי צריך עבר."
          ],
          "alternatives": [
            {
              "text": "If the landlord were willing to lower the rent, I would advise you to sign.",
              "when": "גם זה נכון. כאן הפועל בתנאי הוא be, ולכן כתוב were, גם כשמדובר באדם אחד, בעל הנכס."
            },
            {
              "text": "If the landlord agreed to a lower rent, you could sign for five years.",
              "when": "גם זה נכון. המילה could בתוצאה פירושה ״היית יכול״, והיא באה במקום would."
            },
            {
              "text": "If I were you, I would not sign. If the rent were lower, the deal would be fair.",
              "when": "גם זה נכון. המשפט השני מדבר על שכר הדירה עצמו, ולא על בעל הנכס, אבל המבנה זהה."
            }
          ]
        }
      ]
    },
    {
      "id": "en.third-cond.when",
      "lesson": "u05-l21",
      "at": {
        "question": "u05-l21-q1",
        "on": "wrong",
        "option": "b"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נבדוק על איזה זמן מדבר המצב שבשאלה. לפי הזמן הזה בוחרים את הצורה של הפועל.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "לפי המצב שבשאלה, לא ידענו על השעבוד, ולכן לא הזהרנו את הלקוח. על מה מדבר המצב הזה?",
          "hints": [
            "מתי היינו צריכים להזהיר את הלקוח: עכשיו, או כבר קודם?"
          ],
          "options": [
            {
              "id": "a",
              "text": "על משהו שלא קרה בעבר: לא ידענו אז, ולכן לא הזהרנו אז.",
              "valid": true,
              "feedback": "נכון. ההזדמנות להזהיר את הלקוח כבר עברה. לעומת זאת, עבר פשוט אחרי if, כמו knew, יחד עם would בתוצאה, מתאר משהו שלא קורה עכשיו, כמו ״אילו היה לנו זמן״. עכשיו בדוק שוב את האפשרויות: באיזו מהן שני החלקים מדברים על העבר, והמילה would לא באה אחרי if?"
            },
            {
              "id": "b",
              "text": "על משהו שלא קורה עכשיו: גם היום אנחנו לא יודעים על השעבוד.",
              "valid": false,
              "feedback": "לפי המצב שבשאלה לא הזהרנו את הלקוח, כלומר מדובר בהזדמנות שכבר עברה. ייתכן שהיום כבר ידוע לנו על השעבוד, אבל האזהרה הייתה צריכה לבוא קודם. לכן זה משהו שלא קרה בעבר, והצורות knew ו-would warn, שמתארות משהו שלא קורה עכשיו, לא מתאימות לו."
            }
          ]
        }
      ]
    },
    {
      "id": "en.third-cond.loan-today",
      "lesson": "u05-l21",
      "at": {
        "question": "u05-l21-q3",
        "on": "done"
      },
      "purpose": "whatif",
      "intro": "נעבור למקרה חדש: עסקה שנפלה בעבר, ותוצאה שמורגשת עד היום.",
      "target": {
        "id": "en.third-conditional",
        "version": 1,
        "family": "past-unreal"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "בחודש שעבר הבנק לא אישר את ההלוואה בזמן, והחברה לא קנתה את הבניין. היום הבניין עדיין לא שלה.\n\nאיזה משפט מתאר את זה נכון?",
          "options": [
            {
              "id": "a",
              "text": "If the bank had approved the loan, the company would own the building today.",
              "valid": true,
              "feedback": "נכון. התנאי מדבר על החודש שעבר, על אישור שלא קרה, ולכן כתוב בו had approved. התוצאה מדברת על היום, today, ולכן כתוב בה would own. כל חלק מקבל את הצורה לפי הזמן שלו."
            },
            {
              "id": "b",
              "text": "If the bank approved the loan, the company would own the building today.",
              "valid": false,
              "feedback": "עבר פשוט אחרי if מתאר משהו שלא קורה עכשיו. אבל האישור היה צריך לקרות בחודש שעבר, ולא קרה. על משהו שלא קרה בעבר כותבים בתנאי had ואחריו הצורה השלישית, had approved."
            },
            {
              "id": "c",
              "text": "If the bank would have approved the loan, the company would own the building today.",
              "valid": false,
              "feedback": "המילה would באה רק בתוצאה, גם כשמדברים על העבר. בתנאי כותבים had ואחריו הצורה השלישית, had approved."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית שני משפטי ״אילו״ למייל ללקוח, על עסקה שנפלה, ואחריהם הסבר קצר בעברית:\n\n1. מה לא קרה בעבר, ומה הייתה התוצאה בעבר אילו זה היה קורה? כתוב משפט באנגלית.\n2. מה לא קרה בעבר, ומה היה שונה היום אילו זה היה קורה? כתוב משפט באנגלית.\n3. איך בחרת את הצורה של כל חלק במשפט שבו התוצאה מדברת על היום? ענה בעברית, במשפט אחד.",
          "model": "If the seller had sent the documents on time, we would have signed in May. If we had signed in May, you would own the shares today.\n\nבמשפט השני התנאי מדבר על מאי, כלומר על העבר, ולכן כתבתי בו had signed. התוצאה מדברת על היום, ולכן כתבתי בה would own.",
          "rubric": [
            "בתנאי של שני המשפטים כתוב had ואחריו הצורה השלישית, ואין would בחלק שמתחיל ב-if.",
            "בתוצאה של המשפט הראשון כתוב would have, או could have, ואחריו הצורה השלישית.",
            "בתוצאה של המשפט השני כתוב would, או could, ואחריו הפועל בצורה הבסיסית, ומשהו במשפט מראה שמדובר בהיום.",
            "בהסבר בעברית כתבת שבחרת את הצורה של כל חלק לפי הזמן שעליו הוא מדבר."
          ],
          "alternatives": [
            {
              "text": "If the inspector had found the leak, we would have asked for a lower price. If you had paid less, you would have more cash now.",
              "when": "גם זה נכון. כל מקרה אחר מתאים, כל עוד כל חלק מקבל את הצורה לפי הזמן שלו."
            }
          ]
        }
      ]
    },
    {
      "id": "en.wishes.known-yet",
      "lesson": "u05-l22",
      "at": {
        "question": "u05-l22-q3",
        "on": "wrong",
        "option": "b"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נבדוק מה כבר ידוע לך על תוצאות המבחן. לפי זה בוחרים בין wish לבין hope.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "התוצאות של המבחן יתפרסמו רק מחר. מה ידוע לך היום על התוצאה שלך?",
          "options": [
            {
              "id": "a",
              "text": "עוד לא ידוע אם עברתי.",
              "valid": true,
              "feedback": "נכון. התוצאה עוד לא ידועה, ולכן אי אפשר לומר ״זה לא המצב״, ואין על מה להצטער. עכשיו בדוק שוב את האפשרויות: איזו מילה מתאימה למשהו שכבר קרה, אבל עוד לא ידוע לך איך הוא נגמר?"
            },
            {
              "id": "b",
              "text": "ידוע שלא עברתי, ולכן אני מצטער על כך.",
              "valid": false,
              "feedback": "לפי המצב, התוצאות יתפרסמו רק מחר, ולכן עוד אי אפשר לדעת שלא עברת. במשאלה או בחרטה כותבים wish רק כשידוע שמשהו אינו המצב, או שהוא כבר קרה וחבל."
            },
            {
              "id": "c",
              "text": "ידוע שעברתי, ולכן אני שמח.",
              "valid": false,
              "feedback": "גם את זה עוד אי אפשר לדעת, כי התוצאות יתפרסמו רק מחר. ואם כבר היית יודע שעברת, לא היית צריך תקווה או משאלה. היית פשוט כותב:\n\nI passed the exam. ✓"
            }
          ]
        }
      ]
    },
    {
      "id": "en.wishes.appeal-email",
      "lesson": "u05-l22",
      "at": {
        "question": "u05-l22-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש, מתוך מייל ללקוח שמחכה להחלטה.",
      "target": {
        "id": "en.wishes",
        "version": 1,
        "family": "wish-hope"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "הלקוח ביקש מהבנק עוד זמן לפרוע את ההלוואה. הבנק עוד לא החליט. איזה משפט מתאים למייל ללקוח?",
          "options": [
            {
              "id": "a",
              "text": "I hope the bank grants the extension.",
              "valid": true,
              "feedback": "נכון. הבנק עוד יכול להסכים, ולכן זו תקווה, hope. אחרי hope כותבים את הפועל בזמן האמיתי שלו, ועל העתיד אפשר לכתוב הווה, grants, או will grant."
            },
            {
              "id": "b",
              "text": "I wish the bank granted the extension.",
              "valid": false,
              "feedback": "המשפט תקין מבחינת הצורה, אבל הוא אומר משהו אחר: עבר פשוט אחרי wish אומר ״זה לא המצב״, כאילו כבר ברור שהבנק לא מסכים. הלקוח היה מבין מהמייל שהעניין אבוד, כשבעצם הבנק עוד לא החליט."
            },
            {
              "id": "c",
              "text": "I wish the bank will grant the extension.",
              "valid": false,
              "feedback": "אחרי wish לא כותבים will, כי will לא אומר ״זה לא המצב״. וחוץ מזה, הבנק עוד יכול להסכים, ולכן זו תקווה, וכותבים hope."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "מקרה אחר: בחודש שעבר הלקוח הפסיד בתיק, כי חוות הדעת של המומחה הוגשה באיחור. עכשיו הוגש ערעור, וההחלטה תגיע בשבוע הבא.\n\nכתוב באנגלית שלושה משפטים קצרים, ואחריהם הסבר אחד בעברית.\n\n1. איך תכתוב חרטה על מה שקרה בתיק?\n2. איך תכתוב משאלה על משהו שאינו המצב עכשיו, למשל שהיה לכם יותר זמן או צוות גדול יותר?\n3. איך תכתוב תקווה לגבי הערעור?\n4. מה שאלת את עצמך כדי לבחור בין wish לבין hope? ענה בעברית, בקצרה.",
          "model": "I wish we had filed the expert report on time. I wish we had more people on this file. I hope the court rules in our favor next week.\n\nשאלתי אם הדבר עוד יכול לקרות. הערעור עוד יכול להתקבל, ולכן כתבתי hope. את האיחור כבר אי אפשר לשנות, ואת הצוות הגדול אין לנו עכשיו, ולכן כתבתי wish.",
          "rubric": [
            "בחרטה על מה שכבר קרה כתוב אחרי wish את had ואחריו הצורה השלישית, למשל had filed.",
            "במשאלה על המצב עכשיו כתוב אחרי wish עבר פשוט, ואם הפועל הוא be, כתוב were.",
            "על הערעור, שעוד יכול להתקבל, כתוב hope, ואחריו הפועל בזמן האמיתי שלו.",
            "בהסבר בעברית כתבת ששאלת אם הדבר עוד יכול לקרות, או שהוא כבר קרה, או שהוא אינו המצב."
          ],
          "alternatives": [
            {
              "text": "I hope the court will rule in our favor next week.",
              "when": "גם זה נכון. על העתיד אפשר לכתוב אחרי hope גם will."
            },
            {
              "text": "I wish the court would decide sooner.",
              "when": "גם זו משאלה נכונה על המצב עכשיו. כאן רוצים שמישהו אחר, בית המשפט, ישנה את מה שהוא עושה, ולכן אחרי wish כתוב would."
            },
            {
              "text": "I wish the appeal were simpler.",
              "when": "גם זו משאלה נכונה על המצב עכשיו. הפועל הוא be, ולכן כתוב were."
            }
          ]
        }
      ]
    },
    {
      "id": "en.preferences.right-after",
      "lesson": "u05-l23",
      "at": {
        "question": "u05-l23-q1",
        "on": "wrong",
        "option": "a"
      },
      "purpose": "step",
      "intro": "לפני הניסיון השני, נבדוק מה בא במשפט מיד אחרי it's high time. לפי זה בוחרים את צורת הפועל.",
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "נחזור למשפט על הסכסוך:\n\nIt's high time the parties ___ the dispute.\n\nמה בא בו מיד אחרי it's high time?",
          "hints": [
            "קרא את המילה הראשונה, או את שתי המילים הראשונות, שאחרי time."
          ],
          "options": [
            {
              "id": "a",
              "text": "הצדדים, the parties.",
              "valid": true,
              "feedback": "נכון. מיד אחרי הביטוי בא הנושא, הצדדים. אולי בחרת settle כי אחרי suggest that הפועל בא כמו שהוא. אבל it's time הוא ביטוי אחר, עם כלל משלו. עכשיו בדוק שוב את האפשרויות: איזו צורה של הפועל באה כשמיד אחרי it's time בא הנושא?"
            },
            {
              "id": "b",
              "text": "המילה for, ואחריה הצדדים.",
              "valid": false,
              "feedback": "במשפט הזה אין for. אחרי high time באים מיד הצדדים עצמם. כותבים to ופועל כשיש for לפני מי שיעשה את הפעולה, או כשלא בא אף אחד מיד אחרי הביטוי."
            },
            {
              "id": "c",
              "text": "אף אחד. אחרי הביטוי בא ישר המקום הריק של הפועל.",
              "valid": false,
              "feedback": "אחרי high time באים הצדדים, the parties, ורק אחריהם המקום הריק לפועל. מי שבא מיד אחרי הביטוי הוא מי שצריך להסדיר את הסכסוך."
            }
          ]
        }
      ]
    },
    {
      "id": "en.preferences.partner-email",
      "lesson": "u05-l23",
      "at": {
        "question": "u05-l23-q4",
        "on": "done"
      },
      "purpose": "transfer",
      "intro": "נעבור למקרה חדש, מתוך התכתבות במשרד על תיק בבית המשפט.",
      "target": {
        "id": "en.preferences",
        "version": 1,
        "family": "its-time-rather"
      },
      "steps": [
        {
          "id": "s1",
          "kind": "choice",
          "prompt": "הלקוח מעדיף שלא נבקש מבית המשפט עוד הארכה. איזה משפט מתאר את ההעדפה שלו במייל?",
          "options": [
            {
              "id": "a",
              "text": "The client would rather we didn't ask the court for another extension.",
              "valid": true,
              "feedback": "נכון. מיד אחרי would rather בא we, הנושא, ולכן הפועל בעבר פשוט. בשלילה כותבים didn't, ואחריו הפועל בלי to, ask."
            },
            {
              "id": "b",
              "text": "The client would rather we don't ask the court for another extension.",
              "valid": false,
              "feedback": "בדיבור שומעים לפעמים הווה אחרי would rather, אבל במייל ובמסמך זו טעות. כשמיד אחרי הביטוי בא הנושא, we, הפועל בעבר פשוט, גם בשלילה: didn't ask."
            },
            {
              "id": "c",
              "text": "The client would rather us not to ask the court for another extension.",
              "valid": false,
              "feedback": "אחרי would rather לא כותבים to. וכשמיד אחרי הביטוי בא מי שיעשה את הפעולה, כותבים אותו כנושא, we, ואחריו את הפועל בעבר פשוט: we didn't ask."
            }
          ]
        },
        {
          "id": "s2",
          "kind": "open",
          "prompt": "כתוב באנגלית שלושה משפטים למייל קצר לשותף במשרד, ואחריהם הסבר אחד בעברית.\n\n1. איך תכתוב, עם it's time, שהגיע הזמן שאנחנו נעדכן את הלקוח על העיכוב? כתוב במשפט גם מי יעדכן.\n2. איך תכתוב, עם would rather, שהיית מעדיף לנסח את המכתב לבית המשפט בעצמך?\n3. איך תבקש בנימוס, עם would like, לקבוע שיחה מחר?\n4. מה בדקת כדי לבחור את צורת הפועל במשפט על העדכון ובמשפט על המכתב? ענה בעברית, במשפט אחד.",
          "model": "It's time we told the client about the delay. I'd rather draft the letter to the court myself. I would like to schedule a call with you tomorrow.\n\nבדקתי מה בא מיד אחרי הביטוי: במשפט על העדכון בא הנושא, we, ולכן הפועל בעבר פשוט, ובמשפט על המכתב לא בא אף אחד, כי אני גם מי שינסח, ולכן הפועל בא בלי to ובלי עבר.",
          "rubric": [
            "במשפט הראשון, אחרי It's time we, הפועל בעבר פשוט, למשל told.",
            "במשפט השני, שבו אתה עצמך תנסח, הפועל בא אחרי would rather בלי to ובלי עבר, למשל draft.",
            "בבקשה כתוב would like, ואחריו to ופועל, למשל to schedule.",
            "בהסבר בעברית כתבת שבדקת מה בא מיד אחרי הביטוי: הנושא, או אף אחד."
          ],
          "alternatives": [
            {
              "text": "It's time for us to tell the client about the delay.",
              "when": "גם זה נכון. מיד אחרי הביטוי בא for, ולכן כותבים to ופועל, ולא עבר."
            },
            {
              "text": "It's time to tell the client about the delay.",
              "when": "גם זה תקין באנגלית: אחרי הביטוי לא בא אף אחד, ולכן כותבים to ופועל. אבל לא כתוב בו מי יעדכן, כמו שהמשימה ביקשה."
            },
            {
              "text": "Would you like to have a call tomorrow?",
              "when": "גם זו בקשה מנומסת נכונה, בצורת שאלה. אחרי would like בא to ופועל."
            }
          ]
        }
      ]
    }
  ]
}
```
