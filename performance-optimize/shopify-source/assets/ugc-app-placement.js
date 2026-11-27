(() => {
  const root = document.currentScript.closest("[data-ugc-app-deferred]");
  if (!root) return;

  function mount() {
    const script = document.createElement("script");
    script.src = root.dataset.ugcSdk;
    script.addEventListener("error", () => {
      const status = root.querySelector("[data-ugc-status]");
      status.textContent = status.dataset.ugcError;
      root.dataset.ugcState = "error";
    }, { once: true });
    root.append(script);
  }

  if (!window.IntersectionObserver) {
    mount();
    return;
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    mount();
  }, { rootMargin: "280px" });
  observer.observe(root);
})();
