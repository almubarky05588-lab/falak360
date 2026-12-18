// المفتاح العام (publishable) — آمن للنشر، والحماية في صلاحيات قاعدة البيانات
export const SB_URL = "https://dpkvkwcofxeptpzdsjre.supabase.co";
export const SB_KEY = "sb_publishable_Krja6qX-HGdklghDfTJmjQ_XpmIgBPe";

/* ---------------- الدخول ---------------- */
export function bindLogin({ sb, $, busy, msg, boot }) {
  $("loginBtn").onclick = async () => {
    const btn = $("loginBtn");
    busy(btn, true, "جارٍ الدخول");
    const { error } = await sb.auth.signInWithPassword({
      email: $("email").value.trim(), password: $("password").value,
    });
    busy(btn, false);
    if (error) return msg($("authMsg"), "error", error.message);
    boot();
  };
  $("password").addEventListener("keydown", (e) => { if (e.key === "Enter") $("loginBtn").click(); });
}
