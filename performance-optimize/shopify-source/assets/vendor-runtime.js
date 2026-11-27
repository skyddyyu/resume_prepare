(() => {
  const options = document.currentScript.dataset;
  const measurements = {
    largestContentfulPaint: 0, layoutShifts: [], longTasks: [],
    interactions: new Map(), markers: [], startupTrace: []
  };
  let catalogRequest;
  const observers = [
    ["largest-contentful-paint", entry => { measurements.largestContentfulPaint = entry.startTime; }],
    ["layout-shift", entry => {
      if (!entry.hadRecentInput) measurements.layoutShifts.push({ time: entry.startTime, value: entry.value });
    }],
    ["longtask", entry => { measurements.longTasks.push(Math.round(entry.duration)); }],
    ["event", entry => {
      if (!entry.interactionId) return;
      const previous = measurements.interactions.get(entry.interactionId) || 0;
      measurements.interactions.set(entry.interactionId, Math.max(previous, entry.duration));
    }]
  ];
  for (const [type, consume] of observers) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    const observer = new PerformanceObserver(list => list.getEntries().forEach(consume));
    observer.observe({ type, buffered: true, ...(type === "event" ? { durationThreshold: 16 } : {}) });
  }

  function mark(name) {
    performance.mark("stillroom:" + name);
    measurements.markers.push({ name, at: Math.round(performance.now()) });
  }

  function getCLS() {
    let first = -Infinity;
    let previous = -Infinity;
    let value = 0;
    let maximum = 0;
    for (const shift of measurements.layoutShifts) {
      if (shift.time - previous >= 1000 || shift.time - first >= 5000) {
        first = shift.time;
        value = 0;
      }
      value += shift.value;
      maximum = Math.max(maximum, value);
      previous = shift.time;
    }
    return Number(maximum.toFixed(4));
  }

  function addScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Lab simulator script failed: " + url));
      document.head.append(script);
    });
  }

  function ready(callback) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", callback, { once: true });
    else callback();
  }

  function consentStatus() {
    try { return localStorage.getItem("stillroom-lab-consent"); }
    catch { return null; }
  }

  function setConsent(value) {
    try { localStorage.setItem("stillroom-lab-consent", value); } catch {}
    document.dispatchEvent(new CustomEvent("stillroom:consent", { detail: value }));
    mark("consent:" + value);
  }

  function burn(label, milliseconds) {
    const start = performance.now();
    let checksum = 0;
    for (let index = 1; performance.now() - start < milliseconds; index++) {
      const result = Math.sqrt(index % 7841) / (index % 13 + 1);
      checksum += Math.sin(result);
    }
    measurements.startupTrace.push({ label, duration: Math.round(performance.now() - start), checksum });
    if (measurements.startupTrace.length > 80) measurements.startupTrace.shift();
  }

  function reflow(selector) {
    let total = 0;
    for (const card of document.querySelectorAll(selector)) {
      const width = card.getBoundingClientRect().width;
      card.style.setProperty("--vendor-measured-width", width + "px");
      card.style.borderBottomWidth = (width % 2 > 1 ? 2 : 1) + "px";
      total += card.offsetHeight;
    }
    return total;
  }

  function catalog() {
    catalogRequest ||= addScript(options.catalogUrl).then(() => window.StillroomVendorCatalog);
    return catalogRequest;
  }

  function price(cents, currency) {
    return new Intl.NumberFormat(document.documentElement.lang || "en", {
      style: "currency", currency: currency || "USD", minimumFractionDigits: 2
    }).format(cents / 100);
  }

  function report() {
    const resources = performance.getEntriesByType("resource");
    const nav = performance.getEntriesByType("navigation")[0];
    return {
      ttfbMs: nav ? Math.round(nav.responseStart - nav.startTime) : null,
      fcpMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0),
      lcpMs: Math.round(measurements.largestContentfulPaint),
      cls: getCLS(),
      longTaskCount: measurements.longTasks.length,
      labBlockingMs: measurements.longTasks.reduce((sum, duration) => sum + Math.max(0, duration - 50), 0),
      worstObservedInteractionMs: Math.max(0, ...measurements.interactions.values()),
      resourceCount: resources.length,
      timedTransferBytes: resources.reduce((sum, item) => sum + item.transferSize, 0),
      nodes: document.getElementsByTagName("*").length,
      markers: measurements.markers.slice(),
      work: measurements.startupTrace.map(({ label, duration }) => ({ label, duration })),
      resources: resources.map(item => ({
        name: item.name, type: item.initiatorType, durationMs: Math.round(item.duration),
        transferBytes: item.transferSize, decodedBytes: item.decodedBodySize
      }))
    };
  }

  window.PerfLab = { options, ready, mark, addScript, catalog, consentStatus, setConsent, burn, reflow, price, report };
  if (options.heavyWork === "true") {
    burn("campaign targeting in the parser-blocking runtime", 640);
    mark("startup:head-targeting");
  }
  mark("runtime:loaded");
})();
