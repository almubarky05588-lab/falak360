/* =========================================================
   فلك ٣٦٠ — روابط مباشرة للدراسات
   app.html?go=site  ← دراسة موقع مشروع
   app.html?go=buy   ← تقييم محل معروض للبيع
   app.html?go=feas  ← دراسة الجدوى
   app.html?go=ledger ← الدفتر المالي
   يُحفظ الهدف حتى لو احتاج العميل تسجيل الدخول أو إنشاء حساب أولاً.
   ========================================================= */

const KEY = "falak_go";
const NAMES = { site: "دراسة موقع مشروع", buy: "تقييم محل معروض للبيع", feas: "دراسة الجدوى", ledger: "الدفتر المالي" };

(function capture() {
  const p = new URLSearchParams(location.search).get("go");
  if (!NAMES[p]) return;
  try { localStorage.setItem(KEY, JSON.stringify({ go: p, at: Date.now() })); } catch { /* */ }
  const u = new URL(location.href);
  u.searchParams.delete("go");
  history.replaceState(null, "", u.pathname + u.search + u.hash);
})();

function pending() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!v || !NAMES[v.go] || Date.now() - v.at > 86_400_000) return null;
    return v.go;
  } catch { return null; }
}
const clear = () => { try { localStorage.removeItem(KEY); } catch { /* */ } };

function authNote(go) {
  const card = document.querySelector("#authScreen .auth-card");
  if (!card || card.querySelector(".go-note")) return;
  const n = document.createElement("div");
  n.className = "go-note";
  n.style.cssText = "background:#EEF1F7;border:1px solid #DDE4F0;color:#263A63;border-radius:10px;"
    + "padding:10px 12px;font-size:13px;line-height:1.7;margin-bottom:14px";
  n.textContent = `سجّل دخولك أو أنشئ حساباً جديداً، ونفتح لك «${NAMES[go]}» مباشرة.`;
  const head = card.querySelector(".auth-head");
  if (head) head.after(n); else card.prepend(n);
}

function tryOpen(go) {
  const app = document.getElementById("app");
  if (!app || app.classList.contains("hidden")) return false;
  const link = document.querySelector(`#rail [data-screen="${go === "feas" ? "site" : go}"]`);
  if (!link) return false;
  link.click();
  if (go === "feas") {
    const t0 = Date.now();
    const wait = () => {
      if (window.falakFeasibility?.open && document.getElementById("screen-feas")) window.falakFeasibility.open();
      else if (Date.now() - t0 < 10_000) setTimeout(wait, 250);
    };
    wait();
  }
  clear();
  return true;
}

const target = pending();
if (target) {
  const t0 = Date.now();
  const timer = setInterval(() => {
    const auth = document.getElementById("authScreen");
    if (auth && !auth.classList.contains("hidden") && Date.now() - t0 > 1200) authNote(target);
    if (tryOpen(target) || Date.now() - t0 > 30 * 60 * 1000) clearInterval(timer);
  }, 400);
}
