import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

const root = fileURLToPath(new URL("../", import.meta.url));
const assetDir = join(root, "assets");
const vendorOnly = process.argv.includes("--vendor-only");
const bundled = process.env.LAB_VENDOR_MODE === "bundled" && !vendorOnly;
const control = process.env.LAB_MVP_CONTROL === "1";
const ugcSettings = {};
const requestedUgcMode = process.env.LAB_UGC_MODE;
const ugcMode = ["plugin", "native", "off"].includes(requestedUgcMode) ? requestedUgcMode : undefined;
const mediaProfile = process.env.LAB_UGC_APP_MEDIA_PROFILE;
if (["standard", "light"].includes(mediaProfile)) ugcSettings.lab_ugc_app_media_profile = mediaProfile;
for (const [env, setting] of [
  ["LAB_UGC_LAZY_THUMBS", "lab_ugc_lazy_thumbnails"],
  ["LAB_UGC_LAZY_PLAYERS", "lab_ugc_lazy_players"],
  ["LAB_UGC_OPTIMIZE_PRODUCTS", "lab_ugc_optimize_products"],
  ["LAB_UGC_APP_ON_APPROACH", "lab_ugc_app_on_approach"]
]) {
  if (["0", "1"].includes(process.env[env])) ugcSettings[setting] = process.env[env] === "1";
}
const optional = process.env.LAB_OPTIONAL_APPS;
const extrasOverride = optional === undefined ? undefined : optional === "1";
const vendorCache = process.env.LAB_VENDOR_CACHE === "1";
const vendorDelayScale = Number(process.env.LAB_VENDOR_DELAY_SCALE ?? 1);
const htmlDelay = Number(process.env.LAB_HTML_DELAY_MS ?? 0);
const pagePort = Number(process.env.LAB_PORT || 9292);
const vendorPort = Number(process.env.LAB_VENDOR_PORT || 9293);
const vendorOrigin = bundled ? "" : "http://127.0.0.1:" + vendorPort;
const vendorDelays = new Map([
  ["vendor-runtime.js", 230], ["vendor-consent.js", 180], ["vendor-commerce.js", 280],
  ["vendor-data.js", 430], ["vendor-engagement.js", 260], ["vendor-player", 420],
  ["ugc-plugin.js", 230], ["ugc-vendor.css", 210], ["ugc-feed.json", 330],
  ["ugc-player.js", 240], ["ugc-catalog.json", 260], ["ugc-vendor-view.js", 0]
]);
const mime = {
  css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8",
  jpg: "image/jpeg", mp4: "video/mp4", woff2: "font/woff2", txt: "text/plain; charset=utf-8",
  json: "application/json; charset=utf-8"
};

function send(response, status, type, body, headers = {}) {
  response.writeHead(status, { "Content-Type": type, ...headers });
  response.end(body);
}

async function sendAsset(request, response, filename, headers) {
  if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(filename)) {
    send(response, 404, "text/plain", "Asset not found");
    return;
  }
  const path = join(assetDir, filename);
  const file = await stat(path).catch(() => null);
  if (!file?.isFile()) {
    send(response, 404, "text/plain", "Asset not found");
    return;
  }

  let start = 0;
  let end = file.size - 1;
  let status = 200;
  const type = mime[filename.split(".").at(-1)] || "application/octet-stream";
  if (request.headers.range && type === "video/mp4") {
    const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
    if (match?.[1]) {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    } else if (match?.[2]) {
      start = Math.max(0, file.size - Number(match[2]));
    }
    if (!match || !(match[1] || match[2]) || start > end || start >= file.size) {
      send(response, 416, type, "", { "Content-Range": "bytes */" + file.size });
      return;
    }
    status = 206;
    headers["Content-Range"] = "bytes " + start + "-" + end + "/" + file.size;
  }
  response.writeHead(status, {
    "Content-Type": type, "Content-Length": end - start + 1, "Accept-Ranges": "bytes", ...headers
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  const stream = createReadStream(path, { start, end });
  response.once("close", () => stream.destroy());
  stream.on("error", () => response.destroy());
  stream.pipe(response);
}

function frameMedia(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return url.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  } catch { return ""; }
}

