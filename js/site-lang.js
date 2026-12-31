/* Site language (zh | en), shared by the blog, /api, the console and the chat app.
 * Load it blocking in <head>, before any script that renders text.
 *
 * Order: manual choice (lang_user=1) > country of the visitor's IP (cached for a day) > browser language.
 * The country comes from Cloudflare's same-origin /cdn-cgi/trace, so no third party sees the visitor.
 * `lang` always holds the language in use, because older scripts read it directly.
 *
 * Pages with a separate URL per language set data-lang-page="zh|en" and data-lang-alt="/other/url/" on <html>.
 * Every other page registers a zh → en dictionary and gets its DOM translated in place. */
(function () {
  "use strict";
  if (window.NexusLang) return;

  var KEY = "lang";
  var KEY_USER = "lang_user";
  var KEY_GEO = "lang_geo";
  var GEO_TTL = 24 * 60 * 60 * 1000;
  var ZH_COUNTRIES = { CN: 1, HK: 1, MO: 1, TW: 1 };
  var LABEL = { zh: "中文 中国", en: "English US" };
  var root = document.documentElement;
  var listeners = [];

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function valid(lang) { return lang === "zh" || lang === "en"; }

  function manual() {
    var lang = read(KEY);
    return read(KEY_USER) === "1" && valid(lang) ? lang : null;
  }

  function cachedGeo() {
    try {
      var geo = JSON.parse(read(KEY_GEO) || "null");
      if (geo && valid(geo.lang) && Date.now() - geo.at < GEO_TTL) return geo.lang;
    } catch (e) {}
    return null;
  }

  function browserLang() {
    return /^zh\b/i.test(navigator.language || "") ? "zh" : "en";
  }

  var pageLang = root.getAttribute("data-lang-page");
  var known = manual() || cachedGeo();
  // A page written in one language reports that language, whatever the visitor prefers.
  var current = pageLang || known || browserLang();

  function apply(lang) {
    current = pageLang || lang;
    write(KEY, lang);
    if (!pageLang) root.lang = lang === "zh" ? "zh-CN" : "en";
    root.setAttribute("data-lang", current);
  }

  // Crawlers index each language at its own URL, so they are never redirected.
  var isBot = /bot|crawl|spider|slurp|preview/i.test(navigator.userAgent || "");

  function goToAlternate(lang) {
    var alt = root.getAttribute("data-lang-alt");
    if (!pageLang || pageLang === lang || !alt) return false;
    location.replace(alt + location.search + location.hash);
    return true;
  }

  function change(lang) {
    if (lang === current) return;
    apply(lang);
    if (pageLang) { goToAlternate(lang); return; }
    refresh();
    listeners.slice().forEach(function (fn) { try { fn(lang); } catch (e) { console.error(e); } });
    window.dispatchEvent(new CustomEvent("nexuslang:change", { detail: { lang: lang } }));
  }

  function detectCountry() {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 3000);
    return fetch("/cdn-cgi/trace", { cache: "no-store", credentials: "omit", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (text) {
        var m = text.match(/^loc=([A-Z]{2})$/m);
        return m && m[1] !== "XX" ? m[1] : null;
      })
      .catch(function () { return null; })
      .then(function (country) { clearTimeout(timer); return country; });
  }

  // ── In-place translation (zh source → en) ───────────────────────────────
  var dict = Object.create(null);
  var patterns = [];
  var ATTRS = ["placeholder", "title", "aria-label", "alt", "data-placeholder"];
  var SKIP = "script,style,textarea,pre,code,[contenteditable=''],[contenteditable='true'],[data-no-i18n],[translate='no']";
  var skipSelector = SKIP;
  var userSelector = "[data-no-i18n]"; // the part of skipSelector that marks user data; also covers a textarea's placeholder
  var HAN = /[\u3400-\u9fff]/;
  var textSource = new WeakMap(); // Text → { src, out }
  var attrSource = new WeakMap(); // Element → { attr: { src, out } }
  var touched = [];
  var observer = null;

  function lookup(source) {
    var core = source.trim();
    if (!core || !HAN.test(core)) return null;
    var key = core.replace(/\s+/g, " ");
    var hit = dict[key];
    if (hit === undefined) {
      for (var i = 0; i < patterns.length; i++) {
        if (patterns[i][0].test(key)) { hit = key.replace(patterns[i][0], patterns[i][1]); break; }
      }
    }
    return hit === undefined ? null : source.replace(core, function () { return hit; });
  }

  function doText(node) {
    var value = node.nodeValue;
    var memo = textSource.get(node);
    if (memo && memo.out === value) return;
    var out = lookup(value);
    if (out === null || out === value) return;
    textSource.set(node, { src: value, out: out });
    touched.push(new WeakRef(node));
    node.nodeValue = out;
  }

  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      var value = el.getAttribute(name);
      if (!value) continue;
      var memo = attrSource.get(el);
      if (memo && memo[name] && memo[name].out === value) continue;
      var out = lookup(value);
      if (out === null || out === value) continue;
      if (!memo) { memo = {}; attrSource.set(el, memo); touched.push(new WeakRef(el)); }
      memo[name] = { src: value, out: out };
      el.setAttribute(name, out);
    }
  }

  function translate(target) {
    if (current !== "en" || !target) return;
    if (target.nodeType === 3) {
      if (target.parentElement && !target.parentElement.closest(skipSelector)) doText(target);
      return;
    }
    if (target.nodeType !== 1 && target.nodeType !== 11) return;
    if (target.nodeType === 1) {
      // A textarea's own placeholder is ours; its contents are the user's.
      if (target.matches("textarea") && !target.closest(userSelector)) doAttrs(target);
      if (target.closest(skipSelector)) return;
      doAttrs(target);
    }
    var walker = document.createTreeWalker(target, 5, {
      acceptNode: function (n) {
        if (n.nodeType === 3) return 1;
        if (n.matches("textarea")) { if (!n.matches(userSelector)) doAttrs(n); return 2; }
        return n.matches(skipSelector) ? 2 : 1;
      },
    });
    var n;
    while ((n = walker.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }

  function restore() {
    touched.forEach(function (ref) {
      var n = ref.deref();
      if (!n) return;
      if (n.nodeType === 3) {
        var memo = textSource.get(n);
        if (memo && n.nodeValue === memo.out) n.nodeValue = memo.src;
        textSource.delete(n);
        return;
      }
      var attrs = attrSource.get(n) || {};
      Object.keys(attrs).forEach(function (name) {
        if (n.getAttribute(name) === attrs[name].out) n.setAttribute(name, attrs[name].src);
      });
      attrSource.delete(n);
    });
    touched = [];
  }

  var titleSource = null;
  function doTitle() {
    if (current === "en") {
      var out = lookup(document.title);
      if (out && out !== document.title) { titleSource = { src: document.title, out: out }; document.title = out; }
    } else if (titleSource && document.title === titleSource.out) {
      document.title = titleSource.src;
      titleSource = null;
    }
  }

  function observe() {
    if (observer || !document.body) return;
    observer = new MutationObserver(function (records) {
      if (current !== "en") return;
      // Streaming replies produce thousands of records inside one skipped container: decide once per parent.
      var skipped = new Map();
      records.forEach(function (r) {
        var host = r.target.nodeType === 3 ? r.target.parentElement : r.target;
        if (!host) return;
        if (r.type === "attributes") {
          if (host.matches("textarea") ? !host.closest(userSelector) : !host.closest(skipSelector)) doAttrs(host);
          return;
        }
        var skip = skipped.get(host);
        if (skip === undefined) { skip = !!host.closest(skipSelector); skipped.set(host, skip); }
        if (skip) return;
        if (r.type === "childList") r.addedNodes.forEach(translate);
        else translate(r.target);
      });
      doTitle();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function hasDictionary() {
    return patterns.length > 0 || Object.keys(dict).length > 0;
  }

  function refresh() {
    syncButtons();
    if (!hasDictionary() || !document.body) return;
    if (current === "en") { observe(); translate(document.body); } else restore();
    doTitle();
  }

  /** entries: { "中文": "English" }; rules: [[/^共 (\d+) 条$/, "$1 items"]] matched against the whole trimmed string. */
  function register(entries, rules) {
    Object.keys(entries || {}).forEach(function (k) { dict[k.trim().replace(/\s+/g, " ")] = entries[k]; });
    if (rules) patterns = patterns.concat(rules);
    refresh();
  }

  /** Extra selectors whose contents are user data (messages, titles, names) and must never be translated. */
  function skip(selector) { skipSelector += "," + selector; userSelector += "," + selector; }

  // ── Switch buttons: any [data-lang-toggle], with an optional [data-lang-label] inside ──
  function syncButtons() {
    document.querySelectorAll("[data-lang-label]").forEach(function (el) {
      if (el.textContent !== LABEL[current]) el.textContent = LABEL[current];
    });
  }

  function set(lang) {
    if (!valid(lang)) return;
    write(KEY, lang);
    write(KEY_USER, "1");
    change(lang);
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-lang-toggle]");
    if (!btn) return;
    e.preventDefault();
    set(current === "zh" ? "en" : "zh");
  });
  // Generated docs live at /api/… (zh) and /api/en/… (en). Send links on other pages straight to the right one.
  function localizeLink(e) {
    var a = !pageLang && current === "en" && e.target.closest && e.target.closest("a[href]");
    if (a && a.origin === location.origin && /^\/api\/(docs\/|reference\/|$)/.test(a.pathname)) a.pathname = a.pathname.replace(/^\/api\//, "/api/en/");
  }
  document.addEventListener("pointerdown", localizeLink, true);
  document.addEventListener("click", localizeLink, true);
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY && e.key !== KEY_USER) return;
    var lang = manual();
    if (lang) change(lang);
  });

  window.NexusLang = {
    get: function () { return current; },
    set: set,
    toggle: function () { set(current === "zh" ? "en" : "zh"); },
    isManual: function () { return manual() !== null; },
    label: function (lang) { return LABEL[lang || current]; },
    pick: function (zh, en) { return current === "en" ? en : zh; },
    /** Translate one Chinese UI string now (for alert(), canvas, file names…); falls back to the input. */
    t: function (zh) { return current === "en" ? lookup(String(zh)) || zh : zh; },
    locale: function () { return current === "en" ? "en-US" : "zh-CN"; },
    onChange: function (fn) { listeners.push(fn); },
    register: register,
    skip: skip,
    translate: translate,
  };

  apply(known || current);
  if (known && !isBot) goToAlternate(known);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh);
  else refresh();

  if (!manual() && !cachedGeo()) {
    detectCountry().then(function (country) {
      if (country) write(KEY_GEO, JSON.stringify({ lang: ZH_COUNTRIES[country] ? "zh" : "en", at: Date.now() }));
      if (manual() || isBot) return;
      change(country ? (ZH_COUNTRIES[country] ? "zh" : "en") : browserLang());
    });
  }
})();
