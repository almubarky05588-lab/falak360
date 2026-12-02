/* =========================================================
   فلك ٣٦٠ — محمّل الوحدات الإضافية
   ========================================================= */

const MODULES = [
  "./confirm-ui.js",
  "./pay-step.js",
  "./zones-core.js",
  "./ai-visibility.js",
  "./keyword-intel.js",
  "./alt-sites.js",
  "./profile-qa.js",
  "./feasibility.js",
  "./deeplink.js",
];

MODULES.forEach((m) => {
  import(m).catch((e) => console.warn("module failed:", m, e?.message));
});
