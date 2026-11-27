(() => {
  const lab = window.PerfLab;
  if (!lab) return;
  lab.burn("payment SDK synchronous bootstrap", 100);
  lab.mark("commerce:loaded");
  const catalog = lab.catalog();
  catalog.catch(() => lab.mark("catalog:failed"));

  lab.ready(() => {
    const financeSlots = document.querySelectorAll("[data-finance-price]");
    catalog.then(data => {
      // Simulates repeated pricing rules normalization by individual widgets.
      for (const slot of financeSlots) {
        const amount = Number(slot.dataset.financeAmount);
        const fallback = Number(slot.dataset.financePrice.replace(/[^0-9.]/g, "")) * 100;
        const rows = data.finance.rates
          .map(row => ({ ...row, label: row.reference + "-" + row.term }))
          .sort((a, b) => a.label.localeCompare(b.label));
        const quote = rows.some(row => row.term === data.finance.months);
        const estimate = (slot.hasAttribute("data-finance-amount") ? amount : fallback) / data.finance.months;
        slot.textContent = quote && Number.isFinite(estimate) ? "Est. " + lab.price(estimate, slot.dataset.financeCurrency) + " / month · Demo" : "See payment options";
        slot.classList.add("vendor-installment-note");
      }
      lab.burn("pricing rule normalization across product cards", 115);
      lab.reflow(".catalog-card");
      lab.mark("payments:ready");
    }).catch(() => {
      for (const slot of financeSlots) slot.textContent = "See payment options";
    });

    const reviewRoot = document.querySelector("[data-reviews]");
    reviewRoot?.addEventListener("click", event => {
      const selected = event.target.closest("[data-review-filter]");
      if (!selected) return;
      const filter = selected.dataset.reviewFilter;
      for (const button of reviewRoot.querySelectorAll("[data-review-filter]")) {
        button.setAttribute("aria-pressed", String(button === selected));
      }
      for (const card of reviewRoot.querySelectorAll("[data-review]")) {
        card.hidden = filter !== "all" && card.dataset.review !== filter;
      }
      reviewRoot.querySelector(".review-rail").scrollLeft = 0;
      lab.burn("review app synchronous sort and filter", 140);
      lab.reflow("[data-review]:not([hidden])");
      lab.mark("reviews:filter:" + filter);
    });
    lab.mark("reviews:ready");

    const chat = document.getElementById("support-chat");
    chat?.addEventListener("click", event => {
      const topic = event.target.closest("[data-chat-topic]");
      if (!topic) return;
      lab.burn("chat SDK first interaction", 100);
      chat.querySelector("[data-chat-reply]").textContent = topic.dataset.reply;
      lab.mark("chat:reply");
    });
    lab.mark("chat:ready");

    const playerSlot = document.querySelector("[data-player-host]");
    const eagerMedia = lab.options.eagerMedia === "true";
    function mountPlayer() {
      const player = document.createElement("iframe");
      const videoUrl = new URL(lab.options.videoUrl, location.href);
      const posterUrl = new URL(lab.options.videoPoster, location.href);
      const preload = eagerMedia ? "auto" : "none";
      videoUrl.searchParams.set("lab_player", "embed");
      if (lab.options.playerUrl) {
        const url = new URL(lab.options.playerUrl);
        url.searchParams.set("video", videoUrl.href);
        url.searchParams.set("poster", posterUrl.href);
        url.searchParams.set("preload", preload);
        player.src = url;
      } else {
        const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
        player.srcdoc = '<!doctype html><title>Stillroom video</title><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;background:#282821}video{height:100%;width:100%;object-fit:cover}</style><video controls playsinline muted preload="' + preload + '" src="' + escape(videoUrl.href) + '" poster="' + escape(posterUrl.href) + '"></video>';
      }
      player.title = lab.options.playerTitle;
      player.loading = "eager";
      player.setAttribute("sandbox", "allow-scripts");
      playerSlot.append(player);
      lab.mark("player:inserted");
    }
    if (playerSlot) {
      if (eagerMedia || !window.IntersectionObserver) mountPlayer();
      else {
        const observer = new IntersectionObserver(entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          observer.disconnect();
          mountPlayer();
        }, { rootMargin: "300px" });
        observer.observe(playerSlot);
      }
    }

    let frames = 0;
    let scrollWork = false;
    window.addEventListener("scroll", () => {
      if (scrollWork || frames >= 3) return;
      scrollWork = true;
      requestAnimationFrame(() => {
        frames++;
        lab.reflow("[data-reflow-card]");
        lab.burn("widget scroll geometry", 64);
        scrollWork = false;
      });
    });

    if (lab.options.extras === "true") {
      lab.addScript(lab.options.engagementUrl).catch(() => lab.mark("engagement:failed"));
    }
  });
})();