function handle(callback) {
  return (request, response) => callback(request, response).catch(error => {
    console.error(error);
    if (response.headersSent) response.destroy();
    else send(response, 500, "text/plain", "Lab preview failed. See the server console.");
  });
}

function launch(port, name, callback) {
  const server = createServer(handle(callback));
  server.listen(port, "127.0.0.1", () => console.log(name + " http://127.0.0.1:" + port));
  return server;
}

if (!bundled) {
  launch(vendorPort, "Vendor simulator", async (request, response) => {
    const url = new URL(request.url, vendorOrigin);
    const name = url.pathname.startsWith("/vendors/") ? url.pathname.slice("/vendors/".length) : "";
    if (!vendorDelays.has(name) || !["GET", "HEAD"].includes(request.method)) {
      send(response, 404, "text/plain", "Vendor fixture not found");
      return;
    }
    const headers = {
      "Timing-Allow-Origin": "*",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": vendorCache ? "public, max-age=300" : "no-store"
    };
    await wait(Math.max(0, vendorDelays.get(name) * vendorDelayScale));
    if (name === "vendor-player") {
      const video = frameMedia(url.searchParams.get("video"));
      const poster = frameMedia(url.searchParams.get("poster"));
      const preload = url.searchParams.get("preload") === "none" ? "none" : "auto";
      const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Stillroom vendor player</title><style>html,body{margin:0;height:100%;background:#282821}video{display:block;height:100%;width:100%;object-fit:cover}</style><video muted controls playsinline preload="' + preload + '" src="' + video + '" poster="' + poster + '"></video></html>';
      send(response, 200, "text/html; charset=utf-8", request.method === "HEAD" ? "" : html, {
        ...headers, "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; media-src http: https:; img-src http: https:"
      });
    } else {
      await sendAsset(request, response, name, headers);
    }
  });
}

if (!vendorOnly) {
  const { makeRenderer, sectionScripts } = await import("./render.mjs");
  const render = makeRenderer(root);
  launch(pagePort, "Storefront preview", async (request, response) => {
    const url = new URL(request.url, "http://" + request.headers.host);
    if (url.pathname.startsWith("/assets/") && ["GET", "HEAD"].includes(request.method)) {
      const name = url.pathname.slice("/assets/".length);
      if (name.endsWith(".woff2")) await wait(Math.max(0, 320 * vendorDelayScale));
      await sendAsset(request, response, name, { "Cache-Control": "public, max-age=120", "Timing-Allow-Origin": "*" });
    } else if (url.pathname === "/shopify-preview/section-scripts.js" && request.method === "GET") {
      send(response, 200, mime.js, await sectionScripts(root), { "Cache-Control": "public, max-age=120" });
    } else if (url.pathname === "/cart.js" && request.method === "GET") {
      send(response, 200, "application/json", '{"currency":"USD","item_count":0,"items":[]}', { "Cache-Control": "no-store" });
    } else if (url.pathname === "/newsletter" && request.method === "POST") {
      request.resume();
      send(response, 303, "text/plain", "", { Location: "/?subscribed=1#StillroomNewsletter" });
    } else if (["/", "/cart", "/search"].includes(url.pathname) && ["GET", "HEAD"].includes(request.method)) {
      if (htmlDelay > 0) await wait(htmlDelay);
      const html = await render(url, { vendorOrigin, extrasOverride, control, ugcMode, ugcSettings });
      send(response, 200, "text/html; charset=utf-8", request.method === "HEAD" ? "" : html, { "Cache-Control": "no-store" });
    } else {
      send(response, url.pathname === "/favicon.ico" ? 204 : 404, "text/plain", "Not found");
    }
  });
}
