(() => {
  const lab = window.PerfLab;
  if (!lab) return;
  lab.burn("recommendation widget SDK initialization", 95);
  lab.mark("engagement:sdk-loaded");

  const recommendation = document.createElement("aside");
  recommendation.className = "vendor-recommendations";
  recommendation.setAttribute("aria-label", "Browse recommendations");
  const perk = document.createElement("aside");
  perk.className = "vendor-perk";
  const signup = document.createElement("div");
  signup.className = "vendor-email";
  const main = document.getElementById("main");

  // This merchandising widget requires no tracking consent because it uses only fixed catalog data.
  lab.catalog().then(data => {
    const model = data.engagement;
    for (const offer of model.recommendations) {
      const link = document.createElement("a");
      link.href = offer.href;
      link.textContent = offer.title;
      recommendation.append(link);
    }
    document.querySelector("#catalog")?.after(recommendation);
    const link = document.createElement("a");
    link.href = "#payments";
    link.textContent = "Explore payment options ↗";
    perk.append(model.headlines[0], link);
    // Late insertion before the hero is intentional. Wait for an initial visible paint.
    setTimeout(() => {
      if (lab.options.lateLayout === "true") main.before(perk);
      else recommendation.before(perk);
      lab.mark("engagement:perk-inserted");
    }, 1000);
  }).catch(() => lab.mark("engagement:catalog-unavailable"));

  let trackingActive = false;
  let signupDismissed = false;
  const updateOptionalFeatures = value => {
    trackingActive = value === "allow";
    if (!trackingActive) {
      signup.remove();
      return;
    }
    if (signupDismissed || signup.isConnected) return;
    lab.mark("analytics:local-only");
    const link = document.createElement("a");
    link.href = "#StillroomNewsletter";
    link.textContent = "Get Stillroom updates";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Dismiss newsletter reminder");
    close.addEventListener("click", () => {
      signupDismissed = true;
      signup.remove();
    });
    signup.replaceChildren(link, close);
    document.body.append(signup);
  };

  document.addEventListener("stillroom:consent", event => updateOptionalFeatures(event.detail));
  updateOptionalFeatures(lab.consentStatus());
  document.addEventListener("click", event => {
    if (!trackingActive) return;
    const control = event.target.closest("button, a");
    if (control) lab.mark("analytics:control-click");
  });
})();
