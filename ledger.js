/* =========================================================
   فلك ٣٦٠ — الدفتر المالي (الواجهة)
   ثلاث خطوات: مصاريفك ← بضاعتك ← النتيجة.
   الحسابات كلها في ledger-core.js (معادلات ثابتة في المتصفح)،
   والذكاء الاصطناعي (ledger-ai) يقترح الأصناف ويشرح النتيجة فقط.
   ========================================================= */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { computeLedger, guessUnit, UNITS } from "./ledger-core.js?v=20261218";

const sb = createClient(
  "https://dpkvkwcofxeptpzdsjre.supabase.co",
  "sb_publishable_Krja6qX-HGdklghDfTJmjQ_XpmIgBPe",
);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const latin = (s) => String(s ?? "")
  .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
  .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
  .replace(/[٫،]/g, ".").replace(/[^\d.]/g, "");
const toNum = (s) => { const x = parseFloat(latin(s)); return Number.isFinite(x) ? x : 0; };
const fmt = (x, d = 0) => (x == null || !Number.isFinite(+x)) ? "—"
  : (+x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const money = (x) => fmt(Math.round(+x || 0));

const ACTIVITIES = ["خضار وفواكه", "بقالة", "مطعم", "كافيه", "حلويات ومخبز", "ملحمة", "عطارة"];
const STATUS = {
  ok: ["ok", "رابح"], thin: ["thin", "هامشه ضعيف"], loss: ["loss", "خسران"], missing: ["thin", "ناقص سعر"],
};

let step = 1;
let ledger = null;        // صف الدفتر من قاعدة البيانات
let setup = { activity: "", fixed: { rent: 0, salaries: 0, bills: 0, other: 0 }, feesPct: 0, cash: 0, days: 30, restockDays: 7, targetPct: 10 };
let items = [];           // [{name, unit, packName, packQty, packCost, wastePct, price, monthlyQty}]
let openIdx = -1;         // الصنف المفتوح للتعديل
let loaded = false;
let tryPrice = {};        // «جرّب سعر» في شاشة النتيجة

/* ---------------- التنسيق ---------------- */
const CSS = `
.lg-steps{display:flex;gap:6px;margin:0 0 16px}
.lg-steps i{flex:1;height:6px;border-radius:9px;background:var(--line)}
.lg-steps i.on{background:#263A63}.lg-steps i.last{background:#F5B83D}
.lg-card{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:16px;margin-bottom:12px}
.lg-lbl{font-size:13px;font-weight:700;color:var(--ink-2);margin-bottom:6px;display:block}
.lg-chips{display:flex;gap:6px;flex-wrap:wrap}
.lg-chip{border:1.5px solid var(--line);border-radius:99px;padding:5px 13px;font:inherit;font-size:13.5px;font-weight:700;background:#fff;color:var(--ink);cursor:pointer}
.lg-chip.on{background:#263A63;color:#fff;border-color:#263A63}
.lg-g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
.lg-in{display:flex;min-width:0;align-items:center;height:46px;border:1.5px solid var(--line);border-radius:14px;background:var(--canvas);padding:0 12px;gap:6px}
.lg-in:focus-within{border-color:#263A63;background:#fff}
.lg-in input,.lg-in select{flex:1;min-width:0;border:0;background:transparent;font:inherit;font-size:15.5px;font-weight:700;outline:none;color:var(--ink);height:100%}
.lg-in small{color:var(--ink-3);font-size:12px;white-space:nowrap}
.lg-tot{display:flex;justify-content:space-between;align-items:center;background:#263A63;color:#fff;border-radius:14px;padding:10px 14px;margin-top:12px;font-weight:700}
.lg-tot b{font-size:18px;color:#F5B83D}
.lg-act{display:flex;gap:10px;margin-top:6px}
.lg-act .btn{flex:1;height:50px;border-radius:99px;font-size:15.5px}
.lg-ai{display:flex;gap:10px;align-items:center;background:#FDF1D8;border-radius:16px;padding:12px;margin-bottom:12px;font-size:13.5px;font-weight:600;color:#6B4A0A}
.lg-ai .ic{width:36px;height:36px;border-radius:11px;background:#F5B83D;display:grid;place-items:center;color:#263A63;flex:none;font-size:17px}
.lg-ai .btn{margin-inline-start:auto;flex:none;height:38px;border-radius:99px;background:#263A63}
.lg-it{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:12px 14px;margin-bottom:10px}
.lg-it .t{display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer}
.lg-it .t b{font-size:16px;font-weight:800}
.lg-tag{font-size:11.5px;font-weight:800;border-radius:99px;padding:2px 10px;white-space:nowrap}
.lg-tag.ok{background:var(--ok-tint);color:var(--ok)}.lg-tag.thin{background:var(--warn-tint);color:var(--warn)}.lg-tag.loss{background:var(--bad-tint);color:var(--bad)}
.lg-it .p{color:var(--ink-3);font-size:12.5px;margin-top:2px}
.lg-kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:10px}
.lg-kv div{background:var(--canvas);border-radius:12px;padding:6px 8px;text-align:center}
.lg-kv small{display:block;color:var(--ink-3);font-size:11px}.lg-kv b{font-size:15px;font-weight:800}
.lg-ed{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:12px}
.lg-ed .full{grid-column:1/-1}
.lg-ed .lg-lbl{font-size:12px;margin-bottom:4px}
.lg-edit{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:10px;height:42px;border:1.5px solid #263A63;
  border-radius:99px;background:#fff;color:#263A63;font:inherit;font-size:14px;font-weight:800;cursor:pointer}
.lg-edit:hover{background:#263A63;color:#fff}
.lg-del{background:none;border:0;color:var(--bad);font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:6px 0}
.lg-add{border:1.5px dashed var(--line-2);border-radius:18px;padding:12px;text-align:center;color:#263A63;font:inherit;font-weight:800;margin-bottom:12px;background:none;width:100%;cursor:pointer}
.lg-verd{background:#263A63;color:#fff;border-radius:24px;padding:18px;position:relative;overflow:hidden;margin-bottom:12px}
.lg-verd::after{content:"";position:absolute;width:120px;height:120px;border-radius:50%;background:#F5B83D;left:-40px;top:-50px}
.lg-verd .tg{display:inline-block;background:#F5B83D;color:#263A63;font-weight:800;font-size:12px;border-radius:99px;padding:2px 12px;position:relative;z-index:1}
.lg-verd.loss .tg{background:#FBEBEA;color:#A8271F}.lg-verd.profit .tg{background:#E8F3EE;color:#1E7A55}
.lg-verd h2{font-size:22px;font-weight:800;margin-top:8px;line-height:1.45;position:relative;z-index:1}
.lg-verd p{opacity:.82;font-size:13.5px;position:relative;z-index:1}
.lg-big{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.lg-big div{border-radius:18px;padding:12px}
.lg-big .a{background:var(--surface);border:1px solid var(--line)}.lg-big .b{background:#F5B83D;color:#263A63}
.lg-big small{font-size:12px;font-weight:700;color:var(--ink-2);display:block}.lg-big .b small{color:#263A63;opacity:.8}
.lg-big b{font-size:22px;font-weight:800;display:block;line-height:1.3}
.lg-big span{font-size:11.5px;color:var(--ink-3)}.lg-big .b span{color:#263A63;opacity:.75}
.lg-bar{height:10px;border-radius:9px;background:var(--canvas);margin:8px 0 6px;overflow:hidden}
.lg-bar i{display:block;height:100%;background:#263A63;border-radius:9px}
.lg-r{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;color:var(--ink-2)}
.lg-r b.neg{color:var(--bad)}.lg-r b.pos{color:var(--ok)}
.lg-h3{font-weight:800;font-size:16px;margin:0 0 8px}
.lg-tbl{width:100%;border-collapse:collapse;font-size:12.5px}
.lg-tbl th{color:var(--ink-3);font-weight:700;text-align:start;padding:4px 2px}
.lg-tbl td{padding:7px 2px;border-top:1px solid var(--line);font-weight:600;vertical-align:middle}
.lg-tbl td.x{color:var(--warn);font-weight:800}.lg-tbl td.xx{color:var(--bad);font-weight:800}
.lg-try{width:64px;height:32px;border:1.5px solid var(--line);border-radius:10px;font:inherit;font-weight:700;text-align:center;background:var(--canvas)}
.lg-tips{margin:0;padding:0 18px 0 0;display:grid;gap:8px;font-size:14px;line-height:1.8}
.lg-foot{display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:12.5px;color:var(--ink-3)}
.lg-foot button{background:none;border:0;font:inherit;font-size:12.5px;color:var(--bad);font-weight:700;cursor:pointer}
@media(min-width:900px){.lg-wrap{max-width:720px}}
@media print{.app-header,.rail,.navbar,.tabs,.lg-act,.lg-ai .btn,.lg-foot,.lg-steps,.lg-try{display:none!important}.page{margin:0!important}}
`;
(() => { const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st); })();

