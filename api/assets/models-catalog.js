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
  var performanceEndpoint = "https://chat.nexusvai.xyz/public/model-performance-24h.json";
  var picked = {};
  var expanded = { flagship: false, free: false };
  var skeletons = {};
  var brandFilter = readBrandFilter();

  function readBrandFilter() {
    try {
      return new URLSearchParams(location.search).get("brand") || "";
    } catch (e) {
      return "";
    }
  }
  function matchesBrand(m) {
    return !brandFilter || M.brandOf(m) === brandFilter;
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
    if (m.enableThinking) caps.push("思考");
    if (m.multimodal) caps.push("图像输入");
    return caps.length ? caps.join("、") : "文本";
  }
  function priceRows(m, tag) {
    var p = M.priceOf(m);
    if (M.modelId(m) === M.cancriTitle.id && p.kind === "free") {
      return row("刊例价", esc(M.cancriTitle.listPrice)) + row("特价", M.badge("FREE", "success"));
    }
    if (p.kind === "token") {
      return (
        row("输入价格", withTag(tag, M.yen(p.input) + " / 百万 token")) +
        row("输出价格", withTag(tag, M.yen(p.output) + " / 百万 token")) +
        row("缓存价格", withTag(tag, p.cached != null ? M.yen(p.cached) + " / 百万 token" : "—"))
      );
    }
    if (p.kind === "free") return row("价格", '<span class="inline-flex justify-end">' + M.badge("免费", "success") + "</span>");
    if (p.kind === "call") return row("价格", withTag(tag, M.yen(p.call) + " / 次"));
    return row("价格", withTag(tag, M.priceText(m)));
  }

  // What a card currently shows: the picked line, or the card itself with the group's cheapest price.
  function cardState(card) {
    var gi = card.groupInfo;
    var pick = gi && picked[card.id] ? cat.get(picked[card.id]) : null;
    var priceFrom = pick || M.cheapestMember(card);
    return {
      shown: pick || card,
      priceFrom: priceFrom,
      tag: gi && !pick && M.modelId(priceFrom) !== M.modelId(card) ? M.variantOf(priceFrom) : "",
      healthIds: pick ? [pick.id] : gi ? gi.variants.map(function (v) { return v.id; }) : [card.id],
    };
  }

  // One public batch per page. Brand filters, variant picks and expand/collapse only read it.
  function loadPerformance() {
    if (!performanceRequest) {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 8000);
      performanceRequest = fetch(performanceEndpoint, { credentials: "omit", referrerPolicy: "no-referrer", signal: ctrl.signal })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (data && data.version === 1 && data.models && data.groups && typeof data.models === "object" && typeof data.groups === "object") {
            performanceSnapshot = data;
            var remaining = Date.parse(data.window_end) + 90 * 60000 - Date.now();
            if (remaining > 0 && remaining <= 91 * 60000) {
              setTimeout(function () {
                performanceSnapshot = null;
                paintSlots("[data-metrics-slot]", metricsHtml);
              }, remaining);
            }
          }
        })
        .catch(function () { /* Optional stats never block the catalog or its status bars. */ })
        .finally(function () { clearTimeout(timer); });
    }
    return performanceRequest;
  }

  function performanceRow(card) {
    var snap = performanceSnapshot;
    if (!snap) return null;
    var age = Date.now() - Date.parse(snap.window_end);
    if (!Number.isFinite(age) || age < -60000 || age >= 90 * 60000) return null;
    var grouped = card.groupInfo && !picked[card.id];
    var table = grouped ? snap.groups : snap.models;
    var id = grouped ? card.groupInfo.id : M.modelId(cardState(card).shown);
    return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : null;
  }
  function metric(label, val, unit, upper) {
    var known = Number.isFinite(val) && val >= 0 && (upper == null || val <= upper);
    var text = "暂无数据";
    if (known) {
      if (unit === "ms" && val >= 1000) { val /= 1000; unit = "s"; }
      var digits = unit === "ms" ? 0 : unit === "s" ? 2 : 1;
      text = String(Number(val.toFixed(digits))) + '<span class="models-metric-unit">' + unit + "</span>";
    }
    return '<div><dt>' + label + '</dt><dd' + (known ? "" : ' class="models-metric-empty"') + '>' + text + "</dd></div>";
  }
  function metricsHtml(card) {
    var r = performanceRow(card) || {};
    return metric("首包", r.ttft_ms, "ms") + metric("总缓存率", r.cache_read_pct, "%", 100) + metric("输出速度", r.output_tokens_per_s, "token/s");
  }
  function statusHtml(card) {
    return M.uptimeHtml(healthReady ? M.bestHourly(cardState(card).healthIds) : null);
  }

  function specsHtml(card, section) {
    var gi = card.groupInfo;
    var st = cardState(card);
    var shownId = M.modelId(st.shown);
    var html = row("Model ID", '<div class="flex items-center justify-end gap-1">' + M.copyButton(shownId, "复制 Model ID") + '<span class="' + CHIP + ' models-id-chip font-mono">' + esc(shownId) + "</span></div>");
    if (gi && gi.variants.length > 1) {
      html += row(
        "分组",
        '<div class="flex max-w-[220px] flex-wrap justify-end gap-0.5" role="group" aria-label="切换分组">' +
          gi.variants
            .map(function (v) {
              var on = picked[card.id] === v.id;
              return '<button type="button" class="models-variant ' + CHIP + '" data-variant-pick="' + esc(v.id) + '" aria-pressed="' + on + '" title="' + esc(v.id) + '">' + esc(v.variant) + "</button>";
            })
            .join("") +
          "</div>",
        { nowrap: true, narrow: true },
      );
    } else if (section === "free" && M.variantOf(card)) {
      html += row("分组", '<span class="' + CHIP + '">' + esc(M.variantOf(card)) + "</span>");
    }
    html += priceRows(st.priceFrom, st.tag);
    html += '<dl class="models-metrics" aria-label="近 24 小时性能" data-metrics-slot>' + metricsHtml(card) + "</dl>";
    var maxOut = M.compactTokens(st.shown.maxOutputTokens);
    // 全部模型 has no 查看更多 button of its own (one button would sit far below most of its groups),
    // so its cards always show the full spec list.
    html +=
      '<div class="' + (section === "all" || expanded[section] ? MORE_OPEN : MORE_CLOSED) + '" data-card-more>' +
      moreRow("上下文窗口", esc(M.compactTokens(st.shown.maxInputTokens) || "—")) +
      moreRow("最大输出", esc(maxOut ? maxOut + " tokens" : "—")) +
      moreRow("能力", esc(capabilities(st.shown))) +
      "</div>";
    return html;
  }

  // opts: { anchor } puts id="model-<id>" on the card so #model-<id> links land on it (全部模型 only —
  // flagship cards already carry data-flagship and a duplicate id would break getElementById);
  // { desc, href, specs } override the catalog-derived text for hand-listed models (GPT-Live).
  function bigCard(card, section, opts) {
    opts = opts || {};
    var id = M.modelId(card);
    var name = card.displayName || id;
    var isTitle = id === M.cancriTitle.id;
    var desc = isTitle ? "" : opts.desc != null ? opts.desc : M.description(card);
    var mark = M.wordmark(name);
    var guideLink = isTitle ? '<a class="models-guide-link" href="' + esc(M.cancriTitle.guide) + '" aria-label="Cancri α 0.8B 调用文档" title="调用文档"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 13 4-4M8.5 9.5l-2.8 2.8a4.2 4.2 0 0 0 6 6l2.8-2.8M15.5 14.5l2.8-2.8a4.2 4.2 0 0 0-6-6l-2.8 2.8"/></svg></a>' : "";
    var badges = (section === "free" ? M.badge("免费", "success") : "") + (card.available === false ? M.badge("暂不可用", "warning") : "");
    // The whole top (cover, name, description) opens the model; a stretched link keeps the vendor logo clickable.
    return (
      '<div class="flex flex-col text-emphasis' + (opts.anchor ? " models-anchor" : "") + '" data-card="' + esc(id) + '" data-card-section="' + section + '" data-model-id="' + esc(id) + '"' +
      (section === "flagship" ? ' data-flagship="' + esc(id) + '"' : "") +
      (opts.anchor ? ' id="model-' + esc(id) + '"' : "") + ">" +
      '<div class="relative flex flex-col text-emphasis">' +
      '<a href="' + esc(opts.href || M.detailUrl(id)) + '" class="models-stretched" data-card-link aria-label="' + esc(name) + '"></a>' +
      '<div class="h-[180px] w-full"><div aria-hidden="true" class="cancri-thumb flex h-full w-full flex-1 flex-row items-center justify-center gap-4 rounded-lg [container-type:inline-size]" style="' + M.coverStyle(id) + '">' +
      '<span class="models-wordmark w-full px-[9%] text-left leading-none font-semibold tracking-tight whitespace-nowrap text-white text-[clamp(2rem,18cqw,5rem)]"' + M.wordmarkAttrs(mark) + ">" + esc(mark) + "</span></div></div>" +
      '<div class="mt-5 flex flex-col gap-1"><div class="flex items-center gap-1.5 text-base font-semibold text-emphasis">' + M.brandLogo(card) + "<span>" + esc(name) + "</span>" + badges + guideLink + "</div>" +
      (desc ? '<div class="text-sm text-secondary">' + esc(desc) + "</div>" : "") +
      "</div></div>" +
      (opts.specs ? "" : '<div class="models-card-status"><span>近 24 小时</span><div data-uptime-slot>' + statusHtml(card) + "</div></div>") +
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
  function liveCard() {
    var id = LIVE_MODEL.id;
    var specs =
      row("Model ID", '<div class="flex items-center justify-end gap-1">' + M.copyButton(id, "复制 Model ID") + '<span class="' + CHIP + ' models-id-chip font-mono">' + esc(id) + "</span></div>") +
      row("价格", esc("按秒计费，后端另计")) +
      row("接入方式", esc("WebSocket"));
    return bigCard(LIVE_MODEL, "all", {
      href: "/api/docs/guides/realtime/",
      desc: "边听边说的全双工实时语音，通过 WebSocket 接入，不能用 Chat Completions 调用。",
      specs: specs,
    });
  }

  // Shown above 旗舰模型 while a vendor filter is on.
  var brandBar = document.createElement("div");
  brandBar.className = "models-brand-bar";
  brandBar.setAttribute("data-brand-bar", "");
  brandBar.hidden = true;
  var flagshipSection = root.querySelector("#flagship");
  flagshipSection.parentNode.insertBefore(brandBar, flagshipSection);

  function paintBrandBar() {
    brandBar.hidden = !brandFilter;
    if (!brandFilter) {
      brandBar.innerHTML = "";
      return;
    }
    var vendor = cat.vendors().filter(function (v) { return v.brand === brandFilter; })[0];
    var label = M.brandLabel(brandFilter);
    brandBar.innerHTML =
      '<div class="models-brand-bar__text">' + M.brandLogo({ brand: brandFilter }) +
      (vendor ? "<span>只显示 <strong>" + esc(label) + "</strong> 的模型 · 共 " + vendor.list.length + " 个</span>" : "<span>没有找到 <strong>" + esc(label) + "</strong> 的模型</span>") +
      "</div>" +
      '<button type="button" class="_Button_6dmow_1" data-color="primary" data-variant="outline" data-pill="" data-size="md" data-brand-clear><span class="_ButtonInner_6dmow_4">清除筛选</span></button>';
  }

  function setBrandFilter(brand) {
    brandFilter = brand;
    try {
      var url = new URL(location.href);
      if (brand) url.searchParams.set("brand", brand);
      else url.searchParams.delete("brand");
      history.replaceState(null, "", url.pathname + url.search);
    } catch (e) {}
    render();
    (brand ? brandBar : root).scrollIntoView({ behavior: "smooth", block: "start" });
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
      '<span class="_ButtonInner_6dmow_4"><span>' + (on ? "收起" : "查看更多") + "</span>" + M.icon.chevronDown(on ? "h-3 w-3 rotate-180" : "h-3 w-3") + "</span></button>"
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
    grid.innerHTML = cards.length ? cards.map(function (c) { return bigCard(c, section); }).join("") : note(section === "free" ? "当前没有免费模型。" : "暂无旗舰模型。");
    more.innerHTML = cards.length ? moreButton(section) : "";
    more.hidden = !cards.length;
  }

  function render() {
    var flagship = cat.featured().filter(matchesBrand).slice(0, FLAGSHIP_LIMIT);
    var free = cat.free().filter(matchesBrand);
    fillGrid("flagship", flagship);
    fillGrid("free", free);
    // With a vendor filter on, sections that have none of its models disappear.
    flagshipSection.hidden = Boolean(brandFilter) && !flagship.length;
    root.querySelector('[data-models-section="free"]').hidden = Boolean(brandFilter) && !free.length;
    paintBrandBar();

    var groups = root.querySelector("[data-models-groups]");
    var html = '<div class="h-px w-full bg-primary-soft"></div>';
    var pareto = cat.pareto().filter(matchesBrand);
    if (pareto.length) html += groupBlock("group-pareto", "高性价比", "综合能力与价格挑选的高性价比模型。", pareto.map(function (m) { return allCard(m, false); }).join(""));
    if (matchesBrand(LIVE_MODEL)) html += groupBlock("group-realtime", "实时语音", "全双工语音模型，接入方式见实时语音文档。", liveCard());
    cat.vendors().filter(function (v) { return !brandFilter || v.brand === brandFilter; }).forEach(function (v) {
      html += groupBlock("vendor-" + v.brand.toLowerCase().replace(/\s+/g, "-"), v.label, v.list.length + " 个模型", v.list.map(function (m) { return allCard(m, true); }).join(""));
    });
    groups.innerHTML = html;
    groups.removeAttribute("aria-busy");
    groups.removeAttribute("aria-label");

    var count = root.querySelector("[data-models-count]");
    if (count) count.textContent = String(cat.count);
    // The recommendation in 选择模型 names a model; fall back to the first flagship if it left the catalog.
    root.querySelectorAll("[data-model-link]").forEach(function (a) {
      var m = cat.get(a.getAttribute("data-model-link")) || cat.featured()[0];
      if (!m) return;
      a.href = M.detailUrl(m.id);
      a.textContent = m.displayName || m.id;
    });
    M.syncCovers();
  }

  // Flagship cards are folded group cards (or a standalone member); free cards are always single lines.
  function modelForCard(el) {
    var id = el.getAttribute("data-card");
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
    el.querySelector("[data-card-specs]").innerHTML = specsHtml(model, el.getAttribute("data-card-section"));
    el.querySelector("[data-uptime-slot]").innerHTML = statusHtml(model);
    el.querySelector("[data-card-link]").href = M.detailUrl(st.shown.id);
  }

  function refreshGroupCopies(cardId) {
    root.querySelectorAll("[data-card]").forEach(function (el) {
      if (el.getAttribute("data-card") === cardId && el.querySelector("[data-variant-pick]")) refreshCard(el);
    });
  }

  root.addEventListener("click", function (e) {
    var logo = e.target.closest("[data-brand-filter]");
    if (logo) {
      e.preventDefault();
      var brand = logo.getAttribute("data-brand-filter");
      setBrandFilter(brandFilter === brand ? "" : brand);
      return;
    }
    if (e.target.closest("[data-brand-clear]")) {
      setBrandFilter("");
      return;
    }
    var pick = e.target.closest("[data-variant-pick]");
    if (pick) {
      var el = pick.closest("[data-card]");
      var cardId = el.getAttribute("data-card");
      var id = pick.getAttribute("data-variant-pick");
      picked[cardId] = picked[cardId] === id ? null : id;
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
      if (target && member && member.id !== rid && cat.members(member.id)) {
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
      '<div class="text-base font-semibold text-emphasis">暂时无法加载模型目录</div>' +
      '<div class="text-sm text-secondary">' + esc(M.errorText(err)) + "。请检查网络后重试。</div>" +
      '<button type="button" class="_Button_6dmow_1" data-color="primary" data-variant="solid" data-pill="" data-size="md" data-models-retry><span class="_ButtonInner_6dmow_4">重试</span></button></div>';
    root.querySelector('[data-models-section="free"]').hidden = true;
    root.querySelector('[data-models-section="all"]').hidden = true;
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
