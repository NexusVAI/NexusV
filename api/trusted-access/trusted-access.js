/* 可信用户访问计划。账号、审核结果和是否生效都以当前会话的服务端结果为准。 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById("ta-" + id); }
  var panel = byId("panel");
  var form = byId("form");
  var fields = byId("fields");
  var email = byId("email");
  var login = byId("login");
  var refresh = byId("refresh");
  var submit = byId("submit");
  var msg = byId("msg");
  var client;

  function showError(text) {
    msg.textContent = text;
    msg.className = text ? "cs-msg err" : "cs-msg";
  }

  function errorText(state) {
    if (state.status === 403) return "此账号暂时无法申请，请核对登录账号或联系支持。";
    if (state.status === 429) return "操作过于频繁，请稍后再试。";
    if (state.status === 503) return "服务暂时不可用，请稍后重试。";
    if (state.status === 400 || state.status === 422) return state.detail || "请检查申请内容后重试。";
    return state.phase === "retry" ? "未能确认提交结果。请刷新进度，或直接重试。" : "未能读取申请进度，请稍后重试。";
  }

  function progress(state) {
    var data = state.data;
    if (state.phase === "login") return ["登录后申请", "申请将绑定你的个人账号，登录后可在这里查看进度。"];
    if (state.phase === "error") return ["暂时无法确认进度", errorText(state)];
    if (!data) return ["申请进度", "正在核对账号与申请进度…"];
    if (data.active === true) return ["可信资格已生效", "审核已通过。你可以在控制台的个人账号旁看到可信用户标识。"];
    if (data.status === "approved") return ["审核已通过 · 暂未生效", "当前不享受可信用户权益，无需重复申请。"];
    if (data.status === "pending") return ["审核中", "已收到你的申请，无需重复提交。你可以随时回到本页查看结果。"];
    if (!data.enabled) return ["申请暂未开放", "请稍后再来查看。"];
    if (!state.user.email) return ["未找到注册邮箱", "请使用已绑定邮箱的个人账号登录后再申请。"];
    if (data.status === "rejected") return ["上次申请未通过", "请补充产品和使用场景等信息后重新申请。"];
    if (data.status === "revoked") return ["可信资格已撤销", "个人权益已停止。你可以重新填写资料并申请。"];
    return ["申请资料", "请核对注册邮箱，申请仅绑定当前登录账号。"];
  }

  function time(label, value) {
    if (!value || !Number.isFinite(Date.parse(value))) return "";
    var lang = window.NexusLang;
    return (lang ? lang.t(label) : label) + new Date(value).toLocaleString(lang ? lang.locale() : "zh-CN", { dateStyle: "medium", timeStyle: "short" });
  }

  // Update just the status copy, never reset an in-progress form on a language change.
  var latestState;
  function updateProgress() {
    if (!latestState) return;
    var data = latestState.data;
    var copy = progress(latestState);
    byId("heading").textContent = copy[0];
    byId("detail").replaceChildren(latestState.conflict ? "申请状态已更新。" : "", copy[1]);
    var dates = byId("dates");
    dates.textContent = data ? [time("提交于 ", data.submitted_at), time("处理于 ", data.decided_at)].filter(Boolean).join(" · ") : "";
    dates.hidden = !dates.textContent;
  }
  if (window.NexusLang) window.NexusLang.onChange(updateProgress);

  function render(state) {
    var phase = state.phase;
    var data = state.data;
    var saving = phase === "saving";
    var editable = window.TrustedAccess.canApply(data) && !!state.user.email;
    if (state.clear) {
      form.reset();
      fields.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
      showError("");
    }
    panel.dataset.state = data ? data.status : phase;
    panel.classList.toggle("is-active", !!data && data.active === true);
    login.hidden = phase !== "login" && !(state.user && !state.user.email);
    refresh.hidden = phase === "login" || phase === "checking" || phase === "hidden" || saving;
    refresh.textContent = phase === "error" ? "重新读取" : "刷新进度";
    latestState = state;
    updateProgress();
    email.value = state.user && data ? state.user.email : "";
    form.hidden = !editable && phase !== "login" && phase !== "checking";
    fields.disabled = submit.disabled = !editable || saving;
    submit.textContent = saving ? "正在提交…" : data && (data.status === "rejected" || data.status === "revoked") ? "重新申请" : "提交申请";
    if (saving || !editable) showError("");
    if (phase === "retry") showError(errorText(state));
  }

  function normalizeWebsite(value) {
    if (!value) return "";
    if (/[\s\\]/.test(value) || /^[/?#]/.test(value)) return null;
    try {
      // 纯域名默认 HTTPS，不把其他协议或含账号密码的链接当作个人网站。
      var address = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : "https://" + value;
      var url = new URL(address);
      if (!/^https?:\/\/[^/]/i.test(address) || url.username || url.password) return null;
      return url.href;
    } catch (_) { return null; }
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (fields.disabled || !client) return;
    var values = {};
    var bad;
    var message;
    fields.querySelectorAll("[name]").forEach(function (field) {
      var value = field.value.trim();
      var error = "";
      if (field.required && !value) error = "请填写所有带 * 的必填项。";
      if (field.name === "website") {
        value = normalizeWebsite(value);
        if (value === null) error = "请输入有效的 HTTP 或 HTTPS 网站地址。";
      }
      if (field.name === "scale" && !["prelaunch", "under_1k", "1k_10k", "10k_100k", "100k_plus"].includes(value)) {
        error = "请选择产品规模。";
      }
      if (value && field.maxLength > 0 && value.length > field.maxLength) {
        error = (field.name === "website" ? "规范化后的网站地址" : "该项") + "不能超过 " + field.maxLength + " 个字符。";
      }
      field.setAttribute("aria-invalid", error ? "true" : "false");
      if (error && !bad) { bad = field; message = error; }
      values[field.name] = value;
    });
    if (bad) {
      showError(message);
      bad.focus();
      return;
    }
    client.submit(values);
  });

  form.addEventListener("input", function (ev) {
    if (!fields.disabled && client) client.edited();
    ev.target.removeAttribute("aria-invalid");
    showError("");
  });

  if (!window.TrustedAccess || !window.PlatformAuth) {
    byId("detail").textContent = "登录组件加载失败，请刷新页面后重试。";
    return;
  }
  login.addEventListener("click", function (ev) {
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    window.PlatformAuth.redirectToLogin();
  });
  render({ phase: "checking", clear: true });
  client = window.TrustedAccess.watch(render);
  refresh.addEventListener("click", client.refresh);
})();
