import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { icon, logoMark } from "./icons.js";

import { SB_URL, SB_KEY, bindLogin } from "./ops-ea0e47542981-c.js";
const sb = createClient(SB_URL, SB_KEY);

/* ---------------- أدوات ---------------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (typeof u === "string" && /^https:\/\//i.test(u) ? u : null);
const NF = new Intl.NumberFormat("ar-SA-u-nu-latn", { maximumFractionDigits: 2 });
const nf = (n) => NF.format(Number(n || 0));
const sar = (n) => `${nf(n)} ر.س`;
const fmtDT = (iso) => iso ? new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn",
  { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "—";
const fmtD = (iso) => iso ? new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn",
  { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "—";
const ago = (iso) => {
  if (!iso) return "—";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "الآن";
  if (m < 60) return `قبل ${m} د`;
  const h = Math.round(m / 60);
  if (h < 24) return `قبل ${h} س`;
  const d = Math.round(h / 24);
  return d === 1 ? "أمس" : d < 30 ? `قبل ${d} يوماً` : fmtD(iso);
};
const tail = (u) => { const s = String(u || ""); return s.length > 46 ? "…" + s.slice(-44) : s; };
const localPhone = (p) => { const d = String(p || "").replace(/\D/g, ""); return /^9665\d{8}$/.test(d) ? "0" + d.slice(3) : d; };

const PURPOSE = { subscription: "اشتراك", report: "تقرير", website: "موقع", supplier: "مورّد" };
const PLAN_AR = { trial: "تجربة", basic: "أساسية", growth: "نمو", pro: "احترافية", agency: "وكالة", none: "بلا اشتراك", grace: "مهلة سماح" };
const SRC_AR = { business: "محل مسجّل", location: "ينوي فتح محل", acquisition: "يدرس شراء محل" };

let dash = null, ov = null, secData = null, users = [];
let linkFilter = "", currentView = "overview", lastListView = "overview";
let uState = { search: "", filter: "", sector: "" };
let chartMode = "rev";
let loadingUsers = null;

function msg(el, kind, text) {
  const ic = kind === "error" ? "alert-triangle" : kind === "done" ? "check-circle" : "info";
  el.className = `msg show ${kind}`;
  el.innerHTML = `${icon(ic, 17)}<span>${esc(text)}</span>`;
}
const topMsg = (kind, text) => { msg($("topMsg"), kind, text); $("topMsg").scrollIntoView({ behavior: "smooth", block: "center" }); };
function busy(btn, on, label = "لحظة") {
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>${esc(label)}`; }
  else { btn.disabled = false; btn.innerHTML = btn.dataset.label || ""; }
}
const loadingBox = () => `<div class="card adm-loading"><span class="adm-spin"></span>جارٍ التحميل…</div>`;
const empty = (ic, t, b) => `<div class="empty">${icon(ic, 34)}<h3>${esc(t)}</h3><p>${esc(b)}</p></div>`;

async function rpc(fn, args = {}) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.code === "42501" ? "غير مصرّح — هذا الحساب ليس مشرفاً" : error.message);
  return data;
}

function waLink(phone, text) {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("05")) d = "966" + d.slice(1);
  else if (d.startsWith("5") && d.length === 9) d = "966" + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

function planBadge(r) {
  const code = r.plan_code;
  if (!code || code === "none") return `<span class="badge bad">بلا اشتراك</span>`;
  if (r.in_grace) return `<span class="badge warn">مهلة سماح</span>`;
  const name = r.plan_name || PLAN_AR[code] || code;
  const days = r.days_left != null ? ` · ${r.days_left} يوم` : "";
  const cls = code === "trial" ? "info" : (r.days_left != null && r.days_left <= 3 ? "warn" : "ok");
  return `<span class="badge ${cls}">${esc(name)}${days}</span>`;
}

function stamp() {
  $("stamp").textContent = `آخر تحديث ${new Intl.DateTimeFormat("ar-SA-u-nu-latn", { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(new Date())}`;
}

/* ---------------- التنقل ---------------- */
function showView(v) {
  currentView = v;
  if (v !== "user") lastListView = v;
  document.querySelectorAll(".adm-tab").forEach((t) => t.classList.toggle("active", t.dataset.view === v));
  document.querySelectorAll("main .screen").forEach((s) => s.classList.toggle("active", s.id === `view-${v}`));
  if (v !== "user" && location.hash.startsWith("#u/")) history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (v === "overview") loadOverview();
  if (v === "users") loadUsers();
  if (v === "sectors") loadSectors();
  if (v === "links") loadLinks();
  if (v === "suppliers") openMore("openSuppliers", "supPage");
  if (v === "content") openMore("openContent", "contentPage");
  if (v !== "suppliers" && v !== "user") window.falakAdmin.onTick = null;
  if (["pending", "stock", "recent"].includes(v)) loadDash();
}

/* الموردون والمحتوى — ملف منفصل يُحمَّل عند الحاجة */
async function openMore(fn, elId) {
  const el = $(elId);
  try {
    const mod = await import("./ops-ea0e47542981-m.js");
    await mod[fn](el);
  } catch (e) {
    el.innerHTML = empty("alert-triangle", "تعذّر تحميل القسم", "تأكد من رفع ملف admin-more.js إلى المستودع.");
  }
}

async function loadSupCounts() {
  try {
    const c = await rpc("admin_supplier_counts");
    $("nSup").textContent = (c.pending + c.reports) || "";
  } catch { /* صامت */ }
}
document.querySelectorAll(".adm-tab").forEach((t) => t.onclick = () => showView(t.dataset.view));

/* =========================================================
   نظرة عامة
   ========================================================= */
async function loadOverview(silent = false) {
  const el = $("ovBody");
  if (!ov && !silent) el.innerHTML = loadingBox();
  try {
    ov = await rpc("admin_overview");
    try { ov.intents = await rpc("admin_intents"); } catch { ov.intents = null; }
    renderOverview();
    stamp();
  } catch (e) {
    if (!silent) { el.innerHTML = ""; topMsg("error", e.message); }
  }
}

