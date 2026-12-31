// node --test api/_src/tools/cache-pricing.test.mjs — render with the real price/group helpers, offline.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const models = new vm.Script(read("../../assets/models.js"));
const detail = new vm.Script(read("../../assets/models-detail.js"));
// Fixtures in ¥ / million tokens: input, output, cache read, regular write, 1h write.
const cases = [
  ["claude-fable-5-2-ccbug", "4.40", "22.00", "0.44", "5.50", "8.80"],
  ["claude-opus-5-5", "3.00", "15.00", "0.30", "3.75", "6.00"],
  ["claude-sonnet-5-5", "1.50", "7.50", "0.15", "1.875", "3.00"],
  ["claude-haiku-5-5", "0.075", "0.375", "0.0075", "0.09375", "0.15"],
];
const standards = cases.slice(1).map(([id, input, output]) => ({
  id, canonicalId: id, group: { id, variant: "标准", rank: 0 },
  inputPricePerM: Number(input), outputPricePerM: Number(output), cachedInputFactor: 0.1, hourCacheWrite: true,
  ...(id === "claude-haiku-5-5" && { longContextRates: { minInputTokens: 100001, input: 0.375, output: 1.875 } }),
}));

const quick = standards.slice(0, 2).map(({ id }, i) => ({
  id: id + "-quick", canonicalId: id + "-quick", group: { id, variant: "quick", rank: 10 },
  inputPricePerM: i ? 0.2 : 0.4, outputPricePerM: i ? 1 : 2, cachedInputFactor: 0.1, cacheWriteFactor: 1.65,
}));

function offlineCatalog(rows) {
  const window = { sessionStorage: { getItem: () => JSON.stringify({ t: Date.now(), data: { models: rows } }) } };
  models.runInNewContext({ window, document: { addEventListener() {} } });
  return window;
}

test("retired Claude 5.5 lines cannot become cards, search results, or detail aliases", async () => {
  const old = standards.flatMap(({ id }) => [id + "-ccpro", id.replace("5-5", "5.5"), id.replace("5-5", "5.5-thinking"), id + "-kiro"]
    .flatMap(key => [{ id: key }, { id: key, canonicalId: id }, { id, canonicalId: key }]));
  const next = [{ id: "claude-opus-5-6" }, { id: "claude-sonnet-5-6" }];
  const window = offlineCatalog([...old, ...standards, ...next, { id: "claude-opus-4-6-thinking", cachedInputFactor: 0.25 }]);
  const cat = await window.NexusModels.load();
  const ids = rows => Array.from(rows, row => row.id);
  // 5.5 stays callable and listed; only the flagship section moved to 5.6.
  assert.deepEqual(ids(cat.featured()), ids(next));
  assert.equal(cat.pareto()[0].id, "claude-haiku-5-5");
  assert.deepEqual(ids(cat.raw), [...ids(next), ...ids(standards), "claude-opus-4-6-thinking"]);
  assert.deepEqual(Array.from(window.__apiSearchExtra, item => item.x), ids(cat.raw));
  for (const { id } of old) if (!ids(standards).includes(id)) assert.equal(cat.get(id), null);
  for (const { id } of standards) assert.equal(cat.members(id), null);
});

test("a cached quick row stays searchable under its callable ID and folds onto the standard card", async () => {
  const retired = ["claude-haiku-5-5-quick", ...quick.flatMap(({ id }) => [id + "-extra", id.toUpperCase()])];
  const invalid = retired.flatMap(id => [{ id }, { id, canonicalId: quick[0].id }, { id: quick[1].id, canonicalId: id }]);
  const window = offlineCatalog([...invalid, { ...quick[0], id: "public-alias" }, quick[1], ...standards]);
  const cat = await window.NexusModels.load();
  assert.equal(cat.cards.length, 3);
  assert.equal(cat.raw.length, 5);
  assert.equal(cat.get("public-alias").id, quick[0].id);
  for (const id of retired) assert.equal(cat.get(id), null);
  for (const { id, group } of quick) {
    assert.equal(cat.card(id).id, group.id);
    assert.deepEqual(Array.from(cat.members(id), m => [m.id, m.group.variant, m.group.rank]),
      [[group.id, "标准", 0], [id, "quick", 10]]);
    assert.equal(window.NexusModels.cheapestMember(cat.card(id)).id, id);
    assert.equal(window.__apiSearchExtra.find(item => item.x === id).u, `/api/docs/models/detail/?model=${id}`);
  }
  assert.deepEqual(Array.from(window.__apiSearchExtra, item => item.x), Array.from(cat.raw, m => m.id));
});

test("descriptions default to the vendor; only text saved for the plaza replaces it", async () => {
  const { NexusModels: M } = offlineCatalog([]);
  const base = { id: "kimi-k3", brand: "Moonshot", maxInputTokens: 1000000, multimodal: true };
  assert.equal(M.description({ id: "x", brand: "Anthropic" }), "Anthropic 模型");
  assert.equal(M.description({ ...base, publicDescription: "渠道备注" }), "Moonshot 模型");
  assert.equal(M.description({ ...base, publicDescription: "自定义", plazaDescription: true }), "自定义");
  assert.equal(M.description({ id: "x" }), "");
});

