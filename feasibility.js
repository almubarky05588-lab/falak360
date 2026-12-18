/* =========================================================
   فلك ٣٦٠ — دراسة الجدوى
   مدخل داخل شاشة «موقع مشروع» + شاشة نموذج الأسئلة،
   تحديد الموقع (geocode) → توليد الدراسة → PDF (study.html).
   تُشترى بالتقرير (feasibility) عبر بوابة تاب.
   ========================================================= */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { icon } from "./icons.js";
import { mountIntent } from "./intent.js?v=20261218";

const sb = createClient(
  "https://dpkvkwcofxeptpzdsjre.supabase.co",
  "sb_publishable_Krja6qX-HGdklghDfTJmjQ_XpmIgBPe",
);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const numOf = (id) => { const v = $(id)?.value?.trim(); const x = Number(v); return v && Number.isFinite(x) ? x : null; };
const valOf = (id) => $(id)?.value?.trim() || "";
const fmtDate = (iso) => { try { return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso)); } catch { return ""; } };

const PRICE = 300;
let LAUNCH = false; // فترة الإطلاق: أول دراسة مجانية
let FREE_LEFT = true; // هل باقي له دراسته المجانية؟
const priceTag = () => (LAUNCH ? (FREE_LEFT ? "مجاناً" : "") : `${PRICE} ر.س`);
const sfx = () => (priceTag() ? ` · ${priceTag()}` : "");
const priceNote = () => (LAUNCH
  ? (FREE_LEFT ? "أول دراسة في حسابك مجانية خلال فترة الإطلاق." : "استخدمت دراستك المجانية — الدراسات الإضافية تتوفر قريباً.")
  : `كل دراسة بـ ${PRICE} ريال.`);
function applyLaunchLabels() {
  const go = $("feasGo"); if (go && !go.disabled) go.innerHTML = `${FILE_ICON}ابدأ دراسة الجدوى${sfx()}`;
  const op = $("feasOpen"); if (op) op.textContent = `ابدأ${sfx()}`;
  const nt = $("feasPriceNote"); if (nt) nt.textContent = priceNote();
}
sb.rpc("launch_on").then(async ({ data }) => {
  LAUNCH = data === true;
  if (LAUNCH) {
    try { const { data: acc } = await sb.rpc("my_account"); if (acc?.free_study) FREE_LEFT = (acc.free_study.left ?? 0) > 0; } catch { /* */ }
  }
  applyLaunchLabels();
}).catch(() => {});

const CSS = `
.feas-entry{display:flex;align-items:center;gap:14px;background:linear-gradient(135deg,#2B4068,var(--brand));
  color:#fff;border-radius:var(--r-lg);padding:18px 20px;margin-bottom:var(--sp-4)}
.feas-entry .fe-ic{width:44px;height:44px;flex:0 0 auto;border-radius:12px;background:rgba(255,255,255,.14);
  display:flex;align-items:center;justify-content:center}
.feas-entry .fe-ic svg{width:22px;height:22px}
.feas-entry .fe-tx{flex:1;min-width:0}
.feas-entry .fe-tx b{display:block;font-family:var(--font-display);font-size:15.5px;font-weight:600}
.feas-entry .fe-tx span{display:block;font-size:12.5px;color:#C9D3E6;line-height:1.6;margin-top:3px}
.feas-entry .btn{background:#fff;color:var(--brand);flex:0 0 auto}
.feas-entry .btn:hover{background:#EEF1F7}
@media(max-width:560px){.feas-entry{flex-wrap:wrap}.feas-entry .btn{width:100%}}

.feas-back{margin-bottom:var(--sp-3)}
.feas-note{display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.75;background:var(--brand-tint);
  border:1px solid #DDE4F0;border-radius:var(--r);padding:12px 14px;margin-bottom:var(--sp-4);color:#2B3F66}
.feas-note svg{width:16px;height:16px;flex:0 0 auto;margin-top:3px}

.feas-grp{font-family:var(--font-display);font-size:14px;font-weight:600;color:var(--ink-2);margin:var(--sp-4) 0 10px}
.feas-res{margin-top:var(--sp-4)}
.feas-verdict{display:flex;align-items:center;gap:13px;border-radius:var(--r-lg);padding:16px 18px;margin-bottom:var(--sp-3)}
.feas-verdict.ok{background:var(--ok-tint);border:1px solid #CFE6DC}
.feas-verdict.warn{background:var(--warn-tint);border:1px solid #EFDFC2}
.feas-verdict.bad{background:var(--bad-tint);border:1px solid #F0D5D3}
.feas-verdict .lb{font-family:var(--font-display);font-weight:700;font-size:18px;flex:0 0 auto}
.feas-verdict.ok .lb{color:var(--ok)}.feas-verdict.warn .lb{color:var(--warn)}.feas-verdict.bad .lb{color:var(--bad)}
.feas-verdict .rz{font-size:13px;color:var(--ink-2);line-height:1.7}

.feas-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px var(--sp-3);
  border:1px solid var(--line);border-radius:var(--r);background:var(--surface);margin-bottom:8px}
.feas-row .ti{font-size:14px;font-weight:600}
.feas-row .me{font-size:12px;color:var(--ink-3);margin-top:2px}
.feas-row .st{font-size:11.5px;font-weight:600;padding:3px 10px;border-radius:var(--r-full);white-space:nowrap}
.feas-row .st.ok{background:var(--ok-tint);color:var(--ok)}
.feas-row .st.wait{background:var(--warn-tint);color:var(--warn)}
.feas-row .st.bad{background:var(--bad-tint);color:var(--bad)}
.feas-pay{font-weight:600;color:var(--ok);text-decoration:underline;margin-inline-start:6px}
`;
(() => { const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st); })();

