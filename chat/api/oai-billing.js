// oai-billing.js — API 控制台「结算」页逻辑（套餐 / API 额度 双 Tab）
// 数据源：chat-gateway plan_v4_status（套餐 + 档位目录）+ list_my_orders（钱包）。
(function () {
  "use strict";

  var GW = (window.__SUPABASE_URL__ || "https://chat.nexusvai.xyz") + "/functions/v1/chat-gateway";
  var sb = null;
  var locale = window.NexusLang ? window.NexusLang.locale() : "zh-CN";
  function pick(zh, en) { return window.NexusLang ? window.NexusLang.pick(zh, en) : zh; }
  function tr(text) { return window.NexusLang ? window.NexusLang.t(text) : text; }

  function $(id) { return document.getElementById(id); }
  function fmtCny(n) {
    var v = Number(n);
    if (!Number.isFinite(v)) return "¥—";
    return "¥" + v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtDate(s) {
    var d = new Date(s);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(locale);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function getSupabase() {
    if (sb) return sb;
    if (!window.supabase || !window.__SUPABASE_URL__ || !window.__SUPABASE_ANON_KEY__) {
      throw new Error("supabase_not_loaded");
    }
    sb = window.supabase.createClient(window.__SUPABASE_URL__, window.__SUPABASE_ANON_KEY__, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "cancri_supabase_auth" },
    });
    return sb;
  }

  async function callGateway(endpoint, payload) {
    var r = await getSupabase().auth.getSession();
    var session = r && r.data ? r.data.session : null;
    if (!session) throw new Error("not_logged_in");
    var isRead = /^(?:plan_v4_status|list_|get_|my_|model_)/.test(String(endpoint || ""));
    var gwFetch = typeof window.__cancriGatewayFetch === "function"
      ? window.__cancriGatewayFetch
      : function (_p, o) { return fetch(GW, o); };
    var resp = await gwFetch("/functions/v1/chat-gateway", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: window.__SUPABASE_ANON_KEY__ },
      body: JSON.stringify(Object.assign({ endpoint: endpoint }, payload || {}, { __auth_token: session.access_token })),
    }, { idempotent: isRead });
    var data = await resp.json().catch(function () { return {}; });
    if (!resp.ok) throw Object.assign(new Error(data.message || data.error || resp.statusText), { status: resp.status, body: data });
    return data;
  }

  // ── 侧边栏本地化 + 用户芯片（与 oai-console-data.js 同步）──
  function detectLang() {
    return window.NexusLang ? window.NexusLang.get() : "zh";
  }

  function findTextNodes(text, root) {
    var out = [];
    var walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, null);
    while (walker.nextNode()) {
      var n = walker.currentNode;
      if (n.nodeValue && n.nodeValue.trim() === text && !n.parentElement.closest("[data-no-i18n]")) out.push(n);
    }
    return out;
  }

  function replaceAllText(oldText, newText) {
    findTextNodes(oldText).forEach(function (n) { n.nodeValue = newText; });
  }

  function applyPageLocale() {
    if (detectLang() !== "zh") return;
    document.documentElement.lang = "zh-CN";
    [
      ["Home", "首页"],
      ["API Keys", "API 密钥"],
      ["API keys", "API 密钥"],
      ["Usage", "用量"],
      ["Logs", "日志"],
      ["Billing", "账单"],
      ["Default project", "默认项目"],
      ["Organization", "个人版"],
    ].forEach(function (p) { replaceAllText(p[0], p[1]); });
  }

  // 2026-08-15：优先复用 oai-console-data.js 导出的单一实现
  // （billing.html 同时加载了它）。本文件原有的那份只显示 @ 前缀、没有复制/设置入口，
  // 与其它控制台页表现不一致 —— 那正是「同一 UI 两套实现」的漂移。
  // 保留本地兜底：万一 oai-console-data.js 加载失败，芯片仍显示邮箱而不是英文 Personal。
  function updateUserChip(user) {
    if (window.CancriConsoleChip && typeof window.CancriConsoleChip.update === "function") {
      window.CancriConsoleChip.update(user);
      return;
    }
    var email = (user && user.email) || "";
    var name = document.querySelector("._8xLvG ._6UBrL");
    var initial = document.querySelector("._8xLvG .bJhsr");
    if (name) {
      name.setAttribute("data-no-i18n", "");
      name.textContent = email || tr("用户");
    }
    if (initial) {
      initial.setAttribute("data-no-i18n", "");
      initial.textContent = email.charAt(0).toUpperCase() || "U";
    }
  }

  // ── Tabs（hash 记忆：#plan / #api / #bills）──
  function moveThumb(tab) {
    var thumb = $("bp-tab-thumb");
    var btn = $("bp-tab-" + tab);
    if (!thumb || !btn) return;
    thumb.style.width = btn.offsetWidth + "px";
    thumb.style.transform = "translateX(" + btn.offsetLeft + "px)";
  }
  // tab 名单是 setTab / tabFromHash / initTabs 三处共用的唯一来源，
  // 漏改的表现是：按钮能点但面板不切，或 hash 直达失效。
  // 2026-08-18 晚移除 "reset"（重置卡系统下线）。旧书签 #reset 会被
  // tabFromHash 的 indexOf 判定为未知 → 回落到 DEFAULT_TAB，不会白屏。
  // 2026-09-08：顺序与默认页签都改成 API 额度优先 —— 这页的主要来客是查
  // API 余额的开放平台用户，订阅套餐是次要入口。billing.html 里的按钮 DOM
  // 顺序要跟这里一致，否则滑块位置和视觉顺序会对不上。
  // 2026-09-09：新增 "redeem"（发卡通道的卡密兑换）。它排在 bills 右边，
  // billing.html 里的按钮 DOM 顺序必须与本数组一致，否则滑块位置会对不上。
  var TABS = ["api", "plan", "bills", "redeem"];
  var DEFAULT_TAB = "api";

  // 发卡店（收款通道）。
  // 2026-09-09 起替代爱发电 + 自建 checkout；**2026-09-18 起从 16688 换成链动小铺**
  // （运营方在 16688 的店铺已关停）。
  // ⚠️ 同一串还写在三处，换店铺时四处一起改：
  //      · api/console/billing/index.html 的几个 <a>（静态锚点，不依赖 JS 也能点；chat/api/billing.html 已是跳转桩）
  //      · chat/pricing.html 三张套餐卡（那边是按套餐深链到具体商品页）
  //      · cf-gateway/src/chat-gateway.ported.ts 的 handleSubmitPaymentOrder → shop_url
  var SHOP_URL = "https://wzyp.cn/shop/2ZSEX6O0";

  function setTab(tab) {
    TABS.forEach(function (t) {
      var on = t === tab;
      var btn = $("bp-tab-" + t);
      var panel = $("bp-panel-" + t);
      if (btn) {
        btn.dataset.state = on ? "on" : "off";
        btn.setAttribute("aria-checked", String(on));
      }
      if (panel) panel.hidden = !on;
    });
    moveThumb(tab);
    try { history.replaceState(null, "", "#" + tab); } catch (e) { /* ignore */ }
  }
  function tabFromHash() {
    var h = String(location.hash || "").replace(/^#/, "");
    return TABS.indexOf(h) >= 0 ? h : DEFAULT_TAB;
  }
  function initTabs() {
    setTab(tabFromHash());
    TABS.forEach(function (t) {
      var btn = $("bp-tab-" + t);
      if (btn) btn.addEventListener("click", function () { setTab(t); });
    });
    window.addEventListener("hashchange", function () { setTab(tabFromHash()); });
  }

  // ── 限时：API 余额换购套餐（wallet_convert 窗口内才展示）──
  var convertState = { info: null, catalog: [], plan: null, balance: null, timer: null };

  function fmtCountdown(endsAt) {
    var ms = new Date(endsAt).getTime() - Date.now();
    if (!(ms > 0)) return null;
    var d = Math.floor(ms / 86400000);
    var h = Math.floor((ms % 86400000) / 3600000);
    var m = Math.floor((ms % 3600000) / 60000);
    return pick(d > 0 ? d + " 天 " + h + " 小时" : h > 0 ? h + " 小时 " + m + " 分钟" : m + " 分钟",
      d > 0 ? d + "d " + h + "h" : h > 0 ? h + "h " + m + "m" : m + "m");
  }

  function setConvertMsg(text, kind) {
    var el = document.getElementById("convert-msg");
    if (!el) return;
    el.textContent = text || "";
    el.dataset.s = kind || "";
  }

  function renderConvert() {
    var card = $("convert-card");
    if (!card) return;
    var info = convertState.info;
    var countdown = info && info.enabled && info.ends_at ? fmtCountdown(info.ends_at) : null;
    if (!countdown || !convertState.catalog.length) {
      card.hidden = true;
      card.innerHTML = "";
      if (convertState.timer) { clearInterval(convertState.timer); convertState.timer = null; }
      return;
    }
    var bal = Number(convertState.balance);
    var activeCode = convertState.plan && convertState.plan.active ? convertState.plan.plan_code : null;
    var activeRank = 0;
    convertState.catalog.forEach(function (p) { if (p.plan_code === activeCode) activeRank = Number(p.rank) || 0; });
    var rows = convertState.catalog.map(function (p) {
      var listPrice = Number(p.price_cny);
      var q = p.quote || null;
      var isDowngrade = (q && q.downgrade_not_allowed) || (activeCode && Number(p.rank) < activeRank);
      // 升级按天折价：实付 = server 报价（旧套餐剩余时间折抵）
      var price = q && Number.isFinite(Number(q.pay_price_cny)) ? Number(q.pay_price_cny) : listPrice;
      var credit = q ? Number(q.credit_cny) || 0 : 0;
      var enough = Number.isFinite(bal) && bal >= price;
      var label = activeCode === p.plan_code ? "用余额续费" : (q && q.is_upgrade ? "折价升级" : "用余额换购");
      var meta = pick("月度额度 ", "Monthly limit: ") + fmtCny(p.allowance_cny) + " · " + p.duration_days + pick(" 天", " days");
      if (Number(p.burn_multiplier) > 1) meta += pick(" · 套餐内 ×" + Number(p.burn_multiplier) + " 计扣", " · Charged at " + Number(p.burn_multiplier) + "×");
      if (credit > 0) meta += pick(" · 旧套餐折抵 ", " · Plan credit: ") + fmtCny(credit);
      if (!enough && Number.isFinite(bal)) meta += pick(" · 还需充值 ", " · Top up another ") + fmtCny(price - bal);
      if (isDowngrade) meta += pick(" · 有效期内不可换低档", " · Downgrade after expiry");
      var priceHtml = price < listPrice
        ? fmtCny(price) + ' <s style="opacity:.55;font-weight:400">' + fmtCny(listPrice) + "</s>"
        : fmtCny(price);
      return '<div class="convert-plan-row"><div><div class="convert-plan-name">' + esc(tr(p.display_name || p.plan_code)) +
        pick(" 套餐 · ", " plan · ") + priceHtml + '</div><div class="convert-plan-meta">' + esc(meta) + "</div></div>" +
        '<button type="button" class="convert-btn" data-plan="' + esc(p.plan_code) + '" data-price="' + price + '"' +
        ((enough && !isDowngrade) ? "" : " disabled") + ">" + label + "</button></div>";
    }).join("");
    card.innerHTML =
      '<div class="convert-title"><span class="convert-badge">限时</span>API 余额换购套餐<span style="font-weight:400;font-size:13px;color:var(--color-text-secondary)">· ' + esc(pick("剩余 " + countdown, countdown + " left")) + "</span></div>" +
      '<div class="convert-desc">用 API 余额购买套餐，剩余余额可继续用于 API 调用。 <a href="' + SHOP_URL + '" target="_blank" rel="noopener">购买充值卡</a></div>' +
      '<div class="convert-plans">' + rows + "</div>" +
      '<div class="convert-msg" id="convert-msg"></div>';
    card.hidden = false;
    Array.prototype.forEach.call(card.querySelectorAll(".convert-btn"), function (btn) {
      btn.addEventListener("click", function () { doConvert(btn); });
    });
    if (!convertState.timer) {
      convertState.timer = setInterval(renderConvert, 60000);
    }
  }

  async function doConvert(btn) {
    var planCode = btn.dataset.plan;
    var price = Number(btn.dataset.price);
    var p = null;
    convertState.catalog.forEach(function (x) { if (x.plan_code === planCode) p = x; });
    var name = tr(p ? (p.display_name || planCode) : planCode);
    var isUp = p && p.quote && p.quote.is_upgrade;
    if (!window.confirm(pick(
      "确认从钱包扣除 " + fmtCny(price) + " 购买 " + name + " 套餐？" + (isUp ? "升级价已折抵旧套餐剩余天数。" : "") + "剩余余额可继续用于 API 调用。",
      "Use " + fmtCny(price) + " from your wallet to buy the " + name + " plan? " + (isUp ? "The price includes credit for unused days. " : "") + "You can still use the remaining balance for API calls."
    ))) return;
    btn.disabled = true;
    setConvertMsg("正在换购…", "");
    try {
      var res = await callGateway("buy_plan_v4_with_wallet", { plan_code: planCode });
      var balCny = Number(res.balance_micro) / 1000000;
      setConvertMsg(pick("套餐已生效，钱包剩余 ", "Plan active. Wallet balance: ") + fmtCny(balCny), "ok");
      try {
        var results = await Promise.allSettled([callGateway("plan_v4_status", {}), callGateway("list_my_orders", {})]);
        if (results[0].status === "fulfilled") { renderPlan(results[0].value); applyConvertStatus(results[0].value); }
        if (results[1].status === "fulfilled") { renderWallet(results[1].value); renderBills(results[1].value); convertState.balance = results[1].value && results[1].value.wallet ? results[1].value.wallet.balance_cny : null; }
      } catch (e2) { /* ignore refresh errors */ }
    } catch (e) {
      btn.disabled = false;
      var code = e && e.body && (e.body.code || e.body.error);
      var msg = (e && e.body && e.body.message) || "换购失败，请稍后重试。";
      if (code === "insufficient_balance") msg = "余额不足，请先充值。";
      if (code === "convert_window_closed") msg = "限时换购窗口已结束。";
      setConvertMsg(msg, "err");
    }
  }

  function applyConvertStatus(data) {
    convertState.info = data && data.wallet_convert ? data.wallet_convert : null;
    convertState.catalog = (data && data.catalog) || [];
    convertState.plan = data && data.plan;
    renderConvert();
  }

  // ── API 额度（钱包）──
  function renderWallet(data) {
    renderSpent(data);
    var wallet = data && data.wallet;
    var balEl = $("billing-balance");
    var metaEl = $("billing-meta");
    if (balEl) balEl.textContent = wallet ? fmtCny(wallet.balance_cny) : "¥0.00";
    if (metaEl) {
      if (wallet) {
        var bits = [];
        if (Number(wallet.debt_cny) > 0) bits.push(pick("欠费 ", "Due: ") + fmtCny(wallet.debt_cny));
        bits.push(pick("累计充值 ", "Total top-ups: ") + fmtCny(wallet.cumulative_recharge_cny));
        bits.push(pick("限速档 Tier ", "Rate limit tier ") + (wallet.tier || 0));
        metaEl.textContent = bits.join(" · ");
      } else {
        metaEl.textContent = "余额加载失败，请刷新重试。";
      }
    }
  }

  // 2026-11-30：总消耗额 = 钱包流水净消耗（预扣 − 结算回补 − 退款），口径见网关 wallet-ledger-view.ts。
  function renderSpent(data) {
    var el = $("billing-spent");
    if (!el) return;
    var ledger = data && data.ledger;
    var micro = ledger ? Number(ledger.spent_micro) : NaN;
    el.textContent = Number.isFinite(micro) ? fmtCny(micro / 1000000) : "¥ --";
  }

  // ── 节日赠金（2026-12-22）──
  // 金额、资格、去重全在后端，这里只显示和发起领取。接口查不到就整栏不显示。
  var gift = null;
  var lastOrders = null;

  function fmtGift(micro) {
    return fmtCny(Math.floor(Number(micro) / 10000) / 100);
  }

  function renderGift(data) {
    gift = data;
    var box = $("billing-gift"), btn = $("billing-gift-claim"), note = $("billing-gift-note");
    if (!box) return;
    var can = data.open && !data.claimed && data.amount_micro > 0;
    box.hidden = !data.claimed && !data.open;
    hideSpentGift();
    btn.hidden = !can;
    btn.disabled = false;
    $("billing-gift-amount").textContent = fmtGift(data.amount_micro);
    if (can) note.textContent = "近 3 天消耗返 30%，12 月 25 日截止，只能领一次";
    else if (!data.claimed) note.textContent = "近 3 天没有可返还的消耗";
    else if (data.expired_at) note.textContent = data.expired_micro > 0 ? pick("已过期，清除未用完的 ", "Expired. Unused credit removed: ") + fmtGift(data.expired_micro) : "已用完";
    else note.textContent = data.left_micro > 0 ? pick("已领取，剩余 ", "Claimed. Remaining: ") + fmtGift(data.left_micro) + pick("，1 月 1 日 0 点过期", " · Expires Jan 1 at 00:00 (UTC+8)") : "已领取，已用完";
    if (lastOrders) renderBills(lastOrders);
  }

  async function loadGift() {
    try { renderGift(await callGateway("holiday_gift_status", {})); } catch (e) { /* 活动没开或查不到：不显示 */ }
  }

  async function refreshAfterGift() {
    await loadGift();
    try {
      var orders = await callGateway("list_my_orders", {});
      renderWallet(orders);
      renderBills(orders);
    } catch (e) { /* 余额下次刷新再更新 */ }
  }

  // ── GPT team 分组赠金（2026-12-29）──
  // 赠金单独记账，不在余额里；amount / left / 过期时间都以后端为准。
  var teamGift = null;

  // 节日赠金已用完或已过期时，把位置让给 team 赠金
  function hideSpentGift() {
    if (teamGift && !$("team-gift").hidden && gift && gift.claimed && !(gift.left_micro > 0)) $("billing-gift").hidden = true;
  }

  function fmtMinute(s) {
    var d = new Date(s);
    return d.toLocaleString(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  }

  function renderTeamGift(data) {
    teamGift = data;
    var box = $("team-gift"), btn = $("team-gift-claim"), note = $("team-gift-note");
    if (!box) return;
    var can = data.open && !data.claimed && data.amount_micro > 0;
    box.hidden = !data.claimed && !data.open;
    btn.hidden = !can;
    btn.disabled = false;
    $("team-gift-amount").textContent = fmtGift(data.claimed && !data.expired ? data.left_micro : data.amount_micro);
    if (can) note.textContent = pick("近 3 天 team 分组消耗返 30%，" + fmtMinute(data.ends_at) + " 截止，只能领一次",
      "Claim 30% back on the last 3 days of team group usage. One claim by " + fmtMinute(data.ends_at) + ".");
    else if (!data.claimed) note.textContent = "近 3 天没有可返还的 team 分组消耗。";
    else if (data.expired) note.textContent = data.left_micro > 0 ? pick("已过期，未用完 ", "Expired. Unused: ") + fmtGift(data.left_micro) : "已用完";
    else note.textContent = data.left_micro > 0 ? pick("剩余可用，共领取 " + fmtGift(data.amount_micro) + "，" + fmtMinute(data.expires_at) + " 过期",
      "Remaining credit · Claimed " + fmtGift(data.amount_micro) + " · Expires " + fmtMinute(data.expires_at))
      : pick("已领取 " + fmtGift(data.amount_micro) + "，已用完", "Claimed " + fmtGift(data.amount_micro) + " · Used up");
    hideSpentGift();
    if (lastOrders) renderBills(lastOrders);
  }

  async function loadTeamGift() {
    try { renderTeamGift(await callGateway("gift_team_status", {})); } catch (e) { /* 活动没开或查不到：不显示 */ }
  }

  function bindTeamGift() {
    var btn = $("team-gift-claim");
    if (!btn) return;
    btn.addEventListener("click", async function () {
      btn.disabled = true;
      $("team-gift-note").textContent = "正在领取…";
      try {
        renderTeamGift(await callGateway("gift_team_claim", {}));
      } catch (e) {
        btn.disabled = false;
        $("team-gift-note").textContent = (e && e.body && e.body.message) || "领取失败，请重试。";
      }
    });
  }

  function bindGift() {
    var btn = $("billing-gift-claim");
    if (!btn) return;
    btn.addEventListener("click", async function () {
      btn.disabled = true;
      $("billing-gift-note").textContent = "正在领取…";
      try {
        await callGateway("holiday_gift_claim", {});
      } catch (e) {
        btn.disabled = false;
        var known = e && e.body && e.body.message;
        $("billing-gift-note").textContent = known || "领取失败，请重试。";
        return;
      }
      window.dispatchEvent(new CustomEvent("cancri-holiday-gift-claimed", { detail: "billing" }));
      await refreshAfterGift();
    });
    window.addEventListener("cancri-holiday-gift-claimed", function (e) {
      if (e.detail === "card") refreshAfterGift();
    });
  }

  // ── 套餐 ──
  function renderPlan(data) {
    var plan = data && data.plan;
    var nameEl = $("plan-name");
    var remainEl = $("plan-remaining");
    var metaEl = $("plan-meta");
    var ctaEl = $("plan-cta");
    if (plan && plan.active) {
      var label = plan.display_name || { go: "Go", plus: "Plus", pro: "Pro" }[plan.plan_code] || plan.plan_code || "";
      if (nameEl) nameEl.textContent = tr(label) + pick(" 套餐", " plan");
      var total = Number(plan.allowance_cny);
      var remain = Number(plan.remaining_cny);
      if (remainEl) remainEl.textContent = fmtCny(remain);
      var multNote = Number(plan.burn_multiplier) > 1 ? pick(" · 套餐内按模型定价 ×" + Number(plan.burn_multiplier) + " 计扣", " · Charged at " + Number(plan.burn_multiplier) + "× the model price") : "";
      if (metaEl) metaEl.textContent = pick("月度额度 " + fmtCny(total) + "（已用 " + fmtCny(plan.used_cny) + "）· 有效期至 ",
        "Monthly limit: " + fmtCny(total) + " (" + fmtCny(plan.used_cny) + " used) · Expires ") + fmtDate(plan.period_end) + multNote;
      if (ctaEl) { var s = ctaEl.querySelector(".NBPKZ"); (s || ctaEl).textContent = "续费 / 升级套餐"; }
    } else {
      if (nameEl) nameEl.textContent = "未订阅";
      if (remainEl) remainEl.textContent = "¥0.00";
      if (metaEl) metaEl.textContent = "订阅套餐后，Web Chat 与 Cancri Code IDE 的付费模型将从套餐月度额度扣费。";
      if (ctaEl) { var s2 = ctaEl.querySelector(".NBPKZ"); (s2 || ctaEl).textContent = "选择套餐"; }
    }
  }

  // ── 账单记录 ──
  //
  // 2026-09-09：卡密兑换与旧的 api_orders 并入同一张表。
  // 卡密是无记名票据，没有"下单"这一步，所以它**不落 api_orders** —— 在这之前
  // 用户兑完卡回到这一页，看到的是「暂无账单记录」，充进去的钱毫无痕迹。
  function renderBills(data) {
    lastOrders = data;
    var orders = (data && data.orders) || [];
    var cards = (data && data.card_redemptions) || [];
    var adjustments = (data && data.ledger && data.ledger.admin_adjustments) || [];
    var metaEl = $("bills-meta");
    var wrapEl = $("bills-table-wrap");
    if (!wrapEl) return;

    var items = [];
    orders.forEach(function (o) {
      items.push({
        at: o.created_at,
        date: fmtDate(o.created_at),
        kind: o.order_kind_label || (o.order_kind === "topup" ? "充值" : "订阅"),
        spec: o.spec_label || "—",
        amountHtml: fmtCny(o.amount_cny),
        status: o.status || "pending",
        statusLabel: o.status_label || o.status || "pending",
        note: o.admin_note ? '<span data-no-i18n>' + esc(o.admin_note) + '</span>' : "—",
      });
    });
    cards.forEach(function (c) {
      var face = Number(c.face_cny);
      // 到账额度与实付是两个数（实付含转嫁的通道费），两个都要显示：
      // 只显示一个，用户对账时必然会怀疑被多收。
      var paid = Number(c.paid_cny);
      var amountHtml = fmtCny(face);
      if (isFinite(paid) && isFinite(face) && paid > face) {
        amountHtml += '<span style="color:var(--color-text-tertiary);font-size:12px">' + pick(" （实付 " + fmtCny(paid) + "）", " (paid " + fmtCny(paid) + ")") + '</span>';
      }
      items.push({
        at: c.redeemed_at,
        date: fmtDate(c.redeemed_at),
        kind: c.kind === "plan" ? "卡密兑换 · 套餐" : "卡密兑换 · API 额度",
        spec: c.display_name || c.sku || "—",
        amountHtml: amountHtml,
        status: c.refunded ? "rejected" : "activated",
        statusLabel: c.refunded ? "已退款待处理" : "已到账",
        note: c.trade_no ? pick("发卡单号 ", "Order ") + '<span data-no-i18n>' + esc(c.trade_no) + '</span>' : "—",
      });
    });
    // 2026-11-30：管理员在后台给钱包加 / 减的额度。网关只下发时间与金额（不含操作人）。
    adjustments.forEach(function (a) {
      var micro = Number(a.delta_micro);
      if (!isFinite(micro) || micro === 0) return;
      var plus = micro > 0;
      items.push({
        at: a.at,
        date: fmtDate(a.at),
        kind: "API 额度",
        spec: "管理员调整",
        amountHtml: (plus ? "" : "-") + fmtCny(Math.abs(micro) / 1000000),
        status: plus ? "activated" : "deducted",
        statusLabel: plus ? "已到账" : "已扣减",
        note: "如有疑问，请联系社区。",
      });
    });

    if (gift && gift.claimed) {
      items.push({
        at: gift.claimed_at, date: fmtDate(gift.claimed_at), kind: "API 额度", spec: "节日赠金",
        amountHtml: fmtGift(gift.amount_micro), status: "activated", statusLabel: "已到账", note: "1 月 1 日 0 点过期",
      });
      if (gift.expired_micro > 0) items.push({
        at: gift.expired_at || gift.claimed_at, date: fmtDate(gift.expired_at || gift.claimed_at), kind: "API 额度", spec: "节日赠金过期",
        amountHtml: "-" + fmtGift(gift.expired_micro), status: "deducted", statusLabel: "已清除", note: "未在有效期内用完",
      });
    }

    if (teamGift && teamGift.claimed) items.push({
      at: teamGift.claimed_at, date: fmtDate(teamGift.claimed_at), kind: "赠金", spec: "team 分组赠金",
      amountHtml: fmtGift(teamGift.amount_micro), status: "activated", statusLabel: "已到账",
      note: pick("仅用于 team 分组，" + fmtMinute(teamGift.expires_at) + " 过期", "Team group only · Expires " + fmtMinute(teamGift.expires_at)),
    });

    if (!items.length) {
      if (metaEl) metaEl.textContent = "暂无账单记录。";
      wrapEl.innerHTML = "";
      return;
    }
    items.sort(function (a, b) {
      return new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime();
    });
    if (metaEl) {
      var parts = [];
      if (cards.length) parts.push(pick(cards.length.toLocaleString(locale) + " 笔卡密兑换", "Cards redeemed: " + cards.length.toLocaleString(locale)));
      if (adjustments.length) parts.push(pick(adjustments.length.toLocaleString(locale) + " 笔管理员调整", "Adjustments: " + adjustments.length.toLocaleString(locale)));
      metaEl.textContent = pick("共 " + items.length.toLocaleString(locale) + " 条记录" + (parts.length ? "（含 " + parts.join("、") + "）" : ""),
        ["Transactions: " + items.length.toLocaleString(locale)].concat(parts).join(" · "));
    }
    var rows = items.map(function (it) {
      return "<tr><td>" + esc(it.date) + "</td><td>" + esc(it.kind) + "</td><td>" + esc(it.spec) +
        "</td><td>" + it.amountHtml +
        '</td><td><span class="bills-status" data-s="' + esc(it.status) + '">' + esc(it.statusLabel) +
        "</span></td><td>" + it.note + "</td></tr>";
    }).join("");
    wrapEl.innerHTML = '<table class="bills-table"><thead><tr><th>日期</th><th>类型</th><th>规格</th><th>金额</th><th>状态</th><th>备注</th></tr></thead><tbody>' + rows + "</tbody></table>";
  }

  // 2026-08-18 晚：重置卡整段已删除（原 callResetCard / o5period / renderReset /
  // loadReset / bindResetButton 共约 228 行）。重置卡系统随 Opus5 免费期结束一并下线：
  // 后端 slug /functions/v1/reset-card 与 4 个 RPC 均已移除，邀请奖励改为直接送 ¥1
  // 赠送余额，未消费的存卡已按 ¥1/张 折成余额补偿。
  // 若要恢复，别只加回这段 —— 还要同时恢复后端 slug、RPC，以及 billing.html 的 tab 与面板。

  // ── 兑换卡密（发卡通道）──────────────────────────────────────────────
  //
  // ⛔ 判决**全在后端**。这里只做两件事：省掉一次显然格式错的往返，以及把后端给的
  //    文案原样显示出来。别在这里加任何本地「看起来像有效卡就先给个成功提示」的
  //    乐观处理 —— 用户会以为到账了。
  //
  // ⚠️ 2026-09-18 卡号加了「卡定位」：CANCRI-<卡种>-XXXXXXXX-… （如 CANCRI-PRO-…、
  //    CANCRI-W100-…），不再是固定的 CANCRI-CARD-…。卡种写进码里是为了**人工填卡
  //    时肉眼防粘错**（链动小铺没有 API，卡密靠运营方复制粘贴进商品库存）。
  //    对前端来说它就是一段变长的 token，**不要在这里维护卡种名单** ——
  //    真相在库里的 card_sku.code_token，前端存第二份必漂。
  var REDEEM_ISSUER = "CANCRI";
  var REDEEM_BODY_LEN = 32;

  // 与后端 card-codes.ts 的 parseCardCode 同规则：剥掉一切非字母数字，再按**位置**
  // 重建 —— 末 32 位是码体，夹在 CANCRI 与码体之间的就是卡定位。
  // 这样「带横线」「不带横线」「小写」「中间有空格」「卡定位长短不一」都能兑，
  // 2026-09-18 之前的 CANCRI-CARD-… 也照样解析（token=CARD）。
  function normalizeCardCode(raw) {
    var bare = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (bare.indexOf(REDEEM_ISSUER) !== 0) return null;
    var rest = bare.slice(REDEEM_ISSUER.length);
    if (rest.length <= REDEEM_BODY_LEN) return null; // 卡定位至少 1 位
    var token = rest.slice(0, rest.length - REDEEM_BODY_LEN);
    var body = rest.slice(rest.length - REDEEM_BODY_LEN);
    if (!/^[A-Z0-9]{1,8}$/.test(token)) return null;
    if (!/^[A-Z2-7]+$/.test(body)) return null;
    var groups = [];
    for (var i = 0; i < REDEEM_BODY_LEN; i += 8) groups.push(body.slice(i, i + 8));
    return REDEEM_ISSUER + "-" + token + "-" + groups.join("-");
  }

  function setRedeemMsg(text, kind) {
    var el = $("redeem-msg");
    if (!el) return;
    el.textContent = text || "";
    el.dataset.s = kind || "";
  }

  async function refreshAfterRedeem() {
    try {
      var results = await Promise.allSettled([
        callGateway("plan_v4_status", {}),
        callGateway("list_my_orders", {}),
      ]);
      if (results[0].status === "fulfilled") { renderPlan(results[0].value); applyConvertStatus(results[0].value); }
      if (results[1].status === "fulfilled") {
        renderWallet(results[1].value);
        renderBills(results[1].value);
        convertState.balance = results[1].value && results[1].value.wallet ? results[1].value.wallet.balance_cny : null;
      }
    } catch (e) { /* 刷新失败不影响兑换本身已经成功的事实 */ }
  }

  async function doRedeem() {
    var input = $("redeem-input");
    var btn = $("redeem-btn");
    if (!input || !btn) return;
    var code = normalizeCardCode(input.value);
    if (!code) {
      setRedeemMsg("卡密格式不正确。示例：CANCRI-PRO-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX。", "err");
      return;
    }
    input.value = code;
    btn.disabled = true;
    input.disabled = true;
    setRedeemMsg("正在兑换…", "warn");
    try {
      var res = await callGateway("redeem_card", { code: code });
      if (res && res.already) {
        setRedeemMsg("此卡已兑换，额度已到账。", "ok");
      } else if (res && res.kind === "plan") {
        setRedeemMsg("套餐已开通，有效期 30 天。", "ok");
      } else {
        var face = Number(res && res.face_cny);
        // 2026-09-25：限时加赠由 cancri_card_redeem 在同一事务里发放，结果随 result 带回。
        var bonus = Number(res && res.result && res.result.promo_bonus_cny);
        // 次数用完时只入主额度，result 带 promo_skipped：daily_limit 当天用完，campaign_limit 整个活动用完。
        var skipped = res && res.result && res.result.promo_skipped;
        var bonusText = isFinite(bonus) && bonus > 0
          ? pick("，" + (res.result.promo_name || "活动加赠") + " " + fmtCny(bonus) + " 已同时到账", " Bonus added: " + fmtCny(bonus) + ".")
          : skipped === "daily_limit"
            ? pick("（今日加赠次数已用完）", " You've reached today's bonus limit.")
            : skipped === "campaign_limit"
              ? pick("（本次活动加赠次数已用完）", " You've used all your bonuses for this offer.")
              : "";
        var credited = isFinite(face) && face > 0
          ? pick("兑换成功，" + fmtCny(face) + " 已进入 API 额度余额", "Added " + fmtCny(face) + " to your API balance.")
          : pick("兑换成功，额度已到账", "Card redeemed. Credit added.");
        setRedeemMsg(credited + bonusText + pick("。", ""), "ok");
      }
      input.value = "";
      await refreshAfterRedeem();
    } catch (e) {
      var body = (e && e.body) || {};
      // 后端已经给了面向用户的文案，这里原样显示 —— 别在前端再维护一份错误码映射，
      // 两份迟早会漂（AGENTS.md §5.5.1 反复记录的形状）。
      setRedeemMsg(body.message || (e && e.message) || "兑换失败，请稍后重试。", body.retryable ? "warn" : "err");
    } finally {
      btn.disabled = false;
      input.disabled = false;
    }
  }

  function bindRedeem() {
    // 限时活动卡片过了 data-promo-until 就不再展示（发放侧由 DB 的活动窗口独立判定）。
    var promos = document.querySelectorAll("[data-promo-until]");
    for (var i = 0; i < promos.length; i++) {
      var until = Date.parse(promos[i].getAttribute("data-promo-until"));
      if (isFinite(until) && Date.now() >= until) promos[i].hidden = true;
    }
    var btn = $("redeem-btn");
    var input = $("redeem-input");
    if (btn) btn.addEventListener("click", function () { doRedeem(); });
    if (input) {
      input.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") { ev.preventDefault(); doRedeem(); }
      });
    }
  }

  async function init() {
    initTabs();
    bindRedeem();
    bindGift();
    bindTeamGift();
    // 2026-08-18 晚：原先这里还有 bindResetButton()。删函数时留下调用 = 运行时
    // `bindResetButton is not defined` 直接中断整个 init()，整页数据都不加载 ——
    // 而 `node --check` 只验语法、抓不到未定义引用（实测差点漏掉）。
    try {
      if (!window.PlatformAuth) throw new Error("supabase_not_loaded");
      getSupabase();
      var session = await PlatformAuth.requireSession({ timeoutMs: 6000 });
      if (!session) return;
      updateUserChip(session.user);
      applyPageLocale();
      loadGift();
      loadTeamGift();
      var results = await Promise.allSettled([
        callGateway("plan_v4_status", {}),
        callGateway("list_my_orders", {}),
      ]);
      if (results[0].status === "fulfilled") renderPlan(results[0].value);
      else { var pm = $("plan-meta"); if (pm) pm.textContent = "套餐状态加载失败，请刷新重试。"; }
      if (results[1].status === "fulfilled") {
        renderWallet(results[1].value);
        renderBills(results[1].value);
        convertState.balance = results[1].value && results[1].value.wallet ? results[1].value.wallet.balance_cny : null;
      } else {
        renderWallet(null);
        var bm = $("bills-meta"); if (bm) bm.textContent = "账单记录加载失败，请刷新重试。";
      }
      if (results[0].status === "fulfilled") applyConvertStatus(results[0].value);
    } catch (e) {
      var metaEl = $("billing-meta");
      var planMeta = $("plan-meta");
      if (e && e.message === "supabase_not_loaded") {
        if (metaEl) metaEl.textContent = "依赖脚本加载失败，请检查网络后刷新。";
        if (planMeta) planMeta.textContent = "依赖脚本加载失败，请检查网络后刷新。";
        return;
      }
      if (e && e.message === "not_logged_in") {
        if (window.PlatformAuth) PlatformAuth.redirectToLogin();
        return;
      }
      if (metaEl) metaEl.textContent = "余额加载失败，请刷新重试。";
      if (planMeta) planMeta.textContent = "套餐状态加载失败，请刷新重试。";
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