function barChart(points, { color = "var(--brand)", fmt = nf } = {}) {
  const W = 640, H = 190, pl = 6, pr = 6, pt = 18, pb = 26;
  const n = points.length || 1;
  const max = Math.max(1, ...points.map((p) => Number(p.value) || 0));
  const bw = (W - pl - pr) / n;
  const gap = Math.min(4, bw * 0.25);
  const every = n > 20 ? 5 : n > 8 ? 2 : 1;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="رسم بياني" direction="ltr" style="direction:ltr">`;
  s += `<line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" style="stroke:var(--line-2)" stroke-width="1"/>`;
  s += `<line x1="${pl}" x2="${W - pr}" y1="${pt}" y2="${pt}" style="stroke:var(--line)" stroke-dasharray="3 4" stroke-width="1"/>`;
  s += `<text x="${pl + 2}" y="${pt - 5}" font-size="11" style="fill:var(--ink-3)" font-family="IBM Plex Mono, monospace">${esc(fmt(max))}</text>`;
  points.forEach((p, i) => {
    const v = Number(p.value) || 0;
    const h = v > 0 ? Math.max(3, (v / max) * (H - pt - pb)) : 2;
    const x = W - pr - (i + 1) * bw + gap / 2;   // الأقدم يمين
    const y = H - pb - h;
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw - gap).toFixed(1)}" height="${h.toFixed(1)}" rx="2" style="fill:${v > 0 ? color : "var(--line)"}"><title>${esc(p.label)}: ${esc(fmt(v))}</title></rect>`;
    if (i % every === 0 || i === n - 1) {
      s += `<text x="${(x + (bw - gap) / 2).toFixed(1)}" y="${H - 8}" font-size="10.5" text-anchor="middle" style="fill:var(--ink-3)" font-family="IBM Plex Mono, monospace">${esc(p.short)}</text>`;
    }
  });
  return s + `</svg>`;
}

function chartHtml() {
  const daily = ov.daily || [], monthly = ov.monthly || [];
  const dm = (d) => { const [, m, dd] = String(d).split("-"); return `${Number(dd)}/${Number(m)}`; };
  let pts, sum, color = "var(--brand)", fmt = nf;
  if (chartMode === "rev") {
    pts = daily.map((x) => ({ value: x.real, label: dm(x.d), short: dm(x.d) }));
    sum = `دخل آخر ٣٠ يوماً: <b>${sar(daily.reduce((a, x) => a + Number(x.real || 0), 0))}</b>`;
  } else if (chartMode === "users") {
    pts = daily.map((x) => ({ value: x.users, label: dm(x.d), short: dm(x.d) }));
    sum = `تسجيلات آخر ٣٠ يوماً: <b>${nf(daily.reduce((a, x) => a + Number(x.users || 0), 0))}</b>`;
    color = "var(--info)";
  } else {
    pts = monthly.map((x) => ({ value: x.real, label: x.m, short: String(x.m).slice(5) }));
    sum = `دخل آخر ١٢ شهراً: <b>${sar(monthly.reduce((a, x) => a + Number(x.real || 0), 0))}</b>`;
  }
  return `
    <div class="chart-head">
      <div class="seg" id="chartSeg">
        <button data-m="rev" class="${chartMode === "rev" ? "on" : ""}">الدخل اليومي</button>
        <button data-m="users" class="${chartMode === "users" ? "on" : ""}">التسجيلات</button>
        <button data-m="month" class="${chartMode === "month" ? "on" : ""}">الدخل الشهري</button>
      </div>
      <div class="chart-sum">${sum}</div>
    </div>
    <div class="chart">${barChart(pts, { color, fmt })}</div>`;
}

