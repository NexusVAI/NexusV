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

test("pricing and billing distinguish Claude 5.5 tiers and link the three standard models", () => {
  const billing = read("../pages/docs/guides/billing.html");
  for (const text of [billing, read("../pages/docs/pricing.html")]) {
    assert.doesNotMatch(text, /claude-(opus|sonnet|haiku)-(5\.5|5-5-)/);
    assert.match(text, /超过 100,000 token 时，整笔.*¥0\.375.*¥1\.875/);
    assert.match(text, /缓存读取[^。；]*?0\.1 倍/);
    checkTwoTiers(text);
  }
  for (const { id } of standards) assert.ok(billing.includes(`href="/api/docs/models/detail/?model=${id}"`), id);
});