/* ---------------- الشاشة ---------------- */
function mount() {
  const main = document.querySelector("main.page");
  if (!main || $("screen-ledger")) return !!$("screen-ledger");
  main.insertAdjacentHTML("beforeend", `
  <section id="screen-ledger" class="screen">
    <div class="lg-wrap">
      <h1 class="page-title">الدفتر المالي</h1>
      <p class="page-sub">نحسب لك بالريال: رابح ولا خسران، وبكم تبيع كل صنف، وكم كاش تحتاج.</p>
      <div class="lg-steps" id="lgSteps"></div>
      <div id="lgBody"></div>
      <div id="lgMsg" class="msg"></div>
    </div>
  </section>`);
  return true;
}

function msg(kind, text) {
  const el = $("lgMsg"); if (!el) return;
  el.className = text ? `msg show ${kind}` : "msg";
  el.textContent = text || "";
}

function paintSteps() {
  $("lgSteps").innerHTML = [1, 2, 3].map((i) =>
    `<i class="${i < step ? "on" : i === step ? (i === 3 ? "last" : "on") : ""}"></i>`).join("");
}

const field = (id, label, val, unit, attrs = "") => `
  <div><label class="lg-lbl" for="${id}">${label}</label>
  <div class="lg-in"><input id="${id}" inputmode="decimal" value="${val ? esc(val) : ""}" placeholder="0" ${attrs}><small>${unit}</small></div></div>`;

