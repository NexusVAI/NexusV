/**
 * NexusVAI API console — auth + wallet/usage/keys/logs on SingleFile snapshots.
 */
(function () {
  "use strict";

  var PAGE = document.body.getAttribute("data-console-page") || "overview";
  var GW =
    (window.__SUPABASE_URL__ || "https://chat.nexusvai.xyz") +
    "/functions/v1/chat-gateway";
  // 余额 ≥ 1 元就算健康：不再刷黄底、不再显示告警三角
  var WALLET_LOW_THRESHOLD = 1;
  var HIDE_NAV = [
    "Chat",
    "Audio",
    "Images",
    "Codex",
    "Batches",
    "Storage",
    "ChatGPT Apps",
    "Settings",
  ];

  // 2026-09-07：这里原本有一套从桌面端 cancri-code/src/ui/squircle-path.ts 搬来的
  // 苹果式平滑圆角（clip-path + 贝塞尔，smoothing 0.6），给弹窗和账号菜单用。已删。
  // 原因：半径只有 12–14px 时那条曲线几乎贴着直边走（实测 r=14 时前 15px 只下沉
  // 1.5px），肉眼就是方角——工单原话「圆角去哪里了」；而且 clip-path 会把 1px 描边
  // 的四个角一起裁掉，还得把 box-shadow 换成 drop-shadow 才不被裁。现在圆角一律由
  // CSS border-radius 给（console.css 的 .cs-modal / .cs-select__menu 等）。
  // ⛔ 想重新引入的话，半径要 ≥24px 才看得出「平滑」，别再按 12/14 挂。

  function detectLang() {
    return window.NexusLang ? window.NexusLang.get() : "zh";
  }

  var LANG = detectLang();
  var LOCALE = window.NexusLang ? window.NexusLang.locale() : "zh-CN";
  function tr(text) { return window.NexusLang ? window.NexusLang.t(text) : text; }

  var LABELS = {
    credit: ["Credit remaining", "剩余额度"],

    balance: ["Current balance", "当前余额", "Wallet Balance", "钱包余额"],
  };

  var SIDEBAR_KEY = "nexusv_console_sidebar";
  var THEME_KEY_INDEX = "theme";
  var THEME_KEY_OAI = "cancri_oai_theme";

  // Pre-paint theme (script is at end of body; still beats late paint of data cards).
  (function earlyTheme() {
    try {
      var raw = localStorage.getItem(THEME_KEY_INDEX);
      var t =
        raw === "light"
          ? "light"
          : raw === "dark" || raw === "warm" || raw === "blue"
            ? "dark"
            : localStorage.getItem(THEME_KEY_OAI) === "light"
              ? "light"
              : "dark";
      if (t === "light") {
        document.documentElement.classList.remove("dark");
        document.documentElement.setAttribute("data-theme", "light");
      } else {
        document.documentElement.classList.add("dark");
        document.documentElement.setAttribute("data-theme", "dark");
      }
    } catch (e) {}
  })();

  function revealL10n() {
    document.documentElement.setAttribute("data-cnc-l10n", "1");
  }

  // 正文是英文 OAI dump，汉化靠 JS 改文本节点。
  // 先藏 #root；必须等 requireSession 成功才 reveal。禁止定时放出——否则未登录也能看见控制台。
  (function earlyL10nGate() {
    try {
      var s = document.createElement("style");
      s.id = "nexusv-l10n-gate";
      s.textContent = "html:not([data-cnc-l10n]) #root{visibility:hidden!important}";
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {}
  })();

  var FEATURED_MODELS = [
    { id: "gpt-6.3-astra", name: "GPT 6.3 Astra" },
    { id: "claude-opus-5-6", name: "Claude Opus 5.6" },
    { id: "gpt-6.2-sol", name: "GPT 6.2 Sol" },
    { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6" },
  ];

  var I18N = {
    en: {
      cancel: "Cancel",
      confirm: "Confirm",
      create: "Create",
      creating: "Creating…",
      createKeyTitle: "Create API key",
      keyNameLabel: "Key name (optional)",
      keyGroupLabel: "Allowed model group (optional)",
      keyGroupAny: "All models (default, unrestricted)",
      keyInFlight: "In flight", keyToday: "Spent today", keySpent: "Lifetime spend", keyLast: "Last call", keyNever: "Never", keyNow: "Just now",
      keyGroupTag: "Group: ",
      keyCreatedTitle: "API key created",
      keyCreatedHint: "Copy now — you won't see it again.",
      copy: "Copy",
      close: "Close",
      revokeTitle: "Revoke key",
      revokeHint: "Revoke this key? This cannot be undone.",
      revoke: "Revoke",
      revoking: "Revoking…",
      revokeFailed: "Revoke failed: ",
      createFailed: "Create failed: ",
      time: "Time",
      model: "Model",
      status: "Status",
      authLoadFail: "Failed to load auth scripts. Check network and refresh.",
      // 密钥页搜索 / 筛选（2026-09-07）
      searchPlaceholder: "Search by name or prefix…",
      searchAria: "Search API keys",
      resultOne: "1 result",
      results: "{n} results",
      resultsOf: "{n} of {total} results",
      noMatch: "No keys match the current filters.",
      callOne: "1 call",
      callsN: "{n} calls",
      clearFilter: "Clear filter",
      fAny: "Any",
      fReset: "Reset",
      fDone: "Done",
      fGroupTitle: "Model group",
      fGroupAny: "All keys",
      fGroupLimited: "Group-restricted only",
      fGroupUnlimited: "Unrestricted only",
      fAgeTitle: "Created",
      fAgeBeforeOpt: "Older than N days",
      fAgeAfterOpt: "Within the last N days",
      fAgeBefore: "Older than {n} days",
      fAgeAfter: "Created in last {n} days",
      fDaysUnit: "days",
      fCallsTitle: "Request count",
      fCallsMostOpt: "Top N most used",
      fCallsLeastOpt: "Top N least used",
      fCallsMost: "Top {n} most used",
      fCallsLeast: "Top {n} least used",
      fKeysUnit: "keys",
      rangeAll: "All",
      // 日志页搜索 / 筛选 / 今日概览（2026-09-08）
      logSearchPlaceholder: "Search by model…",
      logSearchAria: "Search request logs",
      logNoMatch: "No requests match the current filters.",
      logTabResponses: "Responses",
      logTabToday: "Today",
      liveOn: "Live",
      liveOff: "Paused",
      liveJustNow: "just now",
      liveAgo: "{n} ago",
      liveSec: "s",
      liveMin: "m",
      liveFail: "update failed, retrying",
      livePauseHint: "Auto-refresh every 15s. Click to pause",
      liveResumeHint: "Click to resume auto-refresh",
      liveRefresh: "Refresh now",
      lIn: "In",
      lOut: "Out",
      lfRangeTitle: "Time range",
      lfRangeToday: "Today",
      lfRange24h: "Last 24 hours",
      lfRange7d: "Last 7 days",
      lfRange30d: "Last 30 days",
      lfRangeDaysOpt: "Within the last N days",
      lfRangeDays: "Within last {n} days",
      lfStatusTitle: "Outcome",
      lfStatusOk: "Successful only",
      lfStatusErr: "Failed only",
      lfModelTitle: "Model",
      lfModelAny: "All models",
      lfTokTitle: "Token usage",
      lfTokMostOpt: "Top N heaviest",
      lfTokLeastOpt: "Top N lightest",
      lfTokMost: "Top {n} heaviest",
      lfTokLeast: "Top {n} lightest",
      lfRowsUnit: "requests",
      lfSortTitle: "Sort by",
      lfSortNew: "Newest first",
      lfSortOld: "Oldest first",
      lfSortTokDesc: "Most tokens first",
      lfSortTokAsc: "Fewest tokens first",
      tdRechargeTitle: "Today's top-ups",
      tdRechargeNone: "No top-up orders today.",
      tdPaid: "Paid",
      tdCredited: "Credited",
      tdOrders: "Orders",
      tdWalletTitle: "Wallet",
      tdBalance: "Current balance",
      tdCumulative: "Lifetime top-ups",
      tdCallsTitle: "Today's API calls",
      tdCalls: "Requests",
      tdTokens: "Tokens",
      tdFailed: "Failed",
      tdSpent: "Spent today",
      tdSpentTotal: "Total spent",
      sumAllModels: "All models",
      sumCalls: "Requests",
      sumTokens: "Tokens",
      sumCache: "Cache",
      sumIn: "Input",
      sumOut: "Output",
      sumCost: "Spent",
      sumHit: "Hit",
      sumModel: "Model",
      tdOrderTime: "Time",
      tdOrderMethod: "Method",
      tdOrderStatus: "Status",
      tdLoadFail: "Failed to load top-up records.",
    },
    zh: {
      cancel: "取消",
      confirm: "确认",
      create: "创建",
      creating: "创建中…",
      createKeyTitle: "创建新密钥",
      keyNameLabel: "密钥名称（可选）",
      keyGroupLabel: "可调用的模型分组（可选）",
      keyGroupAny: "全部模型（默认，不限制）",
      keyInFlight: "当前并发", keyToday: "今日消费", keySpent: "累计消费", keyLast: "最近调用", keyNever: "从未调用", keyNow: "刚刚",
      keyGroupTag: "分组：",
      keyCreatedTitle: "密钥已创建",
      keyCreatedHint: "请立即复制，关闭后将无法再次查看。",
      copy: "复制",
      close: "关闭",
      revokeTitle: "撤销密钥",
      revokeHint: "确认撤销此密钥？此操作不可恢复。",
      revoke: "撤销",
      revoking: "撤销中…",
      revokeFailed: "撤销失败：",
      createFailed: "创建失败：",
      time: "时间",
      model: "模型",
      status: "状态",
      authLoadFail: "依赖脚本加载失败，请检查网络后刷新。",
      // 密钥页搜索 / 筛选（2026-09-07）
      searchPlaceholder: "搜索名称或前缀…",
      searchAria: "搜索 API 密钥",
      results: "{n} 条结果",
      resultsOf: "{n} / {total} 条结果",
      noMatch: "没有符合当前筛选条件的密钥。",
      callsN: "调用 {n} 次",
      clearFilter: "清除该筛选",
      fAny: "不限",
      fReset: "重置",
      fDone: "完成",
      fGroupTitle: "分组限制",
      fGroupAny: "全部密钥",
      fGroupLimited: "仅限定分组的",
      fGroupUnlimited: "仅不限定分组的",
      fAgeTitle: "创建时间",
      fAgeBeforeOpt: "早于 N 天前创建",
      fAgeAfterOpt: "晚于 N 天前创建",
      fAgeBefore: "早于 {n} 天前创建",
      fAgeAfter: "晚于 {n} 天前创建",
      fDaysUnit: "天前",
      fCallsTitle: "调用次数",
      fCallsMostOpt: "调用最多的前 N 把",
      fCallsLeastOpt: "调用最少的前 N 把",
      fCallsMost: "调用最多的前 {n} 把",
      fCallsLeast: "调用最少的前 {n} 把",
      fKeysUnit: "把密钥",
      rangeAll: "全部",
      // 日志页搜索 / 筛选 / 今日概览（2026-09-08）
      logSearchPlaceholder: "搜索模型名…",
      logSearchAria: "搜索调用日志",
      logNoMatch: "没有符合当前筛选条件的调用记录。",
      logTabResponses: "响应",
      logTabToday: "今日概览",
      liveOn: "实时",
      liveOff: "已暂停",
      liveJustNow: "刚刚更新",
      liveAgo: "{n}前更新",
      liveSec: " 秒",
      liveMin: " 分钟",
      liveFail: "更新失败，稍后重试",
      livePauseHint: "每 15 秒自动刷新，点击暂停",
      liveResumeHint: "点击恢复自动刷新",
      liveRefresh: "立即刷新",
      lIn: "输入",
      lOut: "输出",
      lfRangeTitle: "时间段",
      lfRangeToday: "今天",
      lfRange24h: "近 24 小时",
      lfRange7d: "近 7 天",
      lfRange30d: "近 30 天",
      lfRangeDaysOpt: "自己填：近 N 天",
      lfRangeDays: "近 {n} 天",
      lfStatusTitle: "调用结果",
      lfStatusOk: "只看成功",
      lfStatusErr: "只看失败",
      lfModelTitle: "模型",
      lfModelAny: "全部模型",
      lfTokTitle: "Token 用量",
      lfTokMostOpt: "用量最多的前 N 条",
      lfTokLeastOpt: "用量最少的前 N 条",
      lfTokMost: "用量最多的前 {n} 条",
      lfTokLeast: "用量最少的前 {n} 条",
      lfRowsUnit: "条记录",
      lfSortTitle: "排序",
      lfSortNew: "时间：新 → 旧",
      lfSortOld: "时间：旧 → 新",
      lfSortTokDesc: "Token：多 → 少",
      lfSortTokAsc: "Token：少 → 多",
      tdRechargeTitle: "今日充值",
      tdRechargeNone: "今天还没有充值订单。",
      tdPaid: "实付",
      tdCredited: "到账",
      tdOrders: "订单数",
      tdWalletTitle: "钱包",
      tdBalance: "当前余额",
      tdCumulative: "累计充值",
      tdCallsTitle: "今日调用",
      tdCalls: "调用次数",
      tdTokens: "Token 合计",
      tdFailed: "失败次数",
      tdSpent: "今日消耗",
      tdSpentTotal: "总消耗额",
      sumAllModels: "全部模型",
      sumCalls: "调用",
      sumTokens: "Token",
      sumCache: "缓存",
      sumIn: "输入",
      sumOut: "输出",
      sumCost: "消耗",
      sumHit: "命中率",
      sumModel: "模型",
      tdOrderTime: "时间",
      tdOrderMethod: "方式",
      tdOrderStatus: "状态",
      tdLoadFail: "充值记录加载失败，请刷新重试。",
    },
  };

  function t(key) {
    var pack = I18N[LANG] || I18N.en;
    return pack[key] || I18N.en[key] || key;
  }

  function applyPageLocale() {
    // Keep the original English snapshot. NexusLang handles the handwritten Chinese parts.
    if (LANG === "en") return;
    document.documentElement.lang = "zh-CN";
    var pairs = [
      ["Credit remaining", "剩余额度"],
      ["Total requests", "总请求数"],
      ["Total tokens", "总 Token 数"],
      ["Total Spend", "总消耗"],
      ["Current balance", "当前余额"],
      ["Wallet Balance", "钱包余额"],
      ["API Keys", "API 密钥"],
      ["API keys", "API 密钥"],
      ["Usage", "用量"],
      ["Logs", "日志"],
      ["Home", "首页"],
      ["Billing", "账单"],
      ["Default project", "默认项目"],
      ["Organization", "个人版"],
      ["Create new secret key", "创建新密钥"],
      ["Create an API key to access the NexusVAI API", "创建 API 密钥以调用 NexusVAI API"],
      ["Add credits", "充值"],
      ["Overview", "概览"],
      ["Explore in playground", "在对话中打开"],
      ["Read the docs", "了解怎么使用"],
      ["We've cleaned things up", "导航已整理"],
      ["Explore what's changed with the redesigned navigation.", "看看新版导航有哪些变化。"],
      ["Explore what's changed with the redesigned navigation", "看看新版导航有哪些变化"],
      ["Learn more", "了解更多"],
      ["API Key Usage", "密钥用量"],
      ["Search...", "搜索…"],
      ["Active", "有效"],
      ["+ Add filter", "+ 添加筛选"],
      ["Add filter", "添加筛选"],
      ["0 results", "0 条结果"],
      ["Responses and Chat Completions", "响应与 Chat Completions"],
      ["Responses 与 Chat Completions", "响应与 Chat Completions"],
      ["Recommended", "推荐模型"],
      ["Updates", "更新"],
      ["June spend", "本月消耗"],
      ["Personal", "个人"],
      ["Revoke", "撤销"],
      // 用量页
      ["API capabilities", "API 能力"],
      ["Spend categories", "消耗分类"],
      ["Group by", "分组方式"],
      ["Users", "用户"],
      ["Services", "服务"],
      ["Manage", "管理"],
      ["Cost", "花费"],
      ["Model", "模型"],
      ["Project", "项目"],
      ["All", "全部"],
      ["Today", "今天"],
      ["This month", "本月"],
      ["Last 30 days", "近 30 天"],
      ["There is no usage data for this period and group.", "该时间段内没有用量数据。"],
      ["No data available", "暂无数据"],
      ["Export", "导出"],
      // 首页工具卡
      ["Search the web in real-time", "实时联网搜索"],
      ["Upload, manage, and attach skills", "上传、管理并挂载技能"],
      ["Speech-to-text or text-to-speech", "语音转文字或文字转语音"],
      // 日志页。Completions / Agent Traces / Conversations / ChatKit Threads
      // 四个页签已在 wireLogTabs 里删掉（本站没有这些产品线），对应汉化条目一并移除。
      ["Responses", "响应"],
      ["Your Responses will appear here", "这里会显示你的调用记录"],
      ["Use the Responses API to view your logs.", "调用 API 后即可在此查看日志。"],
      ["用 Codex 开始构建", "用Cancri Code 开始构建"],
      ["用 NexusVAI 构建", "由NexusVAI构建"],
    ];
    pairs.forEach(function (p) {
      replaceAllText(p[0], p[1]);
    });
    var titles = {
      overview: "首页 · NexusVAI API",
      usage: "用量 · NexusVAI API",
      logs: "日志 · NexusVAI API",
      keys: "API 密钥 · NexusVAI API",
      billing: "账单 · NexusVAI API",
    };
    if (titles[PAGE]) document.title = titles[PAGE];
    var aria = {
      "API key security guidance": "API 密钥安全指南",
      "Dismiss navigation update": "关闭导航更新提示",
      "Navigation tabs": "导航页签",
      "N logo": "N 标志"
    };
    Object.keys(aria).forEach(function (label) {
      document.querySelectorAll('[aria-label="' + label + '"]').forEach(function (item) {
        item.setAttribute("aria-label", aria[label]);
      });
    });
    localizePatterns();
  }

  var MONTH_ZH = {
    Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6,
    Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
  };

  // 数量随数据变化，固定串对不上，只能按模式改
  var TEXT_PATTERNS = [
    [/^([\d,.]+)\s+requests?$/, "$1 次请求"],
    [/^([\d,.]+)\s+input tokens?$/, "$1 输入 Token"],
    [/^([\d,.]+)\s+output tokens?$/, "$1 输出 Token"],
    [/^([\d,.]+)\s+tokens?$/, "$1 Token"],
    [/^([\d,.]+)\s+images?$/, "$1 张图"],
    [/^([\d,.]+)\s+results?$/, "$1 条结果"],
    [/^([\d,.]+)\s+keys?$/, "$1 个密钥"],
  ];

  // 带序号/前后缀的节点（如 "3. Add credits"）整串对不上，只能按子串换
  var TEXT_CONTAINS = [
    ["Create an API key", "创建 API 密钥"],
    ["Test models", "试用模型"],
    ["Add credits", "充值"],
    ["Dismiss", "关闭"],
    ["Get started", "开始使用"],
    ["View all", "查看全部"],
    ["See all", "查看全部"],
    ["Copy", "复制"],
    ["Close", "关闭"],
  ];

  function localizePatterns() {
    var walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null
    );
    var node;
    while ((node = walker.nextNode())) {
      var raw = node.nodeValue;
      if (!raw || node.parentElement.closest("[data-no-i18n],code,pre,script,style")) continue;
      var s = raw.trim();
      if (!s || s.length > 60 || !/[A-Za-z]/.test(s)) continue;
      if (s.length <= 60) {
        var sub = raw;
        for (var c = 0; c < TEXT_CONTAINS.length; c++) {
          if (sub.indexOf(TEXT_CONTAINS[c][0]) >= 0) {
            sub = sub.split(TEXT_CONTAINS[c][0]).join(TEXT_CONTAINS[c][1]);
          }
        }
        if (sub !== raw) {
          node.nodeValue = sub;
          continue;
        }
      }
      if (s.length > 40) continue;
      var next = null;
      for (var i = 0; i < TEXT_PATTERNS.length; i++) {
        if (TEXT_PATTERNS[i][0].test(s)) {
          next = s.replace(TEXT_PATTERNS[i][0], TEXT_PATTERNS[i][1]);
          break;
        }
      }
      if (next === null) {
        var m = s.match(/^([A-Z][a-z]{2})\s+(\d{1,2})$/);
        if (m && MONTH_ZH[m[1]]) next = MONTH_ZH[m[1]] + "月" + Number(m[2]) + "日";
      }
      if (next !== null && next !== s) node.nodeValue = raw.replace(s, next);
    }
  }


  function trimSidebar() {
    document.querySelectorAll("a.HPtRB.O3ygq").forEach(function (a) {
      var label = (a.textContent || "").replace(/\s+/g, " ").trim();
      if (HIDE_NAV.indexOf(label) >= 0) a.remove();
    });
    document.querySelectorAll('button.HPtRB.O3ygq[aria-label*="More"]').forEach(function (b) {
      b.remove();
    });
  }

  // SingleFile 快照里的「界面已焕然一新」等 Dismiss 按钮没有 React 处理器，点了无反应。
  var NAV_UPDATE_SEEN_KEY = "nexusv_console_nav_update_dismissed_v1";
  var UPDATE_DISMISS_KEY = "nexusv_console_update_dismissed_v1";

  function hideEl(node) {
    if (!node) return;
    node.style.display = "none";
    node.setAttribute("hidden", "");
  }

  function wireStaticDismissers() {
    // 硬化：.lkCln:before 铺满按钮但未 pointer-events:none，部分环境下会吃掉点击
    if (!document.getElementById("nexusv-console-dismiss-fix")) {
      var s = document.createElement("style");
      s.id = "nexusv-console-dismiss-fix";
      s.textContent =
        ".lkCln:before{pointer-events:none!important}" +
        'button[data-cnc-dismiss-nav],' +
        'button[aria-label^="Dismiss update:"]{position:relative;z-index:2;pointer-events:auto}';
      document.head.appendChild(s);
    }

    var navBtn = document.querySelector(
      'button[aria-label="Dismiss navigation update"]'
    );
    if (navBtn) {
      navBtn.setAttribute("data-cnc-dismiss-nav", "");
      var navCard =
        navBtn.closest(".a6re5") ||
        navBtn.closest(".rxdQY") ||
        navBtn.closest("._3eq3b");
      try {
        if (localStorage.getItem(NAV_UPDATE_SEEN_KEY) === "1") hideEl(navCard);
      } catch (_e) {}
      if (navCard && !navBtn.__nexusvDismissBound) {
        navBtn.__nexusvDismissBound = true;
        navBtn.addEventListener(
          "click",
          function (e) {
            e.preventDefault();
            e.stopPropagation();
            try {
              localStorage.setItem(NAV_UPDATE_SEEN_KEY, "1");
            } catch (_e2) {}
            hideEl(navCard);
          },
          true
        );
      }
    }

    var dismissed = {};
    try {
      dismissed = JSON.parse(localStorage.getItem(UPDATE_DISMISS_KEY) || "{}") || {};
    } catch (_e3) {
      dismissed = {};
    }
    document.querySelectorAll('button[aria-label^="Dismiss update:"]').forEach(function (btn) {
      var label = btn.getAttribute("aria-label") || "";
      var row = btn.closest("._8lZuy") || btn.parentElement;
      if (dismissed[label]) hideEl(row);
      if (!row || btn.__nexusvDismissBound) return;
      btn.__nexusvDismissBound = true;
      btn.addEventListener(
        "click",
        function (e) {
          e.preventDefault();
          e.stopPropagation();
          dismissed[label] = 1;
          try {
            localStorage.setItem(UPDATE_DISMISS_KEY, JSON.stringify(dismissed));
          } catch (_e4) {}
          hideEl(row);
        },
        true
      );
    });
  }

  function ensureConsoleCss() {
    if (document.querySelector('link[href*="console.css"]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "/chat/api/console.css?v=20261231-i18n";
    document.head.appendChild(l);
  }

  function nf(n) {
    return (Number(n) || 0).toLocaleString(LOCALE);
  }

  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s == null ? "" : String(s);
    return d.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function fmtMoney(v) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return "¥" + n.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {});
    } else {
      var t = el("textarea");
      t.value = text;
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand("copy");
      } catch (e) {}
      t.remove();
    }
  }

  async function getSession() {
    return window.PlatformAuth.getSession(6000);
  }

  async function call(endpoint, payload) {
    var s = await getSession();
    if (!s) throw new Error("not_logged_in");
    var isRead = /^(?:my_|get_|list_|api_key_list|api_usage_|plan_v4_status|model_|team_list|team_get|team_usage|team_members|team_keys)/.test(String(endpoint || ""));
    var gwFetch = typeof window.__cancriGatewayFetch === "function"
      ? window.__cancriGatewayFetch
      : function (_p, o) { return fetch(GW, o); };
    var r = await gwFetch("/functions/v1/chat-gateway", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: window.__SUPABASE_ANON_KEY__,
      },
      body: JSON.stringify(
        Object.assign({ endpoint: endpoint }, payload || {}, {
          __auth_token: s.access_token,
        })
      ),
    }, { idempotent: isRead });
    var d = await r.json().catch(function () {
      return {};
    });
    if (!r.ok) {
      throw Object.assign(new Error(tr(d.message || d.error || r.statusText)), {
        status: r.status,
        body: d,
      });
    }
    return d;
  }

  function findTextNodes(text, root) {
    var out = [];
    var walker = document.createTreeWalker(
      root || document.body,
      NodeFilter.SHOW_TEXT,
      null
    );
    while (walker.nextNode()) {
      var n = walker.currentNode;
      if (n.nodeValue && n.nodeValue.trim() === text && !n.parentElement.closest("[data-no-i18n],code,pre,script,style")) out.push(n);
    }
    return out;
  }


  function setValueNearLabels(labels, value) {
    var applied = false;
    for (var li = 0; li < labels.length; li++) {
      findTextNodes(labels[li]).forEach(function (textNode) {
        var card =
          textNode.parentElement &&
          (textNode.parentElement.closest(".flex.h-full.flex-col") ||
            textNode.parentElement.closest("[class*='flex-col']") ||
            textNode.parentElement.closest(
              "[data-testid='organization-spend-summary-section']"
            ));
        if (!card) return;
        var valEl =
          card.querySelector(".text-lg.font-semibold") ||
          card.querySelector(".text-xl.font-semibold") ||
          card.querySelector(".font-semibold");
        if (!valEl) return;
        var textChild = null;
        for (var i = 0; i < valEl.childNodes.length; i++) {
          if (valEl.childNodes[i].nodeType === 3) {
            textChild = valEl.childNodes[i];
            break;
          }
        }
        if (textChild) textChild.nodeValue = String(value) + " ";
        else valEl.textContent = String(value);
        applied = true;
      });
    }
    return applied;
  }


  function replaceAllText(oldText, newText) {
    findTextNodes(oldText).forEach(function (n) {
      n.nodeValue = newText;
    });
  }

  function patchBuildWithCards() {
    document.querySelectorAll("a.fSPaI").forEach(function (a) {
      var title = a.querySelector("p.text-sm");
      var sub = a.querySelector("p.text-xs");
      if (title) {
        Array.prototype.forEach.call(title.childNodes, function (n) {
          if (n.nodeType !== 3 || !n.nodeValue) return;
          if (n.nodeValue.indexOf("用 Codex 开始构建") >= 0) {
            n.nodeValue = n.nodeValue.split("用 Codex 开始构建").join("用Cancri Code 开始构建");
          }
        });
      }
      if (sub && (sub.textContent || "").trim() === "用 NexusVAI 构建") {
        sub.textContent = "由NexusVAI构建";
      }
    });
  }

  /**
   * 「快速开始」标题右边那个「× 关闭」删掉。
   * 它是快照里的静态 span[role=button]，没有 React 处理器，点了什么都不会发生 ——
   * 留着就是个死控件。整个 .UXT3g 容器一起删（里面只有它）。
   */
  function stripQuickStartClose() {
    if (PAGE !== "overview") return;
    document.querySelectorAll("h2.oALpN").forEach(function (h) {
      var txt = (h.textContent || "").trim();
      if (txt !== "快速开始" && txt.indexOf("Get started") < 0) return;
      var head = h.parentElement;
      if (!head) return;
      head.querySelectorAll(".UXT3g").forEach(function (n) {
        n.remove();
      });
    });
  }

  /**
   * 「用 Cancri Code 开始构建」卡片现已开放：恢复链接与键盘交互。
   * 旧 DOM 快照可能残留禁用属性，运行时同时清除 class、aria-disabled 与 tabindex。
   * 外链在新标签页打开，保留 API 控制台当前页面。
   */
  function linkCancriCodeCard() {
    if (PAGE !== "overview") return;
    document.querySelectorAll("a.fSPaI").forEach(function (a) {
      if (!/Cancri Code|用 Codex 开始构建/.test(a.textContent || "")) return;
      a.href = "https://www.nexusvai.xyz/cancricode/";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.classList.remove("cnc-card-disabled");
      a.removeAttribute("aria-disabled");
      a.removeAttribute("tabindex");
      delete a.dataset.cncDisabled;
    });
  }

  // 2026-08-15：左下角显示**完整邮箱**并支持点击复制。
  //
  // 为什么不把聊天页的设置面板搬过来：活面板是 #claudeSettingsView，由 claude_ui.js
  // 的 openClaudeSettingsModal 驱动，依赖 window.setActiveView / window.CancriApp
  // （主题、记忆、用量）。控制台各页根本不加载 claude_ui.js 与 CancriApp，
  // 整块搬等于把聊天页一半依赖拖进来；且 OAI 控制台的 HIDE_NAV 本就含 "Settings"。
  // 因此这里只做：完整邮箱 + 一键复制 + 跳转到聊天页设置（deep-link，复用既有 UI）。
  var CHAT_SETTINGS_URL = "/chat/#settings";

  function updateUserChip(user) {
    var email = (user && user.email) || "";
    // Target the chip, not every occurrence of Personal / 个人 (also valid user data).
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
    decorateUserChip(email);
    if (user && user.id) watchTrustedBadge(user.id);
  }

  // 账单页也调用 updateUserChip，只订阅一次。后台、校验失败或资格撤销时不保留徽章。
  var trustedWatcher;
  function watchTrustedBadge(owner) {
    if (trustedWatcher || !window.TrustedAccess) return;
    trustedWatcher = window.TrustedAccess.watch(function (state) {
      if (state.phase === "ready" && state.user.id === owner && state.data.active === true && !document.hidden) {
        addTrustedBadge();
        return;
      }
      var badge = document.querySelector("._8xLvG .cnc-trusted");
      if (badge) badge.remove();
      if (state.user && state.user.id !== owner) {
        // 芯片、账单等整页都绑定初始化时的会话，不能把新账号的徽章挂到旧账号上。
        closeChipMenu();
        window.location.reload();
      }
    });
  }

  function addTrustedBadge() {
    var chip = document.querySelector("._8xLvG ._1xLkN");
    if (!chip || chip.querySelector(".cnc-trusted")) return;
    // Codex 图标库 #0113 BadgeCheck（lucide）
    var badge = el("span", "cnc-trusted",
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/></svg>');
    badge.title = "可信用户";
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", "可信用户");
    chip.appendChild(badge);
  }

  /**
   * 给左下角芯片挂「复制邮箱 / 打开设置」。
   * 芯片是页面快照里的静态 DOM（button._1xLkN 在 div._8xLvG 内），没有框架事件，
   * 直接委托到它的祖先容器即可；重复调用用 dataset 标记防止叠加多个 listener。
   */
  function decorateUserChip(email) {
    var box = document.querySelector("._8xLvG");
    if (!box || box.dataset.ccChipBound === "1") return;
    box.dataset.ccChipBound = "1";
    box.style.cursor = "pointer";
    box.title = "账号菜单";
    box.addEventListener("click", function (ev) {
      ev.stopPropagation();
      toggleChipMenu(box, email);
    });
  }

  /**
   * 左下角账号菜单。
   * 为什么是自绘小菜单而不是把聊天页的设置面板搬过来：活面板是 #claudeSettingsView，
   * 由 claude_ui.js 的 openClaudeSettingsModal 驱动，依赖 window.CancriApp
   * （主题 / 记忆 / 用量）。控制台各页都不加载 claude_ui.js 与 CancriApp，
   * 整块搬等于把聊天页一半依赖拖进来。因此这里只做入口，真正的设置仍是聊天页那一套。
   */
  var chipMenuEl = null;
  function toggleChipMenu(anchor, email) {
    if (chipMenuEl) { closeChipMenu(); return; }
    var items = [
      { label: "复制邮箱", sub: email, raw: true, act: function () { copyText(email); flashChipHint(anchor, "已复制邮箱"); } },
      { label: "账号设置", sub: "在聊天页打开", act: function () { window.location.href = CHAT_SETTINGS_URL + "&pane=account"; } },
      { label: "可信用户访问计划", sub: "了解个人权益、申请或查看进度", href: "/api/trusted-access/" },
      // 2026-08-18 晚：邀请奖励从「重置卡」改为「¥1 API 额度」；「重置卡」这一项
      // 整条删除（重置卡系统下线，billing.html#reset 已不存在）。
      // 2026-10-30：邀请改为只记录人数、奖励人工发放，不再自动送额度。
      { label: "邀请好友", sub: "查看邀请链接与人数", act: function () { window.location.href = CHAT_SETTINGS_URL + "&pane=invite"; } },
      // 2026-11-30：导出当前登录账号的账单（Excel）。账号以点击时的会话为准，见 console-export.js。
      { label: "导出账单", sub: "请求、扣费、流水 · Excel", act: function () { startExport(anchor); } },
      window.NexusLang && { label: "语言", sub: window.NexusLang.label(), raw: true, act: function () { window.NexusLang.toggle(); } },
      { label: "退出登录", sub: "", act: function () { doSignOut(); } },
    ];
    if (!email) items.shift();
    var m = el("div");
    m.setAttribute("data-cnc-chip-menu", "1");
    m.style.cssText =
      "position:fixed;z-index:99998;min-width:236px;max-height:calc(100vh - 16px);overflow-y:auto;padding:6px;border-radius:12px;" +
      "background:var(--color-surface,#fff);color:var(--color-text,#0d0d0d);" +
      "border:1px solid var(--color-border,#e5e5e2);box-shadow:0 12px 32px rgba(0,0,0,.18)";
    items.forEach(function (it) {
      if (!it) return;
      var row = el(it.href ? "a" : "div");
      if (it.href) row.href = it.href;
      row.style.cssText =
        "padding:8px 10px;border-radius:8px;cursor:pointer;display:flex;flex-direction:column;gap:2px;color:inherit;text-decoration:none";
      var t = el("div"); t.textContent = tr(it.label); t.style.cssText = "font-size:13px;font-weight:600";
      row.appendChild(t);
      if (it.sub) {
        var s = el("div");
        if (it.raw) s.setAttribute("data-no-i18n", "");
        s.textContent = it.raw ? it.sub : tr(it.sub);
        s.style.cssText =
          "font-size:11.5px;color:var(--color-text-secondary,#6b6b6b);overflow:hidden;" +
          "text-overflow:ellipsis;white-space:nowrap;max-width:210px";
        row.appendChild(s);
      }
      row.addEventListener("mouseenter", function () {
        row.style.background = "var(--color-background-primary-soft,rgba(128,128,128,.10))";
      });
      row.addEventListener("mouseleave", function () { row.style.background = "transparent"; });
      if (it.act) row.addEventListener("click", function (ev) { ev.stopPropagation(); closeChipMenu(); it.act(); });
      m.appendChild(row);
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    // 菜单向上弹（芯片在视口底部，向下会被裁）
    m.style.left = Math.round(r.left) + "px";
    m.style.top = Math.max(8, Math.round(r.top - m.offsetHeight - 8)) + "px";
    chipMenuEl = m;
    setTimeout(function () { document.addEventListener("click", closeChipMenu, { once: true }); }, 0);
  }

  function closeChipMenu() {
    if (!chipMenuEl) return;
    chipMenuEl.remove();
    chipMenuEl = null;
  }

  // ⚠️ PlatformAuth 只导出 resolveLoginUrl / redirectToLogin / hide / showAuthError /
  // getSupabase / getSession / isValidSession / requireSession（platform-auth.js:101-110），
  // **没有 signOut**。所以走 supabase client 自己的 signOut，别去调不存在的方法。
  function doSignOut() {
    var done = function () { window.location.href = "/chat/"; };
    try {
      var sb = window.PlatformAuth && window.PlatformAuth.getSupabase && window.PlatformAuth.getSupabase();
      if (sb && sb.auth && typeof sb.auth.signOut === "function") {
        sb.auth.signOut().then(done, done);
        return;
      }
    } catch (e) { /* 落到兜底：至少把人送回首页 */ }
    done();
  }

  // ── 导出账单 ──
  var EXPORT_SRC = "/chat/api/console-export.js?v=20261231-i18n";
  var exportLoad = null;
  function loadExporter() {
    if (window.CancriConsoleExport) return Promise.resolve();
    if (exportLoad) return exportLoad;
    exportLoad = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = EXPORT_SRC;
      s.onload = function () { resolve(); };
      s.onerror = function () { exportLoad = null; reject(new Error("导出组件加载失败，请刷新重试。")); };
      document.head.appendChild(s);
    });
    return exportLoad;
  }

  var exportToast = null;
  function showExportToast(text, kind) {
    if (!exportToast) {
      exportToast = el("div", "cnc-export-toast");
      exportToast.setAttribute("role", "status");
      exportToast.setAttribute("aria-live", "polite");
      document.body.appendChild(exportToast);
    }
    exportToast.textContent = text;
    exportToast.dataset.kind = kind || "busy";
    clearTimeout(exportToast.__t);
    if (kind === "ok" || kind === "err") {
      exportToast.__t = setTimeout(function () { if (exportToast) { exportToast.remove(); exportToast = null; } }, kind === "err" ? 6000 : 3000);
    }
  }

  var exporting = false;
  function startExport() {
    if (exporting) return;
    exporting = true;
    showExportToast("正在准备导出…");
    loadExporter()
      .then(function () { return window.CancriConsoleExport.run(function (msg) { showExportToast(msg); }); })
      .then(function (r) {
        showExportToast(LANG === "en" ? "Exported · Requests: " + nf(r.usage) + " · Transactions: " + nf(r.ledger)
          : "已导出 " + nf(r.usage) + " 条请求、" + nf(r.ledger) + " 条流水", "ok");
      })
      .catch(function (e) {
        if (e && e.code === "not_logged_in" && window.PlatformAuth) { window.PlatformAuth.redirectToLogin(); return; }
        showExportToast((e && e.message) || "导出失败，请稍后重试。", "err");
      })
      .then(function () { exporting = false; });
  }

  function flashChipHint(anchor, text) {
    var tip = el("div");
    tip.textContent = text;
    tip.style.cssText =
      "position:fixed;z-index:99999;padding:6px 10px;border-radius:8px;font-size:12px;" +
      "background:var(--color-background-primary-solid,#0d0d0d);color:var(--color-text-primary-solid,#fff);" +
      "pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,.18)";
    document.body.appendChild(tip);
    var r = anchor.getBoundingClientRect();
    tip.style.left = Math.round(r.left + 8) + "px";
    tip.style.top = Math.round(r.top - 34) + "px";
    setTimeout(function () { tip.remove(); }, 1400);
  }

  function findCreditCard() {
    var labels = LABELS.credit;
    for (var li = 0; li < labels.length; li++) {
      var nodes = findTextNodes(labels[li]);
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i].parentElement;
        while (el && el !== document.body) {
          if (
            el.classList &&
            (el.classList.contains("p-4") ||
              el.className.indexOf("bg-yellow") >= 0)
          ) {
            return el;
          }
          el = el.parentElement;
        }
      }
    }
    return null;
  }

  function applyWallet(wallet) {
    if (!wallet) return;
    var bal = Number(
      wallet.balance_cny != null ? wallet.balance_cny : wallet.balance
    );
    if (!isFinite(bal)) return;
    var money = fmtMoney(bal);
    setValueNearLabels(LABELS.credit, money);
    setValueNearLabels(LABELS.balance, money);

    var card = findCreditCard();
    if (!card) return;
    var low = bal < WALLET_LOW_THRESHOLD;
    if (low) {
      card.classList.add("bg-yellow-25", "dark:bg-yellow-900");
    } else {
      card.classList.remove("bg-yellow-25", "dark:bg-yellow-900");
    }
    // 余额充足时连告警三角一起收掉；它和金额同在 .font-semibold 行内，充值按钮的图标不在这里
    var valueRow = card.querySelector(".text-lg.font-semibold, .text-xl.font-semibold");
    if (valueRow) {
      valueRow.querySelectorAll("svg").forEach(function (svg) {
        svg.style.display = low ? "" : "none";
      });
    }
  }


  var CS_CHEV_SVG =
    '<svg class="cs-select__chev" width="12" height="12" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">' +
    '<path d="M.25 10.36a1 1 0 0 1 1.41-.1L5 13.17l3.34-2.91a1 1 0 1 1 1.32 1.5l-4 3.49a1 1 0 0 1-1.32 0l-4-3.49a1 1 0 0 1-.09-1.4Z"/></svg>';
  var CS_TICK_SVG =
    '<svg class="cs-select__tick" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<path fill-rule="evenodd" d="M18.06 5.67a1 1 0 0 1 .27 1.39l-7.5 11a1 1 0 0 1-1.54.15l-4.5-4.5a1 1 0 1 1 1.42-1.42l3.64 3.65 6.82-10a1 1 0 0 1 1.39-.27Z" clip-rule="evenodd"/></svg>';

  /**
   * 给 showModal 生成的自绘下拉接线。菜单挂在 <body> 上而不是留在 .cs-modal 里，
   * 因为后者是 overflow-y:auto，菜单一超出卡片就被裁掉。
   * 值写回同一个 #cs-modal-select（hidden input），调用方不受影响。
   */
  function wireCsSelect(card, pending) {
    var root = card.querySelector(".cs-select");
    if (!root || root.dataset.cncWired === "1") return;
    root.dataset.cncWired = "1";
    var hidden = root.querySelector("#cs-modal-select");
    var btn = root.querySelector(".cs-select__btn");
    var menu = root.querySelector(".cs-select__menu");
    var valueEl = root.querySelector(".cs-select__value");
    var opts = Array.prototype.slice.call(menu.querySelectorAll(".cs-select__opt"));
    if (!opts.length) return;
    // 菜单移出卡片后仍要能被 closeCsModal 一起清掉
    document.body.appendChild(menu);
    var active = Math.max(0, opts.findIndex(function (o) { return o.dataset.selected === "1"; }));

    function place() {
      var r = btn.getBoundingClientRect();
      menu.style.width = Math.round(r.width) + "px";
      menu.style.left = Math.round(r.left) + "px";
      var below = window.innerHeight - r.bottom - 8;
      var h = menu.offsetHeight;
      // 下方放不下就向上翻（弹窗在视口居中，长下拉常常撞底）
      if (below < h && r.top > h + 8) menu.style.top = Math.round(r.top - h - 6) + "px";
      else menu.style.top = Math.round(r.bottom + 6) + "px";
    }
    function markActive(i) {
      active = (i + opts.length) % opts.length;
      opts.forEach(function (o, k) {
        if (k === active) o.dataset.active = "1";
        else o.removeAttribute("data-active");
      });
      opts[active].scrollIntoView({ block: "nearest" });
    }
    function open() {
      if (root.dataset.open === "1") return;
      root.dataset.open = "1";
      btn.setAttribute("aria-expanded", "true");
      menu.hidden = false;
      place();
      markActive(active);
      window.addEventListener("resize", place);
      window.addEventListener("scroll", place, true);
      setTimeout(function () { document.addEventListener("click", onDocClick, true); }, 0);
    }
    function close() {
      if (root.dataset.open !== "1") return;
      root.dataset.open = "0";
      btn.setAttribute("aria-expanded", "false");
      menu.hidden = true;
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("click", onDocClick, true);
    }
    function onDocClick(e) {
      if (menu.contains(e.target) || root.contains(e.target)) return;
      close();
    }
    function pick(opt) {
      hidden.value = opt.dataset.value || "";
      valueEl.textContent = (opt.querySelector("span") || opt).textContent;
      opts.forEach(function (o) {
        if (o === opt) { o.dataset.selected = "1"; o.setAttribute("aria-selected", "true"); }
        else { o.removeAttribute("data-selected"); o.setAttribute("aria-selected", "false"); }
      });
      close();
      btn.focus();
    }
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (root.dataset.open === "1") close();
      else open();
    });
    function bind(o, i) {
      o.addEventListener("mouseenter", function () { markActive(i); });
      o.addEventListener("click", function (e) { e.stopPropagation(); pick(o); });
    }
    opts.forEach(bind);
    if (pending) pending.then(function (groups) {
      if (!card.isConnected) return;
      groups.forEach(function (g) {
        var option = opts[0].cloneNode(true);
        option.dataset.value = g.value;
        option.removeAttribute("data-selected"); option.removeAttribute("data-active");
        option.setAttribute("aria-selected", "false");
        option.querySelector("span").textContent = (LANG === "en" ? "Only: " : "仅限：") + g.label;
        bind(option, opts.length); opts.push(option); menu.appendChild(option);
      });
      if (root.dataset.open === "1") place();
    });
    btn.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (root.dataset.open !== "1") { open(); return; }
        if (e.key === "ArrowDown") markActive(active + 1);
        else if (e.key === "ArrowUp") markActive(active - 1);
        else pick(opts[active]);
      } else if (e.key === "Escape" && root.dataset.open === "1") {
        // 只关下拉，别顺手把整个弹窗关掉
        e.stopPropagation();
        close();
      }
    });
  }

  function closeCsModal() {
    document.querySelectorAll(".cs-select__menu").forEach(function (m) {
      m.remove();
    });
    document.querySelectorAll(".cs-modal__backdrop").forEach(function (b) {
      b.remove();
    });
    document.removeEventListener("keydown", csModalEsc);
  }

  function csModalEsc(e) {
    if (e.key === "Escape") closeCsModal();
  }

  function showModal(opts) {
    opts = opts || {};
    closeCsModal();
    var backdrop = el("div", "cs-modal__backdrop");
    var card = el(
      "div",
      "cs-modal" + (opts.kind ? " cs-modal--" + opts.kind : "")
    );
    var head =
      '<div class="cs-modal__head"><div class="cs-modal__title">' +
      esc(opts.title || "") +
      "</div></div>";
    var bodyHtml = opts.body
      ? '<div class="cs-modal__body">' + opts.body + "</div>"
      : "";
    var inputHtml = "";
    if (opts.input) {
      inputHtml =
        '<label class="cs-modal__field"><span>' +
        esc(opts.input.label || "") +
        '</span><input id="cs-modal-input" type="text" placeholder="' +
        esc(opts.input.placeholder || "") +
        '" value="' +
        esc(opts.input.value || "") +
        '" /></label>';
    }
    // 2026-08-20：可选下拉（建 Key 的「指定分组」用）。onConfirm 只收 input 的值，
    // 下拉值由回调自己从 card.querySelector('#cs-modal-select') 读，避免改所有调用点的签名。
    //
    // 2026-09-07：可见部分改成自绘（原生 <select> 的选项列表由操作系统画，深色态下
    // 是一块浅色方框、圆角字体都对不上站内）。#cs-modal-select 退化成 hidden input
    // 只承载值 —— 调用方照旧读 `.value`，签名不变。
    if (opts.select) {
      var selValue = String(opts.select.value == null ? "" : opts.select.value);
      var selOpts = opts.select.options || [];
      var current = null;
      for (var si = 0; si < selOpts.length; si++) {
        if (String(selOpts[si].value == null ? "" : selOpts[si].value) === selValue) {
          current = selOpts[si];
          break;
        }
      }
      var optsHtml = selOpts
        .map(function (o) {
          var v = o.value == null ? "" : String(o.value);
          return (
            '<div class="cs-select__opt" role="option" data-value="' + esc(v) + '"' +
            (v === selValue ? ' data-selected="1" aria-selected="true"' : ' aria-selected="false"') +
            "><span>" + esc(o.label) + "</span>" + CS_TICK_SVG + "</div>"
          );
        })
        .join("");
      inputHtml +=
        '<div class="cs-modal__field"><span id="cs-modal-select-label">' +
        esc(opts.select.label || "") +
        '</span><div class="cs-select" data-open="0">' +
        '<input type="hidden" id="cs-modal-select" value="' + esc(selValue) + '" />' +
        '<button type="button" class="cs-select__btn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="cs-modal-select-label">' +
        '<span class="cs-select__value">' +
        esc((current && current.label) || (selOpts[0] && selOpts[0].label) || "") +
        "</span>" + CS_CHEV_SVG + "</button>" +
        '<div class="cs-select__menu" role="listbox" hidden>' + optsHtml + "</div>" +
        "</div></div>" +
        (opts.select.hint
          ? '<p class="cs-modal__hint">' + esc(opts.select.hint) + "</p>"
          : "");
    }
    var foot =
      '<div class="cs-modal__foot">' +
      '<button type="button" class="csbtn csbtn--ghost" id="cs-modal-cancel">' +
      esc(opts.cancelText || t("cancel")) +
      "</button>" +
      '<button type="button" class="csbtn ' +
      (opts.confirmKind === "danger" ? "csbtn--danger" : "csbtn--primary") +
      '" id="cs-modal-ok">' +
      esc(opts.confirmText || t("confirm")) +
      "</button></div>";
    card.innerHTML = head + bodyHtml + inputHtml + foot;
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    if (opts.select) wireCsSelect(card, opts.select.pending);
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) closeCsModal();
    });
    card.querySelector("#cs-modal-cancel").addEventListener("click", closeCsModal);
    var okBtn = card.querySelector("#cs-modal-ok");
    var inp = card.querySelector("#cs-modal-input");
    function submit() {
      if (opts.onConfirm) opts.onConfirm(inp ? inp.value : null, card, okBtn);
    }
    okBtn.addEventListener("click", submit);
    if (inp) {
      inp.focus();
      inp.select();
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          submit();
        }
      });
    }
    document.addEventListener("keydown", csModalEsc);
    return card;
  }

  function showNewKeyModal(key) {
    showModal({
      title: t("keyCreatedTitle"),
      kind: "success",
      body:
        '<p class="cs-modal__hint">' + esc(t("keyCreatedHint")) + "</p>" +
        '<div class="cs-modal__keybox"><code id="cs-new-key-code">' +
        esc(key) +
        "</code></div>",
      confirmText: t("copy"),
      cancelText: t("close"),
      onConfirm: function () {
        copyText(key);
        closeCsModal();
      },
    });
    setTimeout(function () {
      var codeEl = document.getElementById("cs-new-key-code");
      if (codeEl) {
        codeEl.addEventListener("click", function () {
          copyText(key);
        });
      }
    }, 0);
  }

  // 2026-08-20：建 Key 的「指定分组」下拉选项。
  // `model_public_catalog` 是公开端点（无需鉴权），复用 call() 只是图它已经拼好了网关地址；
  // 多带的 __auth_token 那边会忽略。失败一律静默返回空数组 —— 分组只是可选项，
  // 拉不到不能把「建 Key」这个主流程也堵死。
  function loadGroupOptions() {
    return call("model_public_catalog", {})
      .then(function (d) {
        return selectableGroups((d && d.models) || []).map(function (g) {
          // g.count 是**组内线路条数**，不是分组数量。写「个分组」会让用户以为
          // 选一项等于选 N 个分组（2026-08-21 审计 findings 3）。
          return { value: g.id, label: tr(g.label) + (LANG === "en" ? " (" + nf(g.count) + " routes)" : "（" + nf(g.count) + " 条线路）") };
        });
      })
      .catch(function () { return []; });
  }

  /* 分组原语：本文件只需要「可选的分组列表」。
     分组本身来自 DB model_catalog 四列，经 catalog 下发成 m.group={id,label,variant,rank}，
     本文件零硬编码 —— 运维加模型/调分组只跑 SQL。
     ⚠⚠ 同语义在开放平台有 3 份逐字副本（按要求不新增共享文件）：
         1) api/oai-models.js  2) api/model_detail.html  3) 本文件
     改分桶键 / 排序 / 标题回退规则时三处必须一起改。
     只给**成员 ≥ 2** 的组：单成员组选它等于选一个模型，没有「分组」的意义，
     只会把下拉撑长。 */
  function selectableGroups(models) {
    var list = Array.isArray(models) ? models : [];
    function gid(m) {
      var g = m && m.group;
      if (!g || typeof g !== "object") return "";
      return g.id == null ? "" : String(g.id).trim();
    }
    function mid(m) { return String((m && (m.id || m.canonicalId)) || ""); }
    function rank(m) {
      var g = m && m.group;
      var n = g ? Number(g.rank) : NaN;
      return isFinite(n) ? n : 0;
    }
    var byId = {};
    var order = [];
    function isRetiredClaude55(id) {
      if (id === "claude-opus-5-5-quick" || id === "claude-sonnet-5-5-quick") return false;
      return /^claude-(?:opus|sonnet|haiku)-(?:5\.5(?:-thinking)?|5-5-.+)$/i.test(id);
    }
    list.forEach(function (m) {
      if (isRetiredClaude55(mid(m)) || isRetiredClaude55(m && m.canonicalId)) return;
      var key = gid(m);
      if (!key) return;
      if (!byId[key]) { byId[key] = []; order.push(key); }
      byId[key].push(m);
    });
    return order
      .map(function (key) {
        var members = byId[key];
        members.sort(function (a, b) {
          var d = rank(a) - rank(b);
          if (d !== 0) return d;
          return mid(a) < mid(b) ? -1 : mid(a) > mid(b) ? 1 : 0;
        });
        // 卡名/组名：DB 显式 group_label 优先，否则用代表成员的展示名。
        var explicit = "";
        for (var i = 0; i < members.length; i++) {
          var g = members[i].group;
          var lbl = g && g.label != null ? String(g.label).trim() : "";
          if (lbl) { explicit = lbl; break; }
        }
        var lead = members[0];
        return {
          id: key,
          label: explicit || String((lead && (lead.displayName || lead.id)) || key),
          count: members.length,
        };
      })
      .filter(function (g) { return g.count >= 2; })
      .sort(function (a, b) { return a.label < b.label ? -1 : a.label > b.label ? 1 : 0; });
  }

  // 建 Key 弹窗（含 2026-08-20 新增的「指定分组」下拉）。
  // 分组选项异步拉，先用「全部模型」占位 —— 用户在 catalog 回来之前点开弹窗，
  // 也至少能建一把不限分组的 Key，而不是看到空下拉。
  function wireCreateKeyModal() {
    var groups = loadGroupOptions();
    wireCreateKeyButton(function () {
      showModal({
        title: t("createKeyTitle"),
        input: {
          label: t("keyNameLabel"),
          placeholder: "default",
          value: "default",
        },
        select: {
          label: t("keyGroupLabel"),
          options: [{ value: "", label: t("keyGroupAny") }],
          pending: groups,
          value: "",
        },
        confirmText: t("create"),
        onConfirm: function (name, cardEl, okBtn) {
          okBtn.disabled = true;
          okBtn.textContent = t("creating");
          var sel = cardEl.querySelector("#cs-modal-select");
          var group = sel && sel.value ? sel.value : null;
          call("api_generate_key", { name: name || "default", allowed_group: group })
            .then(function (d) {
              closeCsModal();
              if (d && d.key) showNewKeyModal(d.key);
              return PAGE === "keys" ? fetchKeys() : null;
            })
            .then(renderKeysList)
            .catch(function (e) {
              okBtn.disabled = false;
              okBtn.textContent = t("create");
              var errEl = cardEl.querySelector(".cs-modal__err");
              if (!errEl) {
                errEl = el("div", "cs-modal__err");
                cardEl.querySelector(".cs-modal__foot").before(errEl);
              }
              errEl.textContent =
                t("createFailed") + (e && e.message ? e.message : e);
            });
        },
      });
    });
  }

  function wireCreateKeyButton(onCreate) {
    var needles = ["Create new secret key", "创建新密钥", "Create an API key", "创建 API 密钥", "Create API key"];
    document.querySelectorAll("button").forEach(function (btn) {
      var txt = (btn.textContent || "").replace(/\s+/g, " ").trim();
      var hit = false;
      for (var i = 0; i < needles.length; i++) {
        if (txt.indexOf(needles[i]) >= 0) {
          hit = true;
          break;
        }
      }
      if (!hit) return;
      if (btn.dataset.cncKeyWired === "1") return;
      btn.dataset.cncKeyWired = "1";
      findTextNodes("Create new secret key", btn).forEach(function (node) {
        node.nodeValue = " " + t("createKeyTitle");
      });
      btn.addEventListener(
        "click",
        function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          onCreate();
        },
        true
      );
    });
  }

  // ─── 密钥页：列表 + 搜索 + 筛选（2026-09-07） ─────────────────────
  //
  // 全部筛选维度都用 api_my_keys 已经下发的列，**零后端改动**：
  //   分组限制 → allowed_group（NULL = 不限制，见 模型运维总纲 §2.2.6）
  //   创建时间 → created_at
  //   调用次数 → used_request_count（网关每次调用累加的计数器）
  // 排序/过滤全在浏览器里做：该端点上限 50 把 Key，没有分页可言。
  //
  // ⚠️ 「有效」那个芯片不是筛选项：handleApiMyKeys 只 select is_active=true，
  // 失效的 Key 前端根本拿不到，所以它的清除 × 是死控件，已在 wireKeyFilters 里藏掉。
  var keysAll = [];
  var keyFilter = {
    q: "",
    group: "any", // any | limited | unlimited
    age: "off", // off | before | after
    ageDays: 30,
    calls: "off", // off | most | least
    callsN: 3,
  };

  function lastCall(value) {
    if (value == null) return t("keyNever");
    var min = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000));
    if (!isFinite(min)) return "—";
    return min < 1 ? t("keyNow") : min < 60 ? min + "m" : min < 1440 ? Math.floor(min / 60) + "h" : Math.floor(min / 1440) + "d";
  }

  function fetchKeys() { return call("api_my_keys", { include_spend: true }); }

  function keyMoney(micro) {
    if (micro == null) return "—";
    var n = Number(micro);
    return "¥" + (n / 1e6).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: n > 0 && n < 10000 ? 6 : 2 });
  }

  function inFlightText(k) {
    return k.in_flight == null ? "—" : nf(k.in_flight);
  }

  // 当前并发每 15 秒刷新，只改数字不重绘列表。不带 include_spend：消费统计每用户每分钟限 6 次。
  var KEY_LIVE_MS = 15000;
  var keyLiveTimer = 0;
  function refreshKeyInFlight() {
    clearTimeout(keyLiveTimer);
    if (document.hidden) return;
    call("api_my_keys", {})
      .then(function (d) {
        var byId = {};
        ((d && d.keys) || []).forEach(function (k) { byId[k.id] = k.in_flight; });
        keysAll.forEach(function (k) { k.in_flight = byId[k.id]; });
      })
      .catch(function () {
        // 拿不到就显示 —，不留着过期的并发数
        keysAll.forEach(function (k) { k.in_flight = null; });
      })
      .then(function () {
        keysAll.forEach(function (k) {
          var cell = document.querySelector('[data-key-inflight="' + k.id + '"]');
          if (!cell) return;
          cell.textContent = inFlightText(k);
          cell.setAttribute("data-active", k.in_flight > 0 ? "1" : "0");
        });
        clearTimeout(keyLiveTimer);
        keyLiveTimer = setTimeout(refreshKeyInFlight, KEY_LIVE_MS);
      });
  }

  function startKeyLive() {
    keyLiveTimer = setTimeout(refreshKeyInFlight, KEY_LIVE_MS);
    document.addEventListener("visibilitychange", function () {
      clearTimeout(keyLiveTimer);
      if (!document.hidden) keyLiveTimer = setTimeout(refreshKeyInFlight, 1000);
    });
  }

  function keyCallCount(k) {
    return Number(k && k.used_request_count) || 0;
  }

  function filteredKeys() {
    var q = String(keyFilter.q || "").trim().toLowerCase();
    var edge = Date.now() - Math.max(0, keyFilter.ageDays) * 86400000;
    var list = keysAll.filter(function (k) {
      if (q) {
        var hay = [
          k.name || k.label || "",
          k.key_prefix || k.prefix || "",
          k.allowed_group || "",
        ]
          .join(" ")
          .toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      if (keyFilter.group === "limited" && !k.allowed_group) return false;
      if (keyFilter.group === "unlimited" && k.allowed_group) return false;
      if (keyFilter.age !== "off") {
        var ts = k.created_at ? new Date(k.created_at).getTime() : NaN;
        if (!isFinite(ts)) return false;
        if (keyFilter.age === "before" && ts > edge) return false;
        if (keyFilter.age === "after" && ts < edge) return false;
      }
      return true;
    });
    if (keyFilter.calls !== "off") {
      var desc = keyFilter.calls === "most";
      list = list.slice().sort(function (a, b) {
        var d = keyCallCount(b) - keyCallCount(a);
        if (!desc) d = -d;
        if (d !== 0) return d;
        // 次数打平就按新到旧，避免每次重绘顺序乱跳
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });
      list = list.slice(0, Math.max(1, Math.floor(keyFilter.callsN) || 1));
    }
    return list;
  }

  function renderKeysList(data) {
    if (data) keysAll = (data && data.keys) || [];
    paintKeysList();
  }

  function paintKeysList() {
    var mount = document.querySelector(".api-key-page-content");
    if (!mount) return;
    var keys = filteredKeys();
    var countEl = mount.querySelector(".api-keys-filter-result-count");
    if (countEl) {
      countEl.textContent =
        keys.length !== keysAll.length
          ? t("resultsOf")
              .replace("{n}", nf(keys.length))
              .replace("{total}", nf(keysAll.length))
          : t(LANG === "en" && keys.length === 1 ? "resultOne" : "results").replace("{n}", nf(keys.length));
    }

    var emptyBlock = mount.querySelector("._4d2eR");
    var list = document.getElementById("cnc-keys-list");
    if (!list) {
      list = document.createElement("div");
      list.id = "cnc-keys-list";
      list.className = "cnc-inline-panel";
      if (emptyBlock) mount.insertBefore(list, emptyBlock);
      else mount.appendChild(list);
    }

    // 一把 Key 都没有 → 用快照自带的空态（带「创建新密钥」按钮）。
    // 有 Key 但被筛没了 → 那张空态会误导成「你还没有密钥」，改用自己的提示。
    if (!keysAll.length) {
      list.innerHTML = "";
      list.hidden = true;
      if (emptyBlock) emptyBlock.hidden = false;
      renderKeyFilterChips();
      return;
    }
    if (emptyBlock) emptyBlock.hidden = true;
    list.hidden = false;
    if (!keys.length) {
      list.innerHTML = '<div class="cnc-keys-empty">' + esc(t("noMatch")) + "</div>";
      renderKeyFilterChips();
      return;
    }

    list.innerHTML = keys
      .map(function (k) {
        var prefix = k.key_prefix || k.prefix || "cancri_sk_…";
        var name = k.name || k.label || "default";
        var created = k.created_at
          ? new Date(k.created_at).toLocaleDateString(LOCALE)
          : "—";
        var id = k.id || k.key_id || "";
        var meta = [];
        // 2026-08-20：建 Key 时选过分组的，列表里要看得见 —— 否则用户过几天忘了
        // 这把 Key 有限制，只会看到莫名其妙的 403。
        if (k.allowed_group) {
          meta.push(esc(t("keyGroupTag")) + esc(String(k.allowed_group)));
        }
        // 有「按调用次数筛前 N 把」这个筛选，就必须把次数摆出来，否则用户无从判断
        meta.push(t(LANG === "en" && keyCallCount(k) === 1 ? "callOne" : "callsN").replace("{n}", nf(keyCallCount(k))));
        return (
          '<div class="api-key-row">' +
          '<div class="cnc-key-main" data-no-i18n>' +
          '<div class="cnc-key-name">' + esc(name) + "</div>" +
          '<div class="cnc-key-prefix">' + esc(prefix) + "</div>" +
          '<div class="cnc-key-meta"><span>' + meta.join("</span><span>") + "</span></div>" +
          "</div>" +
          '<div class="cnc-key-stat"><span>' + esc(t("keyInFlight")) + '</span><strong class="cnc-key-inflight" data-key-inflight="' + esc(id) + '" data-active="' + (k.in_flight > 0 ? "1" : "0") + '">' + esc(inFlightText(k)) + '</strong></div>' +
          '<div class="cnc-key-stat"><span>' + esc(t("keyToday")) + '</span><strong>' + esc(keyMoney(k.today_spent_micro)) + '</strong></div>' +
          '<div class="cnc-key-stat"><span>' + esc(t("keySpent")) + '</span><strong>' + esc(keyMoney(k.spent_micro)) + '</strong></div>' +
          '<div class="cnc-key-stat"><span>' + esc(t("keyLast")) + '</span><strong title="' + esc(k.last_used_at ? new Date(k.last_used_at).toLocaleString(LOCALE) : '') + '">' + esc(lastCall(k.last_used_at)) + '</strong></div>' +
          '<div class="cnc-key-side">' +
          '<span class="cnc-key-date" title="创建日期">' + esc(created) + "</span>" +
          '<button type="button" class="cnc-key-revoke" data-del-key="' +
          esc(id) + '">' + esc(t("revoke")) + "</button>" +
          "</div></div>"
        );
      })
      .join("");

    list.querySelectorAll("[data-del-key]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del-key");
        if (!id) return;
        showModal({
          title: t("revokeTitle"),
          kind: "danger",
          body:
            '<p class="cs-modal__hint">' + esc(t("revokeHint")) + "</p>",
          confirmText: t("revoke"),
          confirmKind: "danger",
          onConfirm: function (val, cardEl, okBtn) {
            okBtn.disabled = true;
            okBtn.textContent = t("revoking");
            call("api_delete_key", { key_id: id, id: id })
              .then(function () {
                closeCsModal();
                return fetchKeys();
              })
              .then(renderKeysList)
              .catch(function (e) {
                okBtn.disabled = false;
                okBtn.textContent = t("revoke");
                var errEl = cardEl.querySelector(".cs-modal__err");
                if (!errEl) {
                  errEl = el("div", "cs-modal__err");
                  cardEl.querySelector(".cs-modal__foot").before(errEl);
                }
                errEl.textContent =
                  t("revokeFailed") + (e && e.message ? e.message : e);
              });
          },
        });
      });
    });
    renderKeyFilterChips();
  }

  var KEY_FILTER_DEFAULTS = { group: "any", age: "off", calls: "off", ageDays: 30, callsN: 3 };

  /** 已生效的筛选条件，挨着快照自带的「有效」芯片显示，每个都能单独 ×。 */
  function renderKeyFilterChips() {
    var host = document.querySelector(".api-keys-filter-chips");
    if (!host) return;
    var box = document.getElementById("cnc-key-chips");
    if (!box) {
      box = el("div", "cnc-chip-row");
      box.id = "cnc-key-chips";
      host.appendChild(box);
    }
    var chips = [];
    if (keyFilter.group !== "any") {
      chips.push({
        k: "group",
        label: keyFilter.group === "limited" ? t("fGroupLimited") : t("fGroupUnlimited"),
      });
    }
    if (keyFilter.age !== "off") {
      chips.push({
        k: "age",
        label: (keyFilter.age === "before" ? t("fAgeBefore") : t("fAgeAfter")).replace(
          "{n}",
          keyFilter.ageDays
        ),
      });
    }
    if (keyFilter.calls !== "off") {
      chips.push({
        k: "calls",
        label: (keyFilter.calls === "most" ? t("fCallsMost") : t("fCallsLeast")).replace(
          "{n}",
          keyFilter.callsN
        ),
      });
    }
    renderFilterChips(box, chips, function (k) {
      keyFilter[k] = KEY_FILTER_DEFAULTS[k];
      paintKeysList();
    });
  }

  function wireKeyFilters() {
    if (PAGE !== "keys") return;
    var bar = document.querySelector(".api-keys-filter-bar");
    if (!bar || bar.dataset.cncFilterWired === "1") return;
    bar.dataset.cncFilterWired = "1";

    // 搜索框。placeholder 是属性不是文本节点，applyPageLocale 的 replaceAllText
    // 摸不到它 —— 这就是页面上一直挂着英文 "Search..." 的原因。
    var wrap = bar.querySelector(".api-keys-global-search");
    var input = wrap && wrap.querySelector("input");
    if (input) {
      input.placeholder = t("searchPlaceholder");
      input.setAttribute("aria-label", t("searchAria"));
      input.addEventListener("input", function () {
        keyFilter.q = input.value || "";
        paintKeysList();
      });
      input.addEventListener("focus", function () {
        if (wrap) wrap.setAttribute("data-focused", "true");
      });
      input.addEventListener("blur", function () {
        if (wrap) wrap.setAttribute("data-focused", "false");
      });
    }

    // 「有效」芯片上那颗清除 × 是死的（后端只返回有效密钥），藏掉
    bar.querySelectorAll(".api-keys-filter-chip button").forEach(function (b) {
      if ((b.getAttribute("aria-label") || "").indexOf("Clear") >= 0) b.style.display = "none";
    });

    var addBtn = bar.querySelector(".api-keys-add-filter-button");
    if (addBtn) {
      addBtn.addEventListener(
        "click",
        function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (filterPopEl) {
            closeFilterPop();
            return;
          }
          openFilterPop(
            addBtn,
            keyFilter,
            [
              {
                label: t("fGroupTitle"),
                field: "group",
                rows: [
                  { v: "any", label: t("fGroupAny") },
                  { v: "limited", label: t("fGroupLimited") },
                  { v: "unlimited", label: t("fGroupUnlimited") },
                ],
              },
              {
                label: t("fAgeTitle"),
                field: "age",
                rows: [
                  { v: "off", label: t("fAny") },
                  { v: "before", label: t("fAgeBeforeOpt") },
                  { v: "after", label: t("fAgeAfterOpt") },
                ],
                num: { key: "ageDays", suffix: t("fDaysUnit"), max: 3650 },
              },
              {
                label: t("fCallsTitle"),
                field: "calls",
                rows: [
                  { v: "off", label: t("fAny") },
                  { v: "most", label: t("fCallsMostOpt") },
                  { v: "least", label: t("fCallsLeastOpt") },
                ],
                num: { key: "callsN", suffix: t("fKeysUnit"), max: 50 },
              },
            ],
            KEY_FILTER_DEFAULTS,
            paintKeysList
          );
        },
        true
      );
    }
  }

  // ── 通用筛选卡（密钥页 + 日志页共用一份实现）─────────────────────────
  // 只允许存在这一份。2026-09-08 加日志页筛选时，另一个选择是把密钥页那份
  // 复制一遍改字段名 —— 那样每次调圆角/间距/键盘行为都要改两处，正是 §2.2.9
  // 记的那种"同语义多副本"漂移。段落用 spec 描述，状态对象由调用方持有。
  var filterPopEl = null;

  function closeFilterPop() {
    if (!filterPopEl) return;
    filterPopEl.remove();
    filterPopEl = null;
    document.removeEventListener("click", onFilterDocClick, true);
    document.removeEventListener("keydown", onFilterEsc);
  }

  function onFilterDocClick(e) {
    if (filterPopEl && !filterPopEl.contains(e.target)) closeFilterPop();
  }

  function onFilterEsc(e) {
    if (e.key === "Escape") closeFilterPop();
  }

  /**
   * @param anchor   定位基准元素（一般是「添加筛选」按钮）
   * @param state    被直接改写的筛选状态对象
   * @param sections [{ label, field, rows:[{v,label}], num?:{key,suffix,max,activeVal} }]
   *                 数字输入默认在 state[field] === "off" 时置灰；给了 activeVal
   *                 就改成"只有选中该项时才可用"（日志页的时间段没有 off 档）
   * @param defaults 点「重置」后写回 state 的快照
   * @param onChange 任何一项变化后调用，负责重绘列表与芯片
   */
  function openFilterPop(anchor, state, sections, defaults, onChange) {
    var pop = el("div", "cnc-filter-pop");

    function numOff(field, activeVal) {
      return activeVal != null && activeVal !== ""
        ? String(state[field]) !== String(activeVal)
        : state[field] === "off";
    }

    pop.innerHTML =
      sections
        .map(function (s) {
          var html =
            '<div class="cnc-filter-sec"><div class="cnc-filter-sec__label">' +
            esc(s.label) + "</div>";
          html += s.rows
            .map(function (r) {
              var on = String(state[s.field]) === String(r.v);
              return (
                '<div class="cnc-filter-opt" role="radio" tabindex="0" data-field="' + esc(s.field) +
                '" data-val="' + esc(r.v) + '" data-on="' + (on ? "1" : "0") +
                '" aria-checked="' + (on ? "true" : "false") + '">' +
                '<span class="cnc-filter-opt__mark"></span><span>' + esc(r.label) + "</span></div>"
              );
            })
            .join("");
          if (s.num) {
            html +=
              '<div class="cnc-filter-num" data-num-for="' + esc(s.field) +
              '" data-active-val="' + esc(s.num.activeVal == null ? "" : s.num.activeVal) +
              '" data-off="' + (numOff(s.field, s.num.activeVal) ? "1" : "0") + '">' +
              '<input type="number" min="1" max="' + (s.num.max || 3650) +
              '" step="1" data-num="' + esc(s.num.key) + '" data-max="' + (s.num.max || 3650) +
              '" value="' + esc(state[s.num.key]) + '" /><span>' + esc(s.num.suffix) + "</span></div>";
          }
          return html + "</div>";
        })
        .join("") +
      '<div class="cnc-filter-pop__foot">' +
      '<button type="button" class="csbtn csbtn--ghost csbtn--sm" data-filter-reset>' +
      esc(t("fReset")) + "</button>" +
      '<button type="button" class="csbtn csbtn--primary csbtn--sm" data-filter-done>' +
      esc(t("fDone")) + "</button></div>";

    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect();
    pop.style.left =
      Math.round(Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8))) + "px";
    pop.style.top =
      Math.round(
        Math.min(r.bottom + 8, Math.max(8, window.innerHeight - pop.offsetHeight - 8))
      ) + "px";

    function syncNumDisabled() {
      pop.querySelectorAll("[data-num-for]").forEach(function (n) {
        n.setAttribute(
          "data-off",
          numOff(n.getAttribute("data-num-for"), n.getAttribute("data-active-val")) ? "1" : "0"
        );
      });
    }
    function choose(optEl) {
      var f = optEl.getAttribute("data-field");
      state[f] = optEl.getAttribute("data-val");
      pop.querySelectorAll('[data-field="' + f + '"]').forEach(function (o) {
        var on = o === optEl;
        o.setAttribute("data-on", on ? "1" : "0");
        o.setAttribute("aria-checked", on ? "true" : "false");
      });
      syncNumDisabled();
      onChange();
    }
    pop.querySelectorAll(".cnc-filter-opt").forEach(function (o) {
      o.addEventListener("click", function () {
        choose(o);
      });
      o.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          choose(o);
        }
      });
    });
    pop.querySelectorAll("input[data-num]").forEach(function (i) {
      i.addEventListener("input", function () {
        var k = i.getAttribute("data-num");
        var n = Math.floor(Number(i.value));
        if (!isFinite(n) || n < 1) return; // 输入框清空过程中别把列表清空
        state[k] = Math.min(n, Number(i.getAttribute("data-max")) || 3650);
        onChange();
      });
    });
    pop.querySelector("[data-filter-reset]").addEventListener("click", function () {
      Object.keys(defaults).forEach(function (k) {
        state[k] = defaults[k];
      });
      closeFilterPop();
      onChange();
    });
    pop.querySelector("[data-filter-done]").addEventListener("click", closeFilterPop);

    filterPopEl = pop;
    setTimeout(function () {
      document.addEventListener("click", onFilterDocClick, true);
      document.addEventListener("keydown", onFilterEsc);
    }, 0);
  }

  /** 已生效筛选的芯片条。chips=[{k,label}]，× 回调把对应项复位。 */
  function renderFilterChips(box, chips, onClear) {
    box.innerHTML = chips
      .map(function (c) {
        return (
          '<span class="cnc-chip">' + esc(c.label) +
          '<button type="button" class="cnc-chip__x" data-clear-filter="' + esc(c.k) +
          '" aria-label="' + esc(t("clearFilter")) + '">' +
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
          '<path fill-rule="evenodd" d="M5.64 5.64a1 1 0 0 1 1.41 0L12 10.59l4.95-4.95a1 1 0 0 1 1.41 1.41L13.41 12l4.95 4.95a1 1 0 0 1-1.41 1.41L12 13.41l-4.95 4.95a1 1 0 0 1-1.41-1.41L10.59 12 5.64 7.05a1 1 0 0 1 0-1.41Z" clip-rule="evenodd"/></svg>' +
          "</button></span>"
        );
      })
      .join("");
    box.querySelectorAll("[data-clear-filter]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        closeFilterPop();
        onClear(b.getAttribute("data-clear-filter"));
      });
    });
  }

  // ── 日志页 ────────────────────────────────────────────────────────────
  // 筛选沿用 api_my_usage 的基础字段；金额只读其 charged_micro 实扣值。
  // 详细表格由 logs-table.js 渲染。尚未下发的遥测显示 —，不推算费用或首字时间。
  var LOG_FILTER_DEFAULTS = {
    range: "all", // all | today | 24h | 7d | 30d | days
    rangeDays: 14,
    status: "any", // any | ok | err
    model: "", // "" = 全部
    tok: "off", // off | most | least
    tokN: 20,
  };
  var logsAll = [];
  var logFilter = Object.assign({ q: "" }, LOG_FILTER_DEFAULTS);
  // 2026-11-30：排序只有一个入口 = 表头。点一下降序、再点升序、第三下回到默认（时间新→旧）。
  // key 与 logs-table.js metrics() 的字段同名；未记录（null）的行无论升降都沉底。
  var LOG_SORT_DEFAULT = { key: "time", dir: "desc" };
  var logSort = Object.assign({}, LOG_SORT_DEFAULT);
  var LOG_SORT_LABEL = {
    zh: { time: "时间", cached: "缓存", hit: "命中率", input: "输入", output: "输出", ttft: "首字", latency: "耗时", cost: "成本", speed: "速度" },
    en: { time: "Time", cached: "Cache", hit: "Hit", input: "Input", output: "Output", ttft: "TTFT", latency: "Duration", cost: "Cost", speed: "Speed" },
  };

  function logMetric(r) {
    if (!r.__m) {
      Object.defineProperty(r, "__m", {
        value: window.CancriLogsTable && window.CancriLogsTable.metrics ? window.CancriLogsTable.metrics(r) : {},
        enumerable: false,
      });
    }
    return r.__m;
  }

  function compareLogs(a, b) {
    var k = logSort.key;
    var va = logMetric(a)[k];
    var vb = logMetric(b)[k];
    var na = va === null || va === undefined || !isFinite(va);
    var nb = vb === null || vb === undefined || !isFinite(vb);
    if (na || nb) return na && nb ? 0 : na ? 1 : -1;
    var d = logSort.dir === "asc" ? va - vb : vb - va;
    if (d) return d;
    return (logMetric(b).time || 0) - (logMetric(a).time || 0);
  }

  function cycleLogSort(key) {
    if (logSort.key !== key) logSort = { key: key, dir: "desc" };
    else if (logSort.dir === "desc") logSort = { key: key, dir: "asc" };
    else logSort = Object.assign({}, LOG_SORT_DEFAULT);
    paintLogsList();
  }
  var LOG_ROW_CAP = 300;
  // 与网关 handleSubmitPaymentOrder 的 method 白名单一一对应
  var METHOD_LABEL = { wechat: "微信", alipay: "支付宝", unspecified: "未指定" };

  function logTokens(r) {
    return (Number(r.tokens_in) || 0) + (Number(r.tokens_out) || 0);
  }

  function logIsOk(r) {
    var c = Number(r.status_code);
    return !isFinite(c) || (c >= 200 && c < 400);
  }

  /** 时间段下界（毫秒）。today 按本地零点算，小时档按滑动窗口。 */
  function logRangeFloor() {
    var f = logFilter.range;
    if (f === "all") return -Infinity;
    if (f === "today") {
      var d = new Date();
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    var days = f === "24h" ? 1 : f === "7d" ? 7 : f === "30d" ? 30 : Math.max(1, logFilter.rangeDays);
    return Date.now() - days * 86400000;
  }

  function filteredLogs() {
    var q = String(logFilter.q || "").trim().toLowerCase();
    var floor = logRangeFloor();
    var list = logsAll.filter(function (r) {
      if (q && String(r.model || "").toLowerCase().indexOf(q) < 0) return false;
      if (floor !== -Infinity) {
        var ts = new Date(r.created_at).getTime();
        if (!isFinite(ts) || ts < floor) return false;
      }
      if (logFilter.status === "ok" && !logIsOk(r)) return false;
      if (logFilter.status === "err" && logIsOk(r)) return false;
      if (logFilter.model && String(r.model || "") !== logFilter.model) return false;
      return true;
    });
    // Token 用量筛的是「取前 N 条」，所以必须先按 token 排完再截断，
    // 之后才应用用户选的展示排序 —— 反过来会截出错的一批。
    if (logFilter.tok !== "off") {
      var most = logFilter.tok === "most";
      list = list.slice().sort(function (a, b) {
        var d = logTokens(b) - logTokens(a);
        if (!most) d = -d;
        return d !== 0 ? d : new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });
      list = list.slice(0, Math.max(1, Math.floor(logFilter.tokN) || 1));
    }
    return list.slice().sort(compareLogs);
  }

  // ── 响应页汇总条：跟随当前筛选（不受 300 行展示上限影响）───────────────────────
  function summarizeLogs(rows) {
    var s = { calls: 0, input: 0, output: 0, cached: 0, hitBase: 0, cost: 0, costKnown: 0 };
    rows.forEach(function (r) {
      var m = logMetric(r);
      s.calls += 1;
      s.input += m.input || 0;
      s.output += m.output || 0;
      // 命中率只在「记录了缓存读取」的行上计算，与行内口径一致；未记录不是 0%。
      if (m.cached !== null && m.input > 0 && m.cached <= m.input) {
        s.cached += m.cached;
        s.hitBase += m.input;
      }
      if (m.cost !== null) { s.cost += m.cost; s.costKnown += 1; }
    });
    s.tokens = s.input + s.output;
    s.hit = s.hitBase > 0 ? s.cached / s.hitBase * 100 : null;
    return s;
  }

  function compactNum(n) {
    var v = Number(n) || 0;
    var a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(a >= 1e10 ? 1 : 2).replace(/\.0+$/, "") + "B";
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.0+$/, "") + "M";
    if (a >= 1e4) return (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
    return v.toLocaleString(LOCALE);
  }

  function microMoney(micro) {
    var v = (Number(micro) || 0) / 1e6;
    return "¥" + v.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: v > 0 && v < 1 ? 4 : 2 });
  }

  function hitTone(h) {
    return h === null ? "none" : h > 70 ? "green" : h >= 30 ? "yellow" : "red";
  }

  /** 模型拆分：只看模型以外的筛选，这样选中某个模型后仍能看到其它模型、一键切换。 */
  function modelBreakdown() {
    var keep = logFilter.model;
    logFilter.model = "";
    var rows = filteredLogs();
    logFilter.model = keep;
    var by = {};
    rows.forEach(function (r) {
      var k = String(r.model || "—");
      (by[k] = by[k] || []).push(r);
    });
    var total = summarizeLogs(rows);
    var list = Object.keys(by).map(function (k) {
      var s = summarizeLogs(by[k]);
      s.model = k;
      return s;
    });
    list.sort(function (a, b) { return b.cost - a.cost || b.tokens - a.tokens || b.calls - a.calls; });
    return { total: total, list: list };
  }

  var sumPopEl = null;
  function closeSumPop() {
    if (!sumPopEl) return;
    sumPopEl.remove();
    sumPopEl = null;
    document.removeEventListener("click", onSumDocClick, true);
    document.removeEventListener("keydown", onSumEsc);
    var btn = document.querySelector(".cnc-sum__model");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }
  function onSumDocClick(e) {
    if (sumPopEl && !sumPopEl.contains(e.target) && !e.target.closest(".cnc-sum__model")) closeSumPop();
  }
  function onSumEsc(e) {
    if (e.key === "Escape") closeSumPop();
  }

  function openSumPop(anchor) {
    if (sumPopEl) { closeSumPop(); return; }
    var data = modelBreakdown();
    var max = data.list.reduce(function (m, s) { return Math.max(m, s.cost); }, 0);
    function row(s, isAll) {
      var on = isAll ? !logFilter.model : logFilter.model === s.model;
      var share = !isAll && max > 0 ? Math.max(2, s.cost / max * 100) : 0;
      return '<button type="button" class="cnc-sum-row" role="menuitemradio" aria-checked="' + (on ? "true" : "false") +
        '" data-model="' + esc(isAll ? "" : s.model) + '"' + (on ? ' data-on="1"' : "") + ">" +
        '<span class="cnc-sum-row__name" title="' + esc(isAll ? t("sumAllModels") : s.model) + '">' + esc(isAll ? t("sumAllModels") : s.model) + "</span>" +
        '<span class="cnc-sum-row__n">' + esc(compactNum(s.calls)) + "</span>" +
        '<span class="cnc-sum-row__n">' + esc(compactNum(s.tokens)) + "</span>" +
        '<span class="cnc-sum-row__n" data-tone="' + hitTone(s.hit) + '">' + (s.hit === null ? "—" : s.hit.toFixed(1) + "%") + "</span>" +
        '<span class="cnc-sum-row__n cnc-sum-row__cost">' + esc(microMoney(s.cost)) + "</span>" +
        (isAll ? "" : '<span class="cnc-sum-row__bar" aria-hidden="true"><span style="width:' + share.toFixed(1) + '%"></span></span>') +
        "</button>";
    }
    var pop = el("div", "cnc-sum-pop");
    pop.setAttribute("role", "menu");
    pop.innerHTML =
      '<div class="cnc-sum-row cnc-sum-row--head" aria-hidden="true"><span class="cnc-sum-row__name">' + esc(t("sumModel")) + "</span>" +
      '<span class="cnc-sum-row__n">' + esc(t("sumCalls")) + '</span><span class="cnc-sum-row__n">' + esc(t("sumTokens")) +
      '</span><span class="cnc-sum-row__n">' + esc(t("sumHit")) + '</span><span class="cnc-sum-row__n">' + esc(t("sumCost")) + "</span></div>" +
      row(data.total, true) + data.list.map(function (s) { return row(s, false); }).join("");
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect();
    pop.style.left = Math.round(Math.max(8, Math.min(r.right - pop.offsetWidth, window.innerWidth - pop.offsetWidth - 8))) + "px";
    pop.style.top = Math.round(Math.min(r.bottom + 8, Math.max(8, window.innerHeight - pop.offsetHeight - 8))) + "px";
    pop.querySelectorAll("button[data-model]").forEach(function (b) {
      b.addEventListener("click", function () {
        logFilter.model = b.getAttribute("data-model") || "";
        closeSumPop();
        paintLogsList();
      });
    });
    anchor.setAttribute("aria-expanded", "true");
    sumPopEl = pop;
    setTimeout(function () {
      document.addEventListener("click", onSumDocClick, true);
      document.addEventListener("keydown", onSumEsc);
    }, 0);
  }

  function renderLogSummary(rows) {
    var host = document.querySelector(".xCfRI");
    if (!host) return;
    var box = document.getElementById("cnc-log-sum");
    if (!logsAll.length) { if (box) box.remove(); return; }
    if (!box) {
      box = el("div", "cnc-sum");
      box.id = "cnc-log-sum";
      logToolsHost(host).appendChild(box);
      box.addEventListener("click", function (e) {
        var b = e.target.closest(".cnc-sum__model");
        if (b) { e.stopPropagation(); openSumPop(b); }
      });
    }
    var s = summarizeLogs(rows);
    function stat(label, value, extra) {
      return '<span class="cnc-sum__item"><span class="cnc-sum__k">' + esc(label) + '</span><span class="cnc-sum__v">' + value + "</span>" + (extra || "") + "</span>";
    }
    var hit = s.hit === null ? "" :
      '<span class="cnc-sum__hit" data-tone="' + hitTone(s.hit) + '">' + s.hit.toFixed(1) + "%</span>";
    box.innerHTML =
      stat(t("sumCalls"), esc(compactNum(s.calls))) +
      stat(t("sumTokens"), esc(compactNum(s.tokens))) +
      stat(t("sumCache"), esc(compactNum(s.cached)), hit) +
      stat(t("sumIn") + " / " + t("sumOut"), esc(compactNum(s.input)) + '<span class="cnc-sum__sep">/</span>' + esc(compactNum(s.output))) +
      stat(t("sumCost"), esc(microMoney(s.cost))) +
      '<button type="button" class="cnc-sum__model" aria-haspopup="menu" aria-expanded="' + (sumPopEl ? "true" : "false") + '"' +
        (logFilter.model ? ' data-on="1"' : "") + ">" +
        '<span class="cnc-sum__model-name">' + esc(logFilter.model || t("sumAllModels")) + "</span>" +
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.3 8.3a1 1 0 0 1 1.4 0L12 13.6l5.3-5.3a1 1 0 1 1 1.4 1.4l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.4Z" clip-rule="evenodd"/></svg>' +
      "</button>";
  }

  /** 只列用户真的调用过的模型，避免下拉里塞一堆他没用过的。 */
  function logModelOptions() {
    var seen = {};
    logsAll.forEach(function (r) {
      var m = String(r.model || "");
      if (m) seen[m] = (seen[m] || 0) + 1;
    });
    return Object.keys(seen)
      .sort(function (a, b) {
        return seen[b] - seen[a] || a.localeCompare(b);
      })
      .map(function (m) {
        return { v: m, label: m + (LANG === "en" ? " (" + nf(seen[m]) + ")" : "（" + nf(seen[m]) + "）") };
      });
  }

  function renderLogsList(rows) {
    if (rows) {
      logsAll = rows.slice();
      logsAll.forEach(function (r) { logSeen[logRowKey(r)] = 1; });
    }
    paintLogsList();
  }

  /* ── 实时刷新（2026-12-19）──
   * 日志页只在 boot 时拉一次 api_my_usage，要看新请求得整页刷新。这里原地轮询并只重绘日志块。
   * 节奏受网关约束：api_my_usage 每用户 6 次/分钟（与密钥详情共用 usage:m 窗口），
   * 且按用户缓存 15s —— 再快拿到的也是同一份缓存，所以固定 15s；撞 429 退到 60s。
   * 标签页不可见时不轮询，切回来若已过期立即补一次。新出现的行短暂高亮。 */
  var LIVE_INTERVAL_MS = 15000;
  var LIVE_BACKOFF_MS = 60000;
  var LIVE_PREF_KEY = "cnc.logs.live";
  var logSeen = {};
  var logFresh = {};
  var live = {
    on: true, timer: 0, tick: 0, inflight: false,
    lastOk: 0, failed: false, nextDelay: LIVE_INTERVAL_MS, el: null,
  };
  var lastToday = null;
  try { live.on = localStorage.getItem(LIVE_PREF_KEY) !== "off"; } catch (e) {}

  function logRowKey(r) {
    if (r.call_id) return "c:" + r.call_id;
    return [r.created_at, r.model, r.key_name, r.status_code, r.tokens_in, r.tokens_out].join("|");
  }

  function liveAgo() {
    if (!live.lastOk) return "";
    var s = Math.max(0, Math.round((Date.now() - live.lastOk) / 1000));
    return s < 5 ? t("liveJustNow") : t("liveAgo").replace("{n}", s < 60 ? s + t("liveSec") : Math.floor(s / 60) + t("liveMin"));
  }

  function paintLive() {
    var box = live.el;
    if (!box) return;
    var state = live.inflight ? "busy" : !live.on ? "off" : live.failed ? "err" : "on";
    box.setAttribute("data-state", state);
    var toggle = box.querySelector(".cnc-live__toggle");
    toggle.setAttribute("aria-pressed", live.on ? "true" : "false");
    toggle.title = live.on ? t("livePauseHint") : t("liveResumeHint");
    box.querySelector(".cnc-live__label").textContent = live.on ? t("liveOn") : t("liveOff");
    var ago = live.failed ? t("liveFail") : liveAgo();
    box.querySelector(".cnc-live__ago").textContent = ago;
  }

  function ensureLiveControl() {
    var host = document.querySelector(".xCfRI");
    if (!host) return null;
    var box = live.el;
    if (!box) {
      box = el("div", "cnc-live");
      box.id = "cnc-log-live";
      box.innerHTML =
        '<button type="button" class="cnc-live__toggle">' +
          '<span class="cnc-live__dot" aria-hidden="true"></span>' +
          '<span class="cnc-live__label"></span>' +
          '<span class="cnc-live__ago"></span>' +
        "</button>" +
        '<button type="button" class="cnc-live__refresh">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>' +
        "</button>";
      var rb = box.querySelector(".cnc-live__refresh");
      rb.title = t("liveRefresh");
      rb.setAttribute("aria-label", t("liveRefresh"));
      box.querySelector(".cnc-live__toggle").addEventListener("click", function () {
        live.on = !live.on;
        try { localStorage.setItem(LIVE_PREF_KEY, live.on ? "on" : "off"); } catch (e) {}
        if (live.on) refreshLogs(); else clearTimeout(live.timer);
        paintLive();
      });
      rb.addEventListener("click", function () { refreshLogs(); });
      live.el = box;
    }
    // 和汇总条同处一个容器、排在它左边，换行时两者一起走
    var tools = logToolsHost(host);
    if (tools.firstChild !== box) tools.insertBefore(box, tools.firstChild);
    paintLive();
    return box;
  }

  function logToolsHost(host) {
    var tools = document.getElementById("cnc-log-tools");
    if (!tools) {
      tools = el("div", "cnc-log-tools");
      tools.id = "cnc-log-tools";
      host.appendChild(tools);
    }
    return tools;
  }

  function scheduleLive(delay) {
    clearTimeout(live.timer);
    if (!live.on || document.hidden) return;
    live.timer = setTimeout(refreshLogs, delay);
  }

  function refreshLogs() {
    if (live.inflight) return;
    clearTimeout(live.timer);
    live.inflight = true;
    paintLive();
    call("api_my_usage", {})
      .then(function (res) {
        var rows = (res && res.usage) || [];
        var fresh = {};
        var added = 0;
        rows.forEach(function (r) {
          var k = logRowKey(r);
          if (!logSeen[k]) { logSeen[k] = 1; fresh[k] = 1; added++; }
        });
        logFresh = fresh;
        logsAll = rows.slice();
        paintLogsList();
        logFresh = {};
        if (lastToday && added) renderTodayPanel(lastToday[0], lastToday[1], lastToday[2]);
        live.lastOk = Date.now();
        live.failed = false;
        live.nextDelay = LIVE_INTERVAL_MS;
      })
      .catch(function (e) {
        live.failed = true;
        live.nextDelay = e && e.status === 429 ? LIVE_BACKOFF_MS : Math.min(live.nextDelay * 2, LIVE_BACKOFF_MS);
        if (e && e.message === "not_logged_in") live.on = false;
      })
      .then(function () {
        live.inflight = false;
        paintLive();
        scheduleLive(live.nextDelay);
      });
  }

  function startLiveLogs() {
    if (PAGE !== "logs") return;
    live.lastOk = Date.now();
    ensureLiveControl();
    clearInterval(live.tick);
    live.tick = setInterval(paintLive, 1000);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { clearTimeout(live.timer); return; }
      if (!live.on) return;
      if (Date.now() - live.lastOk >= LIVE_INTERVAL_MS) refreshLogs();
      else scheduleLive(LIVE_INTERVAL_MS - (Date.now() - live.lastOk));
    });
    scheduleLive(LIVE_INTERVAL_MS);
  }

  function paintLogsList() {
    var panel =
      document.querySelector(".Jp-M8 ._4d2eR") ||
      document.querySelector("._4d2eR[data-fill=static]");
    if (!panel) return;

    var host = panel.parentElement;
    var list = document.getElementById("cnc-logs-list");
    var rows = filteredLogs();

    var countEl = document.querySelector("._9Mz6K");
    if (countEl) {
      countEl.textContent =
        rows.length !== logsAll.length
          ? t("resultsOf").replace("{n}", nf(rows.length)).replace("{total}", nf(logsAll.length))
          : t(LANG === "en" && rows.length === 1 ? "resultOne" : "results").replace("{n}", nf(rows.length));
    }
    renderLogFilterChips();
    renderLogSummary(rows);
    if (live.el) ensureLiveControl();

    // 一条记录都没有 → 留着快照自带的空态（有插画和文档链接，比一行干字好看）。
    // 有记录但被筛没了 → 那张空态会误导成「你还没调用过」，改用自己的提示。
    if (!logsAll.length) {
      panel.dataset.fill = "static";
      panel.classList.remove("cnc-logs-panel");
      if (host) host.classList.remove("cnc-logs-host");
      Array.from(panel.children).forEach(function (ch) {
        if (ch.id !== "cnc-logs-list") ch.style.display = "";
      });
      if (list) list.remove();
      return;
    }

    // 快照给 .Jp-M8 套了 padding:96px 20px + flex 居中（为空状态插画准备的），
    // 塞进一张表格后就变成表头上方一大片空白 —— 图二里那道空隙就是它。
    if (host && host.classList.contains("Jp-M8")) host.classList.add("cnc-logs-host");
    panel.dataset.fill = "none";
    panel.classList.add("cnc-logs-panel");
    Array.from(panel.children).forEach(function (ch) {
      if (ch.id !== "cnc-logs-list") ch.style.display = "none";
    });
    if (!list) {
      list = el("div");
      list.id = "cnc-logs-list";
      panel.appendChild(list);
    }

    if (!rows.length) {
      list.innerHTML = '<div class="cnc-keys-empty">' + esc(t("logNoMatch")) + "</div>";
      return;
    }

    if (window.CancriLogsTable) {
      // 保住横向滚动位置：排序会重绘整张表，点右侧列头时不该被弹回最左。
      var prevScroll = list.querySelector(".cnc-log-scroll");
      var scrollLeft = prevScroll ? prevScroll.scrollLeft : 0;
      list.innerHTML = window.CancriLogsTable.render(rows.slice(0, LOG_ROW_CAP), {
        lang: LANG, sort: logSort,
        isNew: function (r) { return !!logFresh[logRowKey(r)]; },
      }) +
        (rows.length > LOG_ROW_CAP
          ? '<div class="cnc-keys-empty">' +
            esc(t("resultsOf").replace("{n}", nf(LOG_ROW_CAP)).replace("{total}", nf(rows.length))) + "</div>"
          : "");
      var nextScroll = list.querySelector(".cnc-log-scroll");
      if (nextScroll && scrollLeft) nextScroll.scrollLeft = scrollLeft;
      if (!list.dataset.cncSortWired) {
        list.dataset.cncSortWired = "1";
        list.addEventListener("click", function (e) {
          var b = e.target.closest("[data-sort-key]");
          if (b) cycleLogSort(b.getAttribute("data-sort-key"));
        });
      }
      return;
    }

    list.innerHTML =
      '<table class="cnc-log-table"><thead><tr>' +
      "<th>" + esc(t("time")) + "</th>" +
      "<th>" + esc(t("model")) + "</th>" +
      '<th class="num">' + esc(t("lIn")) + "</th>" +
      '<th class="num">' + esc(t("lOut")) + "</th>" +
      "<th>" + esc(t("status")) + "</th>" +
      "</tr></thead><tbody>" +
      rows
        .slice(0, LOG_ROW_CAP)
        .map(function (r) {
          var ok = logIsOk(r);
          return (
            "<tr><td>" + esc(new Date(r.created_at).toLocaleString(LOCALE)) + "</td>" +
            "<td>" + esc(r.model || "—") + "</td>" +
            '<td class="num">' + nf(r.tokens_in) + "</td>" +
            '<td class="num">' + nf(r.tokens_out) + "</td>" +
            '<td><span class="cnc-log-status" data-ok="' + (ok ? "1" : "0") + '">' +
            esc(r.status_code == null ? 200 : r.status_code) + "</span></td></tr>"
          );
        })
        .join("") +
      "</tbody></table>" +
      (rows.length > LOG_ROW_CAP
        ? '<div class="cnc-keys-empty">' +
          esc(t("resultsOf").replace("{n}", nf(LOG_ROW_CAP)).replace("{total}", nf(rows.length))) +
          "</div>"
        : "");
  }

  function renderLogFilterChips() {
    var host = document.querySelector(".qydUl");
    if (!host) return;
    var box = document.getElementById("cnc-log-chips");
    if (!box) {
      box = el("div", "cnc-chip-row");
      box.id = "cnc-log-chips";
      host.appendChild(box);
    }
    var chips = [];
    if (logFilter.range !== "all") {
      chips.push({
        k: "range",
        label:
          logFilter.range === "days"
            ? t("lfRangeDays").replace("{n}", logFilter.rangeDays)
            : t(
                logFilter.range === "today"
                  ? "lfRangeToday"
                  : logFilter.range === "24h"
                  ? "lfRange24h"
                  : logFilter.range === "7d"
                  ? "lfRange7d"
                  : "lfRange30d"
              ),
      });
    }
    if (logFilter.status !== "any") {
      chips.push({ k: "status", label: t(logFilter.status === "ok" ? "lfStatusOk" : "lfStatusErr") });
    }
    if (logFilter.model) chips.push({ k: "model", label: logFilter.model });
    if (logFilter.tok !== "off") {
      chips.push({
        k: "tok",
        label: (logFilter.tok === "most" ? t("lfTokMost") : t("lfTokLeast")).replace(
          "{n}",
          logFilter.tokN
        ),
      });
    }
    if (logSort.key !== LOG_SORT_DEFAULT.key || logSort.dir !== LOG_SORT_DEFAULT.dir) {
      var names = LOG_SORT_LABEL[LANG === "en" ? "en" : "zh"];
      chips.push({ k: "sort", label: (names[logSort.key] || logSort.key) + (logSort.dir === "asc" ? " ↑" : " ↓") });
    }
    renderFilterChips(box, chips, function (k) {
      if (k === "sort") logSort = Object.assign({}, LOG_SORT_DEFAULT);
      else logFilter[k] = LOG_FILTER_DEFAULTS[k];
      paintLogsList();
    });
  }

  function wireLogFilters() {
    if (PAGE !== "logs") return;
    var row = document.querySelector(".xCfRI");
    if (!row || row.dataset.cncFilterWired === "1") return;
    row.dataset.cncFilterWired = "1";

    var wrap = row.querySelector(".Kepsx");
    var input = row.querySelector('input[type="search"], input.EzGXF');
    if (input) {
      // placeholder 是属性，applyPageLocale 的 replaceAllText 只走文本节点，摸不到它
      input.placeholder = t("logSearchPlaceholder");
      input.setAttribute("aria-label", t("logSearchAria"));
      input.addEventListener("input", function () {
        logFilter.q = input.value || "";
        paintLogsList();
      });
      input.addEventListener("focus", function () {
        if (wrap) wrap.setAttribute("data-focused", "true");
      });
      input.addEventListener("blur", function () {
        if (wrap) wrap.setAttribute("data-focused", "false");
      });
    }

    var addBtn = row.querySelector(".qydUl button");
    if (!addBtn) return;
    addBtn.addEventListener(
      "click",
      function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (filterPopEl) {
          closeFilterPop();
          return;
        }
        var models = logModelOptions();
        var sections = [
          {
            label: t("lfRangeTitle"),
            field: "range",
            rows: [
              { v: "all", label: t("rangeAll") },
              { v: "today", label: t("lfRangeToday") },
              { v: "24h", label: t("lfRange24h") },
              { v: "7d", label: t("lfRange7d") },
              { v: "30d", label: t("lfRange30d") },
              { v: "days", label: t("lfRangeDaysOpt") },
            ],
          },
          {
            label: t("lfStatusTitle"),
            field: "status",
            rows: [
              { v: "any", label: t("fAny") },
              { v: "ok", label: t("lfStatusOk") },
              { v: "err", label: t("lfStatusErr") },
            ],
          },
          {
            label: t("lfTokTitle"),
            field: "tok",
            rows: [
              { v: "off", label: t("fAny") },
              { v: "most", label: t("lfTokMostOpt") },
              { v: "least", label: t("lfTokLeastOpt") },
            ],
            num: { key: "tokN", suffix: t("lfRowsUnit"), max: LOG_ROW_CAP },
          },
        ];
        // 一个模型都没调用过时这一段是空的，别放个空标题在那儿
        if (models.length) {
          sections.splice(2, 0, {
            label: t("lfModelTitle"),
            field: "model",
            rows: [{ v: "", label: t("lfModelAny") }].concat(models),
          });
        }
        // 上限 30 天：api_my_usage 把窗口写死成 now()-30d，填更大的数也拉不到更早的
        // 记录，会让人以为"这段时间真没调用"。要放宽得先给该端点加窗口参数。
        sections[0].num = { key: "rangeDays", suffix: t("fDaysUnit"), max: 30, activeVal: "days" };
        openFilterPop(addBtn, logFilter, sections, LOG_FILTER_DEFAULTS, paintLogsList);
      },
      true
    );
  }

  /**
   * 日志页页签：快照带了 Responses / Agent Traces / Completions / Conversations /
   * ChatKit Threads 五个，本站只有 Responses 这一条产品线，其余四个点开永远是空的。
   * 删掉那四个，另起一个「今日概览」。
   */
  function wireLogTabs() {
    if (PAGE !== "logs") return;
    var host = document.querySelector('[data-tab-switcher][aria-label="Log source"]');
    if (!host || host.dataset.cncTabsWired === "1") return;
    host.dataset.cncTabsWired = "1";

    var btns = Array.prototype.slice.call(host.querySelectorAll("button.nCgbF"));
    if (!btns.length) return;
    btns.slice(1).forEach(function (b) {
      b.remove();
    });
    function setLabel(btn, text) {
      btn.querySelectorAll("span").forEach(function (s) {
        s.textContent = text;
      });
    }
    setLabel(btns[0], t("logTabResponses"));
    var todayBtn = btns[0].cloneNode(true);
    setLabel(todayBtn, t("logTabToday"));
    host.appendChild(todayBtn);
    var tabs = [btns[0], todayBtn];

    var respPanel = document.querySelector('[role="tabpanel"]');
    if (!respPanel) return;
    respPanel.setAttribute("aria-label", t("logTabResponses"));
    var todayPanel = el("div", "cnc-today");
    todayPanel.id = "cnc-today-panel";
    todayPanel.setAttribute("role", "tabpanel");
    todayPanel.setAttribute("aria-label", t("logTabToday"));
    todayPanel.hidden = true;
    respPanel.after(todayPanel);

    var thumb = host.querySelector("[data-tab-switcher-thumb]");
    function select(i) {
      tabs.forEach(function (b, k) {
        b.setAttribute("data-state", k === i ? "on" : "off");
        b.setAttribute("aria-checked", k === i ? "true" : "false");
      });
      if (thumb) {
        thumb.style.width = tabs[i].offsetWidth + "px";
        thumb.style.transform = "translateX(" + tabs[i].offsetLeft + "px)";
      }
      respPanel.hidden = i !== 0;
      todayPanel.hidden = i !== 1;
      // 页签切回来时滑块宽度要按当前渲染尺寸重算，否则中文标签换行后会错位
      if (i === 0) paintLogsList();
    }
    tabs.forEach(function (b, i) {
      b.addEventListener(
        "click",
        function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          select(i);
        },
        true
      );
    });
    host.setAttribute("aria-label", "日志页签");
    select(0);
  }

  /** 今天 00:00（本地）之后的行。充值和调用都按自然日算，跟用户说的"今天"一致。 */
  function isToday(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return false;
    var start = new Date();
    start.setHours(0, 0, 0, 0);
    return d.getTime() >= start.getTime();
  }

  function microToCny(v) {
    var n = Number(v);
    return isFinite(n) ? n / 1000000 : 0;
  }

  /**
   * 今日概览。金额（今日消耗 / 总消耗额）只读 list_my_orders.ledger（网关按钱包流水净额算），
   * 不拿调用明细去估算——明细只有公开 API 且有 30 天窗口。
   */
  function renderTodayPanel(orders, wallet, ledger) {
    var panel = document.getElementById("cnc-today-panel");
    if (!panel) return;

    var todayOrders = (orders || []).filter(function (o) {
      return isToday(o.created_at);
    });
    var recharge = todayOrders.filter(function (o) {
      return o.order_kind === "recharge" || o.order_kind === "topup";
    });
    var paid = recharge.reduce(function (s, o) {
      return s + (Number(o.amount_cny) || 0);
    }, 0);
    var credited = recharge.reduce(function (s, o) {
      return s + microToCny(o.wallet_credit_micro);
    }, 0);

    var todayRows = logsAll.filter(function (r) {
      return isToday(r.created_at);
    });
    var tokens = todayRows.reduce(function (s, r) {
      return s + logTokens(r);
    }, 0);
    var failed = todayRows.filter(function (r) {
      return !logIsOk(r);
    }).length;

    function statCard(title, stats, extraHtml) {
      return (
        '<section class="cnc-today-card"><h4>' + esc(title) + "</h4>" +
        '<div class="cnc-today-nums">' +
        stats
          .map(function (s) {
            return (
              '<div><span class="cnc-today-n">' + esc(s.v) +
              '</span><span class="cnc-today-l">' + esc(s.l) + "</span></div>"
            );
          })
          .join("") +
        "</div>" + (extraHtml || "") + "</section>"
      );
    }

    var ordersHtml = recharge.length
      ? '<table class="cnc-log-table cnc-today-table"><thead><tr><th>' +
        esc(t("tdOrderTime")) + "</th><th>" + esc(t("tdOrderMethod")) +
        '</th><th class="num">' + esc(t("tdPaid")) + '</th><th class="num">' +
        esc(t("tdCredited")) + "</th><th>" + esc(t("tdOrderStatus")) +
        "</th></tr></thead><tbody>" +
        recharge
          .map(function (o) {
            return (
              "<tr><td>" +
              esc(new Date(o.created_at).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" })) +
              "</td><td>" + esc(METHOD_LABEL[o.method] || o.method || "—") +
              '</td><td class="num">' + esc(fmtMoney(o.amount_cny)) +
              '</td><td class="num">' +
              esc(o.wallet_credit_micro == null ? "—" : fmtMoney(microToCny(o.wallet_credit_micro))) +
              "</td><td>" + esc(o.status_label || o.status || "—") + "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table>"
      : '<div class="cnc-today-empty">' + esc(t("tdRechargeNone")) + "</div>";

    var bal = wallet && wallet.balance_cny != null ? wallet.balance_cny : null;
    var cum = wallet && wallet.cumulative_recharge_cny != null ? wallet.cumulative_recharge_cny : null;
    var spentToday = ledger && isFinite(Number(ledger.today_spent_micro)) ? microToCny(ledger.today_spent_micro) : null;
    var spentTotal = ledger && isFinite(Number(ledger.spent_micro)) ? microToCny(ledger.spent_micro) : null;

    panel.innerHTML =
      '<div class="cnc-today-grid">' +
      statCard(
        t("tdRechargeTitle"),
        [
          { v: fmtMoney(paid), l: t("tdPaid") },
          { v: fmtMoney(credited), l: t("tdCredited") },
          { v: nf(recharge.length), l: t("tdOrders") },
        ],
        ordersHtml
      ) +
      statCard(t("tdWalletTitle"), [
        { v: bal == null ? "—" : fmtMoney(bal), l: t("tdBalance") },
        { v: spentTotal == null ? "—" : fmtMoney(spentTotal), l: t("tdSpentTotal") },
        { v: cum == null ? "—" : fmtMoney(cum), l: t("tdCumulative") },
      ]) +
      statCard(t("tdCallsTitle"), [
        { v: spentToday == null ? "—" : fmtMoney(spentToday), l: t("tdSpent") },
        { v: nf(todayRows.length), l: t("tdCalls") },
        { v: nf(tokens), l: t("tdTokens") },
        { v: nf(failed), l: t("tdFailed") },
      ]) +
      "</div>";
  }

  function injectConsoleChromeCss() {
    if (document.getElementById("nexusv-console-chrome-css")) return;
    var s = document.createElement("style");
    s.id = "nexusv-console-chrome-css";
    s.textContent =
      // 侧栏收起/展开：移植 cancri-code chrome-surface.css 的做法 ——
      // 内容不重排、按右缘裁切（过渡期间加渐隐遮罩），文字 blur(5px)+淡出，520ms。
      // 旧版直接 display:none 文字，且把 nav 项 justify-content:center，会让图标跳动。
      "@media (min-width:768px){" +
      "main.sm8f7{--cnc-sb-dur:520ms;--cnc-sb-ease:cubic-bezier(.4,0,.2,1)}" +
      "main.sm8f7 aside._1qzLV,main.sm8f7 .CO5li[data-sidebar-collapsible],main.sm8f7 ._3eq3b{width:260px;max-width:260px;transition:width var(--cnc-sb-dur) var(--cnc-sb-ease),max-width var(--cnc-sb-dur) var(--cnc-sb-ease)!important}" +
      "main.sm8f7 .yaYrI{transition:left var(--cnc-sb-dur) var(--cnc-sb-ease)!important}" +
      "main.sm8f7 .CNbrA{transition:padding var(--cnc-sb-dur) var(--cnc-sb-ease)!important}" +
      "main.sm8f7 .HPtRB{overflow:hidden}" +
      "main.sm8f7 ._3DFLd,main.sm8f7 #cnc-theme-toggle{max-width:240px;overflow:hidden;flex-shrink:0}" +
      "main.sm8f7 .SjyEm,main.sm8f7 ._3DFLd,main.sm8f7 #cnc-theme-toggle,main.sm8f7 .rxdQY,main.sm8f7 .CtBQA{white-space:nowrap;opacity:1;filter:blur(0);" +
      "transition:opacity var(--cnc-sb-dur) ease,filter var(--cnc-sb-dur) ease,max-width var(--cnc-sb-dur) var(--cnc-sb-ease),margin var(--cnc-sb-dur) var(--cnc-sb-ease),visibility 0s!important}" +
      "main.sm8f7.cnc-sb-anim .CO5li[data-sidebar-collapsible]{-webkit-mask-image:linear-gradient(to right,#000 0,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(to right,#000 0,#000 calc(100% - 28px),transparent)}" +
      "main.sm8f7.cnc-sb-noanim *{transition:none!important}" +
      "main.sm8f7[data-sidebar=collapsed]{--side-nav-width:var(--side-nav-collapsed-width,56px)}" +
      "main.sm8f7[data-sidebar=collapsed] aside._1qzLV," +
      "main.sm8f7[data-sidebar=collapsed] .CO5li[data-sidebar-collapsible]," +
      "main.sm8f7[data-sidebar=collapsed] ._3eq3b{width:var(--side-nav-collapsed-width,56px)!important;max-width:var(--side-nav-collapsed-width,56px)!important;overflow:hidden!important}" +
      "main.sm8f7[data-sidebar=collapsed] .yaYrI{left:var(--side-nav-collapsed-width,56px)}" +
      "main.sm8f7[data-sidebar=collapsed] .SjyEm," +
      "main.sm8f7[data-sidebar=collapsed] ._3DFLd," +
      "main.sm8f7[data-sidebar=collapsed] #cnc-theme-toggle," +
      "main.sm8f7[data-sidebar=collapsed] .rxdQY," +
      "main.sm8f7[data-sidebar=collapsed] .CtBQA{opacity:0;filter:blur(5px);pointer-events:none;visibility:hidden;" +
      "transition:opacity var(--cnc-sb-dur) ease,filter var(--cnc-sb-dur) ease,max-width var(--cnc-sb-dur) var(--cnc-sb-ease),margin var(--cnc-sb-dur) var(--cnc-sb-ease),visibility 0s var(--cnc-sb-dur)!important}" +
      // 收起后切换按钮与下方图标同列：rail 56px，图标中心 x=28 → 32px 按钮左缘 12px
      "main.sm8f7[data-sidebar=collapsed] ._3DFLd,main.sm8f7[data-sidebar=collapsed] #cnc-theme-toggle{max-width:0;margin:0}" +
      "main.sm8f7[data-sidebar=collapsed] .CNbrA{justify-content:flex-start;padding-left:12px;padding-right:0}" +
      "}" +
      // 移动端汉堡菜单：快照里原版的移动端顶栏被裁掉了，<768px 侧栏 left:100% + visibility:hidden 永远出不来。
      // 按钮样式/动画同主站 css/mobile-menu.css（三线变叉），抽屉全屏淡入下移、条目沿用原版 _1qzLV>* 的错峰过渡。
      ".cnc-mnav-btn{display:none}" +
      "@media (max-width:767px){" +
      ".cnc-mnav-btn{position:fixed;top:10px;right:10px;z-index:420;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;width:40px;height:40px;padding:0;border:0;border-radius:999px;background:var(--color-surface-tertiary,rgba(127,127,127,.12));cursor:pointer;-webkit-tap-highlight-color:transparent}" +
      ".cnc-mnav-btn span{display:block;width:20px;height:1.5px;margin:0;background:var(--color-text,#fff);transition:all .3s cubic-bezier(.16,1,.3,1);transform-origin:center;transform:translateZ(0);backface-visibility:hidden}" +
      ".cnc-mnav-btn.active span:nth-child(1){transform:translateY(6.5px) rotate(45deg)}" +
      ".cnc-mnav-btn.active span:nth-child(2){opacity:0}" +
      ".cnc-mnav-btn.active span:nth-child(3){transform:translateY(-6.5px) rotate(-45deg)}" +
      "main.sm8f7 aside._1qzLV{left:0!important;right:0!important;width:auto!important;max-width:none!important;padding:56px 12px 0!important;background:var(--color-surface,#0d0d0d)!important;opacity:0;visibility:hidden;transform:translateY(-12px);overflow-y:auto!important;" +
      "transition:opacity .25s cubic-bezier(.16,1,.3,1),transform .25s cubic-bezier(.16,1,.3,1),visibility 0s .25s!important}" +
      "main.sm8f7[data-mobile-menu=visible] aside._1qzLV{opacity:1;visibility:visible;transform:none;transition:opacity .25s cubic-bezier(.16,1,.3,1),transform .25s cubic-bezier(.16,1,.3,1),visibility 0s!important}" +
      "main.sm8f7[data-mobile-menu=visible] aside._1qzLV>*{opacity:1;transform:none}" +
      "main.sm8f7 aside._1qzLV .CO5li[data-sidebar-collapsible]{position:relative!important;left:0!important;top:0!important;width:100%!important;max-width:none!important;height:auto!important;min-height:100%}" +
      "main.sm8f7 aside._1qzLV ._3eq3b{position:relative!important;left:0!important;width:auto!important;max-width:none!important;margin:0 -12px!important}" +
      "main.sm8f7 aside._1qzLV .HPtRB{width:100%!important;height:44px}" +
      "main.sm8f7 aside._1qzLV button.O3ygq.FzNxy{display:none!important}" +
      "body.cnc-mnav-open{overflow:hidden}" +
      "}" +
      "._1xLkN:has(.cnc-trusted) .CtBQA{min-width:0;flex:1 1 0%}" +
      ".cnc-trusted{display:inline-flex;flex:none;margin:0 18px 0 8px;color:#2f7df6;filter:drop-shadow(0 0 4px rgba(47,125,246,.45))}" +
      "[data-theme=dark] .cnc-trusted{color:#6ba8ff;filter:drop-shadow(0 0 5px rgba(107,168,255,.55))}" +
      "@media (min-width:768px){main.sm8f7[data-sidebar=collapsed] .cnc-trusted{display:none}}" +
      ".cnc-theme-btn{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;margin-left:4px;border:0;border-radius:8px;background:transparent;color:var(--color-text-secondary,inherit);cursor:pointer}" +
      ".cnc-theme-btn:hover{background:var(--color-background-primary-soft,rgba(127,127,127,.12));color:var(--color-text,inherit)}" +
      "section._3s6q5.y5pFn .OQedc:empty::before{content:'" + tr("暂无更新") + "';display:block;padding:12px 0;color:var(--color-text-secondary,#888);font-size:14px}" +
      /* overview sparkline 穿模：卡片内强制裁切 */
      // ⚠ 不要给 .recharts-wrapper / svg 设 max-width：它们的父级是 recharts 那层
      // width:0;height:0 的测量容器，百分比会解析成 0，整张图直接消失。
      ".Z5hMp .wfoF9,.Z5hMp .ZhrJy,.Z5hMp .recharts-responsive-container{overflow:hidden!important;max-width:100%!important}";
    document.head.appendChild(s);
  }

  function mapIndexThemeToOai(raw) {
    if (raw === "light") return "light";
    if (raw === "dark" || raw === "warm" || raw === "blue") return "dark";
    return null;
  }

  function resolveTheme() {
    try {
      var fromIndex = mapIndexThemeToOai(localStorage.getItem(THEME_KEY_INDEX));
      if (fromIndex) return fromIndex;
      var fromOai = localStorage.getItem(THEME_KEY_OAI);
      if (fromOai === "light" || fromOai === "dark") return fromOai;
    } catch (e) {}
    return "dark";
  }

  function applyTheme(theme) {
    var root = document.documentElement;
    root.style.colorScheme = theme === "light" ? "light" : "dark";
    if (theme === "light") {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
    } else {
      root.classList.add("dark");
      root.setAttribute("data-theme", "dark");
    }
    try {
      localStorage.setItem(THEME_KEY_OAI, theme);
      localStorage.setItem(THEME_KEY_INDEX, theme);
    } catch (e) {}
    var btn = document.getElementById("cnc-theme-toggle");
    if (btn) {
      btn.setAttribute("aria-label", theme === "dark" ? "切换到浅色" : "切换到深色");
      btn.title = theme === "dark" ? "浅色模式" : "深色模式";
    }
  }

  function wireThemeToggle() {
    applyTheme(resolveTheme());
    var host =
      document.querySelector("button.O3ygq.FzNxy") &&
      document.querySelector("button.O3ygq.FzNxy").parentElement;
    if (!host || document.getElementById("cnc-theme-toggle")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "cnc-theme-toggle";
    btn.className = "cnc-theme-btn";
    btn.setAttribute("data-cancri-theme-toggle", "1");
    btn.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path d="M12 3a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V4a1 1 0 0 1 1-1Zm0 15a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1Zm9-6a1 1 0 0 1-1 1h-1a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1ZM5 12a1 1 0 0 1-1 1H3a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1Zm12.95 6.364a1 1 0 0 1-1.414 0l-.707-.707a1 1 0 0 1 1.414-1.414l.707.707a1 1 0 0 1 0 1.414ZM7.757 7.757a1 1 0 0 1-1.414 0l-.707-.707A1 1 0 0 1 7.05 5.636l.707.707a1 1 0 0 1 0 1.414Zm9.9-2.121a1 1 0 0 1 0 1.414l-.708.707A1 1 0 1 1 15.535 6.343l.707-.707a1 1 0 0 1 1.415 0ZM7.05 18.364a1 1 0 0 1 0-1.414l.707-.707a1 1 0 1 1 1.414 1.414l-.707.707a1 1 0 0 1-1.414 0ZM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z"/></svg>';
    host.appendChild(btn);
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
    applyTheme(resolveTheme());
  }

  function wireMobileMenu() {
    var main = document.querySelector("main.sm8f7");
    if (!main || document.getElementById("cnc-mnav-btn")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "cnc-mnav-btn";
    btn.className = "cnc-mnav-btn";
    btn.setAttribute("aria-label", "打开导航");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = "<span></span><span></span><span></span>";
    document.body.appendChild(btn);

    function setOpen(open) {
      main.setAttribute("data-mobile-menu", open ? "visible" : "hidden");
      btn.classList.toggle("active", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
      document.body.classList.toggle("cnc-mnav-open", open);
    }
    function isOpen() {
      return main.getAttribute("data-mobile-menu") === "visible";
    }
    btn.addEventListener("click", function () { setOpen(!isOpen()); });
    // 点了导航链接就收起（同页锚点不会触发跳转，也要关）
    var aside = main.querySelector("aside._1qzLV");
    if (aside) {
      aside.addEventListener("click", function (e) {
        if (e.target.closest && e.target.closest("a[href]") && isOpen()) setOpen(false);
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) setOpen(false);
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 768 && isOpen()) setOpen(false);
    });
  }

  function wireSidebarCollapse() {
    var main = document.querySelector("main.sm8f7[data-sidebar]");
    var btn = document.querySelector("button.O3ygq.FzNxy");
    if (!main || !btn || btn.dataset.cncCollapseWired === "1") return;
    btn.dataset.cncCollapseWired = "1";
    btn.setAttribute("aria-label", tr("收起侧边栏"));

    var animTimer = 0;
    function setCollapsed(collapsed, instant) {
      clearTimeout(animTimer);
      if (instant) {
        main.classList.add("cnc-sb-noanim");
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { main.classList.remove("cnc-sb-noanim"); });
        });
      } else {
        // 只在过渡期间挂右缘遮罩；静止的 56px rail 上挂着会把图标右半边淡掉
        main.classList.add("cnc-sb-anim");
        animTimer = setTimeout(function () { main.classList.remove("cnc-sb-anim"); }, 540);
      }
      main.setAttribute("data-sidebar", collapsed ? "collapsed" : "expanded");
      btn.setAttribute("aria-label", collapsed ? "展开侧边栏" : "收起侧边栏");
      try {
        localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "expanded");
      } catch (e) {}

    }

    var saved = null;
    try {
      saved = localStorage.getItem(SIDEBAR_KEY);
    } catch (e) {}
    if (saved === "collapsed" || saved === "expanded") {
      setCollapsed(saved === "collapsed", true);
    }

    btn.addEventListener(
      "click",
      function (e) {
        e.preventDefault();
        e.stopPropagation();
        var now = main.getAttribute("data-sidebar") === "collapsed";
        setCollapsed(!now);
      },
      true
    );
  }

  function clearUpdatesSection() {
    if (PAGE !== "overview") return;
    document.querySelectorAll("section._3s6q5.y5pFn .OQedc").forEach(function (box) {
      box.innerHTML = "";
    });
  }

  function rewriteActionLinks(card, modelId) {
    var links = card.querySelectorAll("a");
    if (links[0]) {
      links[0].setAttribute("href", "/api/docs/models/detail/?model=" + encodeURIComponent(modelId));
      links[0].removeAttribute("target");
      links[0].removeAttribute("rel");
      // keep icon, replace trailing text
      var nodes = Array.prototype.slice.call(links[0].childNodes);
      nodes.forEach(function (n) {
        if (n.nodeType === 3) n.nodeValue = "";
      });
      links[0].appendChild(document.createTextNode(" 模型详情"));
    }
    if (links[1]) {
      links[1].setAttribute("href", "/api/docs/models/detail/?model=" + encodeURIComponent(modelId) + "#use-in-api");
      links[1].removeAttribute("target");
      links[1].removeAttribute("rel");
      var nodes2 = Array.prototype.slice.call(links[1].childNodes);
      nodes2.forEach(function (n) {
        if (n.nodeType === 3) n.nodeValue = "";
      });
      links[1].appendChild(document.createTextNode(" 调用示例"));
    }
  }

  function patchFeaturedModels() {
    if (PAGE !== "overview") return;
    var grid = document.querySelector("section._3s6q5 ._7Yo0u");
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".F9uU-"));
    if (!cards.length) return;

    // Keep first N card shells (icons), drop extras
    FEATURED_MODELS.forEach(function (m, i) {
      var card = cards[i];
      if (!card) {
        card = cards[0].cloneNode(true);
        grid.appendChild(card);
      }
      card.setAttribute("aria-label", m.name);
      card.setAttribute("data-interactive", "true");
      card.setAttribute("role", "group");
      var icon = card.querySelector(".j5-Lg");
      if (icon && !icon.querySelector("img")) {
        var logo = document.createElement("img");
        logo.alt = ""; logo.width = logo.height = 26;
        logo.src = m.id.startsWith("gpt-") ? "/chat/openai.svg" : "/chat/claude-color.svg";
        logo.className = m.id.startsWith("gpt-") ? "cnc-openai-icon" : "";
        icon.replaceChildren(logo);
      }
      var title = card.querySelector("h6.Ai6pw");
      var desc = card.querySelector("p.RBw-C");
      if (title) title.textContent = m.name;
      if (desc) desc.remove();
      var groups = card.querySelectorAll(".j4lZ6");
      if (groups[0]) groups[0].setAttribute("aria-label", m.name + " · " + tr("模型详情"));
      if (groups[1]) groups[1].setAttribute("aria-label", m.name + " · " + tr("调用示例"));
      rewriteActionLinks(card, m.id);
    });
    // remove leftover cards beyond featured set
    Array.prototype.slice
      .call(grid.querySelectorAll(".F9uU-"))
      .slice(FEATURED_MODELS.length)
      .forEach(function (n) {
        n.remove();
      });
  }

  function patchActionCtasEverywhere() {
    document.querySelectorAll("a").forEach(function (a) {
      var t = (a.textContent || "").replace(/\s+/g, " ").trim();
      if (t.indexOf("Explore in playground") >= 0 || t.indexOf("在对话中打开") >= 0) {
        // normalize label
        var href = a.getAttribute("href") || "";
        if (/models=/.test(href) || /index\.html/.test(href) || /^\/chat\/(?:[?#]|$)/.test(href)) {
          var nodes = Array.prototype.slice.call(a.childNodes);
          nodes.forEach(function (n) {
            if (n.nodeType === 3) n.nodeValue = "";
          });
          a.appendChild(document.createTextNode(" 在对话中打开"));
        }
      }
      if (t.indexOf("Read the docs") >= 0 || t.indexOf("了解怎么使用") >= 0) {
        var nodes2 = Array.prototype.slice.call(a.childNodes);
        nodes2.forEach(function (n) {
          if (n.nodeType === 3) n.nodeValue = "";
        });
        a.appendChild(document.createTextNode(" 了解怎么使用"));
      }
    });
  }


  async function boot() {
    ensureConsoleCss();
    injectConsoleChromeCss();
    applyTheme(resolveTheme());
    trimSidebar();
    wireStaticDismissers();
    wireSidebarCollapse();
    wireMobileMenu();
    wireThemeToggle();
    clearUpdatesSection();
    patchFeaturedModels();
    // 汉化必须赶在首帧之前，否则英文 dump 会先画一遍（同 model_detail 的 5.5 闪现）
    applyPageLocale();
    patchBuildWithCards();
    stripQuickStartClose();
    linkCancriCodeCard();
    patchActionCtasEverywhere();
    try {
      if (!window.PlatformAuth) throw new Error("supabase_not_loaded");
      var session = await PlatformAuth.requireSession({});
      if (!session) return;
      if (PAGE === "usage" || PAGE === "overview") window.ConsoleUsage.mount(PAGE, call);
      revealL10n();
      updateUserChip(session.user);

      var walletP = PAGE === "overview" || PAGE === "billing" || PAGE === "logs"
        ? call("get_quota_status", {}).catch(function () { return null; }) : Promise.resolve(null);
      var usageP = PAGE === "logs" ? call("api_my_usage", {}).catch(function () {
        return { usage: [] };
      }) : Promise.resolve(null);
      var keysP =
        PAGE === "keys"
          ? fetchKeys().catch(function () {
              return { keys: [] };
            })
          : Promise.resolve(null);
      // 日志页的「今日概览」要今天的充值订单；其它页不拉，别白花一次请求
      var ordersP =
        PAGE === "logs"
          ? call("list_my_orders", {}).catch(function () {
              return null;
            })
          : Promise.resolve(null);

      var walletRes = await walletP;
      var usageRes = await usageP;
      var keysRes = await keysP;
      var ordersRes = await ordersP;

      applyWallet(walletRes && walletRes.wallet);

      var usage = (usageRes && usageRes.usage) || [];


      // 建 Key 弹窗：密钥页当然要，概览页的「1. Create an API key」上手清单按钮
      // 在 2026-08-20 之前是**没接线的死按钮**（wireCreateKeyButton 只在 keys 页调），
      // 用户按了没反应。这里一并接上；renderKeysList 在概览页找不到挂载点会自己 return。
      if (PAGE === "keys" || PAGE === "overview") {
        wireCreateKeyModal();
        if (PAGE === "keys") {
          renderKeysList(keysRes);
          wireKeyFilters();
          startKeyLive();
        }
      }
      if (PAGE === "logs") {
        wireLogTabs();
        wireLogFilters();
        renderLogsList(usage);
        lastToday = [
          ordersRes && ordersRes.orders,
          (ordersRes && ordersRes.wallet) || (walletRes && walletRes.wallet),
          ordersRes && ordersRes.ledger,
        ];
        renderTodayPanel(lastToday[0], lastToday[1], lastToday[2]);
        startLiveLogs();
      }

      applyPageLocale();
      patchBuildWithCards();
      stripQuickStartClose();
      linkCancriCodeCard();
      patchActionCtasEverywhere();
      // locale may recreate English CTA leftovers — re-assert featured cards
      patchFeaturedModels();
      clearUpdatesSection();
    } catch (e) {
      if (e && e.message === "supabase_not_loaded") {
        var login =
          (document.body && document.body.getAttribute("data-login-url")) ||
          "/chat/";
        if (window.PlatformAuth) PlatformAuth.redirectToLogin();
        else window.location.replace(login + "?next=" + encodeURIComponent(location.pathname + location.search + location.hash));
        return;
      }
      revealL10n();
    }
  }

  // 2026-08-15：把用户芯片实现导出成单一来源。
  // oai-billing.js 原本自带一份 updateUserChip（只显示 @ 前缀、无复制），
  // 与本文件这份并存 = 同一 UI 两套行为，结算页和其它控制台页表现不一致。
  // billing.html 同时加载本文件与 oai-billing.js，故让后者直接复用这里的实现。
  window.CancriConsoleChip = { update: updateUserChip };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
