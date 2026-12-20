// Header announcement (megaphone button, top right of every /api page). Edit the copy here, then
// bump NOTICE_ID so returning visitors see the unread dot again, and rebuild (node api/_src/build.mjs).
// Images live in api/assets/notice/ (published; _src is not).
import { esc } from "./util.mjs";

export const NOTICE_ID = "20261220-rates";

// Lucide "megaphone", from the Codex icon set (cancri-code/tasks/_codex-icons/svg/lucide/Megaphone.svg).
const MEGAPHONE =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>';

const RECHARGE_URL = "https://wzyp.cn/shop/2ZSEX6O0";

const MODELS = [
  ["Claude Opus 5.5 / Sonnet 5.5 / Haiku 5.5", "ccmax 和标准分组，标准为 ccpro，ccmax 为 ccmax"],
  ["GPT-6.3 / 6.2 Astra、GPT-6.2 / 6.1 Sol、6.1 Terra、6 Luna", "team、标准、Pro5x、官key 分组"],
  ["DeepSeek V4.1 Flash（包括 1214）、V4 Flash / Pro", ""],
  ["GLM 5.4、5.3、5.3 Flash / FlashX", ""],
  ["Gemini 4 全系", "按次计费"],
  ["Kimi K3.1 Pro", ""],
  ["MiMo 2.6 Pro / Flash、MiniMax M3.1 Flash", ""],
  ["Qwen 3.8 Flash / Max", ""],
  ["Grok 4.7、4.6、4.5", ""],
  ["GPT-Live 1", "本站自有的官方渠道"],
];

function figure(src, alt, caption, w, h) {
  return (
    `<figure class="api-notice__fig"><a href="${src}" target="_blank" rel="noopener" title="查看原图">` +
    `<img src="${src}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async" /></a>` +
    `<figcaption>${caption}</figcaption></figure>`
  );
}

function body(assetUrl) {
  const models = MODELS.map(
    ([name, note]) => `<li><span class="api-notice__model">${esc(name)}</span>${note ? `<span class="api-notice__note">${esc(note)}</span>` : ""}</li>`,
  ).join("");
  return (
    `<p class="api-notice__lead">👋 Hi～欢迎来到 NexusVAI 开发者平台！开始调用前，花一分钟看完这几件事：</p>` +
    `<ol class="api-notice__steps">` +
    `<li><strong>一把 Key 调用全部模型。</strong>创建 Key 时，非必要无需选择渠道（线路）。我们按 <strong>Model ID</strong> 区分分组，比换 Key 简单得多，也更好记。</li>` +
    `<li><strong>切换分组只需点一下。</strong>比如想用 GPT 的 team 分组：在模型页找到对应型号的卡片，点「分组」一行里的胶囊，卡片就会切到该分组，并显示它的 Model ID 和价格。</li>` +
    `</ol>` +
    figure(assetUrl("/api/assets/notice/group-switch.png"), "模型卡片：点击分组胶囊 team 后，Model ID 变为 gpt-6.2-sol-team", "点「team」胶囊，Model ID 与价格随之切换", 468, 554) +
    `<ol class="api-notice__steps" start="3">` +
    `<li><strong>有问题找我们。</strong>加入官方 QQ 社群 4：<span class="api-notice__mono">1076256254</span>，找群主或管理员咨询，还能顺手领取测试金。</li>` +
    `<li><strong>充值。</strong>前往<a href="${RECHARGE_URL}" target="_blank" rel="noopener noreferrer">链动发卡网</a>，分类选「NexusVAI/Cancri 开发者 API 平台虚拟商品」。</li>` +
    `</ol>` +
    `<h3 class="api-notice__h">关于本站</h3>` +
    `<p>本站自 4 月开站以来已处理千亿级 token，可承接高并发，欢迎测试、上量与对接。</p>` +
    `<ul class="api-notice__rates">` +
    `<li><span class="api-notice__rate">GPT 0.09×（Astra），其余 0.13×</span>接企业级稳定一手号池运营，纯官方原生，不存在任何弱智现象。偶尔会上 team 分组，为自营，发 0.01× 福利才开放</li>` +
    `<li><span class="api-notice__rate">Claude 0.7×</span>标准 + CCMAX 分组，Claude Max/Pro 订阅号混池，非华强北非 kiro，纯官方原生，不存在任何弱智现象。</li>` +
    `<li><span class="api-notice__rate">Gemini</span>按次计费；国产模型应有尽有</li>` +
    `</ul>` +
    `<p class="api-notice__promise">充值 1:1，没有任何黑幕或隐形限制；不会按美元汇率结算请求价格，也 100% 不会暗改价格。若有掺假或内幕，按该请求消耗双倍赔付，让大家用得放心。</p>` +
    figure(assetUrl("/api/assets/notice/speed-test.png"), "Tcptest 对 https://cn.nexusvai.xyz/v1/ 的全国测速地图，各省均为绿色", "cn.nexusvai.xyz 全国测速（Tcptest）：各地延迟均在 1 秒以内", 525, 689) +
    `<h3 class="api-notice__h">承诺供应的模型</h3>` +
    `<ul class="api-notice__models">${models}</ul>`
  );
}

export function renderNotice(assetUrl) {
  return (
    `<details data-notice data-notice-id="${NOTICE_ID}" name="header-notice" class="api-notice order-2 relative shrink-0">` +
    `<summary role="button" aria-label="站点公告" title="站点公告" aria-controls="header-notice-panel" class="api-notice__btn flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full text-secondary transition-colors hover:bg-primary-soft-alpha hover:text-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-surface [&amp;::-webkit-details-marker]:hidden">` +
    `${MEGAPHONE}<span class="api-notice__dot" data-notice-dot hidden></span></summary>` +
    `<div id="header-notice-panel" class="api-notice__panel" role="region" aria-label="站点公告">` +
    `<div class="api-notice__head"><span class="api-notice__title">${MEGAPHONE}站点公告</span>` +
    `<button type="button" class="api-notice__close" data-notice-close aria-label="关闭公告"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>` +
    `<div class="api-notice__body">${body(assetUrl)}</div></div></details>`
  );
}