function renderOverview() {
  const U = ov.users || {}, R = ov.revenue || {}, C = ov.cost || {}, use = ov.usage || {};
  const rate = Number(ov.usd_rate || 3.75);
  const bp = U.by_plan || {};

  const test = ov.test_mode ? `
    <div class="ov-test">${icon("alert-triangle", 17)}<div>
      <b>وضع التجربة شغال</b> — كل الباقات والتقارير بريال واحد. مدفوعاتها تُعلَّم «تجريبية» ولا تدخل في أرقام الإيرادات.
      لإرجاع الأسعار الحقيقية: <code>select public.set_test_pricing(false)</code>
    </div></div>` : "";

  const kUsers = `
    <div class="section-head" style="margin-top:0"><h2>المستخدمون</h2></div>
    <div class="kpis">
      <div class="kpi hero clickable" data-go="users" data-f=""><b>${nf(U.total)}</b><span>إجمالي المسجّلين</span><small>${nf(U.confirmed)} بريد مؤكد</small></div>
      <div class="kpi clickable" data-go="users" data-f="new"><b>${nf(U.today)}</b><span>جدد اليوم</span><small>${nf(U.week)} هذا الأسبوع</small></div>
      <div class="kpi"><b>${nf(U.month)}</b><span>جدد هذا الشهر</span></div>
      <div class="kpi"><b>${nf(U.active_week)}</b><span>دخلوا آخر ٧ أيام</span></div>
      <div class="kpi clickable" data-go="users" data-f="no_business"><b>${nf(U.with_business)}</b><span>أضافوا محلاً</span><small>${nf(Math.max(0, (U.total || 0) - (U.with_business || 0)))} بلا محل</small></div>
    </div>`;

  const kRev = `
    <div class="section-head"><h2>الإيرادات</h2><span class="note">حقيقية فقط — بدون مدفوعات التجربة</span></div>
    <div class="kpis">
      <div class="kpi hero"><b>${sar(R.month)}</b><span>هذا الشهر</span><small>${nf(R.count_month)} عملية</small></div>
      <div class="kpi"><b>${sar(R.today)}</b><span>اليوم</span><small>${nf(R.count_today)} عملية</small></div>
      <div class="kpi"><b>${sar(R.year)}</b><span>هذه السنة</span></div>
      <div class="kpi"><b>${sar(R.total)}</b><span>منذ الإطلاق</span><small>${nf(R.count_total)} عملية · متوسط ${sar(R.avg_payment)}</small></div>
      <div class="kpi"><b>${nf(R.active_subs_count)}</b><span>اشتراك مدفوع ساري</span><small>قيمتها ${sar(R.active_subs_value)}</small></div>
    </div>
    <div class="ov-note">من الاشتراكات ${sar(R.subs_total)} · من التقارير ${sar(R.reports_total)}${Number(R.suppliers_total) ? ` · من الموردين ${sar(R.suppliers_total)}` : ""}${Number(R.test_count) ? ` · مدفوعات تجريبية مستبعدة: ${sar(R.test_total)} (${nf(R.test_count)} عملية)` : ""}</div>`;

  const chart = `<div class="card" style="margin-top:var(--sp-4)">${chartHtml()}</div>`;

  const profitRow = (label, rev, usd) => {
    const costSar = Number(usd || 0) * rate;
    const net = Number(rev || 0) - costSar;
    return `
      <div class="pl-row"><span>${label} — الإيراد</span><span class="num">${sar(rev)}</span></div>
      <div class="pl-row"><span>تكلفة التشغيل <span class="muted">($${nf(usd)})</span></span><span class="num">${sar(costSar)}</span></div>
      <div class="pl-row net"><span>الصافي</span><span class="num ${net >= 0 ? "pos" : "neg"}">${sar(net)}</span></div>`;
  };
  const profit = `
    <div class="section-head"><h2>الربح</h2><span class="note">التكلفة: بيانات قوقل والذكاء الاصطناعي · الدولار ${nf(rate)} ر.س</span></div>
    <div class="card">
      ${profitRow("هذا الشهر", R.month, C.month)}
      <div style="height:10px"></div>
      ${profitRow("منذ الإطلاق", R.total, C.total)}
      <div class="ov-note">تكلفة اليوم: $${nf(C.today)} · هذه السنة: $${nf(C.year)}</div>
    </div>`;

  const planOrder = ["trial", "basic", "growth", "pro", "agency", "grace", "none"];
  const planTotal = Math.max(1, Object.values(bp).reduce((a, b) => a + Number(b), 0));
  const planFilter = { trial: "trial", basic: "paid", growth: "paid", pro: "paid", agency: "paid", grace: "expired", none: "expired" };
  const plans = `
    <div class="section-head"><h2>توزيع الباقات</h2></div>
    <div class="card"><div class="dist">
      ${planOrder.filter((k) => Number(bp[k])).map((k) => `
        <div class="dist-row click" data-go="users" data-f="${planFilter[k]}">
          <span>${PLAN_AR[k]}</span>
          <span class="tr"><i style="width:${((Number(bp[k]) / planTotal) * 100).toFixed(1)}%"></i></span>
          <span class="v">${nf(bp[k])}</span>
        </div>`).join("") || `<div class="hint">لا مستخدمين بعد.</div>`}
    </div></div>`;

  const exp = ov.expiring || [];
  const expiring = `
    <div class="section-head"><h2>قرب الانتهاء</h2><span class="note">خلال ٧ أيام أو في مهلة السماح</span></div>
    <div class="card">${exp.length ? exp.map((x) => {
      const wa = x.phone ? waLink(x.phone, `مرحباً ${x.full_name || ""}، اشتراكك في فلك ٣٦٠ (${x.plan_name || ""}) ${x.in_grace ? "انتهى" : `ينتهي خلال ${x.days_left} يوم`}. تقدر تجدده من صفحة «اشتراكي» داخل المنصة حتى لا تتوقف متابعة محلك.`) : null;
      return `<div class="mini">
        <div class="t clickable" data-user="${esc(x.id)}"><div>${esc(x.full_name || x.email)}</div>
          <div class="s">${esc(x.plan_name || PLAN_AR[x.plan_code] || "")} · ${x.in_grace ? "انتهى — مهلة سماح" : `باقي ${x.days_left} يوم`}</div></div>
        <div class="acts">${wa ? `<a class="btn ghost sm" href="${esc(wa)}" target="_blank" rel="noopener">واتساب</a>` : ""}
          <button class="btn ghost sm" data-user="${esc(x.id)}">الملف</button></div>
      </div>`;
    }).join("") : `<div class="hint" style="margin:0">لا اشتراكات تنتهي قريباً.</div>`}</div>`;

  const rec = ov.recent_users || [];
  const recent = `
    <div class="section-head"><h2>آخر المسجّلين</h2></div>
    <div class="card">${rec.length ? rec.map((x) => `
      <div class="mini clickable" data-user="${esc(x.id)}">
        <div class="t"><div>${esc(x.full_name || x.email)}</div><div class="s">${esc(x.full_name ? x.email : "")}</div></div>
        <div class="s" style="text-align:left">${esc(PLAN_AR[x.plan_code] || x.plan_name || "—")}<br>${ago(x.created_at)}</div>
      </div>`).join("") : `<div class="hint" style="margin:0">لا تسجيلات بعد.</div>`}</div>`;

  const secs = (ov.sectors || []).filter((s) => Number(s.customers) || Number(s.leads));
  const secMax = Math.max(1, ...secs.map((s) => Number(s.customers) + Number(s.leads)));
  const sectors = `
    <div class="section-head"><h2>العملاء حسب النشاط</h2><span class="note">محلات مسجّلة + من ينوي الفتح</span></div>
    <div class="card"><div class="dist">
      ${secs.map((s) => `
        <div class="dist-row click" data-sector="${esc(s.code)}">
          <span>${esc(s.name)}</span>
          <span class="tr"><i style="width:${(((Number(s.customers) + Number(s.leads)) / secMax) * 100).toFixed(1)}%"></i></span>
          <span class="v">${nf(s.customers)}${Number(s.leads) ? `+${nf(s.leads)}` : ""}</span>
        </div>`).join("") || `<div class="hint">لا محلات مصنّفة بعد.</div>`}
      ${Number(ov.unclassified) ? `<div class="dist-row click" data-go="sectors"><span style="color:var(--warn)">غير مصنّف</span><span class="tr"><i style="width:0"></i></span><span class="v" style="color:var(--warn)">${nf(ov.unclassified)}</span></div>` : ""}
    </div></div>`;

  const usage = `
    <div class="section-head"><h2>الاستخدام</h2><span class="note">منذ الإطلاق</span></div>
    <div class="use-grid">
      <div><b>${nf(use.businesses)}</b><span>محل</span></div>
      <div><b>${nf(use.keywords)}</b><span>كلمة بحث</span></div>
      <div><b>${nf(use.scans)}</b><span>فحص ترتيب · ${nf(use.scans_week)} هذا الأسبوع</span></div>
      <div><b>${nf(use.audits)}</b><span>تدقيق ملف</span></div>
      <div><b>${nf(use.reviews)}</b><span>تحليل مراجعات</span></div>
      <div><b>${nf(use.competitors)}</b><span>تحليل منافسين</span></div>
      <div><b>${nf(use.plans)}</b><span>خطة نمو</span></div>
      <div><b>${nf(use.location)}</b><span>تحليل موقع مشروع</span></div>
      <div><b>${nf(use.acquisition)}</b><span>تحليل محل للبيع</span></div>
      <div><b>${nf(use.searches)}</b><span>عملية بحث · ${nf(use.searches_week)} هذا الأسبوع</span></div>
    </div>`;

  const ts = ov.top_searches || [];
  const searches = `
    <div class="section-head"><h2>أكثر ما بحثوا عنه</h2><span class="note">آخر ٣٠ يوماً</span></div>
    <div class="card">${ts.length ? ts.map((x) => `
      <div class="mini"><div class="t"><div>${esc(x.query)}</div><div class="s">${x.kind === "geocode" ? "موقع على الخريطة" : "بحث عن محل"}</div></div>
      <span class="num" style="font-weight:600">${nf(x.n)}</span></div>`).join("")
      : `<div class="hint" style="margin:0">يبدأ التسجيل من اليوم — ستظهر هنا عمليات البحث بعد أول استخدام.</div>`}</div>`;

  const KN = { location: "دراسة موقع", acquisition: "محل للبيع", feasibility: "دراسة جدوى" };
  const I = ov.intents || { stats: [], people: [] };
  const intents = `
    <div class="section-head"><h2>الاستعداد للدفع «أبغاها»</h2><span class="note">من شاف العرض بعد دراسته المجانية ومن ضغط</span></div>
    <div class="card">${I.stats.length ? I.stats.map((x) => `
      <div class="mini"><div class="t"><div>${esc(KN[x.kind] || x.kind)} · ${nf(x.price)} ر.س</div>
        <div class="s">نسخة ${x.variant === "a" ? "أ" : "ب"} · شافوه ${nf(x.viewed)}</div></div>
      <span class="num" style="font-weight:700">${nf(x.wanted)} ضغطوا · ${x.viewed ? Math.round((x.wanted / x.viewed) * 100) : 0}٪</span></div>`).join("")
      : `<div class="hint" style="margin:0">ما فيه أرقام للحين — تظهر بعد ما يستخدم العملاء دراستهم المجانية.</div>`}</div>
    ${I.people.length ? `<div class="card" style="margin-top:10px"><div class="hint" style="margin:0 0 8px">أول عملائك — تواصل معهم أول ما يتفعّل الدفع:</div>
      ${I.people.map((p) => `<div class="mini"><div class="t"><div>${esc(p.full_name || p.email)}</div>
        <div class="s">${esc(p.email)}${p.phone ? ` · ${esc(p.phone)}` : ""}</div></div>
        <span class="num">${esc(KN[p.kind] || p.kind)} · ${nf(p.price)}</span></div>`).join("")}</div>` : ""}`;

  $("ovBody").innerHTML = test + kUsers + intents + kRev + chart +
    `<div class="ov-cols"><div>${profit}${plans}${sectors}</div><div>${expiring}${recent}${searches}</div></div>` + usage;

  $("nUnc").textContent = Number(ov.unclassified) ? ov.unclassified : "";
  $("nUsers").textContent = U.total ? U.total : "";
  wireCommon($("ovBody"));
  $("chartSeg").querySelectorAll("button").forEach((b) => b.onclick = () => {
    chartMode = b.dataset.m;
    renderOverview();
  });
}