/* ----- الخطوة ١ ----- */
function renderSetup() {
  const f = setup.fixed;
  const known = ACTIVITIES.includes(setup.activity);
  $("lgBody").innerHTML = `<div id="lgS1">
    <div class="lg-card"><span class="lg-lbl">نشاطك</span>
      <div class="lg-chips" id="lgActs">
        ${ACTIVITIES.map((a) => `<button type="button" class="lg-chip ${setup.activity === a ? "on" : ""}" data-a="${esc(a)}">${esc(a)}</button>`).join("")}
        <button type="button" class="lg-chip ${setup.activity && !known ? "on" : ""}" data-a="">+ غيره</button>
      </div>
      <div class="lg-in" id="lgActOther" style="margin-top:10px;${setup.activity && !known ? "" : "display:none"}">
        <input id="lgAct" maxlength="60" placeholder="اكتب نشاطك، مثلاً: محل عطور" value="${known ? "" : esc(setup.activity)}"></div>
    </div>
    <div class="lg-card"><span class="lg-lbl">المصاريف الثابتة كل شهر</span>
      <div class="lg-g2">
        ${field("lgRent", "الإيجار", f.rent, "ريال")}
        ${field("lgSal", "الرواتب", f.salaries, "ريال")}
        ${field("lgBills", "كهرباء وماء ونت", f.bills, "ريال")}
        ${field("lgOther", "مصاريف ثانية", f.other, "ريال")}
      </div>
      <div class="lg-tot">المجموع<b id="lgFixedTot">0 ريال</b></div>
    </div>
    <div class="lg-card"><div class="lg-g2">
      ${field("lgFees", "رسوم الدفع والتوصيل", setup.feesPct, "٪ من كل بيعة")}
      ${field("lgCash", "الكاش اللي عندك الحين", setup.cash, "ريال")}
      ${field("lgRestock", "كل كم يوم تشتري بضاعة؟", setup.restockDays, "أيام")}
      ${field("lgTarget", "الربح اللي تبيه", setup.targetPct, "٪")}
    </div>
    <div class="hint">رسوم الدفع: مدى والبطاقات عادة ١–٢٪، وتطبيقات التوصيل أعلى. حطها كمتوسط لكل مبيعاتك.</div></div>
    <div class="lg-act"><button class="btn" id="lgNext1" type="button">التالي: البضاعة</button></div></div>`;

  const sumFixed = () => {
    const t = toNum($("lgRent").value) + toNum($("lgSal").value) + toNum($("lgBills").value) + toNum($("lgOther").value);
    $("lgFixedTot").textContent = `${money(t)} ريال`;
  };
  ["lgRent", "lgSal", "lgBills", "lgOther"].forEach((id) => $(id).addEventListener("input", sumFixed));
  sumFixed();
  $("lgActs").querySelectorAll("[data-a]").forEach((b) => b.onclick = () => {
    $("lgActs").querySelectorAll(".lg-chip").forEach((x) => x.classList.remove("on"));
    b.classList.add("on");
    const other = !b.dataset.a;
    $("lgActOther").style.display = other ? "" : "none";
    setup.activity = other ? ($("lgAct").value.trim()) : b.dataset.a;
    if (other) $("lgAct").focus();
  });
  $("lgAct").addEventListener("input", (e) => { setup.activity = e.target.value.trim(); });
  const collect = () => {
    setup.fixed = { rent: toNum($("lgRent").value), salaries: toNum($("lgSal").value), bills: toNum($("lgBills").value), other: toNum($("lgOther").value) };
    setup.feesPct = Math.min(60, toNum($("lgFees").value));
    setup.cash = toNum($("lgCash").value);
    setup.restockDays = Math.min(90, Math.max(1, toNum($("lgRestock").value) || 7));
    setup.targetPct = Math.min(60, toNum($("lgTarget").value));
  };
  $("lgS1").addEventListener("input", () => { collect(); if (setup.activity) autosave("setup"); });
  $("lgActs").addEventListener("click", () => { if (setup.activity) autosave("setup"); });
  $("lgNext1").onclick = async () => {
    setup.fixed = { rent: toNum($("lgRent").value), salaries: toNum($("lgSal").value), bills: toNum($("lgBills").value), other: toNum($("lgOther").value) };
    setup.feesPct = Math.min(60, toNum($("lgFees").value));
    setup.cash = toNum($("lgCash").value);
    setup.restockDays = Math.min(90, Math.max(1, toNum($("lgRestock").value) || 7));
    setup.targetPct = Math.min(60, toNum($("lgTarget").value));
    if (!setup.activity) return msg("info", "اختر نشاطك أولاً — نحتاجه عشان نقترح لك الأصناف.");
    msg();
    await saveSetup();
    go(2);
  };
}