async function renderDetail(model) {
  const { id } = model;
  const slots = new Map();
  const root = {
    addEventListener() {},
    querySelector(key) {
      if (!slots.has(key)) slots.set(key, {});
      return slots.get(key);
    },
  };
  const document = { addEventListener() {}, querySelector: () => root, createTreeWalker: () => ({ nextNode: () => null }) };
  const window = {};
  const ctx = vm.createContext({ window, document, URLSearchParams, NodeFilter: { SHOW_TEXT: 4 }, location: { search: `?model=${id}` } });
  models.runInContext(ctx);
  window.NexusModels.load = async () => ({ get: (key) => key === id && model, members: () => null });
  window.NexusModels.loadHealth = async () => ({});
  detail.runInContext(ctx);
  await Promise.resolve(); // render runs in load().then(...)
  assert.equal(root.querySelector("[data-detail-main]").hidden, false);
  return root.querySelector("[data-detail-top]").innerHTML.replace(/<[^>]+>/g, " ");
}

function checkTwoTiers(text) {
  assert.match(text, /1 小时档写入[^。；]*?2 倍/);
  assert.match(text, /其余写入（含 5 分钟档）[^。；]*?1\.25 倍/);
  assert.match(text, /写入 token 只按(?:其中)?一档计费/);
  assert.match(text, /不保证缓存保留整小时/);
}

for (const [id, input, output, readPrice, regularWrite, hourWrite] of cases) {
  test(`${id}: read at 0.1× and two distinct write tiers`, async () => {
    const model = standards.find(m => m.id === id) || {
      id, group: { variant: "ccbug" }, hourCacheWrite: true, inputPricePerM: Number(input), outputPricePerM: Number(output),
    };
    const text = await renderDetail(model);
    const boxes = /输入\s+¥([\d.]+)\s+缓存命中\s+¥([\d.]+)\s+输出\s+¥([\d.]+)/.exec(text);
    assert.deepEqual(boxes?.slice(1), [input, readPrice, output]);
    assert.match(text, /缓存读取[^。]*?0\.1 倍/);
    const long = id === "claude-haiku-5-5";
    if (long) assert.match(text, /达到 100,001 token 时，整笔.*输入 ¥0\.375，缓存命中 ¥0\.0375，输出 ¥1\.875/);
    assert.ok(text.includes(`2 倍（¥${hourWrite}${long ? "，长档 ¥0.75" : ""} / 百万 token）`));
    assert.ok(text.includes(`1.25 倍（¥${regularWrite}${long ? "，长档 ¥0.46875" : ""} / 百万 token）`));
    checkTwoTiers(text);
  });
}

test("quick shows its own price and 0.1× cache read, not the standard 1h tier", async () => {
  for (const [i, model] of quick.entries()) {
    const text = await renderDetail(model);
    const prices = /输入\s+¥([\d.]+)\s+缓存命中\s+¥([\d.]+)\s+输出\s+¥([\d.]+)/.exec(text);
    assert.deepEqual(prices?.slice(1), i ? ["0.20", "0.02", "1.00"] : ["0.40", "0.04", "2.00"]);
    assert.match(text, /缓存读取[^。]*?0\.1 倍/);
    assert.ok(text.includes(`1.65 倍（¥${i ? '0.33' : '0.66'} / 百万 token）`));
    assert.doesNotMatch(text, /1 小时档|1\.25 倍|2 倍|Effort/i);
  }
});

test("a missing input price does not fabricate a zero write price", async () => {
  const text = await renderDetail({ ...standards[0], inputPricePerM: null });
  checkTwoTiers(text);
  assert.doesNotMatch(text, /倍（¥/);
});

test("sibling and ungrouped models do not inherit the 1h tier or change their read price", async () => {
  for (const [id, cachedInputFactor, readPrice] of [
    ["claude-test", 0.3, "¥3.00"], ["claude-test-ccbug", undefined, "¥1.00"],
  ]) {
    const text = await renderDetail({ id, cachedInputFactor, inputPricePerM: 10, outputPricePerM: 20 });
    assert.equal(/缓存命中\s+(¥[\d.]+)/.exec(text)?.[1], readPrice);
    assert.match(text, /常规缓存写入[^。]*?1\.25 倍/);
    assert.doesNotMatch(text, /1 小时档|2 倍/);
  }
});

test("pricing and billing distinguish Claude 5.5 standards from quick", () => {
  const billing = read("../pages/docs/guides/billing.html");
  for (const text of [billing, read("../pages/docs/pricing.html")]) {
    const withoutQuick = quick.reduce((s, m) => s.replaceAll(`?model=${m.id}"`, '"'), text);
    assert.doesNotMatch(withoutQuick, /claude-(opus|sonnet|haiku)-(5\.5|5-5-)/);
    assert.match(text, /5\.5 quick[^\n]*¥0\.4 \/ ¥2[^\n]*¥0\.2 \/ ¥1[^\n]*0\.1 倍[^\n]*不承诺 1 小时档写入/);
    assert.match(text, /5\.5 quick[^\n]*1\.65 倍[^\n]*¥0\.66[^\n]*¥0\.33/);
    assert.match(text, /超过 100,000 token 时，整笔.*¥0\.375.*¥1\.875/);
    assert.match(text, /缓存读取[^。；]*?0\.1 倍/);
    checkTwoTiers(text);
  }
  for (const { id } of [...standards, ...quick]) assert.ok(billing.includes(`href="/api/docs/models/detail/?model=${id}"`), id);
});
