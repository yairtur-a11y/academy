# מפת המיומנויות של הקורס

המפה מונה את המיומנויות שהקורס מלמד, ואת השיעורים של כל אחת. דו״ח הכיסוי (`cd app && npm run coverage`) בודק מה כל מיומנות מרכזית קיבלה: נימוק, מקרה חדש, ראיה אחרי זמן וכתיבה. הכללים כתובים ב-`docs/adaptive-teaching.md`, סעיף 2. רק גוש `academy-skills` נקרא.

```academy-skills
{
  "labelsLater": "הרעיונות ישויכו למיומנויות בשכתוב של הקורס",
  "skills": [
    {
      "id": "ma.u01-rights-transfer",
      "title": "מה עובר עם המניה",
      "lessons": [
        "u01-l01"
      ],
      "labels": ["עיגון זכות והגנה עליה", "זכות סוג או זכות אישית"],
      "central": true
    },
    {
      "id": "ma.u01-veto-map",
      "title": "מי יכול לעצור עסקה",
      "lessons": [
        "u01-l02",
        "u01-l03"
      ],
      "labels": ["אישור מיזוג לפי החוק", "רכישת מתנגדים לפי סעיף 341", "נטרול וטו של מיעוט", "קריאת הוראת הגנה"],
      "central": true
    },
    {
      "id": "ma.u01-waterfall",
      "title": "העדפת פירוק ומפל",
      "lessons": [
        "u01-l04",
        "u01-l05"
      ],
      "labels": ["נקודת ההמרה של הבכורה", "שווי של ויתור בהעדפה", "הקצאת נאמנות ותמורה מותנית", "חישוב מפל בין סדרות", "מענק להנהלה לפני המפל"],
      "central": true
    },
    {
      "id": "ma.u01-option-pool",
      "title": "מאגר האופציות במחיר הסבב",
      "lessons": [
        "u01-l06"
      ],
      "labels": ["מחיר למניה והגדרת הדילול", "מאגר אופציות לפני הכסף"],
      "central": true
    },
    {
      "id": "ma.u02-safe-round",
      "title": "המרת SAFE בסבב",
      "lessons": [
        "u02-l08",
        "u02-l09"
      ],
      "labels": ["בדיקת סף מזומן חדש", "מחיר ההמרה של SAFE", "העדפת פירוק ומחיר ההמרה", "מכנה ודילול ב-SAFE"],
      "central": true
    },
    {
      "id": "ma.u02-sale-instruments",
      "title": "מכשירים פתוחים במכירה",
      "lessons": [
        "u02-l10",
        "u02-l12"
      ],
      "labels": ["תשלום למחזיק SAFE במכירה", "הפעלת זכות MFN", "חישוב הערך של כתב אופציה", "כתב אופציה במכירת החברה"],
      "central": true
    },
    {
      "id": "ma.u02-distress",
      "title": "גישור וסבב יורד",
      "lessons": [
        "u02-l11",
        "u02-l13"
      ],
      "labels": ["המרת קרן וריבית למניות", "פירעון ושינוי של הלוואת גישור", "הפעלת הגנת אנטי-דילול", "ויתור ו-pay-to-play בסבב יורד"],
      "central": true
    },
    {
      "id": "ma.u03-option-tax",
      "title": "מיסוי אופציות ותיעוד המענק",
      "lessons": [
        "u03-l15",
        "u03-l16"
      ],
      "labels": ["סעיף 102 או סעיף 3(ט)", "תקופת ההחזקה אצל הנאמן", "התיעוד של מענק אופציות", "פער במענק בהסכם הרכישה"],
      "central": true
    },
    {
      "id": "ma.u03-option-merger",
      "title": "אופציות במיזוג",
      "lessons": [
        "u03-l17"
      ],
      "labels": ["החלפה ששומרת על הערך", "הטיפול באופציות במיזוג", "החלטת מיסוי להחלפת אופציות"],
      "central": true
    },
    {
      "id": "ma.u03-founder-exit",
      "title": "האצה, הבשלה הפוכה והשקעה חוזרת",
      "lessons": [
        "u03-l18",
        "u03-l19"
      ],
      "labels": ["האצה דו-שלבית", "הבשלה הפוכה אצל מייסדים", "מס על האצה", "המס על עסקת המייסד", "ההשקעה החוזרת במפל", "מחיר הרכישה החוזרת מהמייסד"],
      "central": true
    },
    {
      "id": "ma.u04-transfer-rights",
      "title": "הסכם בעלי המניות וזכויות ההעברה",
      "lessons": [
        "u04-l21",
        "u04-l22"
      ],
      "central": true
    },
    {
      "id": "ma.u04-drag-along",
      "title": "חובת הצטרפות",
      "lessons": [
        "u04-l23"
      ],
      "central": true
    },
    {
      "id": "ma.u04-conflicts",
      "title": "דירקטור ממונה ועניין אישי",
      "lessons": [
        "u04-l24",
        "u04-l25"
      ],
      "central": true
    },
    {
      "id": "ma.u04-strategic-rights",
      "title": "זכויות משקיע אסטרטגי",
      "lessons": [
        "u04-l26"
      ],
      "central": true
    },
    {
      "id": "ma.u05-deal-structure",
      "title": "בחירת מבנה העסקה ומס",
      "lessons": [
        "u05-l28",
        "u05-l32"
      ],
      "labels": ["שתי שכבות מס", "ערך ה-step-up", "חוזים ורישיונות בעסקה", "דחיית מס בארגון מחדש"],
      "central": true
    },
    {
      "id": "ma.u05-foreign-merger",
      "title": "מיזוג עם רוכש זר: תמורה וסגירה",
      "lessons": [
        "u05-l29",
        "u05-l30",
        "u05-l31"
      ],
      "labels": ["מיזוג משולש הופכי", "לוח זמנים במיזוג", "מועד המס על התמורה", "תמורה או שכר עבודה", "הצעת מניות הרוכש", "ניכוי במקור", "פירעון חוב ושחרור שעבוד"],
      "central": true
    },
    {
      "id": "ma.u05-tax-indemnity",
      "title": "סיכון המס של העבר",
      "lessons": [
        "u05-l33"
      ],
      "labels": ["שיפוי מס", "תמחור הטבות מס והפסדים"],
      "central": true
    },
    {
      "id": "ma.u06-price-bridge",
      "title": "גשר המחיר והון חוזר",
      "lessons": [
        "u06-l35",
        "u06-l36"
      ],
      "labels": ["גשר מהשווי למחיר", "ספירה כפולה", "מקורות ושימושים", "יעד הון חוזר", "מועד החיתוך", "סדר קדימות בכללי המדידה", "התחשבנות מול אומדן"],
      "central": true
    },
    {
      "id": "ma.u06-post-closing",
      "title": "זליגה ומחלוקת על החשבון",
      "lessons": [
        "u06-l37",
        "u06-l38"
      ],
      "labels": ["זליגה מותרת", "זליגה או סיכון עסקי", "סמכות המומחה המכריע", "השגה על חשבון המחיר"],
      "central": true
    },
    {
      "id": "ma.u06-earnout",
      "title": "Earn-out: מדד והגנות",
      "lessons": [
        "u06-l39",
        "u06-l40"
      ],
      "labels": ["הגדרת המדד ב-Earn-out", "ייחוס הכנסה ב-Earn-out", "הגנות על המוכרים ב-Earn-out"],
      "central": true
    },
    {
      "id": "ma.u07-rep-promise",
      "title": "מה המצג מבטיח",
      "lessons": [
        "u07-l42",
        "u07-l43"
      ],
      "labels": ["היקף המצג", "ראיה למצג", "הגנה מפני סיכון ידוע", "ידיעת המוכר", "ניטרול מהותיות"],
      "central": true
    },
    {
      "id": "ma.u07-disclosure",
      "title": "גילוי וידיעת הרוכש",
      "lessons": [
        "u07-l44",
        "u07-l45"
      ],
      "labels": ["גילוי שמסייג מצג", "ידיעת הרוכש", "הסתמכות והטעיה"],
      "central": true
    },
    {
      "id": "ma.u07-closing-liability",
      "title": "סגירה וחבות המוכרים",
      "lessons": [
        "u07-l46",
        "u07-l47"
      ],
      "labels": ["מבחן הסגירה", "עדכון גילוי וויתור", "מצגים יסודיים", "חלוקת החבות בין מוכרים", "סמכות לחייב מוכר"],
      "central": true
    },
    {
      "id": "ma.u08-claim-amount",
      "title": "מהעילה לסכום",
      "lessons": [
        "u08-l49",
        "u08-l50"
      ],
      "labels": ["עילת שיפוי", "חישוב ההפסד לשיפוי", "נזק לפי מכפיל", "הקטנת נזק", "סף וצירוף", "הפעלת הסל והתקרה"],
      "central": true
    },
    {
      "id": "ma.u08-recovery-source",
      "title": "מקור הגבייה",
      "lessons": [
        "u08-l51",
        "u08-l54"
      ],
      "labels": ["שחרור כספי הנאמנות", "מקור גבייה", "קיזוז", "שכבות התשלום בביטוח מצגים", "כיסוי ושיבוב בביטוח מצגים"],
      "central": true
    },
    {
      "id": "ma.u08-claim-process",
      "title": "הודעה, הגנה ופשרה",
      "lessons": [
        "u08-l52",
        "u08-l53"
      ],
      "labels": ["הודעת תביעה", "תקופת תביעה", "פשרה בתביעת צד שלישי", "ניהול הגנה בתביעת צד שלישי"],
      "central": true
    },
    {
      "id": "ma.u09-conditions",
      "title": "תנאים מתלים וראיות",
      "lessons": [
        "u09-l56"
      ],
      "labels": ["תנאי, התחייבות וראיה", "ויתור על תנאי", "מועד אחרון"],
      "central": true
    },
    {
      "id": "ma.u09-efforts",
      "title": "מאמצים ונטל רגולטורי",
      "lessons": [
        "u09-l57"
      ],
      "labels": ["נטל רגולטורי", "חובת מאמצים"],
      "central": true
    },
    {
      "id": "ma.u09-interim",
      "title": "תקופת הביניים ו-gun jumping",
      "lessons": [
        "u09-l58"
      ],
      "labels": ["עצמאות בתקופת הביניים", "ניהול במהלך העסקים הרגיל"],
      "central": true
    },
    {
      "id": "ma.u09-mae",
      "title": "קריאת סעיף MAE",
      "lessons": [
        "u09-l59"
      ],
      "labels": ["מתי יש MAE", "MAE לצד תנאים אחרים"],
      "central": true
    },
    {
      "id": "ma.u09-financing",
      "title": "מימון הרכישה",
      "lessons": [
        "u09-l60"
      ],
      "labels": ["זמינות המימון לסגירה", "בטוחות המממן", "דמי ביטול הפוכים"],
      "central": true
    },
    {
      "id": "ma.u09-approvals",
      "title": "מפת האישורים הרגולטוריים",
      "lessons": [
        "u09-l61",
        "u09-l62"
      ],
      "labels": ["מיזוג טעון הודעה", "אישור הממונה על התחרות", "מפת אישורים", "העברת ידע"],
      "central": true
    },
    {
      "id": "ma.u10-finding-tool",
      "title": "מממצא לתגובה חוזית",
      "lessons": [
        "u10-l64"
      ],
      "labels": ["תיקון חסם שימוש", "התאמת ההגנה לממצא", "מה המסמך מוכיח"],
      "central": true
    },
    {
      "id": "ma.u10-code-chain",
      "title": "שרשרת הזכויות בקוד",
      "lessons": [
        "u10-l65"
      ],
      "labels": ["שרשרת הזכויות בקוד", "תמורה על אמצאת שירות"],
      "central": true
    },
    {
      "id": "ma.u10-oss-past-future",
      "title": "קוד פתוח: עבר ועתיד",
      "lessons": [
        "u10-l66"
      ],
      "labels": ["חובות ברישיון קוד פתוח", "הסדרת שימוש עבר"],
      "central": true
    },
    {
      "id": "ma.u10-patent-questions",
      "title": "בעלות, הגנה וחופש פעולה",
      "lessons": [
        "u10-l67"
      ],
      "labels": ["חופש פעולה", "היקף ההגנה של פטנט", "היקף הרישיון"],
      "central": true
    },
    {
      "id": "ma.u10-brand-secret",
      "title": "מותג וסוד מסחרי",
      "lessons": [
        "u10-l68"
      ],
      "labels": ["העברת מותג לרוכש", "הגנה על סוד מסחרי"],
      "central": true
    },
    {
      "id": "ma.u10-contract-trigger",
      "title": "טריגר בחוזה מסחרי",
      "lessons": [
        "u10-l69"
      ],
      "labels": ["טריגר בחוזה מסחרי", "עלות הנחה עם MFN", "בלעדיות בחוזה היעד"],
      "central": true
    },
    {
      "id": "ma.u10-employees",
      "title": "עובדים לפי מבנה העסקה",
      "lessons": [
        "u10-l70"
      ],
      "labels": ["עובדים לפי מבנה העסקה", "פיצויים וסעיף 14", "סיווג קבלנים"],
      "central": true
    },
    {
      "id": "ma.u10-privacy-clocks",
      "title": "פרטיות ושעוני דיווח",
      "lessons": [
        "u10-l71"
      ],
      "labels": ["הרשאות וחובות במידע אישי", "שעוני דיווח", "מידע רגיש בבדיקת נאותות"],
      "central": true
    },
    {
      "id": "ma.u11-third-party",
      "title": "שירותי מעבר וזכות של צד שלישי",
      "lessons": [
        "u11-l73",
        "u11-l74"
      ],
      "central": true
    },
    {
      "id": "ma.u11-public-thresholds",
      "title": "ספי הצעת רכש ומבחני קבלה",
      "lessons": [
        "u11-l75",
        "u11-l76"
      ],
      "central": true
    },
    {
      "id": "ma.u11-committee",
      "title": "ועדה בלתי תלויה",
      "lessons": [
        "u11-l77"
      ],
      "central": true
    },
    {
      "id": "ma.u11-secondary",
      "title": "עסקת סקנדרי",
      "lessons": [
        "u11-l78"
      ],
      "central": true
    },
    {
      "id": "ma.u12-scope-validity",
      "title": "היקף ותוקף של פטנט",
      "lessons": [
        "u12-l80",
        "u12-l81"
      ],
      "central": true
    },
    {
      "id": "ma.u12-deal-mechanics",
      "title": "מועדים ותנאים בעסקה",
      "lessons": [
        "u12-l82",
        "u12-l85"
      ],
      "central": true
    },
    {
      "id": "ma.u12-title-fto",
      "title": "בעלות וחופש פעולה",
      "lessons": [
        "u12-l83",
        "u12-l84"
      ],
      "central": true
    },
    {
      "id": "ma.u13-jv-setup",
      "title": "מבנה המיזם ותרומות",
      "lessons": [
        "u13-l87",
        "u13-l88"
      ],
      "central": true
    },
    {
      "id": "ma.u13-jv-control",
      "title": "סמכויות ומימון במיזם",
      "lessons": [
        "u13-l89",
        "u13-l90"
      ],
      "central": true
    },
    {
      "id": "ma.u13-jv-exit",
      "title": "מבוי סתום ויציאה",
      "lessons": [
        "u13-l91",
        "u13-l92"
      ],
      "central": true
    },
    {
      "id": "ma.u14-fund-authority",
      "title": "מי מוכר ומי חותם בקרן",
      "lessons": [
        "u14-l94"
      ],
      "central": true
    },
    {
      "id": "ma.u14-fund-economics",
      "title": "הכסף של הקרן",
      "lessons": [
        "u14-l95",
        "u14-l96"
      ],
      "central": true
    },
    {
      "id": "ma.u14-conflicts-endlife",
      "title": "ניגודים וסוף חיי הקרן",
      "lessons": [
        "u14-l97",
        "u14-l98"
      ],
      "central": true
    }
  ]
}
```