/* ----- الخطوة ٢ ----- */
function renderItems() {
  const L = computeLedger(setup, items);
  const list = items.map((it, i) => itemCard(it, L.items[i], i)).join("");
  $("lgBody").innerHTML = `
    ${items.length ? "" : `
    <div class="lg-ai"><div class="ic">✦</div><div>نجهّز لك قائمة مبدئية لـ«${esc(setup.activity)}» بأسعار تقريبية، وأنت تعدّلها حسب محلك.</div>
      <button class="btn sm" id="lgSuggest" type="button">جهّزها لي</button></div>`}
    ${items.length ? `<div class="hint" style="margin:0 0 10px">اضغط «عدّل بيانات الصنف» عشان تغيّر السعر أو التكلفة أو الكمية.</div>` : ""}
    ${list}
    <button class="lg-add" id="lgAdd" type="button">+ أضف صنف</button>
    <div class="lg-act">
      <button class="btn ghost" id="lgBack2" type="button">رجوع</button>
      <button class="btn" id="lgCalc" type="button" ${items.length ? "" : "disabled"}>احسب دفتري</button>
    </div>`;

  $("lgSuggest") && ($("lgSuggest").onclick = suggest);
  $("lgAdd").onclick = () => {
    items.push({ name: "", unit: "pc", packName: "كرتون", packQty: 1, packCost: 0, wastePct: 0, price: 0, monthlyQty: 0 });
    openIdx = items.length - 1;
    renderItems();
    $(`lgN${openIdx}`)?.focus();
  };
  $("lgBack2").onclick = () => go(1);
  $("lgCalc").onclick = async () => {
    items = items.filter((it) => it.name.trim());
    if (!items.length) return msg("info", "أضف صنف واحد على الأقل.");
    msg();
    await saveItems();
    go(3);
  };
  document.querySelectorAll("[data-open]").forEach((el) => el.onclick = () => {
    const i = +el.dataset.open;
    openIdx = openIdx === i ? -1 : i;
    renderItems();
  });
  document.querySelectorAll("[data-del]").forEach((b) => b.onclick = () => {
    items.splice(+b.dataset.del, 1);
    openIdx = -1;
    renderItems();
    autosave("items");
  });
  document.querySelectorAll("[data-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const i = +inp.dataset.i, k = inp.dataset.f;
      if (k === "name") {
        items[i].name = inp.value;
        if (!items[i]._unitTouched) {
          items[i].unit = guessUnit(inp.value);
          const sel = document.querySelector(`[data-f="unit"][data-i="${i}"]`);
          if (sel) sel.value = items[i].unit;
        }
      } else if (k === "unit") { items[i].unit = inp.value; items[i]._unitTouched = true; }
      else if (k === "packName") items[i].packName = inp.value;
      else if (k === "unitCost") {
        // تكلفة الوحدة مباشرة ← نحدّث سعر العبوة بناءً عليها
        const usable = (items[i].packQty || 0) * (1 - Math.min(95, items[i].wastePct || 0) / 100);
        if (!(usable > 0)) { items[i].packQty = 1; }
        const u2 = (items[i].packQty || 1) * (1 - Math.min(95, items[i].wastePct || 0) / 100);
        items[i].packCost = Math.round(toNum(inp.value) * u2 * 100) / 100;
        const pc = document.querySelector(`[data-f="packCost"][data-i="${i}"]`);
        if (pc) pc.value = items[i].packCost || "";
        const pq = document.querySelector(`[data-f="packQty"][data-i="${i}"]`);
        if (pq && !pq.value) pq.value = items[i].packQty;
      } else {
        items[i][k] = toNum(inp.value);
        if (k === "packCost" || k === "packQty" || k === "wastePct") {
          const uc = document.querySelector(`[data-f="unitCost"][data-i="${i}"]`);
          if (uc && document.activeElement !== uc) {
            const c = computeLedger(setup, [items[i]]).items[0].unitCost;
            uc.value = c ? c : "";
          }
        }
      }
      refreshCard(i);
      autosave("items");
    });
  });
}