const FILE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/></svg>`;

function screenHtml() {
  return `
  <section id="screen-feas" class="screen">
    <button class="btn ghost sm feas-back" id="feasBack">${icon("chevron-right", 15)}رجوع</button>
    <h1 class="page-title">دراسة جدوى</h1>
    <p class="page-sub">أجب عن الأسئلة، ونبني لك دراسة جدوى احترافية مبنية على بيانات حقيقية عن موقعك وسوقك — مع تحليل SWOT وحكم نهائي، وملف PDF جاهز للتحميل.</p>

    <div class="feas-note">${icon("info", 16)}<span><span id="feasPriceNote">${priceNote()}</span> كلما كانت إجاباتك أدق، كانت الدراسة أقوى. نجلب بيانات الإيجار والكثافة والمنافسين تلقائياً من موقعك.</span></div>

    <div class="card">
      <div class="feas-grp">المشروع</div>
      <div class="field"><label for="fActivity">نوع النشاط <span style="color:var(--bad)">*</span></label>
        <input id="fActivity" class="input" placeholder="مثال: مقهى مختص"></div>
      <div class="field"><label for="fIdea">الفكرة في سطر</label>
        <input id="fIdea" class="input" placeholder="ماذا يقدّم مشروعك باختصار؟"></div>
      <div class="field"><label for="fValue">ما الذي يميّزك عن البدائل؟</label>
        <input id="fValue" class="input" placeholder="القيمة المضافة التي تجعل العميل يختارك"></div>

      <div class="feas-grp">الموقع</div>
      <div class="row">
        <div class="field" style="margin:0"><label for="fCity">المدينة <span style="color:var(--bad)">*</span></label>
          <input id="fCity" class="input" placeholder="مثال: الرياض"></div>
        <div class="field" style="margin:0"><label for="fDistrict">الحي <span style="color:var(--bad)">*</span></label>
          <input id="fDistrict" class="input" placeholder="مثال: الملقا"></div>
      </div>
      <div class="field sp-t"><label for="fStreet">الشارع <span class="muted">— اختياري، يزيد الدقة</span></label>
        <input id="fStreet" class="input" placeholder="مثال: طريق الملك عبدالله"></div>

      <div class="feas-grp">العميل</div>
      <div class="field"><label for="fTarget">العميل المستهدف</label>
        <input id="fTarget" class="input" placeholder="من هو عميلك؟ فئته وسلوكه"></div>
      <div class="field"><label for="fProblem">المشكلة التي تحلّها له</label>
        <input id="fProblem" class="input" placeholder="ما الحاجة التي يلبّيها مشروعك؟"></div>

      <div class="feas-grp">المالية</div>
      <div class="row">
        <div class="field" style="margin:0"><label for="fCapital">رأس المال المتاح (ريال)</label>
          <input id="fCapital" class="input" inputmode="numeric" placeholder="مثال: 300000"></div>
        <div class="field" style="margin:0"><label for="fModel">نموذج الإيراد</label>
          <select id="fModel" class="select">
            <option value="">اختر…</option>
            <option>بيع مباشر</option><option>اشتراك شهري</option><option>عمولة</option>
            <option>باقات</option><option>أخرى</option>
          </select></div>
      </div>
      <div class="row sp-t">
        <div class="field" style="margin:0"><label for="fPrice">متوسط سعر المنتج/الخدمة (ريال)</label>
          <input id="fPrice" class="input" inputmode="numeric" placeholder="مثال: 25"></div>
        <div class="field" style="margin:0"><label for="fCost">التكاليف الشهرية التقديرية (ريال)</label>
          <input id="fCost" class="input" inputmode="numeric" placeholder="مثال: 40000"></div>
      </div>
      <div class="row sp-t">
        <div class="field" style="margin:0"><label for="fStaff">عدد الموظفين المتوقع</label>
          <input id="fStaff" class="input" inputmode="numeric" placeholder="مثال: 4"></div>
        <div class="field" style="margin:0"><label for="fTargetY1">العملاء المستهدفون أول سنة <span class="muted">— اختياري</span></label>
          <input id="fTargetY1" class="input" inputmode="numeric" placeholder="مثال: 6000"></div>
      </div>

      <button id="feasGo" class="btn block sp-t">${FILE_ICON}ابدأ دراسة الجدوى${sfx()}</button>
      <div id="feasMsg" class="msg"></div>
      <div id="feasResult" class="feas-res"></div>
    </div>

    <div class="section-head"><h2>دراساتك السابقة</h2></div>
    <div id="feasList"></div>
  </section>`;
}

function msg(kind, text) {
  const el = $("feasMsg");
  const ic = kind === "error" ? "alert-triangle" : kind === "done" ? "check-circle" : "info";
  el.className = `msg show ${kind}`;
  el.innerHTML = `${icon(ic, 17)}<span>${esc(text)}</span>`;
}
const clearMsg = () => { const el = $("feasMsg"); el.className = "msg"; el.innerHTML = ""; };

function showFeas() {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("screen-feas")?.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
  loadList();
}
function backToSite() {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("screen-site")?.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const vClass = (l) => /غير/.test(l || "") ? "bad" : /بشروط/.test(l || "") ? "warn" : "ok";

function showResult(d) {
  const v = d.study?.verdict || {};
  $("feasResult").innerHTML = `
    <div class="feas-verdict ${vClass(v.label)}">
      <div class="lb">${esc(v.label || "اكتملت")}</div>
      <div class="rz">${esc(v.rationale || "دراستك جاهزة.")}</div>
    </div>
    <a class="btn block" href="study.html?id=${encodeURIComponent(d.report_id)}" target="_blank" rel="noopener">${FILE_ICON}افتح الدراسة وحمّلها PDF</a>`;
  $("feasResult").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function buyFlow(btn) {
  try {
    const { data } = await sb.functions.invoke("tap-pay", { body: { purpose: "report", kind: "feasibility" } });
    if (data?.ok && data.url) {
      $("feasResult").innerHTML = `
        <a class="btn block" style="background:var(--ok)" href="${esc(data.url)}" data-pay="${esc(data.id || "")}" rel="noopener">${icon("banknote", 17)}ادفع ${PRICE} ر.س وابدأ الدراسة</a>
        <div class="feas-note sp-t">${icon("info", 16)}<span>بعد السداد ارجع لهذه الصفحة واضغط «ابدأ دراسة الجدوى» — يُخصم من رصيدك تلقائياً.</span></div>`;
      $("feasResult").scrollIntoView({ behavior: "smooth", block: "center" });
      msg("info", "جهّزنا رابط الدفع — أكمل السداد ثم عُد وابدأ الدراسة.");
    } else {
      msg("error", data?.message || "تعذّر تجهيز الدفع.");
    }
  } catch { msg("error", "تعذّر الاتصال ببوابة الدفع."); }
  finally { btn.disabled = false; btn.innerHTML = `${FILE_ICON}ابدأ دراسة الجدوى${sfx()}`; }
}

async function generate() {
  const btn = $("feasGo");
  clearMsg();
  $("feasResult").innerHTML = "";

  const activity = valOf("fActivity");
  const city = valOf("fCity");
  const district = valOf("fDistrict");
  if (activity.length < 2) return msg("error", "اكتب نوع النشاط.");
  if (city.length < 2 || district.length < 2) return msg("error", "اكتب المدينة والحي.");

  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span>نحدد موقعك…`;

  // 1) تحديد الإحداثيات (أفضل جهد)
  let lat = null, lng = null;
  try {
    const { data: geo } = await sb.functions.invoke("geocode", { body: { city, district, street: valOf("fStreet") } });
    if (geo?.success) { lat = geo.lat; lng = geo.lng; }
  } catch { /* نكمل بدون إحداثيات */ }

  btn.innerHTML = `<span class="spinner"></span>نبني دراستك… (قد تستغرق دقيقة)`;
  msg("info", "نجمع بيانات سوقك ونبني الدراسة — لا تغلق الصفحة.");

  const body = {
    activity, idea: valOf("fIdea"), value_prop: valOf("fValue"),
    city, district, lat, lng,
    target_customer: valOf("fTarget"), problem: valOf("fProblem"),
    capital_sar: numOf("fCapital"), revenue_model: valOf("fModel"),
    avg_price_sar: numOf("fPrice"), monthly_cost_sar: numOf("fCost"),
    staff_count: numOf("fStaff"), target_customers_year1: numOf("fTargetY1"),
  };

  try {
    const { data, error } = await sb.functions.invoke("feasibility-study", { body });
    if (error) throw error;
    if (!data || data.success === false) {
      if (data?.need_credit) {
        if (LAUNCH) { const el = $("feasMsg"); el.className = "msg show"; el.innerHTML = ""; return mountIntent(el, sb, "feasibility"); }
        msg("info", "تحتاج شراء دراسة أولاً."); return buyFlow(btn);
      }
      return msg("error", data?.error || "تعذّر إكمال الدراسة.");
    }
    clearMsg();
    msg("done", "اكتملت دراستك.");
    showResult(data);
    loadList();
  } catch {
    msg("error", "تعذّر إكمال الدراسة الآن — حاول بعد قليل.");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `${FILE_ICON}ابدأ دراسة الجدوى${sfx()}`;
  }
}

