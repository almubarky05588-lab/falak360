/* =========================================================
   فلك ٣٦٠ — الدفتر المالي: محرك الحسابات
   معادلات ثابتة فقط (بدون ذكاء اصطناعي) — الذكاء الاصطناعي يشرح النتيجة لاحقاً.

   المدخلات:
   setup = {
     fixed: { rent, salaries, bills, other },   // مصاريف ثابتة شهرية (ريال)
     feesPct,        // رسوم متغيرة من كل بيعة % (مدى/فيزا + عمولة تطبيقات التوصيل)
     cash,           // الكاش المتوفر الحين
     days,           // أيام العمل في الشهر
     restockDays,    // كل كم يوم تشتري بضاعة (دورة الشراء)
     targetPct,      // هامش الربح الصافي المطلوب % (للسعر المقترح)
   }
   items = [{
     name, unit: "kg"|"l"|"pc",
     packName,       // صندوق / كرتون / كيس / حبة
     packQty,        // كم وحدة في العبوة (مثلاً ١٣ كيلو)
     packCost,       // سعر العبوة (ريال)
     wastePct,       // هدر/تلف % من العبوة
     price,          // سعر بيع الوحدة الحالي
     monthlyQty,     // كم وحدة تبيع في الشهر
   }]
   ========================================================= */

const n = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const pct = (v) => Math.min(Math.max(n(v), 0), 95) / 100;
const r2 = (x) => Math.round(x * 100) / 100;

export const UNITS = {
  kg: { ar: "كيلو", short: "كجم" },
  l: { ar: "لتر", short: "لتر" },
  pc: { ar: "حبة", short: "حبة" },
};

/** حساب صنف واحد (بدون نصيبه من المصاريف الثابتة) */
export function itemBase(it, setup) {
  const v = pct(setup?.feesPct);
  const waste = pct(it.wastePct);
  const usable = n(it.packQty) * (1 - waste);                 // الكمية الصالحة للبيع من العبوة
  const unitCost = usable > 0 ? n(it.packCost) / usable : 0;  // تكلفة الوحدة الفعلية بعد الهدر
  const price = n(it.price);
  const netPerUnit = price * (1 - v);                         // اللي يدخل جيبك من الوحدة بعد الرسوم
  const margin = netPerUnit - unitCost;                       // هامش المساهمة للوحدة
  const minPrice = (1 - v) > 0 ? unitCost / (1 - v) : 0;      // أقل سعر ما تخسر فيه بالبضاعة نفسها
  const qty = n(it.monthlyQty);
  const packsPerMonth = usable > 0 ? qty / usable : 0;
  return {
    usable, unitCost, price, netPerUnit, margin, minPrice, qty, packsPerMonth,
    revenue: price * qty,
    cogs: unitCost * qty,
    fees: price * qty * v,
    contribution: margin * qty,
    purchase: packsPerMonth * n(it.packCost),                 // كم تدفع على هالصنف شهرياً
    wasteCost: packsPerMonth * n(it.packCost) * waste,        // فلوس رايحة هدر
  };
}