function itemCard(it, r, i) {
  const u = UNITS[it.unit] || UNITS.pc;
  const [cls, label] = STATUS[r?.status || "missing"];
  const open = openIdx === i;
  const sel = (v) => Object.entries(UNITS).map(([k, x]) => `<option value="${k}" ${v === k ? "selected" : ""}>${x.ar}</option>`).join("");
  return `
  <div class="lg-it" id="lgIt${i}">
    <div class="t" data-open="${i}"><b>${esc(it.name || "صنف جديد")}</b><span class="lg-tag ${cls}" id="lgTag${i}">${label}</span></div>
    <div class="p" id="lgP${i}">${esc(it.packName || "عبوة")} ${fmt(it.packQty, 0)} ${u.ar} بـ ${fmt(it.packCost, 2)} ريال · هدر ${fmt(it.wastePct)}٪ · ${fmt(it.monthlyQty)} ${u.ar}/شهر</div>
    <div class="lg-kv">
      <div><small>تكلفة ال${u.ar}</small><b id="lgC${i}">${fmt(r?.unitCost, 2)}</b></div>
      <div><small>سعرك</small><b id="lgPr${i}">${fmt(it.price, 2)}</b></div>
      <div><small>ربح ال${esc(it.packName || "عبوة")}</small><b id="lgPp${i}">${fmt(r?.profitPerPack, 1)}</b></div>
    </div>
    ${open ? "" : `<button type="button" class="lg-edit" data-open="${i}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.2 4.2 19.8 8.8 9 19.6H4.4V15L15.2 4.2Zm1.4-1.4 1.6-1.6a1.5 1.5 0 0 1 2.1 0l2.5 2.5a1.5 1.5 0 0 1 0 2.1L21.2 7.4l-4.6-4.6Z"/></svg>
      عدّل بيانات الصنف</button>`}
    ${open ? `
    <div class="lg-ed">
      <div class="full"><label class="lg-lbl" for="lgN${i}">اسم الصنف</label><div class="lg-in"><input id="lgN${i}" data-f="name" data-i="${i}" maxlength="80" value="${esc(it.name)}" placeholder="مثلاً: باذنجان"></div></div>
      <div><label class="lg-lbl">تبيعه بالـ</label><div class="lg-in"><select data-f="unit" data-i="${i}">${sel(it.unit)}</select></div></div>
      <div><label class="lg-lbl">تشتريه كـ</label><div class="lg-in"><input data-f="packName" data-i="${i}" maxlength="30" value="${esc(it.packName)}" placeholder="صندوق / كرتون"></div></div>
      <div><label class="lg-lbl">كم ${u.ar} في العبوة</label><div class="lg-in"><input inputmode="decimal" data-f="packQty" data-i="${i}" value="${it.packQty || ""}" placeholder="13"></div></div>
      <div><label class="lg-lbl">سعر العبوة</label><div class="lg-in"><input inputmode="decimal" data-f="packCost" data-i="${i}" value="${it.packCost || ""}" placeholder="20"><small>ريال</small></div></div>
      <div class="full"><label class="lg-lbl">أو اكتب تكلفة ال${u.ar} مباشرة</label><div class="lg-in"><input inputmode="decimal" data-f="unitCost" data-i="${i}" value="${r?.unitCost || ""}" placeholder="1.71"><small>ريال لل${u.ar}</small></div>
        <div class="hint">تكلفة ال${u.ar} = سعر العبوة ÷ الكمية الصالحة بعد الهدر. عدّل أي وحدة منهم والثانية تتحدث تلقائياً.</div></div>
      <div><label class="lg-lbl">هدر وتلف</label><div class="lg-in"><input inputmode="decimal" data-f="wastePct" data-i="${i}" value="${it.wastePct || ""}" placeholder="0"><small>٪</small></div></div>
      <div><label class="lg-lbl">سعر بيع ال${u.ar}</label><div class="lg-in"><input inputmode="decimal" data-f="price" data-i="${i}" value="${it.price || ""}" placeholder="3.5"><small>ريال</small></div></div>
      <div class="full"><label class="lg-lbl">كم ${u.ar} تبيع في الشهر تقريباً</label><div class="lg-in"><input inputmode="decimal" data-f="monthlyQty" data-i="${i}" value="${it.monthlyQty || ""}" placeholder="600"></div></div>
      <div class="full" style="display:flex;justify-content:space-between;align-items:center">
        <button type="button" class="lg-del" data-del="${i}">حذف الصنف</button>
        <button type="button" class="btn sm" data-open="${i}">تم</button>
      </div>
    </div>` : ""}
  </div>`;
}