async function loadList() {
  const box = $("feasList");
  if (!box) return;
  try {
    const { data } = await sb.from("feasibility_reports")
      .select("id,activity,city,district,status,verdict,created_at")
      .order("created_at", { ascending: false }).limit(10);
    const rows = data || [];
    if (!rows.length) { box.innerHTML = `<div class="hint">لا توجد دراسات بعد.</div>`; return; }
    box.innerHTML = rows.map((r) => {
      const place = [r.district, r.city].filter(Boolean).join("، ");
      const st = r.status === "completed"
        ? `<span class="st ${vClass(r.verdict)}">${esc(r.verdict || "اكتملت")}</span>`
        : r.status === "failed" ? `<span class="st bad">تعذّرت</span>`
        : `<span class="st wait">قيد الإنشاء</span>`;
      const inner = `<div><div class="ti">${esc(r.activity || "دراسة")}</div><div class="me">${esc(place)} · ${fmtDate(r.created_at)}</div></div>${st}`;
      return r.status === "completed"
        ? `<a class="feas-row" href="study.html?id=${encodeURIComponent(r.id)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">${inner}</a>`
        : `<div class="feas-row">${inner}</div>`;
    }).join("");
  } catch { box.innerHTML = ""; }
}

function injectEntry() {
  const site = $("screen-site");
  if (!site || site.querySelector(".feas-entry")) return;
  const html = `
    <div class="feas-entry">
      <div class="fe-ic">${FILE_ICON}</div>
      <div class="fe-tx"><b>تبي دراسة جدوى كاملة؟</b>
        <span>دراسة احترافية بصيغة PDF مبنية على بيانات موقعك الحقيقية — مع SWOT وحكم نهائي.</span></div>
      <button class="btn" id="feasOpen">ابدأ${sfx()}</button>
    </div>`;
  const sub = site.querySelector(".page-sub");
  if (sub) sub.insertAdjacentHTML("afterend", html);
  else site.insertAdjacentHTML("afterbegin", html);
  $("feasOpen").onclick = showFeas;
}

function mount() {
  const main = document.querySelector("main.page");
  if (!main || $("screen-feas")) return;
  main.insertAdjacentHTML("beforeend", screenHtml());
  $("feasBack").onclick = backToSite;
  $("feasGo").onclick = generate;

  // المدخل داخل شاشة «موقع مشروع» — نحاول فوراً ونراقب ظهورها
  injectEntry();
  const site = $("screen-site");
  if (site) new MutationObserver(injectEntry).observe(site, { childList: true });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 600));
else setTimeout(mount, 600);

window.falakFeasibility = { open: showFeas };
