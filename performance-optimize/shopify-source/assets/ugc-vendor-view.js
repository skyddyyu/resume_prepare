export function mountStories(root, stories, getPlayer, lightMedia) {
  const grid = root.querySelector("[data-ugc-grid]");
  const labels = root.dataset;
  const shell = document.createElement("template");
  shell.innerHTML = '<article class="ugc-card" data-ugc-card><button type="button" class="ugc-cover" data-ugc-open><img alt="" width="480" height="440"><span class="ugc-play" aria-hidden="true">▶</span></button><div class="ugc-card__copy"><h3></h3><p class="ugc-author"></p><p><span data-ugc-product-name></span> <strong data-ugc-price></strong></p></div></article><dialog class="dialog ugc-dialog" data-ugc-dialog><div class="dialog-heading"><h2></h2><form method="dialog"><button class="icon-button">×</button></form></div><p data-story-copy></p></dialog>';
  const imageObserver = lightMedia && window.IntersectionObserver ? new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      imageObserver.unobserve(target);
      target.src = target.dataset.ugcThumb;
    }
  }, { rootMargin: "120px" }) : null;

  for (const story of stories) {
    const fragment = shell.content.cloneNode(true);
    const card = fragment.querySelector("article");
    const cover = card.querySelector(".ugc-cover");
    const image = cover.querySelector("img");
    const productName = card.querySelector("[data-ugc-product-name]");
    const price = card.querySelector("[data-ugc-price]");
    const dialog = fragment.querySelector("dialog");
    const heading = dialog.querySelector("h2");
    cover.dataset.dialogOpen = story.dialogId;
    cover.setAttribute("aria-label", labels.ugcLabelOpen + " — " + story.title);
    image.dataset.ugcThumb = story.thumb;
    if (imageObserver) imageObserver.observe(image);
    else image.src = lightMedia ? story.thumb : story.full;
    if (!story.video) cover.querySelector(".ugc-play").remove();
    card.querySelector("h3").textContent = story.title;
    card.querySelector(".ugc-author").textContent = story.author + " · " + labels.ugcLabelStory;
    productName.textContent = story.productName;
    price.textContent = story.price;
    dialog.id = story.dialogId;
    heading.id = story.dialogId + "-title";
    heading.textContent = story.title;
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.querySelector("button").setAttribute("aria-label", labels.ugcLabelClose);
    const copy = dialog.querySelector("[data-story-copy]");
    copy.textContent = story.description;
    const fallback = document.createElement(story.productApi ? "a" : "button");
    fallback.className = "button button--outline";
    if (story.productApi) {
      fallback.href = story.productLink;
      fallback.textContent = labels.ugcLabelShop;
    } else {
      fallback.type = "button";
      fallback.dataset.demoAdd = story.offerId;
      fallback.dataset.title = story.productName;
      fallback.dataset.price = story.price;
      fallback.textContent = labels.ugcLabelBuy;
    }
    card.querySelector(".ugc-card__copy").append(fallback);
    const dialogBuy = fallback.cloneNode(true);
    if (!story.productApi) {
      dialogBuy.dataset.ugcBuy = "";
      dialogBuy.addEventListener("click", () => dialog.close());
    }
    dialog.append(dialogBuy);

    if (story.video) {
      const slot = document.createElement("div");
      slot.className = "ugc-player";
      slot.dataset.poster = story.thumb;
      slot.dataset.playerTitle = story.title;
      const message = document.createElement("p");
      message.hidden = true;
      message.setAttribute("role", "status");
      message.textContent = labels.ugcLabelMediaError;
      copy.before(slot, message);
      let pending;
      function attachPlayer() {
        if (slot.firstElementChild || pending) return;
        message.hidden = true;
        const video = new URL(story.video, document.baseURI);
        video.searchParams.set("ugc_story", story.dialogId);
        pending = getPlayer().then(render => render(slot, video, lightMedia ? "none" : "auto"))
          .catch(() => { message.hidden = false; })
          .finally(() => { pending = undefined; });
      }
      if (!lightMedia) attachPlayer();
      cover.addEventListener("click", attachPlayer);
      dialog.addEventListener("close", () => slot.firstElementChild?.remove());
    } else {
      const photo = document.createElement("img");
      photo.width = 480;
      photo.height = 440;
      photo.alt = story.title;
      copy.before(photo);
      cover.addEventListener("click", () => { photo.src = story.photo; }, { once: true });
    }
    grid.append(fragment);

    // This provider version requests the full catalog for every story, even for repeated products.
    const url = new URL(story.productApi || labels.ugcCatalog, document.baseURI);
    url.searchParams.set("ugc_story", story.storyKey);
    if (!story.productApi) url.searchParams.set("product", story.productKey);
    fetch(url).then(response => {
      if (!response.ok) throw new Error("Provider product unavailable");
      return response.json();
    }).then(payload => {
      const product = story.productApi ? payload : payload[story.productKey];
      if (!product?.title || product.price === undefined) return;
      productName.textContent = product.title;
      price.textContent = story.productApi
        ? new Intl.NumberFormat(document.documentElement.lang, { style: "currency", currency: labels.ugcCurrency }).format(product.price / 100)
        : product.price;
    }).catch(() => window.PerfLab?.mark("ugc:plugin:product-unavailable"));
  }
  root.dataset.ugcState = "ready";
  window.PerfLab?.mark("ugc:plugin:ready");
}