function refreshCard(i) {
  const L = computeLedger(setup, items);
  const r = L.items[i], it = items[i];
  const u = UNITS[it.unit] || UNITS.pc;
  const [cls, label] = STATUS[r.status];
  const tag = $(`lgTag${i}`); if (tag) { tag.className = `lg-tag ${cls}`; tag.textContent = label; }
  $(`lgC${i}`).textContent = fmt(r.unitCost, 2);
  $(`lgPr${i}`).textContent = fmt(it.price, 2);
  $(`lgPp${i}`).textContent = fmt(r.profitPerPack, 1);
  $(`lgP${i}`).textContent = `${it.packName || "عبوة"} ${fmt(it.packQty, 0)} ${u.ar} بـ ${fmt(it.packCost, 2)} ريال · هدر ${fmt(it.wastePct)}٪ · ${fmt(it.monthlyQty)} ${u.ar}/شهر`;
  const t = document.querySelector(`#lgIt${i} .t b`); if (t) t.textContent = it.name || "صنف جديد";
  const calc = $("lgCalc"); if (calc) calc.disabled = !items.some((x) => x.name.trim());
}

async function suggest() {
  const b = $("lgSuggest");
  b.disabled = true; b.innerHTML = `<span class="spinner"></span>نجهّز…`;
  try {
    const { data } = await sb.functions.invoke("ledger-ai", { body: { action: "suggest", activity: setup.activity } });
    if (!data?.ok) { msg("error", data?.error || "ما قدرنا نجهّز القائمة."); b.disabled = false; b.textContent = "جرّب مرة ثانية"; return; }
    items = data.items;
    openIdx = -1;
    autosave("items");
    msg("done", "جهّزنا قائمة مبدئية بأسعار تقريبية — اضغط على أي صنف وعدّل أرقامه حسب محلك، واحذف اللي ما تبيعه.");
    renderItems();
  } catch {
    msg("error", "تعذّر الاتصال — جرّب بعد شوي.");
    b.disabled = false; b.textContent = "جهّزها لي";
  }
}

