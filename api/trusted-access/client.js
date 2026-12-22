/* 申请页与六个控制台页面共用。一次只跟踪当前账号，不持久化资料或资格。 */
(function (win) {
  "use strict";

  var statuses = ["none", "pending", "approved", "rejected", "revoked"];

  function account(session) {
    if (!win.PlatformAuth.isValidSession(session) || !session.access_token) return null;
    var user = session.user;
    if (!user.id || user.id === "local-preview") return null;
    return { id: user.id, email: user.email || "" };
  }

  function canApply(data) {
    return !!data && data.enabled === true && !data.active &&
      ["none", "rejected", "revoked"].includes(data.status);
  }

  function valid(data, id) {
    return data && data.ok === true && data.account_id === id && statuses.includes(data.status) &&
      typeof data.enabled === "boolean" && typeof data.active === "boolean" &&
      (!data.active || (data.enabled && data.status === "approved")) &&
      Number.isSafeInteger(data.version) && data.version >= 0 &&
      (data.status === "none" ? data.application === null && data.version === 0 :
        typeof data.application === "string" && !!data.application);
  }

  function watch(render) {
    var auth = win.PlatformAuth;
    var user = null;
    var latest = null;
    var attempt = null;
    var inflight = null;
    var paused = false;

    function cancel() {
      if (inflight) inflight.controller.abort();
      inflight = null;
    }

    function reset(phase) {
      cancel();
      user = latest = attempt = null;
      render({ phase: phase, clear: true });
    }

    function refresh() {
      if (!paused && !document.hidden && !inflight) run(null);
    }

    function changed() {
      reset("checking");
      // 不在鉴权回调的锁内再次调用 getSession。
      setTimeout(refresh, 0);
    }

    async function run(form, conflict) {
      // 提交可取代在途的进度查询；进度查询不能打断提交。
      if (form && (!user || !user.email || !canApply(latest) || (inflight && inflight.saving))) return;
      cancel();
      var op = { saving: !!form, controller: new AbortController() };
      inflight = op;
      if (form) render({ phase: "saving", user: user, data: latest });
      var timer;
      try {
        var session = await auth.getSession(6000);
        if (inflight !== op) return;
        var current = account(session);
        if (!current) return reset("login");
        if (user && current.id !== user.id) return changed();
        user = current;
        var body = { endpoint: "get_trusted_access", __auth_token: session.access_token };
        if (form) {
          if (!current.email) return changed();
          if (!attempt) attempt = crypto.randomUUID();
          body.endpoint = "trusted_access_apply";
          body.request_id = attempt;
          body.previous_application = latest.application;
          body.previous_version = latest.version;
          body.form = form;
        }
        timer = setTimeout(function () { op.controller.abort(); }, 15000);
        var res = await win.__cancriGatewayFetch("/functions/v1/chat-gateway", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: win.__SUPABASE_ANON_KEY__ },
          cache: "no-store",
          signal: op.controller.signal,
          body: JSON.stringify(body),
        }, { idempotent: !form });
        var data = await res.json().catch(function () { return null; });
        if (inflight !== op) return;
        // 请求期间另一个标签页可能已换号。不能只比对发出请求时的身份。
        var confirmed = account(await auth.getSession(6000));
        if (inflight !== op) return;
        if (!confirmed || res.status === 401) return reset("login");
        if (confirmed.id !== current.id) return changed();
        user = confirmed;
        if (res.status === 409 && !conflict) {
          attempt = null;
          render({ phase: "checking", clear: true });
          return run(null, true);
        }
        if (!res.ok) throw Object.assign(new Error(), { status: res.status, detail: data && data.message });
        if (!valid(data, current.id) || (latest && latest.application === data.application && data.version < latest.version)) {
          return reset("error");
        }
        var updated = latest && (latest.application !== data.application || latest.version !== data.version);
        if (form || updated) attempt = null;
        latest = data;
        render({ phase: "ready", user: user, data: data, clear: !!(form || updated), conflict: conflict });
      } catch (err) {
        if (inflight !== op) return;
        render({ phase: form ? "retry" : "error", user: user, data: form ? latest : null,
          status: err.status, detail: err.detail });
      } finally {
        clearTimeout(timer);
        if (inflight === op) inflight = null;
      }
    }

    function hide() {
      if (!inflight || !inflight.saving) cancel();
      render({ phase: "hidden" });
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) hide();
      else refresh();
    });
    win.addEventListener("focus", refresh);
    win.addEventListener("pagehide", function () { paused = true; reset("checking"); });
    win.addEventListener("pageshow", function (ev) {
      if (ev.persisted) { paused = false; refresh(); }
    });
    win.addEventListener("storage", function (ev) {
      if (!ev.key || ev.key === "cancri_supabase_auth") { hide(); refresh(); }
    });
    try {
      auth.getSupabase().auth.onAuthStateChange(function (event, session) {
        if (event === "INITIAL_SESSION") return;
        if (event === "SIGNED_OUT") return reset("login");
        var next = account(session);
        if (!next || !user || next.id !== user.id) changed();
        else if (event === "USER_UPDATED") setTimeout(refresh, 0);
      });
    } catch (_) { /* 依赖缺失时由 getSession 报错，仍可阅读介绍。 */ }
    refresh();
    setInterval(function () { if (user) refresh(); }, 60000);
    return {
      refresh: refresh,
      edited: function () { attempt = null; },
      submit: function (form) { return run(form); },
    };
  }

  win.TrustedAccess = { watch: watch, canApply: canApply };
})(window);
