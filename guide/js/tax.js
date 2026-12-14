/* ==========================================================================
   tax.js — מס על מכירת מניות בסעיף 102 (מסלול רווח הון), לפי כללי 2026
   --------------------------------------------------------------------------
   הרעיון: במכירה במסלול ההוני, כל מניה מתחלקת לשני חלקים:
     1. רכיב פירותי  = שווי המניה ביום ההענקה. ממוסה כהכנסת עבודה:
                        מדרגות מס רגילות + ביטוח לאומי.
     2. רווח הון     = כל השאר. ממוסה ב-25%.
   מניה שנמכרת לפני תום 24 חודשים מההענקה: כל השווי ממוסה כהכנסת עבודה.

   מעל הכל יש מס יסף:
     3% על כלל ההכנסה מעל הסף, ועוד 2% על הכנסה הונית מעל הסף.

   "מס המכירה" = המס בשנה עם המכירה, פחות המס באותה שנה בלי המכירה.
   כך המכירה "רואה" את ההכנסות האחרות ומשלמת לפי המדרגה שנשארה.
   ========================================================================== */

const TAX = {
  // מדרגות מס הכנסה 2026: [תקרה שנתית, שיעור]
  brackets: [
    [84120, 0.10], [120720, 0.14], [228000, 0.20],
    [301200, 0.31], [560280, 0.35], [Infinity, 0.47],
  ],
  credits: 6534,           // שווי שנתי של נקודות הזיכוי
  capitalRate: 0.25,       // מס רווח הון
  surtaxThreshold: 721560, // סף מס היסף, שנתי
  surtaxAll: 0.03,         // מס יסף על כלל ההכנסה
  surtaxCapital: 0.02,     // מס יסף נוסף על הכנסה הונית בלבד

  // ביטוח לאומי ומס בריאות על הרכיב הפירותי.
  // בפועל הרכיב נפרס על 12 החודשים האחרונים אצל המעסיק ומצטרף למשכורות, עד התקרה.
  // הכלי לא יודע מה היו המשכורות, ולכן מחשב את התשלום המלא האפשרי:
  // 12.17% עד תקרה שנתית אחת (12 × 51,910) שכל המכירות חולקות.
  niFullRate: 0.1217,
  niYearCap: 12 * 51910,

  // המדרגות קפואות עד 2027, ומ-2028 מניחים הצמדה של 2.5% בשנה
  frozenThrough: 2027,
  indexRate: 0.025,
};

/** פקטור ההצמדה של המדרגות והספים בשנה נתונה (1 = ערכי 2026). */
function indexFactor(year) {
  if (year <= TAX.frozenThrough) return 1;
  return Math.pow(1 + TAX.indexRate, year - TAX.frozenThrough);
}

/** מס הכנסה פרוגרסיבי על הכנסת עבודה, אחרי נקודות זיכוי. */
function progressiveTax(income, f) {
  let tax = 0, lower = 0;
  for (const [ceiling, rate] of TAX.brackets) {
    const upper = ceiling * f;
    if (income > lower) tax += (Math.min(income, upper) - lower) * rate;
    if (income <= upper) break;
    lower = upper;
  }
  return Math.max(0, tax - TAX.credits * f);
}

/**
 * כל מס ההכנסה של שנה אחת.
 * labor   = הכנסת עבודה (משכורת, דמי אבטלה וכו')
 * fruit   = רכיב פירותי ממכירות (מתווסף להכנסת העבודה)
 * gain    = רווח הון ממכירת מניות
 * capital = הכנסה הונית אחרת
 */
function yearTax(labor, fruit, gain, capital, f) {
  const threshold = TAX.surtaxThreshold * f;
  const workIncome = labor + fruit;
  const capitalIncome = gain + capital;
  return progressiveTax(workIncome, f)
    + TAX.capitalRate * capitalIncome
    + TAX.surtaxAll * Math.max(0, workIncome + capitalIncome - threshold)
    + TAX.surtaxCapital * Math.max(0, capitalIncome - threshold);
}

/** ביטוח לאומי ומס בריאות: 12.17% על הרכיב הפירותי, עד מה שנשאר מהתקרה השנתית. used = מה שכבר נספר. */
function nationalInsurance(fruit, used = 0) {
  return TAX.niFullRate * Math.max(0, Math.min(fruit, TAX.niYearCap - used));
}

/**
 * המס על מכירה אחת.
 * grants    = רשימת ההענקות (מ-data.js)
 * take      = כמה מניות מוכרים מכל הענקה (מערך באותו סדר)
 * priceILS  = מחיר מניה בש"ח ביום המכירה
 * saleDate  = 'YYYY-MM'
 * labor, capital = ההכנסות האחרות של אותה שנה
 * niUsed = רכיב פירותי ממכירות קודמות שכבר נספר מול תקרת ביטוח לאומי
 * מחזיר { value: תמורה ברוטו, fruit: החלק שממוסה כעבודה, tax: מס }
 */
function taxOnSale(grants, take, priceILS, saleDate, labor, capital, niUsed = 0) {
  let value = 0, fruit = 0;
  take.forEach((n, k) => {
    if (!n) return;
    const g = grants[k];
    const saleValue = n * priceILS;
    value += saleValue;
    if (saleDate < g.capitalFrom) {
      fruit += saleValue;                                   // לפני 24 חודשים: הכל עבודה
    } else {
      fruit += Math.min(n * fruitPerShare(g), saleValue);    // רק הרכיב הפירותי
    }
  });
  if (value <= 0) return { value: 0, fruit: 0, tax: 0 };

  const year = Number(saleDate.slice(0, 4));
  const f = indexFactor(year);
  const gain = value - fruit;
  const tax = yearTax(labor, fruit, gain, capital, f)
            - yearTax(labor, 0, 0, capital, f)
            + nationalInsurance(fruit, niUsed);
  return { value, fruit, tax };
}

/** רכיב פירותי למניה = הרכיב הכולל בפורטל חלקי המניות שהוענקו. */
function fruitPerShare(g) {
  return g.grantedShares > 0 ? g.fruitTotal / g.grantedShares : 0;
}
