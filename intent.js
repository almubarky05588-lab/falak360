/* =========================================================
   فلك ٣٦٠ — زر «أبغاها»
   خلال فترة الإطلاق: بعد ما يستخدم العميل دراسته المجانية نعرض له
   الدراسة الثانية بسعرها، ونسجّل إذا ضغط «أبغاها» — لقياس الاستعداد للدفع.
   ما فيه أي دفع هنا، والرسالة تقول له بصراحة إن الدفع يتفعّل قريباً.
   ========================================================= */

const TITLES = {
  location: "دراسة موقع ثانية",
  acquisition: "تقييم محل ثاني",
  feasibility: "دراسة جدوى ثانية",
};

const CSS = `
.it-card{display:flex;flex-wrap:wrap;align-items:center;gap:12px;background:#FDF1D8;border-radius:18px;padding:14px 16px;color:#263A63}
.it-card .tx{flex:1;min-width:180px}
.it-card b{display:block;font-size:15.5px;font-weight:800}
.it-card small{display:block;font-size:13px;opacity:.85;line-height:1.6}
.it-card .pr{font-weight:800;font-size:20px;white-space:nowrap}
.it-card .pr span{font-size:12px;font-weight:700;opacity:.75}
.it-card button{height:44px;padding:0 24px;border:0;border-radius:99px;background:#263A63;color:#fff;font:inherit;font-weight:800;font-size:15px;cursor:pointer}
.it-card button:disabled{opacity:.7}
.it-done{display:flex;gap:10px;align-items:flex-start;background:#E8F3EE;color:#1E7A55;border-radius:18px;padding:14px 16px;font-size:14px;font-weight:600;line-height:1.7}
.it-done b{display:block;font-weight:800}
`;
let cssIn = false;
function css() {
  if (cssIn) return; cssIn = true;
  const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s);
}

const done = (price) => `<div class="it-done"><span>✓</span><div>
  <b>سجّلنا طلبك</b>
  الدفع الإلكتروني يتفعّل قريباً، وبنبلغك أول ما يجهز عشان تطلبها${price ? ` بـ ${price} ريال` : ""}.</div></div>`;

/** يرسم بطاقة «أبغاها» داخل el. sb = عميل Supabase الموجود عند المستدعي */
export async function mountIntent(el, sb, kind) {
  if (!el || !TITLES[kind]) return;
  css();
  let offer = null;
  try { ({ data: offer } = await sb.rpc("intent_offer", { p_kind: kind })); } catch { /* */ }
  if (!offer || !offer.price) {
    el.innerHTML = `<div class="it-done" style="background:#FDF1D8;color:#6B4A0A"><span>ℹ</span><div>استخدمت دراستك المجانية. الدراسات الإضافية تتوفر قريباً مع تفعيل الدفع.</div></div>`;
    return;
  }
  if (offer.asked) { el.innerHTML = done(offer.price); return; }
  el.innerHTML = `<div class="it-card">
    <div class="tx"><b>تبي ${TITLES[kind]}؟</b><small>استخدمت دراستك المجانية. الدراسة الجاية بسعرها.</small></div>
    <div class="pr">${offer.price} <span>ريال</span></div>
    <button type="button">أبغاها</button></div>`;
  const b = el.querySelector("button");
  b.onclick = async () => {
    b.disabled = true; b.textContent = "لحظة…";
    try {
      const { data } = await sb.rpc("register_intent", { p_kind: kind });
      if (data?.ok) { el.innerHTML = done(data.price); return; }
    } catch { /* */ }
    b.disabled = false; b.textContent = "أبغاها";
  };
}
