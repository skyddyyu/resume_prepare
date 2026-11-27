(() => {
  const lab = window.PerfLab;
  if (!lab) return;
  lab.burn("consent policy + UI bootstrap", 85);
  lab.mark("consent:loaded");
  lab.ready(() => {
    const banner = document.querySelector("[data-consent-banner]");
    if (!banner) return;
    banner.hidden = Boolean(lab.consentStatus());
    banner.addEventListener("click", event => {
      const button = event.target.closest("[data-consent]");
      if (!button) return;
      lab.setConsent(button.dataset.consent);
      banner.hidden = true;
    });
    document.querySelector("[data-open-consent]")?.addEventListener("click", () => {
      banner.hidden = false;
      banner.querySelector("button").focus();
    });
  });
})();