/** الحساب الكامل للدفتر */
export function computeLedger(setup = {}, items = []) {
  const f = setup.fixed || {};
  const fixed = n(f.rent) + n(f.salaries) + n(f.bills) + n(f.other);
  const v = pct(setup.feesPct);
  const t = pct(setup.targetPct);
  const days = Math.max(1, n(setup.days) || 30);
  const restock = Math.max(1, n(setup.restockDays) || 7);

  const rows = items.map((it) => ({ it, b: itemBase(it, setup) }));
  const revenue = rows.reduce((s, r) => s + r.b.revenue, 0);
  const cogs = rows.reduce((s, r) => s + r.b.cogs, 0);
  const fees = rows.reduce((s, r) => s + r.b.fees, 0);
  const contribution = rows.reduce((s, r) => s + r.b.contribution, 0);
  const purchase = rows.reduce((s, r) => s + r.b.purchase, 0);
  const wasteCost = rows.reduce((s, r) => s + r.b.wasteCost, 0);
  const net = contribution - fixed;

  // توزيع المصاريف الثابتة على الأصناف حسب حصة كل صنف من تكلفة البضاعة
  // (ما يعتمد على سعر البيع، عشان «جرّب سعر» ما يغيّر نصيب الصنف من الإيجار والرواتب)
  const out = rows.map(({ it, b }) => {
    const share = cogs > 0 ? b.cogs / cogs : (rows.length ? 1 / rows.length : 0);
    const ohPerUnit = b.qty > 0 ? (fixed * share) / b.qty : 0;
    const fullCost = b.unitCost + ohPerUnit;
    const breakEvenPrice = (1 - v) > 0 ? fullCost / (1 - v) : 0;         // يغطي البضاعة + نصيبه من المصاريف
    const targetPrice = (1 - v - t) > 0 ? fullCost / (1 - v - t) : 0;    // يعطيك الهامش المطلوب
    const profitPerPack = b.usable * b.margin;                             // ربح العبوة قبل المصاريف الثابتة
    let status = "ok";
    if (b.price <= 0) status = "missing";
    else if (b.price < b.minPrice) status = "loss";          // يخسر حتى قبل الإيجار والرواتب
    else if (b.price < breakEvenPrice) status = "thin";      // يغطي البضاعة بس ما يغطي نصيبه
    return {
      name: it.name, unit: it.unit || "pc", packName: it.packName || "",
      share: r2(share * 100),
      usable: r2(b.usable), unitCost: r2(b.unitCost), price: r2(b.price),
      minPrice: r2(b.minPrice), breakEvenPrice: r2(breakEvenPrice), targetPrice: r2(targetPrice),
      marginPerUnit: r2(b.margin), profitPerPack: r2(profitPerPack),
      monthlyQty: b.qty, packsPerMonth: r2(b.packsPerMonth),
      contribution: r2(b.contribution), wasteCost: r2(b.wasteCost), status,
    };
  });

  const cmr = revenue > 0 ? contribution / revenue : 0;                 // نسبة هامش المساهمة
  const breakEvenRevenue = cmr > 0 ? fixed / cmr : null;               // المبيعات اللي تغطي كل شي
  const inventoryCycle = purchase * (restock / 30);                     // بضاعة دورة شراء وحدة
  const cashNeeded = fixed + inventoryCycle;                            // شهر مصاريف ثابتة + دورة بضاعة
  const cash = n(setup.cash);

  let verdict = "even";
  const tol = Math.max(revenue * 0.02, 1);
  if (net > tol) verdict = "profit";
  else if (net < -tol) verdict = "loss";

  return {
    fixed: r2(fixed), revenue: r2(revenue), cogs: r2(cogs), fees: r2(fees),
    contribution: r2(contribution), net: r2(net), netPct: revenue > 0 ? r2((net / revenue) * 100) : 0,
    cmrPct: r2(cmr * 100),
    breakEvenRevenue: breakEvenRevenue == null ? null : r2(breakEvenRevenue),
    breakEvenDaily: breakEvenRevenue == null ? null : r2(breakEvenRevenue / days),
    gapToBreakEven: breakEvenRevenue == null ? null : r2(breakEvenRevenue - revenue),
    purchase: r2(purchase), wasteCost: r2(wasteCost),
    inventoryCycle: r2(inventoryCycle), cashNeeded: r2(cashNeeded),
    cash: r2(cash), cashGap: r2(cash - cashNeeded),
    verdict, items: out,
  };
}

/** «لو غيّرت سعر الصنف» — يرجّع الدفتر بعد التعديل */
export function whatIf(setup, items, index, newPrice) {
  const copy = items.map((it, i) => (i === index ? { ...it, price: n(newPrice) } : it));
  return computeLedger(setup, copy);
}

/** تخمين الوحدة من اسم الصنف أو كلمة العبوة (للإدخال السريع) */
export function guessUnit(text) {
  const s = String(text || "");
  if (/(لتر|مل|زيت|حليب|عصير|ماء|مويه|لبن)/.test(s)) return "l";
  if (/(كيلو|كجم|جرام|غرام|خضار|فواكه|طماط|بطاط|باذنجان|بصل|لحم|دجاج|رز|أرز|سكر|طحين|قهوة|بن)/.test(s)) return "kg";
  return "pc";
}
