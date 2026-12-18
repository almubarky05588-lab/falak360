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
  "./feasibility.js?v=20261218b",
  "./ledger.js?v=20261218d",
  "./deeplink.js?v=20261218b",
];

MODULES.forEach((m) => {
  import(m).catch((e) => console.warn("module failed:", m, e?.message));
});