/* روابط مشتركة داخل أي قسم: فتح عميل، الانتقال لقائمة مفلترة */
function wireCommon(root) {
  root.querySelectorAll("[data-user]").forEach((el) => el.onclick = (ev) => {
    ev.stopPropagation();
    openUser(el.dataset.user);
  });
  root.querySelectorAll("[data-go]").forEach((el) => el.onclick = () => {
    if (el.dataset.go === "users") {
      uState = { search: "", filter: el.dataset.f || "", sector: "" };
      syncUserTools();
    }
    showView(el.dataset.go);
  });
  root.querySelectorAll("[data-sector]").forEach((el) => el.onclick = () => {
    uState = { search: "", filter: "", sector: el.dataset.sector };
    syncUserTools();
    showView("users");
  });
}

/* =========================================================
   العملاء
   ========================================================= */
function syncUserTools() {
  $("uSearch").value = uState.search;
  $("uSector").value = uState.sector;
  document.querySelectorAll("#uFilter .chip").forEach((c) => c.classList.toggle("on", c.dataset.f === uState.filter));
}

let searchTimer = null;
$("uSearch").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { uState.search = $("uSearch").value.trim(); loadUsers(); }, 350);
});
$("uSector").onchange = () => { uState.sector = $("uSector").value; loadUsers(); };
document.querySelectorAll("#uFilter .chip").forEach((c) => c.onclick = () => {
  uState.filter = c.dataset.f;
  syncUserTools();
  loadUsers();
});

async function loadUsers(silent = false) {
  const el = $("usersList");
  if (!silent) el.innerHTML = loadingBox();
  const key = JSON.stringify(uState);
  loadingUsers = key;
  try {
    const rows = await rpc("admin_users", {
      p_search: uState.search || null, p_filter: uState.filter || null, p_sector: uState.sector || null,
    });
    if (loadingUsers !== key) return;          // وصل رد أحدث
    users = rows || [];
    renderUsers();
    stamp();
  } catch (e) {
    if (!silent) { el.innerHTML = ""; topMsg("error", e.message); }
  }
}

function renderUsers() {
  const el = $("usersList");
  const filtered = uState.search || uState.filter || uState.sector;
  $("uCount").textContent = `${nf(users.length)} ${users.length === 1 ? "عميل" : "عملاء"}${filtered ? " مطابقين" : ""}`;
  if (!users.length) {
    el.innerHTML = empty("users", filtered ? "لا نتائج" : "لا عملاء بعد",
      filtered ? "غيّر البحث أو الفلتر." : "سيظهر هنا كل من يسجّل في المنصة.");
    return;
  }
  el.innerHTML = users.map((u) => {
    const name = u.full_name || u.email;
    const initial = String(name || "؟").trim().charAt(0).toUpperCase();
    const secs = (u.sectors || []).map((s) => `<span class="tag sec">${esc(s)}</span>`).join("");
    const biz = u.business_names ? `<span class="tag">${icon("building", 12)}${esc(u.business_names)}${u.businesses > 3 ? ` +${u.businesses - 3}` : ""}</span>` : `<span class="tag">بلا محل</span>`;
    return `
      <div class="u-row" data-user="${esc(u.id)}">
        <div class="u-av">${esc(initial)}</div>
        <div class="u-main">
          <div class="u-name">${esc(name)}
            ${u.is_admin ? `<span class="badge info">مشرف</span>` : ""}
            ${u.banned ? `<span class="badge bad">موقوف</span>` : ""}
            ${!u.confirmed ? `<span class="badge warn">بريد غير مؤكد</span>` : ""}</div>
          <div class="u-sub">${u.full_name ? esc(u.email) : ""}${u.phone ? `${u.full_name ? " · " : ""}<span class="num">${esc(localPhone(u.phone))}</span>` : ""}</div>
          <div class="u-tags">${biz}${secs}</div>
        </div>
        <div class="u-side">
          ${planBadge(u)}
          <span class="meta">${nf(u.reports)} تقرير · ${nf(u.searches)} بحث${Number(u.paid_total) ? ` · دفع ${sar(u.paid_total)}` : ""}</span>
          <span class="meta">سجّل ${fmtD(u.created_at)} · آخر نشاط ${ago(u.last_activity)}</span>
        </div>
      </div>`;
  }).join("");
  wireCommon(el);
}

