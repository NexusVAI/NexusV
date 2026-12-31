(function (lang) {
  "use strict";
  if (!lang) return;
  lang.register({
    "联系我们 | NexusVAI API": "Contact us | NexusVAI API",
    "向 NexusVAI 提交工单或反馈，我们会通过你的注册邮箱回复。注册即可创建 API Key。": "Send NexusVAI a support request or feedback. We'll reply to your account email. You can create an API key as soon as you sign up.",
    "切换语言": "Switch language",
    "切换主题": "Switch theme",
    "社交链接": "Social links",
    "搜索": "Search",
    "菜单": "Menu",
    "控制台": "Console",
    "联系我们": "Contact us",
    "提交工单或反馈，我们会通过你的注册邮箱回复。需要 API？": "Send a support request or feedback. We'll reply to your account email. Need API access?",
    "直接创建 Key": "Create an API key",
    "说明": "Before you submit",
    "注册即可直接创建 API Key，无需审核": "You can create an API key as soon as you sign up.",
    "付费订阅仍走人工审批，请附上订单号": "We review paid subscriptions manually. Include your order number.",
    "账号被封请走申诉入口，不要在此重复提单": "If your account is suspended, use the appeal form instead.",
    "一般 1–2 个工作日内回复，同时最多 3 张未处理工单": "We usually reply within 1–2 business days. You can have up to 3 open tickets.",
    "接入数十个企业级的 AI，例如": "Explore models from providers including",
    "正在加载表单": "Loading form",
    "工单类型": "Ticket type",
    "从下拉列表中选择一项。": "Select a topic",
    "账号问题": "Account",
    "计费与订单": "Billing and orders",
    "API 使用": "API usage",
    "模型效果": "Model quality",
    "Bug 反馈": "Bug report",
    "建议与其他": "Suggestions and other topics",
    "回复邮箱（注册邮箱）": "Account email for replies",
    "相关订单号（选填，付费订阅请填）": "Order number (optional unless you have a paid subscription)",
    "问题描述": "Description",
    "请尽量写清楚：你做了什么、期望什么、实际发生什么，有报错请粘贴原文。": "What did you do? What did you expect, and what happened? Include any error messages.",
    "提交": "Submit",
    "如有其他问题，请访问": "For other questions, visit the",
    "帮助中心": "Help Center",
    "前往控制台 · API 密钥": "Manage API keys",
    "依赖脚本加载失败，请检查网络后刷新。": "Couldn't load the form. Check your connection and refresh.",
    "最近的工单": "Recent tickets",
    "待处理": "Pending",
    "已处理": "Resolved",
    "已关闭": "Closed",
    "读取工单状态失败，请稍后刷新。": "Couldn't load ticket status. Refresh and try again.",
    "请选择工单类型。": "Select a ticket type.",
    "请填写问题描述（至少 2 个字符）。": "Enter a description of at least 2 characters.",
    "提交中…": "Submitting…",
    "已提交，我们会通过注册邮箱回复你。": "Ticket submitted. We'll reply to your account email.",
    "提交失败": "Couldn't submit your ticket. Try again.",
    "请先登录再提交工单。": "Log in to submit a ticket.",
    "暂仅支持 QQ 邮箱或 Foxmail 邮箱登录。": "Use a QQ Mail or Foxmail address to log in.",
    "访问被拒绝": "Access denied",
    "请求过于频繁，请稍后再试。": "Too many requests. Try again later.",
    "服务暂时不可用，请稍后重试。": "Service unavailable. Try again later.",
    "数据库查询额度已耗尽，请稍后重试。": "Query limit reached. Try again later.",
    "您的账户因违反使用条款已被封禁。如有疑问请联系支持。": "Account suspended for violating the terms of use. Contact support for help.",
    "请填写工单内容（至少 2 个字符）。": "Enter a description of at least 2 characters.",
    "提交过于频繁，请稍后再试。": "Too many submissions. Try again later.",
    "你已有 3 张待处理工单，请等待回复。": "You have 3 open tickets. Wait for a reply before submitting another."
  });

  document.addEventListener("DOMContentLoaded", function () {
    const meta = Array.from(document.querySelectorAll('meta[name$="description"],meta[property$="description"],meta[name="twitter:title"],meta[property="og:title"]'), el => [el, el.content]);
    function sync() {
      meta.forEach(([el, source]) => { el.content = lang.t(source); });
      document.querySelectorAll('a[data-i18n="nav.developer"]').forEach(a => { a.href = lang.pick("/api/", "/api/en/"); });
    }
    sync();
    window.addEventListener("nexus:components-injected", sync);
    lang.onChange(sync);
  });
})(window.NexusLang);
