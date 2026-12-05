// 2026-07-10 业务数据迁至 Aiven：浏览器只访问 CF Gateway，不直连数据库或 Auth 源站。
window.__SUPABASE_URL__ = 'https://chat.nexusvai.xyz';
// supabase-js 初始化仍需 apikey；Gateway 使用当前 Auth Shim 校验 Authorization JWT。
window.__SUPABASE_ANON_KEY__ = 'neon-auth-via-cf-shim';

// ── 首尔边缘中继（2026-08-29）─────────────────────────────────────────
// 国内直连时 Cloudflare 把请求交给阿姆斯特丹 colo（实测 24/24 次），握手要
// 三个 RTT × 235ms。首尔那台机器终结 TLS 后用长连接回 CF，实测网关 TTFB
// 中位数 829ms → 477ms（每个 RTT 省 127ms，长连接下每个请求都省）。
//
// ⛔ 这个值只喂给「网关调用」（chat / gen-title / user-memory）。
//    **登录必须继续走 __SUPABASE_URL__** —— Turnstile 的机房判定、auth 的
//    机房档 IP 配额、同网段上限都读 request.cf.asn / cf-ipcountry，那是
//    Cloudflare 对 TCP 连接来源生成的，无法用 header 转发。让 /auth/v1/*
//    走中继 = 国内真人全被判成机房出口并强制人机验证，而他们恰恰加载不了
//    challenges.cloudflare.com → 登录锁死。
//
// 止血有两层，2026-08-29 审计后补齐：
//   1. 运行时（自动、不需要人在线）：中继请求一旦网络层失败或返回 nginx 自己的
//      HTML 错误页，chat/src/main.js 的 gatewayFetch() 立刻打开熔断（sessionStorage
//      记 5 分钟），之后所有网关调用自动改打 __SUPABASE_URL__。
//   2. 人工（永久关闭）：把下面这行改成 undefined 或删掉。
//      ⚠️ 这条路径**不是即时的**：本文件 Cache-Control: max-age=600 且 CF 会缓存，
//      所以改完要 purge CF + bump 引用它的 index.html / claude.html 里的 ?v=，
//      否则最坏要等 CF 10 分钟 + 浏览器 10 分钟。优先依赖第 1 层。
window.__GATEWAY_URL__ = 'https://cn.nexusvai.xyz';

// ── 统一中继优先网关调用助手（2026-12-05：供 chat / claude_ui / api / console 共用）──
// 仅用于允许走首尔中继的路径（/functions/v1/{chat-gateway,api-gateway,gen-title,user-memory} 与 /v1/*）；
// /auth/v1/* 与媒体大文件继续直连 __SUPABASE_URL__。
(function () {
  var BREAKER_KEY = 'cancri_relay_down_until';
  var BREAKER_MS = 5 * 60 * 1000;
  var MEDIA_RE = /"endpoint"\s*:\s*"(?:image|video|media-download|voice_transcribe)"/;

  function trimSlash(s) {
    return String(s || '').trim().replace(/\/+$/, '');
  }
  function directBase() {
    return trimSlash(window.__SUPABASE_URL__) || 'https://chat.nexusvai.xyz';
  }
  function relayBase() {
    return trimSlash(window.__GATEWAY_URL__);
  }
  function relayDown() {
    try {
      var until = Number(sessionStorage.getItem(BREAKER_KEY) || 0);
      return Number.isFinite(until) && Date.now() < until;
    } catch (_e) {
      return false;
    }
  }
  function markRelayDown(reason) {
    try {
      sessionStorage.setItem(BREAKER_KEY, String(Date.now() + BREAKER_MS));
    } catch (_e) {}
    try { console.warn('[edge-relay] 已切回直连，原因:', reason); } catch (_e) {}
  }
  function clearRelayBreaker() {
    try { sessionStorage.removeItem(BREAKER_KEY); } catch (_e) {}
  }
  function looksLikeRelayOutage(resp) {
    if (!resp) return true;
    if (resp.headers && resp.headers.get('x-cancri-relay-error') === '1') return true;
    if (resp.status < 400) return false;
    var ct = (resp.headers && resp.headers.get('content-type')) || '';
    return ct.indexOf('json') === -1;
  }

  window.__cancriGatewayBaseUrl = function () {
    var r = relayBase();
    return r && !relayDown() ? r : directBase();
  };
  window.__cancriGatewayFetch = async function (pathOrUrl, options, meta) {
    var opts = options || {};
    var m = meta || {};
    var relay = relayBase();
    var direct = directBase();
    var raw = String(pathOrUrl || '');
    var path = raw;
    if (relay && raw.indexOf(relay) === 0) path = raw.slice(relay.length);
    else if (direct && raw.indexOf(direct) === 0) path = raw.slice(direct.length);
    else if (/^https?:\/\//i.test(raw)) return fetch(raw, opts);

    var wantsDirect = Boolean(m.direct) || (typeof opts.body === 'string' && MEDIA_RE.test(opts.body.slice(0, 512)));
    if (!relay || wantsDirect || relayDown()) {
      try {
        return await fetch(direct + path, opts);
      } catch (err) {
        if (!wantsDirect && relayDown() && !(err && err.name === 'AbortError')) clearRelayBreaker();
        throw err;
      }
    }

    var resp;
    try {
      resp = await fetch(relay + path, opts);
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      markRelayDown((err && err.name) || 'network_error');
      if (m.idempotent) {
        try {
          return await fetch(direct + path, opts);
        } catch (err2) {
          if (!(err2 && err2.name === 'AbortError')) clearRelayBreaker();
          throw err2;
        }
      }
      throw err;
    }
    if (looksLikeRelayOutage(resp)) {
      markRelayDown('relay_http_' + resp.status);
      if (m.idempotent) return fetch(direct + path, opts);
    }
    return resp;
  };
})();
// 2026-06-20 满月故事墙活动已结束（只读存档）
window.__CELEBRATE_WALL_CLOSED__ = true;
// Cloudflare Turnstile site key for the login captcha widget.
// Site keys are public by design; the matching secret never leaves the server.
window.__LOGIN_TURNSTILE_SITE_KEY__ = '0x4AAAAAADz30V0GTFqJCwZO';
