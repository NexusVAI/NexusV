/* 节日礼物：登录用户先看到居中问候信，关掉后礼物卡从右下角滑出。
 * 挂载页面：/chat/、/api/console/**、/api/docs/models/。领取规则见 /api/docs/guides/holiday-gift/。
 *
 * 后端契约（POST /functions/v1/chat-gateway，带 __auth_token）：
 *   holiday_gift_status → { ok, account_id, open, claimed, amount_micro }   open=false 且未领 = 领取已截止
 *   holiday_gift_claim  → { ok, account_id, amount_micro }                  幂等，金额只由服务端决定
 * 账单页（chat/api/oai-billing.js）也能领，两边用 cancri-holiday-gift-claimed 事件互相通知。
 * 状态查不到就什么都不显示，所以前端可以先于后端上线。
 *
 * 本地预览（localhost）用假数据，不请求后端：?gift=none 无赠金 · ?gift=ended 已截止 · ?gift=claimed 已领 · ?gift=error 领取失败。
 * 任何环境下 ?gift=open 都会重新打开叉掉的问候和卡片。 */
(function () {
  "use strict";

  var END_MS = Date.parse("2027-01-04T00:00:00+08:00"); // 1 月 3 日 24:00（北京时间）
  var VERSION = "20261222";
  var BASE = new URL(".", document.currentScript.src).href;
  var lang = window.NexusLang;
  function pick(zh, en) { return lang ? lang.pick(zh, en) : zh; }
  var BILLING_URL = "/api/console/billing/";
  var AUTH_KEY = "cancri_supabase_auth";
  var SEEN_KEY = "cancri_holiday_gift_2026";
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname);
  var MODE = new URLSearchParams(location.search).get("gift") || "";
  // 右下角已有的东西：礼物卡挪到它们上方，不盖住发送按钮和社区入口
  var OBSTACLES = ".composer-card, .cancri-community__trigger";
  // 聊天页的登录层、Cookie 提示、模型发布弹窗：开着时礼物先让位
  var BLOCKERS = "#authOverlay.visible, #cc-main.is-visible, .f5lm-overlay.f5lm-open, html[data-snow-pending], #cancri-snow-choice";

  if (window.__cancriHolidayGift || Date.now() >= END_MS) return;
  window.__cancriHolidayGift = true;

  var CLOSE_ICON =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var CARD_HTML =
    '<section class="hc-card">' +
    '<canvas class="hc-scene" aria-hidden="true"></canvas>' +
    '<h2 class="hc-title"></h2>' +
    '<dl class="hc-perks">' +
    '<div><dt></dt><dd><span data-glyph="¥50" role="img" aria-label="¥50"></span></dd></div>' +
    '<div><dt></dt><dd class="hc-discount"></dd></div>' +
    "</dl>" +
    '<div class="hc-foot"><p class="hc-note" role="status"></p><button type="button" class="hc-claim"></button></div>' +
    '<button type="button" class="hc-close">' + CLOSE_ICON + "</button></section>";
  var LETTER_HTML =
    '<dialog class="hc-letter" tabindex="-1" autofocus>' +
    '<button type="button" class="hc-close">' + CLOSE_ICON + "</button>" +
    '<canvas class="hc-garland" aria-hidden="true"></canvas>' +
    '<div class="hc-text"><p><span data-greeting></span><span data-name data-no-i18n></span></p>' +
    '<p data-thanks></p><p data-wish></p><p data-signature></p>' +
    '<p class="hc-terms"><a target="_blank" rel="noopener"></a></p></div></dialog>';

  // ── 本机记录：按账号记住「问候看过了 / 卡片叉掉了」 ──
  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (_e) { return null; }
  }
  function seen(id) {
    return (readJson(SEEN_KEY) || {})[id] || {};
  }
  function remember(id, patch) {
    var all = readJson(SEEN_KEY) || {};
    all[id] = Object.assign({}, all[id], patch);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch (_e) {}
  }

  // ── 登录态 ──
  function session() {
    var s = readJson(AUTH_KEY);
    if (s && s.access_token && s.user && s.user.id && !s.user.is_anonymous) {
      return { id: s.user.id, token: s.access_token, meta: s.user.user_metadata || {}, expired: Number(s.expires_at) * 1000 < Date.now() + 5000 };
    }
    return LOCAL ? { id: "local-preview", token: "", meta: {}, expired: false } : null;
  }
  function displayName(user) {
    var nick = "";
    try { nick = localStorage.getItem("cancri_nickname") || ""; } catch (_e) {}
    return String(nick || user.meta.full_name || user.meta.name || "").trim().slice(0, 40) || pick("朋友", "friend");
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement("script");
      el.src = src;
      el.onload = resolve;
      el.onerror = function () { el.remove(); reject(new Error("load " + src)); };
      document.head.appendChild(el);
    });
  }
  // 文档页没有登录 SDK：令牌过期时按需加载来续期。聊天页和控制台由页面自己续期，这里只等。
  var refreshing = null;
  function refreshOnDocs() {
    if (refreshing || !/^\/api\/(?:en\/)?docs\//.test(location.pathname)) return;
    refreshing = (window.supabase ? Promise.resolve() : loadScript("/js/vendor/supabase-js-2.46.1.js"))
      .then(function () { return window.PlatformAuth || loadScript("/chat/api/platform-auth.js?v=20261117-loginreturn"); })
      .then(function () { return window.PlatformAuth.getSession(8000); })
      .catch(function () {});
  }

  // ── 后端 ──
  function mock(endpoint) {
    var claimed = MODE === "claimed";
    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        if (endpoint === "holiday_gift_claim" && MODE === "error") return reject(new Error("mock"));
        resolve({ open: MODE !== "ended", claimed: claimed, amount: MODE === "none" || MODE === "ended" ? 0 : 12800000 });
      }, endpoint === "holiday_gift_claim" ? 700 : 0);
    });
  }
  async function call(endpoint, user) {
    if (user.id === "local-preview") return mock(endpoint);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 15000);
    try {
      var res = await window.__cancriGatewayFetch("/functions/v1/chat-gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: window.__SUPABASE_ANON_KEY__ },
        cache: "no-store",
        signal: ctrl.signal,
        body: JSON.stringify({ endpoint: endpoint, __auth_token: user.token }),
      }, { idempotent: true });
      var data = await res.json();
      if (!res.ok || data.ok !== true || data.account_id !== user.id || !Number.isSafeInteger(data.amount_micro) || data.amount_micro < 0) {
        // 4xx 的文案是给用户看的（已截止、已发完等），429 / 5xx 才值得重试
        throw Object.assign(new Error("bad_response"), { final: res.status === 409 || res.status === 403, code: data.code, text: data.message });
      }
      return { open: data.open === true, claimed: data.claimed === true, amount: data.amount_micro };
    } finally {
      clearTimeout(timer);
    }
  }

  // 向下取到分，不多报
  function yen(micro) {
    return "¥" + (Math.floor(micro / 10000) / 100).toLocaleString(lang ? lang.locale() : "zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ── 界面 ──
  var ui = null; // { userId, host, root, card }
  // Keep the dialog, canvas and claim request alive when switching languages.
  if (lang) lang.onChange(function () { if (ui && ui.localize) ui.localize(); });

  function teardown() {
    if (ui) ui.host.remove();
    ui = null;
  }

  async function mount(user, status) {
    var host = document.createElement("div");
    host.id = "cancri-holiday-gift";
    var root = host.attachShadow({ mode: "open" });
    var mine = (ui = { userId: user.id, host: host, root: root, card: null });
    var css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = BASE + "holiday-gift.css?v=" + VERSION;
    var styled = new Promise(function (resolve, reject) { css.onload = resolve; css.onerror = reject; });
    root.appendChild(css);
    document.body.appendChild(host);
    try {
      await Promise.all([styled, window.HolidayScene || loadScript(BASE + "holiday-scene.js?v=" + VERSION)]);
    } catch (_e) {
      if (ui === mine) teardown();
      return;
    }
    if (ui !== mine) return;
    if (seen(user.id).letter) showCard(user, status);
    else showLetter(user, function () { showCard(user, status); });
  }

  function add(html) {
    var tpl = document.createElement("template");
    tpl.innerHTML = html;
    return ui.root.appendChild(tpl.content.firstElementChild);
  }

  function showLetter(user, done) {
    var dialog = add(LETTER_HTML);
    ui.localize = function () {
      dialog.setAttribute("aria-label", pick("节日问候", "Holiday greetings"));
      dialog.querySelector(".hc-close").setAttribute("aria-label", pick("关闭问候", "Close greeting"));
      dialog.querySelector("[data-greeting]").textContent = pick("亲爱的 ", "Dear ");
      dialog.querySelector("[data-name]").textContent = displayName(user);
      dialog.querySelector("[data-thanks]").textContent = pick("感谢您这一年来的相伴。能参与您的工作，是我们最美好的事。", "Thank you for spending this year with us. It's been a pleasure to be part of your work.");
      dialog.querySelector("[data-wish]").textContent = pick("我们迫不及待地想看看您接下来会创造出什么。", "We can't wait to see what you create next.");
      dialog.querySelector("[data-signature]").textContent = pick("NexusVAI/Cancri 团队", "The NexusVAI and Cancri team");
      var terms = dialog.querySelector(".hc-terms a");
      terms.href = pick("/api/docs/guides/holiday-gift/", "/api/en/docs/guides/holiday-gift/");
      terms.textContent = pick("受相关条款约束", "Terms apply");
    };
    ui.localize();
    dialog.querySelector(".hc-close").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("close", function () {
      remember(user.id, { letter: 1 });
      dialog.remove();
      if (ui && ui.userId === user.id) { ui.localize = null; done(); }
    });
    dialog.showModal();
    window.HolidayScene.garland(dialog.querySelector(".hc-garland"));
  }

  function showCard(user, status) {
    if (status.claimed || seen(user.id).card) return;
    var card = add(CARD_HTML);
    var note = card.querySelector(".hc-note");
    var claim = card.querySelector(".hc-claim");
    ui.card = card;

    function say(a, b) {
      note.replaceChildren.apply(note, [a, b].filter(Boolean).map(function (text) {
        var line = document.createElement("span");
        line.textContent = text;
        return line;
      }));
    }
    function leave() {
      card.removeAttribute("data-open");
      if (ui && ui.card === card) { ui.card = null; ui.localize = null; }
      setTimeout(function () { card.remove(); }, 700);
    }

    var phase = "ready", amount = status.amount, failure;
    function updateAction() {
      var deadline = pick("折扣将于1月3日结束", "Discount ends Jan 3");
      if (phase === "plans") {
        claim.textContent = pick("查看套餐", "View plans");
        return say(deadline, status.open ? pick("近三天没有可返还的消耗", "No eligible spend in the last 3 days") : pick("用量赠金已截止领取", "Credit claims have closed"));
      }
      if (phase === "claimed") {
        claim.textContent = pick("已领取", "Claimed");
        return say(yen(amount) + pick(" 已到账", " credited"), pick("请在1月1日前用完，过期清除", "Use before Jan 1"));
      }
      if (phase === "final") {
        var errors = {
          nothing_to_claim: "No eligible spend in the last 3 days",
          ended: "Credit claims have closed",
          budget_spent: "All credits have been claimed",
          account_unavailable: "This account isn't eligible"
        };
        claim.textContent = pick("无法领取", "Unavailable");
        return say(pick(failure.text || "现在不能领取", errors[failure.code] || "Credit unavailable"));
      }
      if (phase === "retry") {
        claim.textContent = pick("重新领取", "Try again");
        return say(pick("没有领取成功", "Couldn't claim credit"), pick("请重试，不会重复发放", "Try again. Credit is issued once."));
      }
      claim.textContent = phase === "claiming" ? pick("正在领取", "Claiming…") : pick("领取 ", "Claim ") + yen(amount);
      say(deadline, pick("用量赠金只计算三天内消耗", "Based on the last 3 days of usage"));
    }
    ui.localize = function () {
      card.setAttribute("aria-label", pick("节日礼物", "Holiday gift"));
      card.querySelector(".hc-close").setAttribute("aria-label", pick("关闭节日礼物", "Close holiday gift"));
      card.querySelector(".hc-title").innerHTML = pick("送给您的<br>节日礼物", "Holiday<br>gift");
      var labels = card.querySelectorAll("dt");
      labels[0].textContent = pick("用量赠金至多", "Credit up to");
      labels[1].textContent = pick("套餐折扣", "Plan discount");
      // HolidayScene only draws the digits in ¥50 and 8.8.
      card.querySelector(".hc-discount").innerHTML = pick('<span data-glyph="8.8" role="img" aria-label="8.8"></span><span class="hc-unit">折</span>', '<strong style="font:700 26px/27px monospace">12%</strong>');
      card.querySelectorAll("[data-glyph]").forEach(window.HolidayScene.glyph);
      updateAction();
    };
    // 在账单页领了，这张卡就收起
    addEventListener("cancri-holiday-gift-claimed", function (e) {
      if (e.detail !== "card" && ui && ui.card === card) leave();
    });
    if (status.open && status.amount > 0) {
      claim.addEventListener("click", async function () {
        claim.disabled = true;
        phase = "claiming";
        updateAction();
        try {
          // 令牌可能已续期，点击时重新取
          var now = session();
          if (!now || now.id !== user.id) throw new Error("signed_out");
          var got = await call("holiday_gift_claim", now);
          amount = got.amount;
          phase = "claimed";
          updateAction();
          dispatchEvent(new CustomEvent("cancri-holiday-gift-claimed", { detail: "card" }));
          setTimeout(leave, 5000);
        } catch (e) {
          failure = e;
          phase = e.final ? "final" : "retry";
          claim.disabled = !!e.final;
          updateAction();
        }
      });
    } else {
      phase = "plans";
      var link = document.createElement("a");
      link.className = "hc-claim";
      link.href = BILLING_URL;
      claim.replaceWith(link);
      claim = link;
    }
    card.querySelector(".hc-close").addEventListener("click", function () {
      remember(user.id, { card: 1 });
      leave();
    });

    ui.localize();
    window.HolidayScene.scene(card.querySelector(".hc-scene"), { ground: 164, cell: 3, px: 2 });
    card.getBoundingClientRect(); // 先落在屏幕外，再由 place() 触发滑入
    place();
  }

  function place() {
    var card = ui && ui.card;
    if (!card) return;
    var margin = innerWidth <= 480 ? 12 : 24;
    var left = innerWidth - margin - card.offsetWidth;
    var bottom = margin;
    document.querySelectorAll(OBSTACLES).forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.right <= left || r.left >= innerWidth) return;
      var overlaps = r.bottom > innerHeight - margin - card.offsetHeight && r.top < innerHeight;
      var fits = r.top - 12 - card.offsetHeight >= 8;
      if (overlaps && fits) bottom = Math.max(bottom, innerHeight - r.top + 12);
    });
    card.style.bottom = bottom + "px";
    card.toggleAttribute("data-open", !document.querySelector(BLOCKERS));
  }

  // ── 主循环：等登录、跟随换号和退出、到期收起 ──
  var asked = { key: "", tries: 0, at: 0, busy: false };

  async function tick() {
    if (Date.now() >= END_MS) {
      clearInterval(timer);
      return teardown();
    }
    var user = session();
    if (ui && (!user || user.id !== ui.userId)) teardown();
    if (!user || ui || asked.busy || document.hidden) return;
    if (document.querySelector(BLOCKERS)) return;
    if (user.expired) return refreshOnDocs();
    var mark = seen(user.id);
    if (mark.letter && mark.card) return;
    var key = user.id + user.token;
    if (asked.key !== key) asked = { key: key, tries: 0, at: 0, busy: false };
    // 同一令牌最多问 3 次，间隔 1 分钟；问到了就不再问
    if (asked.tries >= 3 || Date.now() - asked.at < 60000) return;
    asked.tries++;
    asked.at = Date.now();
    var mineAsk = asked;
    mineAsk.busy = true;
    try {
      var status = await call("holiday_gift_status", user);
      var now = session();
      if (now && now.id === user.id && !ui) {
        mineAsk.tries = 3;
        await mount(user, status);
      }
    } catch (_e) {
      // 查不到就不显示
    } finally {
      mineAsk.busy = false;
    }
  }

  if (MODE === "open") {
    var current = session();
    if (current) remember(current.id, { letter: 0, card: 0 });
  }
  var timer = setInterval(tick, 2000);
  setInterval(place, 400);
  addEventListener("resize", place);
  setTimeout(tick, 600);
})();
