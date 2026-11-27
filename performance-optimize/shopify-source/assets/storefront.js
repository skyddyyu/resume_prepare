(() => {
  const drawer = document.querySelector("#cart-drawer");
  const list = drawer.querySelector("[data-cart-items]");
  const notice = drawer.querySelector("[data-cart-notice]");
  const realCartLink = drawer.querySelector("[data-real-cart]");
  const root = drawer.dataset.cartRoot.replace(/\/?$/, "/");
  const demoKey = "stillroom-demo-bag";
  let demoItems = [];
  let realItems = [];
  let pending = Promise.resolve();

  try {
    const savedItems = JSON.parse(sessionStorage.getItem(demoKey) || "[]");
    if (Array.isArray(savedItems)) demoItems = savedItems;
  } catch {
    // The demo bag can still operate in memory.
  }

  const persistDemo = () => {
    try { sessionStorage.setItem(demoKey, JSON.stringify(demoItems)); } catch {}
  };

  function renderBag() {
    const rows = [];
    const makeRow = (item, id, source) => {
      const row = document.createElement("li");
      const text = document.createElement("div");
      const label = document.createElement("strong");
      const metadata = document.createElement("span");
      const remove = document.createElement("button");
      label.textContent = item.title;
      metadata.textContent = item.price + " · ×" + item.quantity;
      remove.type = "button";
      remove.className = "text-button";
      remove.textContent = drawer.dataset.remove;
      remove.dataset.removeId = id;
      remove.dataset.source = source;
      remove.setAttribute("aria-label", drawer.dataset.remove + " " + item.title);
      text.append(label, metadata);
      row.append(text, remove);
      rows.push(row);
    };
    for (const item of demoItems) makeRow(item, item.id, "demo");
    for (const item of realItems) makeRow(item, item.key, "shopify");
    if (!rows.length) {
      const row = document.createElement("li");
      row.textContent = drawer.dataset.empty;
      rows.push(row);
    }
    list.replaceChildren(...rows);
    realCartLink.hidden = !realItems.length && Boolean(demoItems.length);
  }

  function updateCounts(total) {
    const demoCount = demoItems.reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll("[data-cart-count]").forEach(node => {
      if (total !== undefined) node.dataset.realCount = total;
      const realCount = Number(node.dataset.realCount ?? node.textContent) || 0;
      node.dataset.realCount = realCount;
      node.textContent = realCount + demoCount;
    });
  }

  async function fetchCart(path, options) {
    const response = await fetch(root + path, {
      credentials: "same-origin",
      headers: { Accept: "application/json", ...options?.headers },
      ...options
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.description || drawer.dataset.error);
    return result;
  }

  function syncShopifyBag(cart) {
    const formatter = new Intl.NumberFormat(document.documentElement.lang, {
      style: "currency", currency: cart.currency || "USD"
    });
    realItems = cart.items.map(item => ({
      title: item.product_title + (item.variant_title ? " / " + item.variant_title : ""),
      key: item.key,
      price: formatter.format(item.final_price / 100),
      quantity: item.quantity
    }));
    updateCounts(cart.item_count);
    renderBag();
  }

  function queueCartUpdate(operation) {
    pending = pending.then(async () => {
      notice.hidden = true;
      try { await operation(); }
      catch (error) {
        notice.textContent = error.message || drawer.dataset.error;
        notice.hidden = false;
      }
    });
  }

  document.addEventListener("click", event => {
    const navToggle = event.target.closest("[data-nav-toggle]");
    if (navToggle) {
      const menu = document.getElementById(navToggle.getAttribute("aria-controls"));
      const open = menu.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    }
    const navLink = event.target.closest(".main-menu a");
    if (navLink) {
      navLink.closest(".main-menu").classList.remove("is-open");
      document.querySelector("[data-nav-toggle]").setAttribute("aria-expanded", "false");
    }
    const demo = event.target.closest("[data-demo-add]");
    if (demo) {
      const saved = demoItems.find(item => item.id === demo.dataset.demoAdd);
      if (saved) saved.quantity += 1;
      else demoItems.push({ id: demo.dataset.demoAdd, title: demo.dataset.title, price: demo.dataset.price, quantity: 1 });
      persistDemo();
      updateCounts();
      renderBag();
      if (!drawer.open) drawer.showModal();
    }
    if (event.target.closest("[data-cart-open]")) {
      renderBag();
      if (!drawer.open) drawer.showModal();
      queueCartUpdate(async () => syncShopifyBag(await fetchCart("cart.js")));
    }
    const remove = event.target.closest("[data-remove-id]");
    if (remove?.dataset.source === "demo") {
      demoItems = demoItems.filter(item => item.id !== remove.dataset.removeId);
      persistDemo();
      updateCounts();
      renderBag();
    } else if (remove?.dataset.source === "shopify") {
      queueCartUpdate(async () => {
        const options = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: remove.dataset.removeId, quantity: 0 }) };
        syncShopifyBag(await fetchCart("cart/change.js", options));
      });
    }
    const opener = event.target.closest("[data-dialog-open]");
    const dialog = opener && document.getElementById(opener.dataset.dialogOpen);
    if (dialog && !dialog.open) dialog.showModal();
    const dialogLink = event.target.closest("[data-dialog-link]");
    if (dialogLink) dialogLink.closest("dialog").close();
  });

  document.addEventListener("submit", event => {
    const form = event.target;
    if (!form.matches("[data-product-form]")) return;
    event.preventDefault();
    const submitter = event.submitter;
    if (submitter) submitter.disabled = true;
    queueCartUpdate(async () => {
      if (!drawer.open) drawer.showModal();
      try {
        await fetchCart("cart/add.js", { method: "POST", body: new FormData(form) });
        syncShopifyBag(await fetchCart("cart.js"));
      } finally {
        if (submitter) submitter.disabled = false;
      }
    });
  });

  updateCounts();
})();
