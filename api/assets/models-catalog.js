/* /api/docs/models/ — model catalog: flagship cards, free models, then every model by use case and vendor.
 * Markup is OpenAI's ModelOverview (cards with a spec list + "specialized models" rows); data, prices and
 * covers come from models.js. Old links /chat/api_models.html#model-<id> land here with their hash. */
(function () {
  "use strict";

  var M = window.NexusModels;
  var root = document.querySelector('[data-models-page="catalog"]');
  if (!M || !root) return;

  var FLAGSHIP_LIMIT = 24;
  var esc = M.esc;
  var tr = M.tr;
  var label = M.catalogLabel;
  var tokenUnit = tr(" / 百万 token", " / MTok");
  var ROW = "flex min-h-12 items-start justify-between gap-x-4 gap-y-2 py-3 text-sm text-emphasis";
  var MORE_ROW = "flex min-h-12 flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 text-sm text-emphasis";
  var CHIP = "rounded-sm bg-primary-outline-active px-2 py-0.5 text-sm font-normal text-emphasis shadow-[inset_0_0_0_1px_var(--color-background-primary-soft-alpha)]";
  var MORE_CLOSED = "max-h-0 overflow-hidden opacity-0 transition-all duration-300 ease-in-out [&>*+*]:border-t [&>*+*]:border-default";
  var MORE_OPEN = "max-h-[360px] overflow-hidden opacity-100 transition-all duration-300 ease-in-out [&>*+*]:border-t [&>*+*]:border-default";
  // GPT-Live is not in the catalog (realtime only); it is listed by hand under 实时语音.
  var LIVE_MODEL = { id: "gpt-live-1", displayName: "GPT-Live 1", brand: "OpenAI" };

  var cat = null;
  var healthReady = false;
  var performanceRequest = null;
  var performanceSnapshot = null;
  var PERFORMANCE_PATH = "/public/model-performance-24h.json";
  var PERFORMANCE_PRIMARY = "https://cn.nexusvai.xyz" + PERFORMANCE_PATH;
  var PERFORMANCE_FALLBACK = "https://chat.nexusvai.xyz" + PERFORMANCE_PATH;
  var picked = {};
  var expanded = { flagship: false, free: false };
  var skeletons = {};
  // Left-hand filter: vendors and 分组 (group variants). Empty list = no constraint on that facet.
  // Mirrored in ?brand=a,b&group=x,y so detail / pricing pages can link to a filtered catalog.
  var filter = readFilter();

  function readList(params, key) {
    var out = [];
    params.getAll(key).forEach(function (v) {
      String(v).split(",").forEach(function (s) {
        s = s.trim();
        if (s && out.indexOf(s) === -1) out.push(s);
      });
    });
    return out;
  }
  function readFilter() {
    try {
      var p = new URLSearchParams(location.search);
      return { brands: readList(p, "brand"), groups: readList(p, "group") };
    } catch (e) {
      return { brands: [], groups: [] };
    }
  }
  function filterActive() {
    return filter.brands.length > 0 || filter.groups.length > 0;
  }
  // Every 分组 name a card carries: all members of a folded card, or the single line's own variant.
  function variantsOf(card) {
    var list = card.groupInfo ? card.groupInfo.members : [card];
    var out = [];
    list.forEach(function (m) {
      var v = M.variantOf(m);
      if (v && out.indexOf(v) === -1) out.push(v);
    });
    return out;
  }
  function brandOk(card, brands) {
    return !brands.length || brands.indexOf(M.brandOf(card)) !== -1;
  }
  function groupOk(card, groups) {
    return !groups.length || variantsOf(card).some(function (v) { return groups.indexOf(v) !== -1; });
  }
  // With a 分组 filter on, a folded card opens on its first matching line (rank order) unless the
  // visitor picked a line by hand. picked[id] === "" means "picked the card itself" (unpressed).
  function filterPick(card) {
    var gi = card.groupInfo;
    if (!gi || !filter.groups.length) return null;
    for (var i = 0; i < gi.members.length; i++) {
      if (filter.groups.indexOf(M.variantOf(gi.members[i])) !== -1) return M.modelId(gi.members[i]);
    }
    return null;
  }
  function pickOf(card) {
    if (Object.prototype.hasOwnProperty.call(picked, card.id)) return picked[card.id] || null;
    return filterPick(card);
  }

  function row(label, value, opts) {
    opts = opts || {};
    return (
      '<div class="' + ROW + (opts.nowrap ? " flex-nowrap" : " flex-wrap") + '">' +
      '<div class="shrink-0 whitespace-nowrap text-emphasis">' + label + "</div>" +
      '<div class="ml-auto min-w-0 text-right font-semibold text-emphasis' + (opts.narrow ? " max-w-[60%]" : "") + '">' + value + "</div></div>"
    );
  }
  function moreRow(label, value) {
    return '<div class="' + MORE_ROW + '"><div class="shrink-0 whitespace-nowrap text-emphasis">' + label + '</div><div class="ml-auto min-w-0 text-right font-semibold text-emphasis">' + value + "</div></div>";
  }
  function withTag(tag, text) {
    return tag ? '<span class="inline-flex flex-wrap items-center justify-end gap-1.5"><span class="models-tag">' + esc(tag) + "</span>" + esc(text) + "</span>" : esc(text);
  }
  function capabilities(m) {
    var caps = [];
    if (m.enableThinking) caps.push(label("思考"));
    if (m.multimodal) caps.push(label("图像输入"));
    return caps.length ? caps.join(tr("、", ", ")) : label("文本");
  }
  function priceRows(m, tag) {
    var p = M.priceOf(m);
    if (M.modelId(m) === M.cancriTitle.id && p.kind === "free") {
      return row(tr("刊例价", "List price"), esc(M.cancriTitle.listPrice)) + row(tr("当前价格", "Current price"), M.badge(label("免费"), "success"));
    }
    if (p.kind === "token") {
      return (
        row(label("输入"), withTag(tag, M.yen(p.input) + tokenUnit)) +
        row(label("输出"), withTag(tag, M.yen(p.output) + tokenUnit)) +
        row(label("缓存命中"), withTag(tag, p.cached != null ? M.yen(p.cached) + tokenUnit : "—"))
      );
    }
    if (p.kind === "free") return row(tr("价格", "Price"), '<span class="inline-flex justify-end">' + M.badge(label("免费"), "success") + "</span>");
    return row(tr("价格", "Price"), withTag(tag, M.priceText(m)));
  }

  // The unpicked overview keeps the cheapest price. Its copy ID and details must match that line.
  function cardState(card) {
    var gi = card.groupInfo;
    var pickId = gi ? pickOf(card) : null;
    var pick = pickId ? cat.get(pickId) : null;
    var shown = pick || M.cheapestMember(card);
    return {
      shown: shown,
      tag: gi && !pick && M.modelId(shown) !== M.modelId(card) ? label(M.variantOf(shown)) : "",
      healthIds: pick ? [pick.id] : gi ? gi.variants.map(function (v) { return v.id; }) : [card.id],
    };
  }

  function performanceUrls() {
    var list = [];
    var relay = String(window.__GATEWAY_URL__ || "").replace(/\/+$/, "");
    var direct = String(window.__SUPABASE_URL__ || "").replace(/\/+$/, "");
    if (relay) list.push(relay + PERFORMANCE_PATH);
    if (list.indexOf(PERFORMANCE_PRIMARY) === -1) list.push(PERFORMANCE_PRIMARY);
    if (direct && list.indexOf(direct + PERFORMANCE_PATH) === -1) list.push(direct + PERFORMANCE_PATH);
    if (list.indexOf(PERFORMANCE_FALLBACK) === -1) list.push(PERFORMANCE_FALLBACK);
    return list;
  }

  function isFreshPerformanceSnapshot(data) {
    if (!data || data.version !== 1 || !data.models || !data.groups || typeof data.models !== "object" || typeof data.groups !== "object") {
      return false;
    }
    var age = Date.now() - Date.parse(data.window_end);
    return Number.isFinite(age) && age >= -60000 && age < 90 * 60000;
  }

  function fetchPerformanceOnce(url, timeoutMs) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs);
    return fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!isFreshPerformanceSnapshot(data)) throw new Error("stale performance snapshot");
        return data;
      })
      .finally(function () { clearTimeout(timer); });
  }

  // One public batch per page. Prefer cn.nexusvai.xyz (direct Seoul, bypasses Cloudflare edge cache),
  // falling back to chat.nexusvai.xyz; any stale (>90m) snapshot is rejected so failover still triggers.
  function loadPerformance() {
    if (performanceSnapshot && isFreshPerformanceSnapshot(performanceSnapshot)) return Promise.resolve();
    if (!performanceRequest) {
      var urls = performanceUrls();
      var i = 0;
      function tryNext() {
        if (i >= urls.length) return Promise.reject(new Error("performance unavailable"));
        var url = urls[i++];
        return fetchPerformanceOnce(url, i === 1 ? 6000 : 8000).catch(tryNext);
      }
      performanceRequest = tryNext()
        .then(function (data) {
          performanceSnapshot = data;
          var remaining = Date.parse(data.window_end) + 90 * 60000 - Date.now();
          if (remaining > 0 && remaining <= 91 * 60000) {
            setTimeout(function () {
              performanceSnapshot = null;
              performanceRequest = null;
              paintSlots("[data-metrics-slot]", metricsHtml);
            }, remaining);
          }
        })
        .catch(function () {
          performanceRequest = null;
          /* Optional stats never block the catalog or its status bars. */
        });
    }
    return performanceRequest;
  }

  function performanceRow(card) {
    var snap = performanceSnapshot;
    if (!snap) return null;
    var age = Date.now() - Date.parse(snap.window_end);
    if (!Number.isFinite(age) || age < -60000 || age >= 90 * 60000) return null;
    var grouped = card.groupInfo && !pickOf(card);
    var table = grouped ? snap.groups : snap.models;
    var id = grouped ? card.groupInfo.id : M.modelId(cardState(card).shown);
    return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : null;
  }
  function metric(label, val, unit, upper) {
    var known = Number.isFinite(val) && val >= 0 && (upper == null || val <= upper);
    var text = tr("暂无数据", "No data");
    if (known) {
      if (unit === "ms" && val >= 1000) { val /= 1000; unit = "s"; }
      var digits = unit === "ms" ? 0 : unit === "s" ? 2 : 1;
      text = String(Number(val.toFixed(digits))) + '<span class="models-metric-unit">' + unit + "</span>";
    }
    return '<div><dt>' + label + '</dt><dd' + (known ? "" : ' class="models-metric-empty"') + '>' + text + "</dd></div>";
  }
  function metricsHtml(card) {
    var r = performanceRow(card) || {};
    return metric(tr("首个 token", "First token"), r.ttft_ms, "ms") + metric(tr("最佳缓存率", "Best cache"), r.cache_read_pct, "%", 100) + metric(tr("输出速度", "Speed"), r.output_tokens_per_s, "token/s");
  }
  function statusHtml(card) {
    return M.uptimeHtml(healthReady ? M.bestHourly(cardState(card).healthIds) : null);
  }

  function idRow(id) {
    return row(tr("模型 ID", "Model ID"), '<div class="flex items-center justify-end gap-1">' + M.copyButton(id, tr("复制模型 ID", "Copy model ID")) + '<span class="' + CHIP + ' models-id-chip font-mono">' + esc(id) + "</span></div>");
  }

  function specsHtml(card, section) {
    var gi = card.groupInfo;
    var st = cardState(card);
    var html = idRow(M.modelId(st.shown));
    if (gi && gi.variants.length > 1) {
      var current = pickOf(card);
      html += row(
        tr("分组", "Group"),
        '<div class="flex max-w-[220px] flex-wrap justify-end gap-0.5" role="group" aria-label="' + tr("切换分组", "Switch group") + '">' +
          gi.variants
            .map(function (v) {
              var on = current === v.id;
              return '<button type="button" class="models-variant ' + CHIP + '" data-variant-pick="' + esc(v.id) + '" aria-pressed="' + on + '" title="' + esc(v.id) + '">' + esc(label(v.variant)) + "</button>";
            })
            .join("") +
          "</div>",
        { nowrap: true, narrow: true },
      );
    } else if (M.variantOf(card)) {
      html += row(tr("分组", "Group"), '<span class="' + CHIP + '">' + esc(label(M.variantOf(card))) + "</span>");
    }
    html += priceRows(st.shown, st.tag);
    html += '<dl class="models-metrics" aria-label="' + tr("近 24 小时性能", "Performance over the last 24 hours") + '" data-metrics-slot>' + metricsHtml(card) + "</dl>";
    var maxOut = M.compactTokens(st.shown.maxOutputTokens);
    // 全部模型 has no 查看更多 button of its own (one button would sit far below most of its groups),
    // so its cards always show the full spec list.
    html +=
      '<div class="' + (section === "all" || section === "results" || expanded[section] ? MORE_OPEN : MORE_CLOSED) + '" data-card-more>' +
      moreRow(tr("上下文窗口", "Context window"), esc(M.compactTokens(st.shown.maxInputTokens) || "—")) +
      moreRow(tr("最大输出", "Max output"), esc(maxOut ? maxOut + tr(" token", " tokens") : "—")) +
      moreRow(tr("能力", "Capabilities"), esc(capabilities(st.shown))) +
      "</div>";
    return html;
  }

  // opts: { anchor } puts id="model-<id>" on the card so #model-<id> links land on it (全部模型 only —
  // flagship cards already carry data-flagship and a duplicate id would break getElementById);
  // { desc, href, specs } override the catalog-derived text for hand-listed models (GPT-Live).
  function bigCard(card, section, opts) {
    opts = opts || {};
    var id = M.modelId(card);
    var name = M.displayName(card);
    var isTitle = id === M.cancriTitle.id;
    var shown = cardState(card).shown;
    var desc = opts.desc != null ? opts.desc : M.description(shown);
    var mark = M.wordmark(name);
    var guideLink = isTitle ? '<a class="models-guide-link" href="' + esc(M.cancriTitle.guide) + '" aria-label="' + tr("Cancri α 0.8B 指南", "Cancri α 0.8B guide") + '" title="' + tr("查看指南", "View guide") + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 13 4-4M8.5 9.5l-2.8 2.8a4.2 4.2 0 0 0 6 6l2.8-2.8M15.5 14.5l2.8-2.8a4.2 4.2 0 0 0-6-6l-2.8 2.8"/></svg></a>' : "";
    var badges = (section === "free" ? M.badge(label("免费"), "success") : "") + (card.available === false ? M.badge(label("暂不可用"), "warning") : "");
    // The whole top (cover, name, description) opens the model; a stretched link keeps the vendor logo clickable.
    return (
      '<div class="flex flex-col text-emphasis' + (opts.anchor ? " models-anchor" : "") + '" data-card="' + esc(id) + '" data-card-section="' + section + '" data-model-id="' + esc(M.modelId(shown)) + '"' +
      (section === "flagship" ? ' data-flagship="' + esc(id) + '"' : "") +
      (opts.anchor ? ' id="model-' + esc(id) + '"' : "") + ">" +
      '<div class="relative flex flex-col text-emphasis">' +
      '<a href="' + esc(opts.href || M.detailUrl(M.modelId(shown))) + '" class="models-stretched" data-card-link aria-label="' + esc(name) + '"></a>' +
      '<div class="h-[180px] w-full"><div aria-hidden="true" class="cancri-thumb flex h-full w-full flex-1 flex-row items-center justify-center gap-4 rounded-lg [container-type:inline-size]" style="' + M.coverStyle(id) + '">' +
      '<span class="models-wordmark w-full px-[9%] text-left leading-none font-semibold tracking-tight whitespace-nowrap text-white text-[clamp(2rem,18cqw,5rem)]"' + M.wordmarkAttrs(mark) + ">" + esc(mark) + "</span></div></div>" +
      '<div class="mt-5 flex flex-col gap-1"><div class="flex items-center gap-1.5 text-base font-semibold text-emphasis">' + M.brandLogo(card) + "<span>" + esc(name) + "</span>" + badges + guideLink + "</div>" +
      '<div class="text-sm text-secondary" data-card-description' + (desc ? "" : " hidden") + '>' + esc(desc) + "</div>" +
      "</div></div>" +
      (opts.specs ? "" : '<div class="models-card-status"><span>' + tr("近 24 小时", "Last 24 hours") + '</span><div data-uptime-slot>' + statusHtml(card) + "</div></div>") +
      '<div class="' + (opts.specs ? "mt-8" : "models-specs-wrap") + '"><div class="_SectionContent_1tiej_1" data-card-specs>' + (opts.specs || specsHtml(card, section)) + "</div></div></div>"
    );
  }

  // 全部模型 uses the same card as 旗舰模型 / 免费模型: one card per group, the group's lines are the
  // clickable 分组 row inside it (specsHtml), never separate cards of their own. Only the vendor
  // sections carry id="model-<id>": a model can also sit under 高性价比, and two ids would collide.
  function allCard(card, anchor) {
    return bigCard(card, "all", { anchor: anchor });
  }

  // GPT-Live is not in the catalog, so its spec list is written by hand instead of derived from a model.
  function liveCard(section) {
    var specs =
      idRow(LIVE_MODEL.id) +
      row(tr("价格", "Price"), tr("按秒计费，委派调用另计", "Per second, plus delegated calls")) +
      row(tr("接入方式", "Connection"), "WebSocket");
    return bigCard(LIVE_MODEL, section || "all", {
      href: M.docsUrl("guides/realtime/"),
      desc: tr("实时收发音频，同时获取双方的转写文本。", "Stream audio and transcripts in both directions."),
      specs: specs,
    });
  }

  // ── Left-hand filter panel ──────────────────────────────────────────────
  var resultsSection = root.querySelector('[data-models-section="results"]');
  var panel = document.querySelector("[data-models-filter]");
  var LUCIDE = ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  // Lucide Check / Tag, from the Codex icon set (cancri-code/tasks/_codex-icons/svg/lucide).
  var CHECK_SVG = '<svg width="12" height="12"' + LUCIDE + ' stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>';
  var TAG_SVG = '<svg width="14" height="14"' + LUCIDE + '><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></svg>';

  // 分组 names across the catalog, most common first (标准 leads), then by name.
  function allGroups() {
    var count = {};
    var names = [];
    cat.cards.forEach(function (c) {
      variantsOf(c).forEach(function (v) {
        if (!count[v]) {
          count[v] = 0;
          names.push(v);
        }
        count[v]++;
      });
    });
    // Groups named in the URL stay listed even when the catalog no longer has them, so they can be unticked.
    filter.groups.forEach(function (g) {
      if (names.indexOf(g) === -1) {
        names.push(g);
        count[g] = 0;
      }
    });
    return names.sort(function (a, b) {
      if (a === "标准") return -1;
      if (b === "标准") return 1;
      return count[b] - count[a] || (a < b ? -1 : a > b ? 1 : 0);
    });
  }
  function allBrands() {
    var list = cat.vendors().map(function (v) { return v.brand; });
    filter.brands.forEach(function (b) { if (list.indexOf(b) === -1) list.push(b); });
    return list;
  }
  function liveMatches(brands, groups) {
    return !groups.length && brandOk(LIVE_MODEL, brands);
  }

  function option(kind, value, label, icon, count) {
    var list = kind === "brand" ? filter.brands : filter.groups;
    var on = list.indexOf(value) !== -1;
    var empty = !count && !on;
    return (
      '<li><button type="button" class="models-filter__opt" data-filter-opt="' + kind + '" data-value="' + esc(value) + '" aria-pressed="' + on + '"' +
      (empty ? " disabled" : "") + ' title="' + esc(label) + '">' +
      '<span class="models-filter__check">' + CHECK_SVG + "</span>" +
      '<span class="models-filter__icon">' + icon + "</span>" +
      '<span class="models-filter__label">' + esc(label) + "</span>" +
      '<span class="models-filter__count">' + count + "</span></button></li>"
    );
  }
  function brandIconHtml(brand) {
    var img = M.brandIcon(brand);
    return img || '<span class="models-filter__initial">' + esc(String(M.brandLabel(brand) || "?").charAt(0)) + "</span>";
  }

  // Facet counts: each list counts cards under the other facet's current selection.
  function paintPanel() {
    if (!panel) return;
    var brandList = panel.querySelector('[data-filter-list="brand"]');
    var groupList = panel.querySelector('[data-filter-list="group"]');
    brandList.innerHTML = allBrands()
      .map(function (b) {
        var n = cat.cards.filter(function (c) { return M.brandOf(c) === b && groupOk(c, filter.groups); }).length;
        if (b === LIVE_MODEL.brand && liveMatches([b], filter.groups)) n++;
        return option("brand", b, M.brandLabel(b), brandIconHtml(b), n);
      })
      .join("");
    groupList.innerHTML = allGroups()
      .map(function (g) {
        var n = cat.cards.filter(function (c) { return brandOk(c, filter.brands) && groupOk(c, [g]); }).length;
        return option("group", g, label(g), TAG_SVG, n);
      })
      .join("");
    brandList.removeAttribute("aria-busy");
    groupList.removeAttribute("aria-busy");
    var active = filter.brands.length + filter.groups.length;
    panel.querySelectorAll("[data-filter-clear]").forEach(function (b) { b.hidden = !active; });
    var badge = panel.querySelector("[data-filter-count]");
    if (badge) {
      badge.textContent = String(active);
      badge.hidden = !active;
    }
  }

  function syncUrl() {
    try {
      var url = new URL(location.href);
      url.searchParams.delete("brand");
      url.searchParams.delete("group");
      if (filter.brands.length) url.searchParams.set("brand", filter.brands.join(","));
      if (filter.groups.length) url.searchParams.set("group", filter.groups.join(","));
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (e) {}
  }

  function setFilter(next) {
    filter = next;
    // A new 分组 selection re-opens every folded card on its matching line.
    picked = {};
    syncUrl();
    render();
    // Keep the results in view: jump back up only when their heading has scrolled off screen.
    // Below lg the open panel sits above the results; its 查看结果 button does the jump instead.
    if (isStacked() && panel.getAttribute("data-open") === "true") return;
    var target = filterActive() ? resultsSection : root;
    var top = target.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.6) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function toggleValue(kind, value) {
    var next = { brands: filter.brands.slice(), groups: filter.groups.slice() };
    var list = kind === "brand" ? next.brands : next.groups;
    var i = list.indexOf(value);
    if (i === -1) list.push(value);
    else list.splice(i, 1);
    setFilter(next);
  }
  function clearFilter() {
    setFilter({ brands: [], groups: [] });
  }

  function modelCount(n) {
    return n + tr(" 个模型", n === 1 ? " model" : " models");
  }
  function summary(n) {
    var parts = [modelCount(n)];
    var sep = tr("、", ", ");
    if (filter.brands.length) parts.push(tr("厂商：", "Provider: ") + filter.brands.map(M.brandLabel).join(sep));
    if (filter.groups.length) parts.push(tr("分组：", "Group: ") + filter.groups.map(label).join(sep));
    return parts.join(" · ");
  }

  function renderResults() {
    var cards = cat.cards.filter(function (c) { return brandOk(c, filter.brands) && groupOk(c, filter.groups); });
    // Vendor order, same as 全部模型.
    var ordered = [];
    cat.vendors(cards).forEach(function (v) { ordered = ordered.concat(v.list); });
    var html = ordered.map(function (c) { return bigCard(c, "results"); }).join("");
    var n = ordered.length;
    if (liveMatches(filter.brands, filter.groups)) {
      html += liveCard("results");
      n++;
    }
    var grid = resultsSection.querySelector("[data-results-grid]");
    grid.innerHTML = n
      ? html
      : '<div class="models-state models-grid-full" role="status"><div class="text-base font-semibold text-emphasis">' + tr("没有匹配的模型", "No matching models") + '</div>' +
        '<div class="text-sm text-secondary">' + tr("试试其他厂商或分组。", "Try another provider or group.") + '</div>' +
        '<button type="button" class="_Button_6dmow_1" data-color="primary" data-variant="outline" data-pill="" data-size="md" data-filter-clear><span class="_ButtonInner_6dmow_4">' + tr("清除筛选", "Clear filters") + '</span></button></div>';
    resultsSection.querySelector("[data-results-summary]").textContent = summary(n);
    var foot = panel && panel.querySelector("[data-filter-foot]");
    if (foot) foot.querySelector("[data-filter-show-label]").textContent = tr("查看 " + n + " 个结果", "Show " + n + (n === 1 ? " result" : " results"));
  }
  function isStacked() {
    return !window.matchMedia("(min-width: 64rem)").matches;
  }
  function setPanelOpen(open) {
    panel.setAttribute("data-open", String(open));
    var t = panel.querySelector("[data-filter-toggle]");
    if (t) t.setAttribute("aria-expanded", String(open));
  }

  // Heading above the grid, not beside it: cards need the full width to keep the flagship card's shape.
  function groupBlock(id, title, sub, cards) {
    return (
      '<div><div id="' + esc(id) + '" class="models-anchor flex scroll-mt-24 flex-col gap-1 pt-4 pb-6">' +
      '<div class="text-base font-semibold text-emphasis">' + esc(title) + '</div><div class="text-sm text-secondary">' + esc(sub) + "</div></div>" +
      '<div class="models-catalog-grid">' + cards + "</div>" +
      '<div class="mt-8 h-px w-full bg-primary-soft"></div></div>'
    );
  }

  function moreButton(section) {
    var on = expanded[section];
    return (
      '<button type="button" class="_Button_6dmow_1" data-color="primary" data-variant="outline" data-pill="" data-size="md" data-more-toggle="' + section + '" aria-expanded="' + on + '">' +
      '<span class="_ButtonInner_6dmow_4"><span>' + (on ? tr("收起规格", "Hide specs") : tr("查看规格", "Show specs")) + "</span>" + M.icon.chevronDown(on ? "h-3 w-3 rotate-180" : "h-3 w-3") + "</span></button>"
    );
  }

  function note(text) {
    return '<div class="models-grid-full py-6 text-sm text-secondary">' + esc(text) + "</div>";
  }

  function fillGrid(section, cards) {
    var grid = root.querySelector('[data-models-grid="' + section + '"]');
    var more = root.querySelector('[data-models-more="' + section + '"]');
    grid.removeAttribute("aria-busy");
    grid.removeAttribute("aria-label");
    grid.className = "models-catalog-grid";
    grid.innerHTML = cards.length ? cards.map(function (c) { return bigCard(c, section); }).join("") : note(section === "free" ? tr("暂无免费模型。", "No free models available.") : tr("暂无旗舰模型。", "No flagship models available."));
    more.innerHTML = cards.length ? moreButton(section) : "";
    more.hidden = !cards.length;
  }

  // Unfiltered: intro, 旗舰 / 免费 / 全部模型. Filtered: only the matching cards in one grid.
  function render() {
    var active = filterActive();
    paintPanel();
    if (panel) panel.querySelector("[data-filter-foot]").hidden = !active;
    resultsSection.hidden = !active;
    root.querySelectorAll("[data-catalog-browse]").forEach(function (el) { el.hidden = active; });
    root.querySelector('[data-models-section="free"]').hidden = active;
    root.querySelector('[data-models-section="all"]').hidden = active;
    if (active) {
      renderResults();
    } else {
      resultsSection.querySelector("[data-results-grid]").innerHTML = "";
      fillGrid("flagship", cat.featured().slice(0, FLAGSHIP_LIMIT));
      fillGrid("free", cat.free());

      var groups = root.querySelector("[data-models-groups]");
      var html = '<div class="h-px w-full bg-primary-soft"></div>';
      var pareto = cat.pareto();
      if (pareto.length) html += groupBlock("group-pareto", tr("高性价比", "Cost-effective models"), modelCount(pareto.length), pareto.map(function (m) { return allCard(m, false); }).join(""));
      html += groupBlock("group-realtime", tr("实时语音", "Realtime voice"), tr("仅支持 WebSocket，不支持 Chat Completions。", "WebSocket only. Chat Completions isn’t supported."), liveCard());
      cat.vendors().forEach(function (v) {
        html += groupBlock("vendor-" + v.brand.toLowerCase().replace(/\s+/g, "-"), v.label, modelCount(v.list.length), v.list.map(function (m) { return allCard(m, true); }).join(""));
      });
      groups.innerHTML = html;
      groups.removeAttribute("aria-busy");
      groups.removeAttribute("aria-label");
    }

    var count = root.querySelector("[data-models-count]");
    if (count) count.textContent = String(cat.count);
    // The recommendation in 选择模型 names a model; fall back to the first flagship if it left the catalog.
    root.querySelectorAll("[data-model-link]").forEach(function (a) {
      var m = cat.get(a.getAttribute("data-model-link")) || cat.featured()[0];
      if (!m) return;
      a.href = M.detailUrl(m.id);
      a.textContent = M.displayName(m);
    });
    M.syncCovers();
  }

  // Flagship cards are folded group cards (or a standalone member); free cards are always single lines.
  function modelForCard(el) {
    var id = el.getAttribute("data-card");
    if (id === LIVE_MODEL.id) return null;
    var card = cat.card(id);
    return el.getAttribute("data-card-section") === "free" || !card || M.modelId(card) !== id ? cat.get(id) : card;
  }

  function paintSlots(selector, html) {
    root.querySelectorAll(selector).forEach(function (slot) {
      var model = modelForCard(slot.closest("[data-card]"));
      if (model) slot.innerHTML = html(model);
    });
  }

  function refreshCard(el) {
    var model = modelForCard(el);
    if (!model) return;
    var st = cardState(model);
    el.dataset.modelId = M.modelId(st.shown);
    var desc = el.querySelector("[data-card-description]");
    desc.textContent = M.description(st.shown);
    desc.hidden = !desc.textContent;
    el.querySelector("[data-card-specs]").innerHTML = specsHtml(model, el.getAttribute("data-card-section"));
    el.querySelector("[data-uptime-slot]").innerHTML = statusHtml(model);
    el.querySelector("[data-card-link]").href = M.detailUrl(st.shown.id);
  }

  function refreshGroupCopies(cardId) {
    root.querySelectorAll("[data-card]").forEach(function (el) {
      if (el.getAttribute("data-card") === cardId && el.querySelector("[data-variant-pick]")) refreshCard(el);
    });
  }

  if (panel) {
    panel.addEventListener("click", function (e) {
      if (!cat) return;
      var opt = e.target.closest("[data-filter-opt]");
      if (opt) {
        var kind = opt.getAttribute("data-filter-opt");
        var value = opt.getAttribute("data-value");
        toggleValue(kind, value);
        var again = panel.querySelector('[data-filter-opt="' + kind + '"][data-value="' + value.replace(/["\\]/g, "\\$&") + '"]');
        if (again) again.focus();
        return;
      }
      if (e.target.closest("[data-filter-show]")) {
        setPanelOpen(false);
        resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (e.target.closest("[data-filter-clear]")) clearFilter();
    });
    // Below lg the panel sits above the cards, folded to its header.
    var toggleBtn = panel.querySelector("[data-filter-toggle]");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        setPanelOpen(panel.getAttribute("data-open") !== "true");
      });
    }
  }

  root.addEventListener("click", function (e) {
    var logo = e.target.closest("[data-brand-filter]");
    if (logo) {
      e.preventDefault();
      if (cat) toggleValue("brand", logo.getAttribute("data-brand-filter"));
      return;
    }
    if (e.target.closest("[data-filter-clear]")) {
      clearFilter();
      return;
    }
    var pick = e.target.closest("[data-variant-pick]");
    if (pick) {
      var el = pick.closest("[data-card]");
      var cardId = el.getAttribute("data-card");
      var id = pick.getAttribute("data-variant-pick");
      var groupCard = cat.card(cardId);
      picked[cardId] = groupCard && pickOf(groupCard) === id ? "" : id;
      refreshGroupCopies(cardId);
      var again = el.querySelector('[data-variant-pick="' + id.replace(/["\\]/g, "\\$&") + '"]');
      if (again) again.focus();
      return;
    }
    var toggle = e.target.closest("[data-more-toggle]");
    if (toggle) {
      var section = toggle.getAttribute("data-more-toggle");
      expanded[section] = !expanded[section];
      root.querySelectorAll('[data-card-section="' + section + '"] [data-card-more]').forEach(function (block) {
        block.className = expanded[section] ? MORE_OPEN : MORE_CLOSED;
      });
      var box = root.querySelector('[data-models-more="' + section + '"]');
      box.innerHTML = moreButton(section);
      box.querySelector("button").focus();
      return;
    }
    if (e.target.closest("[data-models-retry]")) boot(true);
  });

  // #model-<id> (also a group member's id) → its flagship card if it has one, else its row in 全部模型.
  function locate() {
    if (!cat) return;
    var hash = location.hash || "";
    var target = null;
    var block = "center";
    if (hash === "#cancri-free" || hash === "#cancri-free-section") {
      target = document.getElementById("free-models");
      block = "start";
    } else if (hash.indexOf("#model-") === 0) {
      var requested = hash.slice(7);
      try {
        requested = decodeURIComponent(requested);
      } catch (e) {}
      var rid = cat.repId(requested);
      var member = cat.get(requested);
      target = root.querySelector('[data-flagship="' + rid.replace(/["\\]/g, "\\$&") + '"]');
      target = target || document.getElementById("model-" + rid) || document.getElementById("model-" + requested);
      // A link to one line of a folded card opens every copy on that line.
      if (target && member && cat.members(member.id)) {
        picked[rid] = member.id;
        refreshGroupCopies(rid);
      }
    }
    if (!target) return;
    setTimeout(function () {
      target.scrollIntoView({ behavior: "smooth", block: block });
      if (block === "start") return;
      target.setAttribute("data-located", "");
      setTimeout(function () {
        target.removeAttribute("data-located");
      }, 2200);
    }, 80);
  }
  window.addEventListener("hashchange", locate);
  function discardExpiredPerformance() {
    if (performanceSnapshot && Date.now() - Date.parse(performanceSnapshot.window_end) >= 90 * 60000) {
      performanceSnapshot = null;
      paintSlots("[data-metrics-slot]", metricsHtml);
    }
  }
  window.addEventListener("pageshow", discardExpiredPerformance);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) discardExpiredPerformance(); });

  function showError(err) {
    var grid = root.querySelector('[data-models-grid="flagship"]');
    grid.removeAttribute("aria-busy");
    grid.innerHTML =
      '<div class="models-state models-grid-full" role="alert">' +
      '<div class="text-base font-semibold text-emphasis">' + tr("无法加载模型目录", "Couldn’t load the model catalog") + '</div>' +
      '<div class="text-sm text-secondary">' + esc(M.errorText(err)) + "</div>" +
      '<button type="button" class="_Button_6dmow_1" data-color="primary" data-variant="solid" data-pill="" data-size="md" data-models-retry><span class="_ButtonInner_6dmow_4">' + tr("重试", "Retry") + '</span></button></div>';
    root.querySelector('[data-models-section="free"]').hidden = true;
    root.querySelector('[data-models-section="all"]').hidden = true;
    resultsSection.hidden = true;
    root.querySelectorAll("[data-catalog-browse]").forEach(function (el) { el.hidden = false; });
  }

  function boot(fresh) {
    if (fresh) {
      Object.keys(skeletons).forEach(function (sel) {
        var el = root.querySelector(sel);
        el.innerHTML = skeletons[sel];
        el.setAttribute("aria-busy", "true");
      });
      root.querySelector('[data-models-section="free"]').hidden = false;
      root.querySelector('[data-models-section="all"]').hidden = false;
    }
    M.load({ fresh: fresh }).then(
      function (data) {
        cat = data;
        render();
        locate();
        requestAnimationFrame(function () {
          M.loadHealth().then(function () {
            healthReady = true;
            paintSlots("[data-uptime-slot]", statusHtml);
          });
          loadPerformance().then(function () { paintSlots("[data-metrics-slot]", metricsHtml); });
        });
      },
      showError,
    );
  }

  ['[data-models-grid="flagship"]', '[data-models-grid="free"]', "[data-models-groups]"].forEach(function (sel) {
    skeletons[sel] = root.querySelector(sel).innerHTML;
  });
  boot(false);
})();