$("uExport").onclick = () => {
  if (!users.length) return topMsg("info", "لا يوجد عملاء في القائمة الحالية للتصدير");
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["الاسم", "الإيميل", "الجوال", "الباقة", "الأيام المتبقية", "المحلات", "القطاعات", "عدد المحلات",
    "التقارير", "عمليات البحث", "المدفوع (ر.س)", "تاريخ التسجيل", "آخر نشاط"];
  const lines = users.map((u) => [
    u.full_name || "", u.email || "", u.phone ? `="${localPhone(u.phone)}"` : "",
    !u.plan_code || u.plan_code === "none" ? "بلا اشتراك" : u.in_grace ? "مهلة سماح" : (u.plan_name || PLAN_AR[u.plan_code] || u.plan_code),
    u.days_left ?? "", u.business_names || "", (u.sectors || []).join("، "), u.businesses ?? 0,
    u.reports ?? 0, u.searches ?? 0, u.paid_total ?? 0,
    u.created_at ? new Date(u.created_at).toISOString().slice(0, 10) : "",
    u.last_activity ? new Date(u.last_activity).toISOString().slice(0, 16).replace("T", " ") : "",
  ].map((v, i) => i === 2 && v ? v : cell(v)).join(","));
  const blob = new Blob(["\ufeff" + [head.map(cell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `falak360-customers-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};

/* =========================================================
   صفحة العميل (admin-user.js)
   ========================================================= */
async function openUser(id) {
  if (!id) return;
  showView("user");
  if (location.hash !== `#u/${id}`) history.replaceState(null, "", `#u/${id}`);
  const el = $("userPage");
  el.innerHTML = loadingBox();
  let mod;
  try {
    mod = await import("./admin-user.js");
  } catch {
    const u = users.find((x) => x.id === id);
    el.innerHTML = `
      <div class="back-bar"><button class="btn ghost sm" id="upBack">رجوع</button></div>
      ${u ? `<div class="card"><div class="u-name">${esc(u.full_name || u.email)}</div>
        <div class="u-sub">${esc(u.email)}${u.phone ? ` · <span class="num">${esc(localPhone(u.phone))}</span>` : ""}</div>
        <div style="margin-top:8px">${planBadge(u)}</div></div>` : ""}
      ${empty("file-text", "صفحة العميل التفصيلية لم تُرفع بعد", "ارفع ملف admin-user.js لتظهر هنا كل بيانات العميل وتقاريره وتعديل حسابه.")}`;
    $("upBack").onclick = () => showView(lastListView === "user" ? "users" : lastListView);
    return;
  }
  try {
    await mod.openUser(id, el);
  } catch (e) {
    el.innerHTML = `<div class="back-bar"><button class="btn ghost sm" id="upBack">رجوع</button></div>`;
    $("upBack").onclick = () => showView(lastListView === "user" ? "users" : lastListView);
    topMsg("error", e.message || String(e));
  }
}

/* =========================================================
   القطاعات
   ========================================================= */
async function loadSectorsData() {
  secData = await rpc("admin_sectors");
  const sel = $("uSector");
  const cur = sel.value;
  sel.innerHTML = `<option value="">كل القطاعات</option>` +
    (secData.sectors || []).map((s) => `<option value="${esc(s.code)}">${esc(s.name)}${s.is_active ? "" : " (موقوف)"}</option>`).join("") +
    `<option value="none">غير مصنّف</option>`;
  sel.value = uState.sector || cur || "";
  const unc = (secData.unclassified || []).reduce((a, x) => a + Number(x.count || 0), 0);
  $("nUnc").textContent = unc ? unc : "";
  return secData;
}

async function loadSectors(silent = false) {
  const el = $("secBody");
  if (!secData && !silent) el.innerHTML = loadingBox();
  try {
    await loadSectorsData();
    renderSectors();
    stamp();
  } catch (e) {
    if (!silent) { el.innerHTML = ""; topMsg("error", e.message); }
  }
}

const sectorOptions = (selected, { blank = "اختر القطاع" } = {}) =>
  `<option value="">${esc(blank)}</option>` + (secData.sectors || []).filter((s) => s.is_active || s.code === selected)
    .map((s) => `<option value="${esc(s.code)}"${s.code === selected ? " selected" : ""}>${esc(s.name)}</option>`).join("");

function renderSectors(editing = null) {
  const S = secData.sectors || [], unc = secData.unclassified || [], cats = secData.categories || [];

  const intro = `<div class="card" style="font-size:13.5px;color:var(--ink-2);line-height:1.8">
    كل محل يضيفه العميل يتصنّف تلقائياً من تصنيفه في قوقل ماب، ومن يطلب «تحليل موقع مشروع» يتصنّف حسب النشاط الذي ينوي فتحه.
    إذا ظهر تصنيف جديد لم نعرفه يظهر هنا في «غير مصنّف» — حدّد قطاعه مرة واحدة وتتصنّف كل المحلات المطابقة معه، الحالية والقادمة.
  </div>`;

  const uncHtml = `
    <div class="section-head"><h2>غير مصنّف</h2><span class="note">${unc.length ? `${nf(unc.length)} تصنيف` : "لا شيء"}</span></div>
    ${unc.length ? unc.map((u, i) => `
      <div class="unc-row">
        <div class="t"><b>${esc(u.category)}</b><div class="hint" style="margin:2px 0 0">${esc(SRC_AR[u.source] || u.source)} · ${nf(u.count)}</div></div>
        <select class="select" data-unc="${i}">${sectorOptions("")}</select>
        <button class="btn sm" data-unc-save="${i}">ربط</button>
      </div>`).join("") : `<div class="hint">كل التصنيفات الحالية معروفة.</div>`}`;

  const editor = (s) => `
    <div class="editor" id="secEditor">
      <div class="row">
        <div class="field"><label>رمز القطاع (إنجليزي صغير)</label>
          <input class="input" id="seCode" dir="ltr" style="text-align:right" value="${esc(s?.code || "")}" ${s ? "readonly" : ""} placeholder="coffee_supply"></div>
        <div class="field"><label>اسم القطاع</label>
          <input class="input" id="seName" value="${esc(s?.name || "")}" placeholder="مثل: مستلزمات المقاهي"></div>
      </div>
      <div class="field"><label>الكلمات الدالة — كلمة أو عبارة في كل سطر</label>
        <textarea class="input ar" id="seKw" placeholder="مقهى&#10;كافيه">${esc((s?.keywords || []).join("\n"))}</textarea>
        <div class="hint">المحل يدخل القطاع إذا احتوى تصنيفه في قوقل على إحدى هذه الكلمات كاملة. عند تطابق أكثر من قطاع تفوز العبارة الأطول.</div></div>
      <label class="hint" style="display:flex;gap:8px;align-items:center;margin:0 0 12px;font-size:13.5px;color:var(--ink)">
        <input type="checkbox" id="seActive" ${s?.is_active === false ? "" : "checked"} style="width:18px;height:18px;accent-color:var(--brand)"> القطاع مفعّل</label>
      <div class="adm-row" style="margin:0"><button class="btn sm" id="seSave">حفظ وإعادة التصنيف</button>
        <button class="btn ghost sm" id="seCancel">إلغاء</button></div>
      <div id="seMsg" class="msg"></div>
    </div>`;

  const grid = `
    <div class="section-head"><h2>القطاعات</h2><button class="btn ghost sm" id="secNew">${icon("plus", 15)}قطاع جديد</button></div>
    ${editing === "new" ? editor(null) : ""}
    <div class="sec-grid">${S.map((s) => editing === s.code ? `<div style="grid-column:1/-1">${editor(s)}</div>` : `
      <div class="sec-card${s.is_active ? "" : " off"}">
        <div class="sec-top"><div><div class="sec-name">${esc(s.name)}</div><div class="sec-code">${esc(s.code)}</div></div>
          ${s.is_active ? "" : `<span class="badge mute">موقوف</span>`}</div>
        <div class="sec-nums">
          <div><b>${nf(s.customers)}</b>عميل</div>
          <div><b>${nf(s.businesses)}</b>محل</div>
          <div><b>${nf(s.leads)}</b>ينوي الفتح</div>
          <div><b>${nf(s.buyers)}</b>يدرس الشراء</div>
        </div>
        <div class="sec-kw">${s.keywords?.length ? esc(s.keywords.join("، ")) : "بلا كلمات — يُربط يدوياً فقط"}</div>
        <div class="sec-acts">
          <button class="btn ghost sm" data-sector="${esc(s.code)}">العملاء</button>
          <button class="btn ghost sm" data-edit="${esc(s.code)}">تعديل</button>
        </div>
      </div>`).join("")}</div>`;

  const catHtml = `
    <div class="section-head"><h2>تصنيفات قوقل المستخدمة</h2><span class="note">غيّر القطاع لتثبيت الربط يدوياً</span></div>
    <div class="card tbl-wrap">${cats.length ? `<table class="adm-inv">
      <thead><tr><th>تصنيف قوقل</th><th>محلات</th><th>القطاع</th><th>الطريقة</th></tr></thead>
      <tbody>${cats.map((c, i) => `<tr>
        <td>${esc(c.category)}</td><td class="num">${nf(c.count)}</td>
        <td><select class="select" data-cat="${i}">${sectorOptions(c.sector || "", { blank: "— غير مصنّف —" })}</select></td>
        <td>${c.mapped ? `<span class="badge info">يدوي</span> <button class="btn ghost sm" data-unmap="${i}">إلغاء</button>` : `<span class="badge mute">تلقائي</span>`}</td>
      </tr>`).join("")}</tbody></table>` : `<div class="hint" style="margin:0">لا محلات بعد.</div>`}</div>`;

  $("secBody").innerHTML = intro + uncHtml + grid + catHtml;
  const root = $("secBody");
  wireCommon(root);

  root.querySelectorAll("[data-unc-save]").forEach((b) => b.onclick = () => {
    const i = b.dataset.uncSave;
    const code = root.querySelector(`[data-unc="${i}"]`).value;
    if (!code) return topMsg("error", "اختر القطاع أولاً");
    mapCategory(unc[i].category, code, b);
  });
  root.querySelectorAll("[data-cat]").forEach((s) => s.onchange = () => {
    const c = cats[s.dataset.cat];
    if (!s.value) return;
    mapCategory(c.category, s.value, null);
  });
  root.querySelectorAll("[data-unmap]").forEach((b) => b.onclick = () => {
    const c = cats[b.dataset.unmap];
    if (!window.confirm(`إلغاء الربط اليدوي لـ «${c.category}» والعودة للتصنيف التلقائي؟`)) return;
    mapCategory(c.category, "", b);
  });
  root.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => renderSectors(b.dataset.edit));
  $("secNew").onclick = () => renderSectors("new");

  if (editing) {
    const s = S.find((x) => x.code === editing) || null;
    $("secEditor").scrollIntoView({ behavior: "smooth", block: "center" });
    $("seCancel").onclick = () => renderSectors();
    $("seSave").onclick = async () => {
      const btn = $("seSave");
      const kw = $("seKw").value.split(/[\n،,]+/).map((x) => x.trim()).filter(Boolean);
      busy(btn, true, "جارٍ الحفظ");
      try {
        const r = await rpc("admin_save_sector", {
          p_code: (s?.code || $("seCode").value).trim(), p_name: $("seName").value.trim(),
          p_keywords: kw, p_active: $("seActive").checked, p_sort: s ? s.sort_order : null,
        });
        if (!r.ok) { msg($("seMsg"), "error", r.message); return; }
        await loadSectorsData();
        renderSectors();
        topMsg("done", r.message);
        ov = null;
      } catch (e) { msg($("seMsg"), "error", e.message); }
      finally { if (btn.isConnected) busy(btn, false); }
    };
  }
}

async function mapCategory(category, code, btn) {
  if (btn) busy(btn, true);
  try {
    const r = await rpc("admin_map_category", { p_category: category, p_sector: code || null });
    await loadSectorsData();
    renderSectors();
    topMsg(r.ok ? "done" : "error", r.ok ? `${r.message} — «${category}»` : r.message);
    ov = null;
  } catch (e) {
    topMsg("error", e.message);
    if (btn?.isConnected) busy(btn, false);
  }
}

/* =========================================================
   الطلبات والمخزون والمدفوعات
   ========================================================= */
async function loadDash(silent = false) {
  if (!dash && !silent && currentView === "pending") $("pendingList").innerHTML = loadingBox();
  try {
    dash = await rpc("admin_dashboard");
    renderStats();
    renderPending();
    renderStock();
    renderRecent();
  } catch (e) {
    if (!silent) topMsg("error", e.message);
  }
}

function renderStats() {
  const p = dash.pending || [], c = dash.catalog || [];
  $("stPending").textContent = p.length;
  $("stWaiting").textContent = p.filter((x) => !x.payment_link).length;
  $("stStock").textContent = c.reduce((s, x) => s + Number(x.available || 0), 0);
  $("stEmpty").textContent = c.filter((x) => Number(x.available || 0) === 0).length;
  $("nPending").textContent = p.length ? p.length : "";
}

function renderPending() {
  const list = dash.pending || [];
  const el = $("pendingList");
  if (!list.length) {
    el.innerHTML = empty("check-circle", "لا طلبات معلّقة", "كل الطلبات مؤكدة أو ملغاة.");
    return;
  }
  el.innerHTML = list.map((r) => {
    const link = safeUrl(r.payment_link);
    const who = [
      `<span class="clickable" data-user="${esc(r.owner_id)}">${icon("inbox", 14)}${esc(r.email)}</span>`,
      r.full_name ? `<span>${icon("users", 14)}${esc(r.full_name)}</span>` : "",
      r.phone ? `<span>${icon("phone", 14)}<span class="num" dir="ltr">${esc(localPhone(r.phone))}</span></span>` : "",
      `<span>${icon("clock", 14)}${fmtDT(r.created_at)}</span>`,
    ].join("");
    const wa = link && r.phone ? waLink(r.phone,
      `مرحباً، هذا رابط سداد طلبك في فلك ٣٦٠ (${r.title} — ${r.amount} ر.س):\n${link}`) : null;
    return `
      <div class="adm-req" data-type="${esc(r.type)}" data-id="${esc(r.id)}">
        <div class="adm-req-top">
          <div>
            <div class="adm-req-title">${esc(r.title)}</div>
            <div class="adm-who">${who}</div>
          </div>
          <div class="adm-amt">${r.amount ?? "—"}<small>ر.س</small></div>
        </div>
        ${link
          ? `<div class="adm-link">${icon("external-link", 14)}<code title="${esc(link)}">${esc(tail(link))}</code>
               ${r.link_note ? `<span>${esc(r.link_note)}</span>` : ""}
               <button class="btn ghost sm" data-copy="${esc(link)}">نسخ</button>
               ${wa ? `<a class="btn ghost sm" href="${esc(wa)}" target="_blank" rel="noopener">واتساب</a>` : ""}</div>`
          : `<div class="adm-link none">${icon("alert-triangle", 14)}<span>لا يوجد رابط — أضف رابطاً بمبلغ ${r.amount} ر.س من المخزون وسيُربط تلقائياً</span></div>`}
        <div class="adm-row">
          <input class="input" data-note placeholder="مرجع العملية من إيميل نيوليب (اختياري)">
          <button class="btn sm" data-confirm>${icon("check-circle", 15)}تأكيد الدفع</button>
          <button class="btn ghost sm" data-cancel>إلغاء</button>
        </div>
      </div>`;
  }).join("");

  el.querySelectorAll("[data-copy]").forEach((b) => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "نُسخ"; }
    catch { b.textContent = "تعذّر"; }
    setTimeout(() => (b.textContent = "نسخ"), 1500);
  });
  el.querySelectorAll(".adm-req").forEach((card) => {
    const r = list.find((x) => x.id === card.dataset.id);
    card.querySelector("[data-confirm]").onclick = (ev) => confirmPay(r, card, ev.currentTarget);
    card.querySelector("[data-cancel]").onclick = (ev) => cancelReq(r, ev.currentTarget);
  });
  wireCommon(el);
}

async function confirmPay(r, card, btn) {
  if (!r.payment_link && !window.confirm("هذا الطلب بلا رابط سداد. هل استلمت المبلغ بطريقة أخرى؟")) return;
  if (!window.confirm(`تأكيد استلام ${r.amount} ر.س\n${r.title}\n${r.email}`)) return;
  busy(btn, true, "جارٍ التأكيد");
  try {
    const res = await rpc("admin_confirm", {
      p_type: r.type, p_id: r.id, p_note: card.querySelector("[data-note]").value.trim() || null,
    });
    topMsg(res.ok ? "done" : "error", `${res.message} — ${r.email}`);
    ov = null;
    await loadDash();
  } catch (e) { topMsg("error", e.message); }
  finally { if (btn.isConnected) busy(btn, false); }
}

async function cancelReq(r, btn) {
  if (!window.confirm(`إلغاء طلب «${r.title}» للعميل ${r.email}؟`)) return;
  let release = false;
  if (r.payment_link) {
    release = window.confirm(
      "هل تعيد رابط السداد إلى المخزون ليُستخدم لعميل آخر؟\n\n" +
      "اختر «موافق» فقط إذا تأكدت أن العميل لم يفتح الرابط ولن يسدد عليه — سيُفحص في نيوليب قبل إعادته.\n" +
      "اختر «إلغاء» لإبطال الرابط نهائياً (الأسلم).");
  }
  busy(btn, true);
  try {
    const res = await rpc("admin_cancel", { p_type: r.type, p_id: r.id, p_release: release });
    topMsg(res.ok ? "done" : "error", res.message);
    await loadDash();
  } catch (e) { topMsg("error", e.message); }
  finally { if (btn.isConnected) busy(btn, false); }
}

function renderStock() {
  const cat = dash.catalog || [];
  $("invBody").innerHTML = cat.map((c) => {
    const a = Number(c.available || 0);
    const cls = a === 0 ? "zero" : a < 3 ? "low" : "";
    return `<tr>
      <td>${esc(c.label)}<div class="hint" style="margin:2px 0 0">${PURPOSE[c.purpose] || c.purpose}</div></td>
      <td class="num">${c.amount}</td>
      <td class="num ${cls}">${a}</td>
      <td class="num">${c.checking || 0}</td>
      <td class="num">${c.assigned || 0}</td>
      <td class="num ${Number(c.waiting) ? "zero" : ""}">${c.waiting || 0}</td>
      <td><button class="btn ghost sm" data-pick="${esc(c.purpose)}|${c.amount}">أضف</button></td>
    </tr>`;
  }).join("");

  const sel = $("addKind");
  const prev = sel.value;
  sel.innerHTML = cat.map((c) =>
    `<option value="${esc(c.purpose)}|${c.amount}">${esc(c.label)} — ${c.amount} ر.س</option>`).join("");
  if (prev && [...sel.options].some((o) => o.value === prev)) sel.value = prev;

  $("invBody").querySelectorAll("[data-pick]").forEach((b) => b.onclick = () => {
    sel.value = b.dataset.pick;
    $("addUrls").focus();
    $("addUrls").scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

$("addBtn").onclick = async () => {
  const btn = $("addBtn");
  const [purpose, amount] = $("addKind").value.split("|");
  const urls = $("addUrls").value.split(/\s+/).map((u) => u.trim()).filter(Boolean);
  if (!urls.length) return msg($("addMsg"), "error", "الصق رابطاً واحداً على الأقل");
  if (!window.confirm(`إضافة ${urls.length} رابط بمبلغ ${amount} ر.س (${PURPOSE[purpose]})؟`)) return;
  busy(btn, true, "جارٍ الإضافة");
  try {
    const r = await rpc("admin_add_links", {
      p_urls: urls, p_amount: Number(amount), p_purpose: purpose,
      p_note: $("addNote").value.trim() || null,
    });
    const parts = [`أُضيف ${r.added}`];
    if (r.skipped) parts.push(`تُجوهل ${r.skipped} (مكرر أو غير https)`);
    if (r.assigned) parts.push(`ورُبط ${r.assigned} بطلبات كانت تنتظر`);
    parts.push("تُفحص في نيوليب خلال دقيقة");
    msg($("addMsg"), "done", parts.join(" · "));
    $("addUrls").value = "";
    await loadDash();
  } catch (e) { msg($("addMsg"), "error", e.message); }
  finally { busy(btn, false); }
};

/* ---------------- الروابط ---------------- */
document.querySelectorAll("#linkFilter .chip").forEach((c) => c.onclick = () => {
  document.querySelectorAll("#linkFilter .chip").forEach((x) => x.classList.toggle("on", x === c));
  linkFilter = c.dataset.st;
  loadLinks();
});

function linkState(l) {
  if (l.status === "available") return l.validated_at ? ["ok", "جاهز"] : ["warn", "قيد الفحص"];
  if (l.status === "assigned") return l.issue ? ["bad", "مسحوب · مشكلة"] : ["info", "مسحوب"];
  if (l.status === "used") return ["mute", "مستخدم"];
  if (l.status === "void") return l.issue ? ["bad", "مرفوض"] : ["mute", "مُبطل"];
  return ["mute", l.status];
}

async function loadLinks(silent = false) {
  const el = $("linksList");
  if (!silent) el.innerHTML = loadingBox();
  const server = { ready: "available", checking: "available", assigned: "assigned", used: "used", void: "void" }[linkFilter] || null;
  try {
    let rows = await rpc("admin_links", { p_status: server });
    const hasIssue = (l) => l.issue && (l.status === "assigned" || l.status === "available");
    const allIssues = linkFilter === "" ? rows.filter(hasIssue).length : null;
    if (allIssues != null) $("nIssues").textContent = allIssues ? allIssues : "";
    if (linkFilter === "ready") rows = rows.filter((l) => l.validated_at);
    if (linkFilter === "checking") rows = rows.filter((l) => !l.validated_at);
    if (linkFilter === "issue") rows = rows.filter(hasIssue);
    if (!rows.length) { el.innerHTML = empty("inbox", "لا روابط", "لا توجد روابط بهذه الحالة."); return; }
    el.innerHTML = rows.map((l) => {
      const [k, t] = linkState(l);
      const when = l.used_at || l.assigned_at || l.created_at;
      const why = l.issue
        ? `<div class="why">${icon("alert-triangle", 14)}<span>${esc(l.issue)}</span></div>`
        : (l.status === "available" && !l.validated_at
          ? `<div class="why wait">${icon("clock", 14)}<span>ينتظر الفحص في نيوليب — يصبح جاهزاً خلال دقيقة إن كان سليماً</span></div>` : "");
      return `<div class="adm-lrow">
        <span class="badge ${k}">${t}</span>
        <span class="num" style="white-space:nowrap">${l.amount_sar} ر.س</span>
        <span class="meta">${PURPOSE[l.purpose] || l.purpose}</span>
        ${l.remote_status ? `<span class="meta" title="حالته في نيوليب">نيوليب: ${esc(l.remote_status)}</span>` : ""}
        <code title="${esc(l.url)}">${esc(tail(l.url))}</code>
        <span class="meta">${l.assigned_email ? esc(l.assigned_email) + " · " : ""}${fmtDT(when)}</span>
        ${l.status === "available" ? `<button class="btn ghost sm" data-void="${esc(l.id)}">إبطال</button>` : ""}
        ${why}
      </div>`;
    }).join("");
    el.querySelectorAll("[data-void]").forEach((b) => b.onclick = async () => {
      if (!window.confirm("إبطال هذا الرابط؟ لن يُسحب لأي عميل بعد ذلك.")) return;
      busy(b, true);
      try {
        const r = await rpc("admin_void_link", { p_id: b.dataset.void });
        topMsg(r.ok ? "done" : "error", r.message);
        await Promise.all([loadLinks(), loadDash(true)]);
      } catch (e) { topMsg("error", e.message); busy(b, false); }
    });
  } catch (e) { if (!silent) { el.innerHTML = ""; topMsg("error", e.message); } }
}

function renderRecent() {
  const list = dash.recent || [];
  $("recentList").innerHTML = list.length
    ? list.map((r) => `<div class="list-row">
        <div><div>${esc(r.title)}</div><div class="meta">${esc(r.email)} · ${fmtDT(r.paid_at)}</div></div>
        <span class="num" style="font-weight:600">${r.amount ?? "—"} ر.س</span></div>`).join("") +
      `<div class="hint">تظهر هنا كل المدفوعات المؤكدة، ومنها التجريبية. أرقام الإيرادات في «نظرة عامة» تستبعد التجريبية.</div>`
    : empty("banknote", "لا مدفوعات بعد", "ستظهر هنا المدفوعات المؤكدة.");
}

/* =========================================================
   التحديث التلقائي — كل ٣٠ ثانية للقسم المفتوح
   ========================================================= */
async function tick() {
  if (document.hidden || $("app").classList.contains("hidden")) return;
  try {
    if (currentView === "overview") await loadOverview(true);
    else if (currentView === "users") await loadUsers(true);
    else if (currentView === "sectors") { if (!document.getElementById("secEditor")) await loadSectors(true); }
    else if (currentView === "links") await loadLinks(true);
    else if (currentView === "user" || currentView === "suppliers") await window.falakAdmin.onTick?.();
    await loadDash(true);
    if (currentView !== "suppliers") await loadSupCounts();
  } catch { /* صامت */ }
}
setInterval(tick, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });

/* ---------------- للملفات الأخرى (admin-user.js) ---------------- */
window.falakAdmin = {
  sb, rpc, icon, esc, nf, sar, fmtDT, fmtD, ago, localPhone, safeUrl, waLink,
  msg, topMsg, busy, loadingBox, empty, planBadge, PLAN_AR, SRC_AR,
  sectors: () => secData?.sectors || [],
  ensureSectors: () => (secData ? Promise.resolve(secData) : loadSectorsData()),
  back: () => showView(lastListView === "user" ? "users" : lastListView),
  openUser,
  invalidate: () => { ov = null; },
  onTick: null,
  stamp,
};

/* ---------------- الدخول ---------------- */
bindLogin({ sb, $, busy, msg, boot: () => boot() });
$("logoutBtn").onclick = async () => { await sb.auth.signOut(); location.reload(); };
$("refreshBtn").onclick = async () => {
  const b = $("refreshBtn");
  busy(b, true);
  if (currentView === "overview") await loadOverview();
  else if (currentView === "users") await loadUsers();
  else if (currentView === "sectors") await loadSectors();
  else if (currentView === "links") await loadLinks();
  else if (currentView === "user" || currentView === "suppliers") await window.falakAdmin.onTick?.();
  else if (currentView === "content") await openMore("openContent", "contentPage");
  await loadDash(true);
  busy(b, false);
};

async function boot() {
  $("authLogo").innerHTML = logoMark(44);
  $("headerLogo").innerHTML = logoMark(30);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { $("authScreen").classList.remove("hidden"); return; }

  const { data: isAdmin } = await sb.rpc("is_admin");
  if (!isAdmin) {
    $("authScreen").classList.remove("hidden");
    $("loginBtn").classList.add("hidden");
    msg($("authMsg"), "error", "هذا الحساب ليس مشرفاً.");
    $("authMsg").insertAdjacentHTML("afterend",
      `<button class="btn ghost block sp-t" id="swBtn">دخول بحساب آخر</button>`);
    $("swBtn").onclick = async () => { await sb.auth.signOut(); location.reload(); };
    return;
  }

  $("authScreen").classList.add("hidden");
  $("app").classList.remove("hidden");
  loadSectorsData().catch(() => {});
  loadDash(true);
  loadLinks(true);
  loadSupCounts();

  const m = location.hash.match(/^#u\/([0-9a-f-]{36})$/i);
  if (m) openUser(m[1]);
  else await loadOverview();
}
boot();
