function mark(mode, name) {
  window.PerfLab?.mark("ugc:" + mode + ":" + name);
}

function onApproach(nodes, visit) {
  if (!window.IntersectionObserver) {
    nodes.forEach(visit);
    return;
  }
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      visit(target);
    }
  }, { rootMargin: "120px" });
  nodes.forEach(node => observer.observe(node));
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("UGC product details unavailable");
  return response.json();
}

export function nativePlayer(slot, url, preload) {
  const video = document.createElement("video");
  video.controls = true;
  video.playsInline = true;
  video.preload = preload;
  video.poster = slot.dataset.poster;
  video.src = url;
  slot.append(video);
}

export function bootStories(root, getPlayer, { lazyThumbnails = false, lazyPlayers = false, useRenderedProducts = false } = {}) {
  const { ugcMode: mode, ugcCatalog: catalog, ugcCurrency: currency } = root.dataset;
  const cards = Array.from(root.querySelectorAll("[data-ugc-card]"));
  const dialogs = Array.from(root.querySelectorAll("[data-ugc-dialog]"));
  const productRequests = new Map();
  const playerRequests = new WeakMap();

  function loadProduct(card) {
    const { productApi, productKey, storyKey } = card.dataset;
    const url = new URL(productApi || catalog, document.baseURI);
    url.searchParams.set("ugc_story", storyKey);
    if (!productApi) url.searchParams.set("product", productKey);
    const key = url.href;
    if (!productRequests.has(key)) {
      productRequests.set(key, getJson(key).catch(error => {
        productRequests.delete(key);
        throw error;
      }));
    }
    return productRequests.get(key).then(result => {
      const product = productApi ? result : result[productKey];
      if (!product?.title || product.price === undefined) return;
      const price = productApi
        ? new Intl.NumberFormat(document.documentElement.lang, { style: "currency", currency }).format(product.price / 100)
        : product.price;
      card.querySelector("[data-ugc-product-name]").textContent = product.title;
      card.querySelector("[data-ugc-price]").textContent = price;
      mark(mode, "product:" + (productApi ? "shopify" : productKey));
    }).catch(() => mark(mode, "product-unavailable"));
  }

  function mountPlayer(dialog) {
    const slot = dialog.querySelector("[data-ugc-video]");
    if (!slot || slot.firstElementChild || playerRequests.has(slot)) return;
    const message = dialog.querySelector("[data-ugc-media-error]");
    message.hidden = true;
    const url = new URL(slot.dataset.ugcVideo, document.baseURI);
    url.searchParams.set("ugc_story", dialog.id);
    const task = Promise.resolve().then(getPlayer).then(render => {
      render(slot, url, lazyPlayers ? "none" : "auto");
      mark(mode, "player-mounted");
    }).catch(() => {
      message.hidden = false;
      mark(mode, "player-unavailable");
    }).finally(() => playerRequests.delete(slot));
    playerRequests.set(slot, task);
  }

  const images = root.querySelectorAll("[data-ugc-thumb]");
  if (lazyThumbnails) {
    onApproach(images, image => {
      image.src = image.dataset.ugcThumb;
      mark(mode, "thumbnail");
    });
  }
  if (!useRenderedProducts) cards.forEach(loadProduct);
  if (!lazyPlayers) dialogs.forEach(mountPlayer);

  for (const dialog of dialogs) {
    dialog.addEventListener("close", () => {
      dialog.querySelector("video")?.pause();
      dialog.querySelector("iframe")?.remove();
    });
  }
  root.addEventListener("click", event => {
    const button = event.target.closest("[data-ugc-open]");
    if (button) {
      const dialog = document.getElementById(button.dataset.dialogOpen);
      const photo = dialog.querySelector("[data-ugc-photo]");
      if (photo && !photo.hasAttribute("src")) photo.src = photo.dataset.ugcPhoto;
      mountPlayer(dialog);
    }
    if (event.target.closest("[data-ugc-buy]")) event.target.closest("dialog")?.close();
  });
  root.dataset.ugcState = "ready";
  mark(mode, "ready");
}