/* ----- الخطوة ٣ ----- */
function renderResult() {
  const eff = items.map((it, i) => (tryPrice[i] != null ? { ...it, price: tryPrice[i] } : it));
  const L = computeLedger(setup, eff);
  const trying = Object.keys(tryPrice).length > 0;
  const vt = { profit: "رابح", loss: "خسران", even: "عند نقطة التعادل" }[L.verdict];
  const head = L.verdict === "profit"
    ? `تبيع ${money(L.revenue)} ريال<br>وتربح ${money(L.net)} ريال`
    : L.verdict === "loss"
      ? `تبيع ${money(L.revenue)} ريال<br>وتخسر ${money(-L.net)} ريال`
      : `تبيع ${money(L.revenue)} ريال<br>و${L.net >= 0 ? `تربح ${money(L.net)}` : `تخسر ${money(-L.net)}`} ريال`;
  const sub = L.gapToBreakEven == null
    ? "أسعارك ما تغطي تكلفة البضاعة — ارفع الأسعار أولاً."
    : L.gapToBreakEven > 0
      ? `ينقصك ${money(L.gapToBreakEven)} ريال مبيعات بالشهر عشان تغطي كل شي.`
      : `مبيعاتك أعلى من نقطة التعادل بـ ${money(-L.gapToBreakEven)} ريال.`;
  const cashPct = L.cashNeeded > 0 ? Math.min(100, Math.round((L.cash / L.cashNeeded) * 100)) : 100;
  const restock = setup.restockDays === 7 ? "أسبوع" : `${setup.restockDays} يوم`;

  $("lgBody").innerHTML = `
    <div class="lg-verd ${L.verdict}"><span class="tg">${vt}${trying ? " · بعد تجربة الأسعار" : ""}</span><h2>${head}</h2><p>${sub}</p></div>
    <div class="lg-big">
      <div class="b"><small>لازم تبيع يومياً</small><b>${L.breakEvenDaily == null ? "—" : money(L.breakEvenDaily)}</b><span>ريال عشان ما تخسر</span></div>
      <div class="a"><small>هدر رايح عليك</small><b>${money(L.wasteCost)}</b><span>ريال كل شهر</span></div>
    </div>
    <div class="lg-card">
      <div class="lg-h3">الكاش</div>
      <div class="lg-r"><span>عندك ${money(L.cash)}</span><span>تحتاج ${money(L.cashNeeded)}</span></div>
      <div class="lg-bar"><i style="width:${cashPct}%"></i></div>
      <div class="lg-r"><span>شهر مصاريف ثابتة + بضاعة ${restock}</span>
        ${L.cashGap < 0 ? `<b class="neg">ينقصك ${money(-L.cashGap)}</b>` : `<b class="pos">زيادة ${money(L.cashGap)}</b>`}</div>
      <div class="lg-r" style="margin-top:8px"><span>تشتري بضاعة بالشهر بـ</span><b>${money(L.purchase)} ريال</b></div>
    </div>
    <div class="lg-card">
      <div class="lg-h3">بكم تبيع؟</div>
      <table class="lg-tbl">
        <tr><th>الصنف</th><th>سعرك</th><th>أقل سعر</th><th>للربح ${fmt(setup.targetPct)}٪</th><th>جرّب</th></tr>
        ${L.items.map((r, i) => `<tr>
          <td>${esc(r.name)}</td>
          <td class="${r.status === "loss" ? "xx" : r.status === "thin" ? "x" : ""}">${fmt(r.price, 2)}</td>
          <td>${fmt(r.breakEvenPrice, 2)}</td>
          <td>${fmt(r.targetPrice, 2)}</td>
          <td><input class="lg-try" inputmode="decimal" data-try="${i}" value="${tryPrice[i] ?? ""}" placeholder="${fmt(items[i].price, 2)}"></td>
        </tr>`).join("")}
      </table>
      <div class="hint">«أقل سعر» يغطي تكلفة الصنف ونصيبه من الإيجار والرواتب (يتوزع حسب تكلفة بضاعة كل صنف). اكتب سعر في «جرّب» وتتحدث النتيجة على طول.</div>
      ${trying ? `<div class="lg-act"><button class="btn ghost" id="lgResetTry" type="button">رجّع أسعاري</button><button class="btn" id="lgKeepTry" type="button">اعتمدها</button></div>` : ""}
    </div>
    <div class="lg-ai" id="lgExplainBox"><div class="ic">✦</div><div>نقرأ أرقامك ونقولك وش أهم شي تسويه الحين.</div>
      <button class="btn sm" id="lgExplain" type="button">اشرح لي</button></div>
    <div id="lgTips"></div>
    <div class="lg-act">
      <button class="btn ghost" id="lgBack3" type="button">عدّل البضاعة</button>
      <button class="btn" id="lgPrint" type="button">حمّل PDF</button>
    </div>
    <div class="lg-foot"><span>بياناتك خاصة فيك، وما يشوفها غيرك.</span><button type="button" id="lgWipe">احذف بياناتي</button></div>`;

  document.querySelectorAll("[data-try]").forEach((inp) => inp.addEventListener("change", () => {
    const i = +inp.dataset.try;
    const v = latin(inp.value);
    if (v === "") delete tryPrice[i]; else tryPrice[i] = toNum(v);
    renderResult();
  }));
  $("lgResetTry") && ($("lgResetTry").onclick = () => { tryPrice = {}; renderResult(); });
  $("lgKeepTry") && ($("lgKeepTry").onclick = async () => {
    Object.entries(tryPrice).forEach(([i, p]) => { items[+i].price = p; });
    tryPrice = {};
    await saveItems();
    msg("done", "اعتمدنا الأسعار الجديدة في دفترك.");
    renderResult();
  });
  $("lgExplain").onclick = () => explain(L);
  $("lgBack3").onclick = () => go(2);
  $("lgPrint").onclick = () => window.print();
  $("lgWipe").onclick = wipe;
}

async function explain(L) {
  const b = $("lgExplain");
  b.disabled = true; b.innerHTML = `<span class="spinner"></span>نقرأ…`;
  try {
    const { data } = await sb.functions.invoke("ledger-ai", { body: { action: "explain", activity: setup.activity, summary: L } });
    if (!data?.ok) { msg("error", data?.error || "ما قدرنا نجهّز الشرح."); b.disabled = false; b.textContent = "اشرح لي"; return; }
    $("lgExplainBox").remove();
    $("lgTips").innerHTML = `<div class="lg-card"><div class="lg-h3">${esc(data.headline || "وش تسوي الحين")}</div>
      <ol class="lg-tips">${data.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></div>`;
  } catch {
    msg("error", "تعذّر الاتصال — جرّب بعد شوي.");
    b.disabled = false; b.textContent = "اشرح لي";
  }
}

