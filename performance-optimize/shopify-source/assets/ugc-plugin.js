(() => {
  const root = document.currentScript.closest('[data-ugc-mode="plugin"]');
  if (!root) return;
  const lightMedia = root.dataset.ugcVendorMedia === "light";
  const status = root.querySelector("[data-ugc-status]");
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = root.dataset.ugcStylesheet;
  document.head.append(stylesheet);

  async function bootstrap() {
    const response = await fetch(root.dataset.ugcFeed);
    if (!response.ok) throw new Error("UGC feed could not be loaded");
    const feed = await response.json();
    if (!feed.enabled || feed.surface !== "shoppable-stories") throw new Error("UGC placement unavailable");
    root.dataset.ugcSource = feed.source;
    const { mountStories } = await import(new URL(root.dataset.ugcView, document.baseURI));
    const template = root.querySelector("[data-ugc-template]");
    const stories = Array.from(template.content.querySelectorAll("[data-ugc-record]"), node => node.dataset);
    template.remove();
    let playerModule;
    mountStories(root, stories, async () => {
      playerModule ||= import(new URL(root.dataset.ugcPlayerModule, document.baseURI)).catch(error => {
        playerModule = undefined;
        throw error;
      });
      const { renderVendorPlayer } = await playerModule;
      return (slot, video, preload) => renderVendorPlayer(slot, video, preload, root.dataset.ugcPlayerEndpoint);
    }, lightMedia);
    status.hidden = true;
  }

  bootstrap().catch(() => {
    status.textContent = status.dataset.ugcError;
    root.dataset.ugcState = "error";
    window.PerfLab?.mark("ugc:plugin:failed");
  });
})();
