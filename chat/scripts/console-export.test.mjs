import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { test } from "node:test";

const source = await readFile(new URL("../api/console-export.js", import.meta.url), "utf8");

function makeContext({ sessions, responses, downloads }) {
  let sIdx = 0;
  const ctx = {
    TextEncoder, Blob, URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
    setTimeout: (fn) => { fn(); return 0; }, console,
    __SUPABASE_URL__: "https://gw", __SUPABASE_ANON_KEY__: "anon",
    PlatformAuth: { getSession: async () => sessions[Math.min(sIdx++, sessions.length - 1)] },
    fetch: async (_url, init) => {
      const body = JSON.parse(init.body);
      const r = responses(body);
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => r };
    },
    document: {
      createElement: () => ({ click() { downloads.push(this.download); }, remove() {} }),
      body: { appendChild() {} },
    },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  return ctx;
}

const A = { access_token: "ta", user: { id: "user-a" } };
const B = { access_token: "tb", user: { id: "user-b" } };
const acct = (uid) => ({ user_id: uid, email: "a@qq.com", registered_at: "2026-06-20T02:45:30Z", balance_micro: 668633606, debt_micro: 0,
  cumulative_recharge_micro: 21776000000, spent_micro: 1287719540, today_spent_micro: 81647269, usage_rows: 2, ledger_rows: 2, generated_at: "2026-11-30T07:00:00Z" });
const usageRow = (model, input, cached, out, charged) => ["2026-11-29T17:39:28Z", model, 200, true, null, input, cached, 0, out, 400, 1400, charged, "default", "1.1.1.1"];

test("同一账号：导出成功，文件名用网关回的邮箱", async () => {
  const downloads = [];
  const ctx = makeContext({
    sessions: [A], downloads,
    responses: (b) => b.part === "account" ? acct("user-a")
      : b.part === "usage" ? { user_id: "user-a", rows: [usageRow("m1", 1000, 500, 10, 2000), usageRow("m2", 100, null, 5, 1000)], next_cursor: null }
      : { user_id: "user-a", rows: [["2026-11-30T03:35:19Z", "管理员调整", 100000000, 786000000, null]], next_cursor: null },
  });
  const r = await ctx.CancriConsoleExport.run();
  assert.equal(r.usage, 2);
  assert.equal(r.ledger, 1);
  assert.match(downloads[0], /^NexusVAI-账单-a-\d{8}\.xlsx$/);
});

test("导出中途换号（会话变成 B）→ 中止，不下载", async () => {
  const downloads = [];
  const ctx = makeContext({
    sessions: [A, A, B], downloads,
    responses: (b) => b.part === "account" ? acct("user-a") : { user_id: "user-a", rows: [], next_cursor: null },
  });
  await assert.rejects(ctx.CancriConsoleExport.run(), (e) => e.code === "account_changed");
  assert.equal(downloads.length, 0);
});

test("网关回的 user_id 与会话不一致 → 中止（防止串号/缓存）", async () => {
  const downloads = [];
  const ctx = makeContext({ sessions: [B], downloads, responses: () => acct("user-a") });
  await assert.rejects(ctx.CancriConsoleExport.run(), (e) => e.code === "account_changed");
  assert.equal(downloads.length, 0);
});

test("汇总口径：命中率只算记录了缓存的请求；公式注入被中和；XML 被转义", () => {
  const t = vm.runInContext("CancriConsoleExport.__test", makeContext({ sessions: [A], downloads: [], responses: () => ({}) }));
  const s = t.summarize([usageRow("m1", 1000, 500, 10, 2000), usageRow("m2", 100, null, 5, null)]);
  assert.equal(s.calls, 2);
  assert.equal(s.tokens, 1115);
  assert.equal(s.hit, 50);
  assert.equal(s.cost, 2000);
  assert.equal(s.unknown, 1);
  assert.equal(t.safeText("=HYPERLINK(\"http://x\")"), "'=HYPERLINK(\"http://x\")");
  assert.equal(t.safeText("-1+2"), "'-1+2");
  assert.equal(t.safeText("gpt-6.2"), "gpt-6.2");
  assert.equal(t.xml("<a>&\"\u0001"), "&lt;a&gt;&amp;&quot;");
});

test("生成的 xlsx 结构有效（zip 可解、4 张表、恶意模型名被中和）", async () => {
  const t = vm.runInContext("CancriConsoleExport.__test", makeContext({ sessions: [A], downloads: [], responses: () => ({}) }));
  const sheets = t.buildSheets(acct("user-a"),
    [usageRow("=cmd|' /C calc'!A0", 1000, 500, 10, 2000), usageRow("<script>", 10, 1, 1, 0)],
    [["2026-11-30T03:35:19Z", "管理员调整", 100000000, 786000000, null]]);
  assert.equal(JSON.stringify(sheets.map((s) => s.name)), JSON.stringify(["账户概览", "按模型", "请求明细", "钱包流水"]));
  const files = t.workbookFiles(sheets);
  const all = Object.values(files).join("");
  assert.doesNotMatch(all, /<script>/);
  assert.match(all, /&apos;|'=cmd/);
  assert.doesNotMatch(all, /<t xml:space="preserve">=cmd/);
  const blob = t.zip(files);
  const buf = Buffer.from(await blob.arrayBuffer());
  assert.equal(buf.readUInt32LE(0), 0x04034b50);
  const file = process.env.CNC_EXPORT_XLSX_OUT || path.join(await mkdtemp(path.join(tmpdir(), "cnc-export-")), "out.xlsx");
  await writeFile(file, buf);
});
