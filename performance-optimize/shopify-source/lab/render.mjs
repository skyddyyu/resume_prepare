import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { Liquid } from "liquidjs";

const schemaTag = /\{%\s*schema\s*%\}([\s\S]*?)\{%\s*endschema\s*%\}/u;
const javascriptTag = /\{%\s*javascript\s*%\}([\s\S]*?)\{%\s*endjavascript\s*%\}/u;
const jsonComments = /("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/gu;
const parseJson = source => JSON.parse(source.replace(jsonComments, "$1"));

function escape(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function markup(source) {
  return source
    .replace(schemaTag, "")
    .replace(javascriptTag, "")
    .replace(/\{%\s*doc\s*%\}[\s\S]*?\{%\s*enddoc\s*%\}/gu, "")
    .replace(/\{%\s*sections?\s+'lab-(header|footer)'\s*%\}/gu, "{{ $1_html }}")
    .replace(/\{%\s*form\s+'customer'[^%]*%\}/gu, '<form method="post" id="StillroomNewsletter" action="/newsletter">{% assign form = preview_form %}')
    .replace(/\{%\s*form\s+'localization'[^%]*%\}/gu, '<form method="post" action="/localization">')
    .replace(/\{%\s*form\s+'product'[^%]*%\}/gu, '<form method="post" action="/cart/add" data-product-form>')
    .replace(/\{%\s*endform\s*%\}/gu, "</form>")
    .replace(/\{%\s*(?:paginate\s+[^%]*|endpaginate\s*)%\}/gu, "");
}

function settingDefaults(definitions = []) {
  return Object.fromEntries(
    definitions.filter(definition => Object.hasOwn(definition, "default")).map(({ id, default: value }) => [id, value])
  );
}

export async function sectionScripts(root) {
  const directory = join(root, "sections");
  const files = (await readdir(directory)).filter(name => name.endsWith(".liquid")).sort();
  const sources = await Promise.all(files.map(name => readFile(join(directory, name), "utf8")));
  return sources.map(source => source.match(javascriptTag)?.[1]).filter(Boolean)
    .map(script => "(() => {" + script + "})();").join("\n");
}

const controlSettings = {
  lab_late_hero: false,
  lab_startup_work: false,
  lab_late_layout: false,
  lab_eager_modules: false,
  lab_eager_media: false,
  lab_full_room_panels: false
};

export function makeRenderer(root) {
  const baseFs = new Liquid().options.fs;
  const engine = new Liquid({
    partials: join(root, "snippets"),
    extname: ".liquid",
    strictFilters: true,
    fs: { ...baseFs, readFile: async path => markup(await baseFs.readFile(path)) }
  });
  let translations;
  const source = path => readFile(join(root, path), "utf8");
  const sectionIds = type => "shopify-section-" + type;
  engine.registerFilter("asset_url", name => "/assets/" + encodeURIComponent(name));
  engine.registerFilter("stylesheet_tag", href => '<link rel="stylesheet" href="' + escape(href) + '">');
  engine.registerFilter("handleize", value => String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  engine.registerFilter("t", key => key.split(".").reduce((value, part) => value?.[part], translations) || key);
  engine.registerFilter("money", value => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) / 100));
  engine.registerFilter("payment_type_svg_tag", value => escape(value));
  engine.registerFilter("image_url", value => value?.url || "");
  engine.registerFilter("image_tag", value => '<img src="' + escape(value) + '" alt="">');
  engine.registerFilter("default_errors", () => "");
  engine.registerFilter("default_pagination", () => "");

  async function sectionHtml(id, definition, globals, ugcMode) {
    const liquid = await source("sections/" + definition.type + ".liquid");
    const schema = parseJson(liquid.match(schemaTag)[1]);
    const settings = { ...settingDefaults(schema.settings), ...definition.settings };
    if (definition.type === "lab-ugc" && ugcMode) {
      settings.ugc_enabled = ugcMode !== "off";
      if (settings.ugc_enabled) settings.implementation = ugcMode;
    }
    const blocks = (definition.block_order || []).filter(key => !definition.blocks[key]?.disabled).map(key => {
      const block = definition.blocks[key];
      const defaults = settingDefaults(schema.blocks?.find(type => type.type === block.type)?.settings);
      return { ...block, id: key, shopify_attributes: "", settings: { ...defaults, ...block.settings } };
    });
    const result = await engine.parseAndRender(markup(liquid), { section: { id, settings, blocks } }, { globals });
    return '<div id="' + sectionIds(id) + '" class="shopify-section">' + result + "</div>";
  }

  return async function render(url, { vendorOrigin, extrasOverride, control = false, ugcMode, ugcSettings = {} }) {
    const [layout, index, config, locale, schema] = await Promise.all([
      source("layout/theme.liquid"), source("templates/index.json").then(parseJson),
      source("config/settings_data.json").then(parseJson), source("locales/en.default.json").then(parseJson),
      source("config/settings_schema.json").then(parseJson)
    ]);
    const settings = { ...settingDefaults(schema.flatMap(group => group.settings || [])), ...config.current };
    translations = locale;
    const pathname = url.pathname;
    const pageType = pathname === "/search" ? "search" : pathname === "/cart" ? "cart" : "index";
    const terms = url.searchParams.get("q") || "";
    const offers = Object.values(index.sections.catalog?.blocks || {});
    const results = terms.trim()
      ? offers.filter(({ settings }) => (settings.title + " " + settings.label).toLowerCase().includes(terms.trim().toLowerCase()))
        .map(({ settings }) => ({ title: settings.title, url: "/#catalog" }))
      : [];
    const globals = {
      request: { page_type: pageType, locale: { iso_code: "en" } },
      canonical_url: url.origin + pathname,
      page_title: pageType === "index" ? "Stillroom — Better nights begin here" : translations.ui[pageType],
      shop: { name: "Stillroom", currency: "USD", enabled_payment_types: [] },
      localization: { language: { endonym_name: "English" }, available_languages: ["en"], available_countries: ["US"] },
      cart: { item_count: 0, items: [], currency: { iso_code: "USD" } },
      routes: { root_url: "/", cart_url: "/cart", search_url: "/search", all_products_collection_url: "/#catalog" },
      search: { terms, performed: Boolean(terms), results },
      settings: { ...settings, ...(control ? controlSettings : {}), ...ugcSettings, lab_vendor_origin: vendorOrigin, lab_optional_apps: extrasOverride ?? settings.lab_optional_apps },
      content_for_header: '<script src="/shopify-preview/section-scripts.js" defer></script>',
      preview_form: { "posted_successfully?": url.searchParams.get("subscribed") === "1" }
    };
    const sections = config.current.sections;
    const blocks = pageType === "index"
      ? Promise.all(index.order.filter(id => !index.sections[id].disabled).map(id => sectionHtml(id, index.sections[id], globals, ugcMode))).then(parts => parts.join("\n"))
      : source("templates/" + pageType + ".liquid").then(content => engine.parseAndRender(markup(content), {}, { globals }));
    const [header_html, footer_html, content_for_layout] = await Promise.all([
      sectionHtml("lab-header", sections["lab-header"], globals),
      sectionHtml("lab-footer", sections["lab-footer"], globals),
      blocks
    ]);
    return engine.parseAndRender(markup(layout), { header_html, footer_html, content_for_layout }, { globals });
  };
}