/* ---------------- الحفظ ---------------- */
let saveQ = Promise.resolve();
let saveT = null;
function autosave(what) {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    saveQ = saveQ.then(() => (what === "setup" ? saveSetup() : saveItems())).catch(() => {});
  }, 1200);
}
async function uid() { const { data: { user } } = await sb.auth.getUser(); return user?.id || null; }

async function load() {
  const { data: L } = await sb.from("ledgers").select("*").maybeSingle();
  if (L) {
    ledger = L;
    setup = {
      activity: L.activity || "", fixed: { rent: 0, salaries: 0, bills: 0, other: 0, ...(L.fixed || {}) },
      feesPct: +L.fees_pct, cash: +L.cash, days: L.days, restockDays: L.restock_days, targetPct: +L.target_pct,
    };
    const { data: rows } = await sb.from("ledger_items").select("*").eq("ledger_id", L.id).order("sort");
    items = (rows || []).map((r) => ({
      name: r.name, unit: r.unit, packName: r.pack_name || "", packQty: +r.pack_qty, packCost: +r.pack_cost,
      wastePct: +r.waste_pct, price: +r.price, monthlyQty: +r.monthly_qty, _unitTouched: true,
    }));
  }
  loaded = true;
}

async function saveSetup() {
  const row = {
    activity: setup.activity.slice(0, 60), fixed: setup.fixed, fees_pct: setup.feesPct, cash: setup.cash,
    days: setup.days || 30, restock_days: setup.restockDays, target_pct: setup.targetPct,
  };
  try {
    if (ledger) {
      const { data, error } = await sb.from("ledgers").update(row).eq("id", ledger.id).select().single();
      if (error) throw error; ledger = data;
    } else {
      const { data, error } = await sb.from("ledgers").insert({ ...row, owner_id: await uid() }).select().single();
      if (error) throw error; ledger = data;
    }
  } catch { msg("error", "ما قدرنا نحفظ بياناتك الحين — الحسابات شغالة، بس ما بتنحفظ."); }
}

async function saveItems() {
  if (!ledger) await saveSetup();
  if (!ledger) return;
  try {
    const { error: e1 } = await sb.from("ledger_items").delete().eq("ledger_id", ledger.id);
    if (e1) throw e1;
    const owner = await uid();
    const rows = items.filter((it) => it.name.trim()).slice(0, 150).map((it, i) => ({
      ledger_id: ledger.id, owner_id: owner, name: it.name.trim().slice(0, 80), unit: it.unit,
      pack_name: (it.packName || "").slice(0, 30), pack_qty: it.packQty || 0, pack_cost: it.packCost || 0,
      waste_pct: Math.min(95, it.wastePct || 0), price: it.price || 0, monthly_qty: it.monthlyQty || 0, sort: i,
    }));
    if (rows.length) { const { error } = await sb.from("ledger_items").insert(rows); if (error) throw error; }
  } catch { msg("error", "ما قدرنا نحفظ الأصناف الحين — الحسابات شغالة، بس ما بتنحفظ."); }
}

async function wipe() {
  if (!window.confirm("بنحذف دفترك المالي وكل أصنافه نهائياً. متأكد؟")) return;
  if (ledger) await sb.from("ledgers").delete().eq("id", ledger.id);
  ledger = null; items = []; tryPrice = {};
  setup = { activity: "", fixed: { rent: 0, salaries: 0, bills: 0, other: 0 }, feesPct: 0, cash: 0, days: 30, restockDays: 7, targetPct: 10 };
  msg("done", "حذفنا بياناتك.");
  go(1);
}

/* ---------------- التنقل ---------------- */
function go(s) {
  step = s;
  try { sessionStorage.setItem("falak_ledger_step", String(s)); } catch { /* */ }
  paintSteps();
  if (s === 1) renderSetup(); else if (s === 2) renderItems(); else renderResult();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function onShow() {
  if (!mount()) return;
  document.querySelectorAll(".screen").forEach((x) => x.classList.remove("active"));
  $("screen-ledger").classList.add("active");
  if (!loaded) {
    $("lgBody").innerHTML = `<div class="hint">نجهّز دفترك…</div>`;
    try { await load(); } catch { loaded = true; }
  }
  let saved = 0;
  try { saved = +sessionStorage.getItem("falak_ledger_step") || 0; } catch { /* */ }
  const maxStep = items.length ? 3 : ledger ? 2 : 1;
  go(saved ? Math.min(saved, maxStep) : maxStep);
}

window.falakLedger = { open: onShow };
mount();
