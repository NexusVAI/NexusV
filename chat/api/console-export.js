/* 控制台「导出账单」：拉 account_export 三段数据，浏览器内生成 .xlsx（无第三方依赖）。
 *
 * 账号一致性（工单：登出 A 再登入 B，导出会不会还是 A？）：
 *   - 不缓存任何导出数据，每次点击都重新请求；
 *   - 每一页请求前都重新读当前会话（PlatformAuth.getSession），而不是沿用点击那一刻的 token；
 *   - 网关每段响应都回 user_id，与开始导出时会话里的用户 id 逐页比对，
 *     中途换号（另一个标签页登录了别的账号）→ 立刻中止，不生成文件；
 *   - 文件名、首页「用户 ID / 邮箱」都用网关返回值，不用页面上显示的邮箱。
 * 安全：所有单元格按 inlineStr 写入并做 XML 转义；以 = + - @ 开头的文本前置 ' 防公式注入。
 */
(function (root) {
  "use strict";

  var GW = (root.__SUPABASE_URL__ || "https://chat.nexusvai.xyz") + "/functions/v1/chat-gateway";
  var PAGE_GAP_MS = 1100; // 网关 preflight 每用户 60 次/分钟，分页别贴着上限打
  var MAX_PAGES = 200;
  var locale = root.NexusLang ? root.NexusLang.locale() : "zh-CN";
  var timestamp = new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  function tr(text) { return root.NexusLang && text ? root.NexusLang.t(text) : text; }

  // ── 网络 ──────────────────────────────────────────────────────────
  async function currentSession() {
    var s = root.PlatformAuth && (await root.PlatformAuth.getSession(6000));
    if (!s || !s.access_token || !s.user || !s.user.id) throw codeError("not_logged_in", "登录已失效，请重新登录后再导出。");
    return s;
  }

  function codeError(code, msg) {
    var e = new Error(tr(msg));
    e.code = code;
    return e;
  }

  async function call(payload, expectUserId) {
    var s = await currentSession();
    if (expectUserId && s.user.id !== expectUserId) throw codeError("account_changed", "导出过程中登录账号已变化，已中止。");
    var r = await fetch(GW, {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      headers: { "Content-Type": "application/json", apikey: root.__SUPABASE_ANON_KEY__ },
      body: JSON.stringify(Object.assign({ endpoint: "account_export" }, payload, { __auth_token: s.access_token })),
    });
    var d = await r.json().catch(function () { return {}; });
    if (r.status === 429) {
      var wait = Number(r.headers.get("Retry-After")) || Number(d.retry_after) || 0;
      throw Object.assign(codeError("rate_limited", "导出太频繁，请稍后再试。"), { retryAfter: wait });
    }
    if (!r.ok) throw codeError(d.code || "export_failed", d.message || "导出失败，请稍后重试。");
    if (!d || d.user_id !== s.user.id || (expectUserId && d.user_id !== expectUserId)) {
      throw codeError("account_changed", "导出过程中登录账号已变化，已中止。");
    }
    return d;
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function pages(part, uid, onPage) {
    var rows = [];
    var cursor = null;
    for (var i = 0; i < MAX_PAGES; i++) {
      var d;
      try {
        d = await call({ part: part, cursor: cursor }, uid);
      } catch (e) {
        // 分页撞到每分钟限流：按 Retry-After 等一次再续，不从头来
        if (e.code === "rate_limited" && e.retryAfter > 0 && e.retryAfter <= 90) {
          await sleep(e.retryAfter * 1000);
          d = await call({ part: part, cursor: cursor }, uid);
        } else throw e;
      }
      rows = rows.concat(Array.isArray(d.rows) ? d.rows : []);
      onPage(rows.length);
      if (!d.next_cursor) return rows;
      cursor = d.next_cursor;
      await sleep(PAGE_GAP_MS);
    }
    throw codeError("too_large", "数据量过大，请联系客服导出。");
  }

  // ── 计算（口径与日志页 logs-table.js metrics() 一致）──────────────
  function n(v) { return typeof v === "number" && isFinite(v) ? v : null; }
  function cny(micro) { return micro == null ? null : Math.round(micro) / 1e6; }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 10000) / 100 : null; }

  function usageMetrics(r) {
    // [at, model, status, stream, effort, input, cached, cache_write, output, ttft_ms, latency_ms, charged_micro, key_name, ip]
    var input = n(r[5]), cached = n(r[6]), output = n(r[8]), ttft = n(r[9]), latency = n(r[10]);
    if (latency !== null && ttft !== null && ttft > latency) ttft = null;
    var hit = input > 0 && cached !== null && cached <= input ? cached / input * 100 : null;
    var speed = null;
    if (r[3] === true && latency !== null && ttft !== null && latency > ttft && output > 0) speed = output / ((latency - ttft) / 1000);
    else if ((r[3] === false || (r[3] === true && ttft !== null && latency === ttft)) && latency > 0 && output > 0) speed = output / (latency / 1000);
    return { input: input, cached: cached, write: n(r[7]), output: output, ttft: ttft, latency: latency, hit: hit, speed: speed, charged: n(r[11]) };
  }

  function summarize(rows) {
    var s = { calls: 0, ok: 0, input: 0, output: 0, cached: 0, write: 0, hitBase: 0, hitCached: 0, cost: 0, unknown: 0 };
    rows.forEach(function (r) {
      var m = usageMetrics(r);
      s.calls++;
      if (r[2] >= 200 && r[2] < 400) s.ok++;
      s.input += m.input || 0;
      s.output += m.output || 0;
      s.cached += m.cached || 0;
      s.write += m.write || 0;
      if (m.hit !== null) { s.hitBase += m.input; s.hitCached += m.cached; }
      if (m.charged === null) s.unknown++; else s.cost += m.charged;
    });
    s.tokens = s.input + s.output;
    s.hit = pct(s.hitCached, s.hitBase);
    return s;
  }

  // 本地时区显示（与控制台其它页一致），Excel 里是纯文本，不会被自动换算。
  function fmtTime(iso) {
    if (!iso) return null;
    var d = new Date(iso);
    if (!isFinite(d.getTime())) return null;
    return timestamp.format(d);
  }

  // ── 工作表数据 ────────────────────────────────────────────────────
  function buildSheets(acct, usage, ledger) {
    var s = summarize(usage);
    var overview = [
      ["账户概览", null],
      ["用户 ID", acct.user_id],
      ["邮箱", acct.email],
      ["注册日期", fmtTime(acct.registered_at)],
      ["导出时间", fmtTime(acct.generated_at)],
      [null, null],
      ["钱包", null],
      ["当前余额（元）", cny(acct.balance_micro)],
      ["欠费（元）", cny(acct.debt_micro)],
      ["累计充值（元）", cny(acct.cumulative_recharge_micro)],
      ["总消耗额（元）", cny(acct.spent_micro)],
      ["今日消耗（元）", cny(acct.today_spent_micro)],
      ["流水条数", ledger.length],
      [null, null],
      ["API 请求合计", null],
      ["总请求次数", s.calls],
      ["成功次数", s.ok],
      ["失败次数", s.calls - s.ok],
      ["总 Token", s.tokens],
      ["输入 Token", s.input],
      ["输出 Token", s.output],
      ["缓存读取 Token", s.cached],
      ["缓存写入 Token", s.write],
      ["缓存命中率（%）", s.hit],
      ["API 扣费合计（元）", cny(s.cost)],
      ["平均每次请求 Token", s.calls ? Math.round(s.tokens / s.calls) : null],
      ["平均每次请求扣费（元）", s.calls - s.unknown > 0 ? Math.round(s.cost / (s.calls - s.unknown)) / 1e6 : null],
    ];
    if (s.unknown) overview.push(["扣费未记录的请求", s.unknown]);
    // Only translate known labels, never the email, model IDs or user-supplied key names.
    overview.forEach(function (row) { row[0] = tr(row[0]); });

    var byModel = {};
    usage.forEach(function (r) { (byModel[r[1] || "—"] = byModel[r[1] || "—"] || []).push(r); });
    var models = [["模型", "请求次数", "成功次数", "总 Token", "输入 Token", "输出 Token", "缓存读取 Token", "缓存写入 Token", "缓存命中率（%）", "扣费（元）", "平均每次 Token", "平均每次扣费（元）"]];
    Object.keys(byModel).map(function (k) { var x = summarize(byModel[k]); x.model = k; return x; })
      .sort(function (a, b) { return b.cost - a.cost || b.tokens - a.tokens; })
      .forEach(function (x) {
        models.push([x.model, x.calls, x.ok, x.tokens, x.input, x.output, x.cached, x.write, x.hit, cny(x.cost),
          x.calls ? Math.round(x.tokens / x.calls) : null, x.calls - x.unknown > 0 ? Math.round(x.cost / (x.calls - x.unknown)) / 1e6 : null]);
      });

    var requests = [["时间", "模型", "状态码", "结果", "模式", "推理强度", "输入 Token", "缓存读取 Token", "缓存写入 Token", "输出 Token", "总 Token",
      "缓存命中率（%）", "首字（秒）", "耗时（秒）", "速度（token/s）", "扣费（元）", "密钥昵称", "请求 IP"]];
    usage.forEach(function (r) {
      var m = usageMetrics(r);
      requests.push([fmtTime(r[0]), r[1], r[2], r[2] == null ? null : tr(r[2] >= 200 && r[2] < 400 ? "成功" : "失败"),
        r[3] === true ? tr("流式") : r[3] === false ? tr("非流") : null, r[4], m.input, m.cached, m.write, m.output,
        m.input == null && m.output == null ? null : (m.input || 0) + (m.output || 0),
        m.hit == null ? null : Math.round(m.hit * 100) / 100,
        m.ttft == null ? null : Math.round(m.ttft) / 1000, m.latency == null ? null : Math.round(m.latency) / 1000,
        m.speed == null ? null : Math.round(m.speed * 10) / 10, cny(m.charged), r[12], r[13]]);
    });

    var flows = [["时间", "类型", "变动（元）", "变动后余额（元）", "模型"]];
    ledger.forEach(function (r) { flows.push([fmtTime(r[0]), tr(r[1]), cny(r[2]), cny(r[3]), r[4]]); });
    [models, requests, flows].forEach(function (rows) { rows[0] = rows[0].map(tr); });

    return [
      { name: tr("账户概览"), overview: true, rows: overview, widths: [33, 44] },
      { name: tr("按模型"), rows: models, widths: [30, 12, 12, 14, 14, 15, 19, 19, 19, 12, 18, 20] },
      { name: tr("请求明细"), rows: requests, widths: [24, 28, 12, 10, 14, 19, 14, 19, 19, 15, 13, 19, 10, 14, 18, 12, 14, 18] },
      { name: tr("钱包流水"), rows: flows, widths: [24, 25, 14, 20, 28] },
    ];
  }

  // ── XLSX 写入（store 模式 zip，单元格一律 inlineStr / 数字）─────────
  function xml(s) {
    return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function safeText(v) {
    var s = String(v);
    return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  }
  function colName(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

  function sheetXml(sheet) {
    var out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'];
    sheet.widths.forEach(function (w, i) { out.push('<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'); });
    out.push("</cols><sheetData>");
    sheet.rows.forEach(function (row, ri) {
      var cells = [];
      row.forEach(function (v, ci) {
        if (v === null || v === undefined || v === "") return;
        var ref = colName(ci) + (ri + 1);
        var bold = ri === 0 || (sheet.overview && row[1] == null) ? ' s="1"' : "";
        if (typeof v === "number" && isFinite(v)) cells.push('<c r="' + ref + '"' + bold + "><v>" + v + "</v></c>");
        else cells.push('<c r="' + ref + '" t="inlineStr"' + bold + '><is><t xml:space="preserve">' + xml(safeText(v)) + "</t></is></c>");
      });
      out.push('<row r="' + (ri + 1) + '">' + cells.join("") + "</row>");
    });
    out.push("</sheetData></worksheet>");
    return out.join("");
  }

  function workbookFiles(sheets) {
    var files = {};
    files["[Content_Types].xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>";
    files["_rels/.rels"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    files["xl/workbook.xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map(function (s, i) { return '<sheet name="' + xml(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets></workbook>";
    files["xl/_rels/workbook.xml.rels"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    files["xl/styles.xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>';
    sheets.forEach(function (s, i) { files["xl/worksheets/sheet" + (i + 1) + ".xml"] = sheetXml(s); });
    return files;
  }

  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var i = 0; i < 256; i++) { var c = i; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
    return t;
  })();
  function crc32(buf) { var c = 0xFFFFFFFF; for (var i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  function zip(files) {
    var enc = new TextEncoder();
    var parts = [], central = [], offset = 0;
    Object.keys(files).forEach(function (name) {
      var nameBuf = enc.encode(name), data = enc.encode(files[name]), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nameBuf.length, true);
      parts.push(new Uint8Array(h.buffer), nameBuf, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nameBuf.length, true);
      c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), nameBuf);
      offset += 30 + nameBuf.length + data.length;
    });
    var size = central.reduce(function (s, b) { return s + b.length; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, Object.keys(files).length, true); e.setUint16(10, Object.keys(files).length, true);
    e.setUint32(12, size, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }

  // ── 入口 ──────────────────────────────────────────────────────────
  var running = false;
  async function run(onProgress) {
    if (running) throw codeError("busy", "正在导出，请稍候。");
    running = true;
    try {
      var progress = typeof onProgress === "function" ? onProgress : function () {};
      var start = await currentSession();
      var uid = start.user.id;
      progress(tr("正在读取账户…"));
      var acct = await call({ part: "account" }, uid);
      var usage = await pages("usage", uid, function (k) { progress(tr("请求明细") + " " + k.toLocaleString(locale) + " / " + Number(acct.usage_rows).toLocaleString(locale)); });
      await sleep(PAGE_GAP_MS);
      var ledger = await pages("ledger", uid, function (k) { progress(tr("钱包流水") + " " + k.toLocaleString(locale) + " / " + Number(acct.ledger_rows).toLocaleString(locale)); });
      var end = await currentSession();
      if (end.user.id !== uid) throw codeError("account_changed", "导出过程中登录账号已变化，已中止。");
      progress(tr("正在生成文件…"));
      var blob = zip(workbookFiles(buildSheets(acct, usage, ledger)));
      var local = (acct.email || "").split("@")[0].replace(/[^\w.-]/g, "") || acct.user_id.slice(0, 8);
      var d = new Date();
      var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
      download(blob, "NexusVAI-" + tr("账单") + "-" + local + "-" + stamp + ".xlsx");
      return { usage: usage.length, ledger: ledger.length };
    } finally {
      running = false;
    }
  }

  root.CancriConsoleExport = { run: run, __test: { buildSheets: buildSheets, workbookFiles: workbookFiles, zip: zip, summarize: summarize, safeText: safeText, xml: xml } };
})(window);
