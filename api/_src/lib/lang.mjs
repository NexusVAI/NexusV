// Language of the page being rendered. The build is synchronous, so one module-level value is enough.
import NAV_EN from "../nav/en.mjs";

export const LANGS = ["zh", "en"];
let current = "zh";
const missing = new Set();

export const setLang = (lang) => { current = lang; };
export const getLang = () => current;

/** Chrome strings: tr("复制页面", "Copy page"). */
export const tr = (zh, en) => (current === "en" ? en : zh);

/** Navigation labels are written in Chinese in nav.mjs and nav/*.mjs; nav/en.mjs holds the English for each. */
export function nav(label) {
  if (current !== "en" || !/[\u3400-\u9fff]/.test(label)) return label;
  if (NAV_EN[label] === undefined) { missing.add(label); return label; }
  return NAV_EN[label];
}
export const missingNavLabels = () => [...missing];

/** "/api/docs/x/" ⇄ "/api/en/docs/x/". Only generated pages have an English URL. */
export const enUrl = (url) => url.replace(/^\/api\//, "/api/en/");

/** Points links at generated pages to their English version. */
export function localizeLinks(html, hasPage) {
  return html.replace(/(\shref=")(\/api\/[^"#?]*)([^"]*")/g, (whole, pre, url, rest) =>
    !url.startsWith("/api/en/") && hasPage(url) ? pre + enUrl(url) + rest : whole,
  );
}
