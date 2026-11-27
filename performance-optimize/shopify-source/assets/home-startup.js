(() => {
  const options = document.currentScript.dataset;
  const lab = window.PerfLab;
  const heroMedia = document.querySelector("template[data-campaign-media]");
  const delivery = document.querySelector("[data-late-delivery]");
  const heavyWork = options.heavyWork === "true" && lab;
  if (!heroMedia && !delivery && !heavyWork) return;

  function afterFirstPaint(callback) {
    if (performance.getEntriesByName("first-contentful-paint").length) {
      setTimeout(callback, 0);
      return;
    }
    let observer;
    const start = () => {
      observer?.disconnect();
      clearTimeout(fallback);
      callback();
    };
    const fallback = setTimeout(start, 1200);
    if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes("paint")) {
      observer = new PerformanceObserver(entries => {
        if (entries.getEntriesByName("first-contentful-paint").length) start();
      });
      observer.observe({ type: "paint", buffered: true });
    }
  }

  function revealDelivery() {
    delivery.hidden = false;
    lab?.mark("layout:delivery-heading");
    setTimeout(() => {
      delivery.querySelector("[data-delivery-details]").hidden = false;
      lab?.mark("layout:delivery-details");
    }, 180);
  }

  function runAppStartup() {
    const passes = [
      { label: "reviews: scan storefront controls", selector: "[data-review]", budget: 900 },
      { label: "payments: recompute offer layouts", selector: "[data-finance-price]", budget: 1030 },
      { label: "room shopping: initialize hidden panels", selector: ".room-dialog", budget: 770 }
    ];

    function run(index) {
      const pass = passes[index];
      if (!pass) return;
      lab.reflow(pass.selector);
      lab.burn(pass.label, pass.budget);
      lab.mark("startup:pass-" + (index + 1));
      setTimeout(() => run(index + 1), 135);
    }
    run(0);
  }

  afterFirstPaint(() => {
    if (delivery) setTimeout(revealDelivery, 160);
    if (heavyWork) setTimeout(runAppStartup, 430);
    if (heroMedia) {
      setTimeout(async () => {
        lab?.mark("hero:resolve-campaign");
        try {
          const campaign = await import(new URL(options.campaignModule, document.baseURI));
          campaign.mountCampaignMedia(heroMedia);
        } catch {
          heroMedia.replaceWith(heroMedia.content);
        }
        lab?.mark("hero:media-discovered");
      }, 3250);
    }
  });
})();
