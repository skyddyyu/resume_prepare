document.querySelectorAll('[data-ugc-mode="native"]').forEach(async root => {
  try {
    const { bootStories, nativePlayer } = await import(new URL(root.dataset.ugcView, document.baseURI));
    bootStories(root, () => nativePlayer, {
      lazyThumbnails: root.dataset.ugcLazyThumbs === "true",
      lazyPlayers: root.dataset.ugcLazyPlayers === "true",
      useRenderedProducts: root.dataset.ugcOptimizeProducts === "true"
    });
  } catch {
    root.dataset.ugcState = "error";
    window.PerfLab?.mark("ugc:native:failed");
  }
});
