export function renderVendorPlayer(slot, video, preload, endpoint) {
  const poster = new URL(slot.dataset.poster, document.baseURI);
  const iframe = document.createElement("iframe");
  iframe.title = slot.dataset.playerTitle;
  iframe.setAttribute("sandbox", "");
  if (endpoint) {
    const frameUrl = new URL(endpoint, document.baseURI);
    frameUrl.searchParams.set("video", video);
    frameUrl.searchParams.set("poster", poster);
    frameUrl.searchParams.set("preload", preload);
    frameUrl.searchParams.set("ugc_story", video.searchParams.get("ugc_story"));
    iframe.src = frameUrl;
  } else {
    const escape = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
    iframe.srcdoc = '<!doctype html><html lang="en"><title>Community story</title><style>body{margin:0}video{display:block;width:100%;height:100vh;background:#27251d}</style><video controls playsinline preload="' + preload + '" src="' + escape(video) + '" poster="' + escape(poster) + '"></video></html>';
  }
  slot.append(iframe);
}
