/* فلك ٣٦٠ — أسعار الدراسات الحيّة + نسخ ومشاركة الروابط
   تُستخدم في الصفحة الرئيسية وصفحات الدراسات.
   [data-price="kind:qty"] ← يُملأ بالسعر الحالي من قاعدة البيانات (القيمة المكتوبة احتياطية)
   [data-opt] ← يُخفى إن لم يوجد المنتج
   [data-copy="page.html"] ← ينسخ الرابط الكامل
   [data-share="page.html"] ← قائمة المشاركة على الجوال، ونسخ على الكمبيوتر */
(() => {
  const SB = "https://dpkvkwcofxeptpzdsjre.supabase.co";
  const KEY = "sb_publishable_Krja6qX-HGdklghDfTJmjQ_XpmIgBPe";

  // فترة الإطلاق: الدراسة الأولى مجانية — نعرض «مجاناً» بدل السعر
  const free = () => {
    document.querySelectorAll("[data-opt]").forEach((w) => { w.hidden = true; });
    document.querySelectorAll("[data-price]").forEach((el) => {
      const box = el.closest(".pr, .pv");
      if (box) { box.innerHTML = '<b>مجاناً</b><span>دراسة وحدة مجانية لكل حساب · فترة الإطلاق</span>'; return; }
      const p = el.closest("p");
      if (p) p.textContent = "جاهزة خلال دقائق — وأول دراسة في حسابك مجانية خلال فترة الإطلاق.";
    });
  };
  fetch(`${SB}/rest/v1/rpc/launch_on`, {
    method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: "{}",
  }).then((r) => r.json()).then((on) => { if (on === true) free(); else prices(); }).catch(prices);

  function prices() { fetch(`${SB}/rest/v1/rpc/public_pricing`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: "{}",
  })
    .then((r) => r.json())
    .then((d) => {
      const reps = (d && d.reports) || [];
      if (!reps.length) return;
      document.querySelectorAll("[data-price]").forEach((el) => {
        const [kind, qty = "1"] = el.dataset.price.split(":");
        const r = reps.find((x) => x.kind === kind && String(x.qty) === qty);
        const wrap = el.closest("[data-opt]");
        if (r) { el.textContent = Number(r.price).toLocaleString("en"); if (wrap) wrap.hidden = false; }
        else if (wrap) wrap.hidden = true;
      });
    })
    .catch(() => { /* تبقى الأسعار المكتوبة */ });
  }

  const abs = (href) => new URL(href || location.pathname, location.origin).href;
  const flash = (b, text) => {
    if (b.dataset.busy) return;
    b.dataset.busy = "1";
    const old = b.innerHTML;
    b.textContent = text;
    b.classList.add("copied");
    setTimeout(() => { b.innerHTML = old; b.classList.remove("copied"); delete b.dataset.busy; }, 1800);
  };
  async function copy(url, b) {
    try { await navigator.clipboard.writeText(url); flash(b, "تم نسخ الرابط ✓"); }
    catch { window.prompt("انسخ الرابط:", url); }
  }
  const mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  document.addEventListener("click", async (e) => {
    const c = e.target.closest("[data-copy]");
    if (c) { e.preventDefault(); copy(abs(c.dataset.copy), c); return; }
    const s = e.target.closest("[data-share]");
    if (!s) return;
    e.preventDefault();
    const url = abs(s.dataset.share);
    if (mobile && navigator.share) {
      try { await navigator.share({ title: s.dataset.title || document.title, url }); return; }
      catch (err) { if (err && err.name === "AbortError") return; }
    }
    copy(url, s);
  });
})();
