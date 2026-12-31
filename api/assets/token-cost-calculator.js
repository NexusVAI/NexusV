/* /api/docs/guides/image-cost-calculator/ — 模型 Token 费用计算器.
 * Uses the same public model catalog and ¥ prices as /api/docs/pricing/.
 * Estimate each request from the model's prices per million tokens:
 *   ((input − cached) × in_price + cached × in_price × cached_input_factor + output × out_price) / 1e6
 * Per-call models: per_call_price × requests. The catalog copy is reused for 10 minutes across tabs
 * (localStorage), so revisiting the page does not call the gateway again. */
(function () {
  "use strict";

  var en = document.documentElement.getAttribute("data-lang-page") === "en";
  function tr(zh, english) { return en ? english : zh; }

  var M = window.NexusModels;
  var root = document.querySelector("[data-token-calc]");
  if (!M || !root) return;

  var CATALOG_MAX_AGE_MS = 10 * 60 * 1000;
  var MAX_TOKENS = 1e12;
  var MAX_REQUESTS = 1e9;
  var UNITS = { one: 1, k: 1e3, m: 1e6 };

  var esc = M.esc;
  var $ = function (sel) {
    return root.querySelector(sel);
  };
  var select = $("[data-calc-model]");
  var fields = {
    input: $('[data-calc-field="input"]'),
    cached: $('[data-calc-field="cached"]'),
    output: $('[data-calc-field="output"]'),
    requests: $('[data-calc-field="requests"]'),
  };
  var group = $("[data-calc-unit]");
  var thumb = group.querySelector("[data-segmented-thumb]");
  var notes = $("[data-calc-notes]");
  var outTotal = $("[data-calc-total]");
  var outEach = $("[data-calc-each]");
  var outEachLabel = $("[data-calc-each-label]");
  var foot = $("[data-calc-foot]");
  var detail = $("[data-calc-detail]");
  var status = $("[data-calc-status]");

  var cat = null;
  var unit = "one";

  // ── formatting ──
  function intText(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function trimZeros(s, minDecimals) {
    var dot = s.indexOf(".");
    if (dot === -1) return minDecimals ? s + "." + "00".slice(0, minDecimals) : s;
    s = s.replace(/0+$/, "");
    var dec = s.length - dot - 1;
    while (dec < minDecimals) {
      s += "0";
      dec++;
    }
    return s.replace(/\.$/, "");
  }
  // ¥ amount: 2 decimals at ≥ ¥100, up to 4 at ≥ ¥1, up to 6 below; never shows a tiny cost as ¥0.
  function money(n) {
    if (!isFinite(n)) return "—";
    if (n === 0) return "¥0.00";
    if (n < 0.000001) return "< ¥0.000001";
    var s = n >= 100 ? n.toFixed(2) : n >= 1 ? n.toFixed(4) : n.toFixed(6);
    s = trimZeros(s, 2);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return "¥" + parts.join(".");
  }
  function perM(n) {
    return n == null ? "—" : M.yenFixed(n) + tr(" / 百万 token", " / MTok");
  }

  // ── inputs ──
  // Accepts "12,000", " 1.5 " etc. Returns { value } or { error }. Empty counts as 0.
  function readNumber(el, opts) {
    var label = opts.label + tr(/[A-Za-z]$/.test(opts.label) ? " " : "", ": ");
    var raw = String(el.value || "").replace(/[,\s，_]/g, "");
    if (raw === "") return { value: 0 };
    if (!/^\d*\.?\d*$/.test(raw) || raw === ".") return { error: label + tr("只能填非负数。", "Enter a nonnegative number.") };
    var n = Number(raw);
    if (!isFinite(n)) return { error: label + tr("无效。", "Enter a valid number.") };
    if (opts.integer && n !== Math.floor(n)) return { error: label + tr("必须是整数。", "Enter a whole number.") };
    return { value: n };
  }

  function setInvalid(el, bad) {
    el.setAttribute("aria-invalid", bad ? "true" : "false");
  }

  function model() {
    return cat && select.value ? cat.get(select.value) : null;
  }

  function compute() {
    var errors = [];
    var mult = UNITS[unit];
    var tok = {};
    ["input", "cached", "output"].forEach(function (k) {
      var r = readNumber(fields[k], { label: fields[k].getAttribute("data-label") });
      setInvalid(fields[k], !!r.error);
      if (r.error) errors.push(r.error);
      var n = r.error ? 0 : Math.round(r.value * mult);
      if (n > MAX_TOKENS) {
        errors.push(fields[k].getAttribute("data-label") + tr(" 超过 1 万亿，按 1 万亿计算。", ": Using the maximum of 1 trillion tokens."));
        setInvalid(fields[k], true);
        n = MAX_TOKENS;
      }
      tok[k] = n;
    });
    var rq = readNumber(fields.requests, { label: tr("请求次数", "Requests"), integer: true });
    setInvalid(fields.requests, !!rq.error);
    if (rq.error) errors.push(rq.error);
    var requests = rq.error ? 1 : rq.value;
    if (requests > MAX_REQUESTS) {
      errors.push(tr("请求次数超过 10 亿，按 10 亿计算。", "Using the maximum of 1 billion requests."));
      setInvalid(fields.requests, true);
      requests = MAX_REQUESTS;
    }
    if (tok.cached > tok.input) {
      errors.push(tr("缓存命中 token 超过输入 token，已按全部输入命中缓存计算。", "Cached tokens exceed input tokens. The estimate treats all input as cached."));
      setInvalid(fields.cached, true);
      tok.cached = tok.input;
    }
    return { tok: tok, requests: requests, errors: errors };
  }

  function costLine(tokens, cost) {
    return intText(tokens) + tr(" token", tokens === 1 ? " token" : " tokens") + " → " + money(cost);
  }

  function row(dt, dd) {
    return "<dt>" + esc(dt) + "</dt><dd>" + esc(dd) + "</dd>";
  }

  function render() {
    var m = model();
    var c = compute();
    var lines = c.errors.slice();
    var p = m ? M.priceOf(m) : null;
    var each = null;
    var dl = "";
    var footText = tr("按目录单价估算。", "Estimate based on catalog prices.");

    if (!m) {
      outTotal.textContent = "—";
      outEach.textContent = "—";
      notes.innerHTML = lines.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("");
      return;
    }

    if (p.kind === "token") {
      var inPrice = p.input || 0;
      var outPrice = p.output || 0;
      var tier = m.longContextRates;
      if (tier && c.tok.input >= tier.minInputTokens) {
        inPrice = tier.input;
        outPrice = tier.output;
        lines.push(tr("输入已达到长上下文计费门槛，所有 token 按长上下文单价计算。", "Input reached the long-context threshold. Long-context rates apply to all tokens."));
      }
      var uncached = c.tok.input - c.tok.cached;
      var inCost = (uncached * inPrice) / 1e6;
      var cacheCost = (c.tok.cached * inPrice * p.cacheFactor) / 1e6;
      var outCost = (c.tok.output * outPrice) / 1e6;
      each = inCost + cacheCost + outCost;
      if (p.input == null) lines.push(tr("目录未列出输入单价，输入费用按 ¥0 计算。", "No input price listed. The estimate uses ¥0 for input."));
      if (p.output == null) lines.push(tr("目录未列出输出单价，输出费用按 ¥0 计算。", "No output price listed. The estimate uses ¥0 for output."));
      dl =
        row(tr("输入单价", "Input rate"), perM(inPrice)) +
        row(tr("缓存命中单价", "Cached input rate"), p.cached == null ? "—" : perM(inPrice * p.cacheFactor) + tr("（输入价 × ", " (input rate × ") + p.cacheFactor + tr("）", ")")) +
        row(tr("输出单价", "Output rate"), perM(outPrice)) +
        row(tr("未命中缓存的输入", "Uncached input"), costLine(uncached, inCost)) +
        row(tr("缓存命中的输入", "Cached input"), costLine(c.tok.cached, cacheCost)) +
        row(tr("输出", "Output"), costLine(c.tok.output, outCost)) +
        row(tr("单次请求合计", "Total per request"), money(each)) +
        row(tr("请求次数", "Requests"), intText(c.requests));
    } else if (p.kind === "call") {
      each = p.call;
      footText = tr("该模型每次请求的费用固定。", "This model charges a fixed price per request.");
      dl = row(tr("每次请求价格", "Price per request"), money(p.call)) + row(tr("请求次数", "Requests"), intText(c.requests));
    } else if (p.kind === "free") {
      each = 0;
      footText = tr("请求计入免费额度，不扣余额。", "Requests count toward your free allowance without reducing your balance.");
      dl = row(tr("单价", "Rate"), tr("免费", "Free")) + row(tr("请求次数", "Requests"), intText(c.requests));
    } else {
      footText = tr("目录缺少估算所需的单价。", "The catalog lacks the rates needed for an estimate.");
      dl = row(tr("目录标价", "List price"), M.priceText(m));
    }

    if (m.available === false) lines.push(tr("该模型当前不可用。", "This model is currently unavailable."));

    if (each == null) {
      outTotal.textContent = "—";
      outEach.textContent = "—";
    } else {
      outTotal.textContent = money(each * c.requests);
      outEach.textContent = money(each);
    }
    outEachLabel.textContent = tr("单次请求", "Per request");
    foot.innerHTML =
      esc(footText) +
      ' <a class="underline underline-offset-2" href="' + esc(M.docsUrl("pricing/#price-" + encodeURIComponent(m.id))) + '">' + tr("价格", "Pricing") + '</a>' +
      ' · <a class="underline underline-offset-2" href="' + esc(M.detailUrl(m.id)) + '">' + tr("模型详情", "Model details") + '</a>';
    detail.innerHTML = dl;
    notes.innerHTML = lines.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("");
  }

  // ── token unit segmented control ──
  function placeThumb() {
    var on = group.querySelector('[data-state="on"]');
    if (!on || !on.clientWidth) return;
    var w = Math.floor(on.clientWidth);
    if (group.clientWidth - (w + on.offsetLeft) < 2) w--;
    thumb.style.width = w + "px";
    thumb.style.transform = "translateX(" + on.offsetLeft + "px)";
  }
  function setUnit(next, focus) {
    if (!UNITS[next]) return;
    var prev = unit;
    unit = next;
    group.querySelectorAll("[data-unit]").forEach(function (b) {
      var on = b.getAttribute("data-unit") === next;
      b.setAttribute("data-state", on ? "on" : "off");
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    // Keep the token amounts: 12,000 个 → 12 千.
    if (prev !== next) {
      ["input", "cached", "output"].forEach(function (k) {
        var r = readNumber(fields[k], { label: "" });
        if (r.error || !r.value) return;
        var n = (r.value * UNITS[prev]) / UNITS[next];
        fields[k].value = trimZeros(String(Math.round(n * 1e6) / 1e6), 0);
      });
    }
    root.querySelectorAll("[data-unit-suffix]").forEach(function (s) {
      s.textContent = next === "one" ? "" : next === "k" ? tr("（千）", " (K)") : tr("（百万）", " (M)");
    });
    placeThumb();
    render();
  }
  group.addEventListener("click", function (e) {
    var b = e.target.closest("[data-unit]");
    if (b) setUnit(b.getAttribute("data-unit"), false);
  });
  group.addEventListener("keydown", function (e) {
    var order = ["one", "k", "m"];
    var i = order.indexOf(unit);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") i = Math.min(order.length - 1, i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = Math.max(0, i - 1);
    else return;
    e.preventDefault();
    setUnit(order[i], true);
  });
  window.addEventListener("resize", placeThumb);

  Object.keys(fields).forEach(function (k) {
    fields[k].addEventListener("input", render);
  });
  select.addEventListener("change", function () {
    var u = new URL(location.href);
    u.searchParams.set("model", select.value);
    history.replaceState(null, "", u);
    render();
  });

  // ── model list ──
  function optionLabel(m) {
    var p = M.priceOf(m);
    var tag = p.kind === "free" ? tr("（免费）", " (free)") : p.kind === "call" ? tr("（按次）", " (per call)") : "";
    return m.id + tag + (m.available === false ? tr("（暂不可用）", " (unavailable)") : "");
  }

  function fill(prepared) {
    cat = prepared;
    var html = "";
    cat.vendors(cat.raw).forEach(function (v) {
      html += '<optgroup label="' + esc(v.label) + '">';
      v.list.forEach(function (m) {
        html += '<option value="' + esc(m.id) + '">' + esc(optionLabel(m)) + "</option>";
      });
      html += "</optgroup>";
    });
    var wanted = (new URLSearchParams(location.search).get("model") || "").trim();
    var pick = wanted && cat.get(wanted);
    if (M.isRetiredClaude55(wanted)) {
      html = '<option value="" disabled selected>' + tr("该模型已下架，请选择其他模型。", "This model is no longer listed. Choose another model.") + '</option>' + html;
    } else if (!pick) {
      var featured = cat.featured()[0];
      pick = featured ? cat.get(featured.id) || featured : null;
      if (!pick) pick = cat.raw.filter(function (m) { return M.priceOf(m).kind === "token"; })[0] || cat.raw[0];
    }
    select.innerHTML = html;
    if (pick) select.value = pick.id;
    select.disabled = false;
    status.hidden = true;
    status.innerHTML = "";
    root.removeAttribute("aria-busy");
    render();
  }

  function fail(err) {
    root.removeAttribute("aria-busy");
    select.innerHTML = '<option value="">' + tr("模型列表加载失败", "Couldn’t load models") + '</option>';
    status.hidden = false;
    status.innerHTML =
      "<p>" + tr("无法加载模型和价格：", "Couldn’t load models and prices: ") + esc(M.errorText(err)) + "</p>" +
      '<button type="button" class="_Button_6dmow_1" data-color="primary" data-variant="outline" data-pill="" data-size="sm" data-calc-retry><span class="_ButtonInner_6dmow_4">' + tr("重试", "Retry") + '</span></button>';
    render();
  }

  root.addEventListener("click", function (e) {
    if (!e.target.closest("[data-calc-retry]")) return;
    status.innerHTML = "<p>" + tr("正在重新加载…", "Reloading…") + "</p>";
    root.setAttribute("aria-busy", "true");
    M.load({ fresh: true }).then(fill, fail);
  });

  placeThumb();
  M.load({ maxAgeMs: CATALOG_MAX_AGE_MS }).then(fill, fail);
})();
