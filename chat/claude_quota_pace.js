// chat/claude_quota_pace.js
//
// 2026-11-29 设置 →「额度」页重做（版式照 Claude 设置页 Usage 卡片）：
//   ① 趣味速度文案 + 本月额度条 + 本期时间条（耗尽预测）；② API 额度（钱包余额）。
//
// 后端口径（2026-11-29 按 aiven-ops-runbook / 模型运维总纲 + 生产库只读核实）：
//   • 套餐额度按「账期」发放：plan_catalog_v4.duration_days = 30（go / plus / pro），即每月一期；
//     _cancri_plan_v4_current 在 period_end 到达时把 period_start/period_end 往后步进一期、
//     allowance_used_micro 清零；最后一期的 period_end 截到 expires_at（订阅到期）。
//   • 数据：chat-gateway `plan_v4_status` → plan{active, allowance_cny, used_cny, remaining_cny,
//     period_start, period_end, expires_at}；`get_quota_status` → wallet{balance_cny, debt_cny,
//     cumulative_recharge_cny, tier}（billing_mode = wallet_v3 时才有）。
//   • 套餐额度用完后，付费模型按全价从钱包（API 额度）扣费，见 tasks/2026-11-26_plan_overflow_*.sql。
//   ⛔ 这里只做展示与估算（按本期平均速度线性外推），不参与任何计费判定。
//
// 纯计算部分 computePace / dayPhrase / pickCopy 无 DOM 依赖，由 src/quota-pace.test.js 锁行为。
(function (root) {
    'use strict';

    function english() { return root.NexusLang && root.NexusLang.get() === 'en'; }
    function locale() { return root.NexusLang ? root.NexusLang.locale() : 'zh-CN'; }
    var DAY = 86400000;
    var HOUR = 3600000;
    var WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function parseTs(v) { if (!v) return NaN; var t = Date.parse(v); return isFinite(t) ? t : NaN; }
    function pad(n) { return String(n).padStart(2, '0'); }
    function midnight(ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
    // 本地周一 00:00（中国习惯：一周从周一开始）
    function weekStart(ts) {
        var m = midnight(ts);
        var wd = new Date(m).getDay();
        return m - ((wd + 6) % 7) * DAY;
    }
    function dayDiff(ts, now) { return Math.round((midnight(ts) - midnight(now)) / DAY); }

    // 「今天 / 明天 / 后天 / 本周三 / 下周三（12月3日） / 12月20日（周六）」
    function dayPhrase(ts, now) {
        var d = new Date(ts);
        var md = (d.getMonth() + 1) + '月' + d.getDate() + '日';
        var wd = WEEKDAYS[d.getDay()];
        var diff = dayDiff(ts, now);
        if (english()) {
            if (diff <= 0) return 'today';
            if (diff === 1) return 'tomorrow';
            return 'on ' + d.toLocaleDateString(locale(), { weekday: 'short', month: 'short', day: 'numeric' });
        }
        if (diff <= 0) return '今天';
        if (diff === 1) return '明天';
        if (diff === 2) return '后天';
        var weeks = Math.round((weekStart(ts) - weekStart(now)) / (7 * DAY));
        if (weeks === 0) return '本' + wd;
        if (weeks === 1) return '下' + wd + '（' + md + '）';
        return md + '（' + wd + '）';
    }
    function fullDate(ts) {
        var d = new Date(ts);
        if (english()) return d.toLocaleString(locale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WEEKDAYS[d.getDay()] + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    function fmtDays(ms) {
        var d = ms / DAY;
        if (d < 1) {
            var h = Math.max(1, Math.round(ms / HOUR));
            return english() ? h + (h === 1 ? ' hour' : ' hours') : h + ' 小时';
        }
        var count = d < 10 ? Math.round(d * 10) / 10 : Math.round(d);
        return count + (english() ? (count === 1 ? ' day' : ' days') : ' 天');
    }
    function fmtCny(v) { return '¥' + num(v).toFixed(2); }

    // 由套餐状态估算本期速度。plan 结构同 plan_v4_status.plan。
    // state：none | unknown | empty | idle | warmup | hot | fast | steady | chill | surplus
    function computePace(plan, now) {
        if (!plan || plan.active !== true) return { state: 'none' };
        var allowance = num(plan.allowance_cny);
        var used = clamp(num(plan.used_cny), 0, Infinity);
        var remaining = plan.remaining_cny != null ? Math.max(0, num(plan.remaining_cny)) : Math.max(0, allowance - used);
        var end = parseTs(plan.period_end);
        var start = parseTs(plan.period_start);
        var expires = parseTs(plan.expires_at);
        if (!(allowance > 0) || !isFinite(end)) return { state: 'unknown', allowance: allowance, used: used, remaining: remaining };
        if (!isFinite(start) || start >= end) start = end - 30 * DAY;
        var total = end - start;
        var elapsed = clamp(now - start, 0, total);
        var left = Math.max(0, end - now);
        // 最后一期：period_end 被截到 expires_at，之后不再重置而是到期。
        var isFinal = !isFinite(expires) || expires <= end + 60000;
        var p = {
            state: 'steady',
            allowance: allowance,
            used: used,
            remaining: remaining,
            usedFrac: clamp(used / allowance, 0, 1),
            timeFrac: total > 0 ? elapsed / total : 0,
            start: start,
            end: end,
            expires: isFinite(expires) ? expires : end,
            isFinal: isFinal,
            elapsedMs: elapsed,
            leftMs: left,
            totalMs: total,
            emptyAt: NaN,
            msToEmpty: NaN,
            earlyMs: 0,
            projectedLeftFrac: NaN,
        };
        if (remaining <= 0.005) { p.state = 'empty'; return p; }
        if (used <= 0.005) { p.state = 'idle'; p.projectedLeftFrac = remaining / allowance; return p; }
        if (elapsed < 6 * HOUR) { p.state = 'warmup'; return p; }
        var rate = used / elapsed; // ¥ / ms，本期平均速度
        p.msToEmpty = remaining / rate;
        p.emptyAt = now + p.msToEmpty;
        p.projectedLeftFrac = clamp((remaining - rate * left) / allowance, 0, 1);
        if (p.emptyAt < end) {
            p.earlyMs = end - p.emptyAt;
            p.state = p.msToEmpty < left * 0.5 ? 'hot' : 'fast';
        } else if (p.timeFrac >= 0.7 && p.projectedLeftFrac >= 0.3) {
            p.state = 'surplus';
        } else if (p.projectedLeftFrac >= 0.5) {
            p.state = 'chill';
        }
        return p;
    }

    // 同一状态多条文案按「天」轮换，刷新页面不会闪来闪去。
    function pick(list, now) { return list[Math.floor(now / DAY) % list.length]; }

    // 返回 { tone, headline, sub }
    function pickCopy(p, now) {
        var resetWord = p.isFinal ? '到期' : '重置';
        var resetPhrase = isFinite(p.end) ? dayPhrase(p.end, now) : '';
        var emptyPhrase = isFinite(p.emptyAt) ? dayPhrase(p.emptyAt, now) : '';
        var leftPct = isFinite(p.projectedLeftFrac) ? Math.round(p.projectedLeftFrac * 100) : 0;
        var usable = isFinite(p.msToEmpty) ? fmtDays(p.msToEmpty) : '';
        var daysLeft = isFinite(p.leftMs) ? fmtDays(p.leftMs) : '';
        if (english()) {
            var reset = 'Your plan ' + (p.isFinal ? 'expires ' : 'resets ') + resetPhrase + '.';
            switch (p.state) {
                case 'none': return { tone: 'muted', headline: 'Subscribe to track your monthly usage here.', sub: 'Free models don’t use plan credits.' };
                case 'unknown': return { tone: 'muted', headline: 'Couldn’t load usage. Try again later.', sub: '' };
                case 'empty': return { tone: 'danger', headline: 'You’ve used all your plan credits.', sub: reset + (p.isFinal ? ' Renew to refill your credits.' : '') + ' Until then, paid models use API credits. Free models remain available.' };
                case 'idle': return { tone: 'calm', headline: 'You still have all your credits.', sub: reset + ' Time left: ' + daysLeft + '.' };
                case 'warmup': return { tone: 'calm', headline: 'We need more usage data to estimate your pace.', sub: reset };
                case 'hot':
                case 'fast': return { tone: p.state === 'hot' ? 'danger' : 'warn', headline: 'Your credits may run out ' + emptyPhrase + '.', sub: 'At this pace, you have about ' + usable + ' of credits left, ' + fmtDays(p.earlyMs) + ' short of the end of this period. ' + reset };
                case 'surplus': return { tone: 'good', headline: fmtCny(p.remaining) + ' left with ' + daysLeft + ' to go.', sub: reset + ' About ' + leftPct + '% may go unused. Credits don’t roll over.' };
                case 'chill': return { tone: 'calm', headline: 'At this pace, you’ll have about ' + leftPct + '% left.', sub: reset + ' Time left: ' + daysLeft + '.' };
                default: return { tone: 'good', headline: 'Your credits are on track to last this period.', sub: reset + ' At this pace, you’ll have about ' + leftPct + '% left.' };
            }
        }
        switch (p.state) {
            case 'none':
                return { tone: 'muted', headline: '还没上车：订阅套餐后，这里会显示每月额度和你的骑行速度。', sub: '免费模型不占套餐额度，随时可用。' };
            case 'unknown':
                return { tone: 'muted', headline: '额度信息暂时没读到，稍后再刷新看看。', sub: '' };
            case 'empty':
                return {
                    tone: 'danger',
                    headline: pick(['🛑 车链子掉了：本期额度已经骑完。', '🛑 没电了：本月套餐额度已用完。'], now),
                    sub: resetPhrase + ' ' + resetWord + (p.isFinal ? '，续订后额度恢复' : '后额度回满') + '；在此之前付费模型会从 API 额度按量扣费，免费模型照常可用。',
                };
            case 'idle':
                return {
                    tone: 'calm',
                    headline: pick(['🅿️ 车还停着：本期额度一点没动。', '🅿️ 还没出发，额度满满当当。'], now),
                    sub: resetPhrase + resetWord + '前随便蹬，本期还剩 ' + daysLeft + '。',
                };
            case 'warmup':
                return { tone: 'calm', headline: '🚲 刚上车，数据还少，骑一会儿再帮你估速度。', sub: '本期刚开始，' + resetPhrase + ' ' + resetWord + '。' };
            case 'hot':
                return {
                    tone: 'danger',
                    headline: pick([
                        '🔥 蹬太猛了！照这个速度，' + emptyPhrase + '就会骑空。',
                        '🚴💨 放慢速度！额度预计' + emptyPhrase + '见底，比' + resetWord + '早 ' + fmtDays(p.earlyMs) + '。',
                    ], now),
                    sub: '按当前速度还能用约 ' + usable + '，本期还剩 ' + daysLeft + '。蹬慢一点，日常活儿换个便宜点的模型也行。',
                };
            case 'fast':
                return {
                    tone: 'warn',
                    headline: pick([
                        '🚲 稍微有点快，蹬慢一点：预计' + emptyPhrase + '耗尽。',
                        '🚲 踩得有点急：照这速度' + emptyPhrase + '就到底了。',
                    ], now),
                    sub: '按当前速度还能用约 ' + usable + '，离' + resetPhrase + resetWord + '还差 ' + fmtDays(p.earlyMs) + '。',
                };
            case 'surplus':
                return {
                    tone: 'good',
                    headline: pick([
                        '⚡ 快蹬！还有富裕：离' + resetWord + '只剩 ' + daysLeft + '，还有 ' + fmtCny(p.remaining) + ' 没用。',
                        '⚡ 别省着了，冲刺！本期额度' + resetWord + '后不结转，还剩 ' + fmtCny(p.remaining) + '。',
                    ], now),
                    sub: '照这个速度，' + resetPhrase + resetWord + '时还会剩约 ' + leftPct + '%。大模型、长上下文，放开用。',
                };
            case 'chill':
                return {
                    tone: 'calm',
                    headline: pick([
                        '😌 慢慢骑，不着急。照这速度，' + resetPhrase + resetWord + '时还能剩约 ' + leftPct + '%。',
                        '😌 悠哉悠哉：按当前速度能用约 ' + usable + '，比本期还长。',
                    ], now),
                    sub: '本期还剩 ' + daysLeft + '，想用好一点的模型可以大胆点。',
                };
            default:
                return {
                    tone: 'good',
                    headline: pick([
                        '🚴 节奏刚好。照这个速度，' + resetPhrase + resetWord + '时还剩约 ' + leftPct + '%。',
                        '🚴 稳稳的，保持这个踏频就能骑到' + resetPhrase + resetWord + '。',
                    ], now),
                    sub: '按当前速度还能用约 ' + usable + '，本期还剩 ' + daysLeft + '。',
                };
        }
    }

    var api = { computePace: computePace, pickCopy: pickCopy, dayPhrase: dayPhrase, fmtDays: fmtDays };
    root.CancriQuotaPaceCore = api;

    if (typeof document === 'undefined') return;

    // ── DOM 层 ──────────────────────────────────────────────────────────
    var CACHE_TTL_MS = 60000;
    var cache = null; // { at, plan, wallet, planOk, walletOk }
    var inflight = null;

    function $(id) { return document.getElementById(id); }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function token() {
        try {
            var raw = localStorage.getItem('cancri_supabase_auth');
            var p = raw ? JSON.parse(raw) : null;
            return p && p.access_token ? String(p.access_token) : '';
        } catch (e) { return ''; }
    }
    function call(endpoint, t) {
        var base = window.__SUPABASE_URL__ || '';
        if (!base && typeof window.__cancriGatewayFetch !== 'function') return Promise.reject(new Error('no_base'));
        var gwFetch = typeof window.__cancriGatewayFetch === 'function'
            ? window.__cancriGatewayFetch
            : function (_p, o) { return fetch(base + '/functions/v1/chat-gateway', o); };
        return gwFetch('/functions/v1/chat-gateway', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': window.__SUPABASE_ANON_KEY__ || '',
                'Authorization': 'Bearer ' + t,
            },
            body: JSON.stringify({ endpoint: endpoint, __auth_token: t }),
            cache: 'no-store',
        }, { idempotent: true }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        });
    }

    function load(force) {
        if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) return Promise.resolve(cache);
        if (inflight) return inflight;
        var t = token();
        if (!t) return Promise.resolve(null);
        inflight = Promise.allSettled([call('plan_v4_status', t), call('get_quota_status', t)]).then(function (rs) {
            var planRes = rs[0].status === 'fulfilled' ? rs[0].value : null;
            var quotaRes = rs[1].status === 'fulfilled' ? rs[1].value : null;
            cache = {
                at: Date.now(),
                planOk: !!(planRes && planRes.ok),
                plan: planRes && planRes.plan,
                walletOk: !!(quotaRes && quotaRes.ok),
                wallet: quotaRes && quotaRes.wallet,
            };
            inflight = null;
            return cache;
        }, function () { inflight = null; return null; });
        return inflight;
    }

    function injectStyle() {
        if ($('claudeQuotaPaceStyle')) return;
        var st = document.createElement('style');
        st.id = 'claudeQuotaPaceStyle';
        st.textContent = [
            '.qp-wrap{display:flex;flex-direction:column;padding-bottom:8px}',
            '.qp-head{display:flex;align-items:baseline;gap:8px;margin:0 0 12px}',
            '.qp-head h3{margin:0;font-size:15px;font-weight:600;color:var(--c-text)}',
            '.qp-head .qp-plan{font-size:12.5px;color:var(--c-text-soft);white-space:nowrap}',
            '.qp-body{border-top:1px solid var(--c-line)}',
            '.qp-body>*{padding:14px 0;border-bottom:1px solid var(--c-line)}',
            '.qp-headline{margin:0;font-size:18px;line-height:1.45;font-weight:600;color:var(--c-text);letter-spacing:-.005em}',
            '.qp-sub{margin:6px 0 0;font-size:13px;line-height:1.55;color:var(--c-text-soft)}',
            '.qp-rows{display:flex;flex-direction:column;gap:18px}',
            '.qp-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 20px}',
            '.qp-label{display:flex;flex-direction:column;gap:3px;width:208px;flex-shrink:0}',
            '.qp-label b{font-weight:500;font-size:13.5px;color:var(--c-text)}',
            '.qp-label span{font-size:12.5px;color:var(--c-text-dim)}',
            '.qp-meter-wrap{display:flex;align-items:center;gap:14px;flex:1;min-width:190px}',
            '.qp-meter{position:relative;flex:1;height:4px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--qp-fill) 18%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c-text) 5%,transparent)}',
            '.qp-meter>i{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:var(--qp-fill);transition:width .4s ease}',
            '.qp-pct{min-width:76px;text-align:right;white-space:nowrap;font-size:12.5px;color:var(--c-text-soft);font-variant-numeric:tabular-nums}',
            '.qp-wrap{--qp-fill:#3b82f6}',
            '.qp-wrap[data-tone="warn"]{--qp-fill:#d97706}',
            '.qp-wrap[data-tone="danger"]{--qp-fill:#dc2626}',
            '.qp-meter.is-time{--qp-fill:var(--c-text-dim)}',
            '.qp-detail{font-size:12.5px;color:var(--c-text-dim);line-height:1.6}',
            '.qp-detail b{color:var(--c-text);font-weight:500;font-variant-numeric:tabular-nums}',
            '.qp-card{margin-top:22px;border:1px solid var(--c-line);border-radius:12px;padding:18px 20px}',
            '.qp-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}',
            '.qp-card h4{margin:0 0 4px;font-size:14.5px;font-weight:600;color:var(--c-text)}',
            '.qp-card p{margin:0;font-size:12.5px;line-height:1.55;color:var(--c-text-soft);max-width:440px}',
            '.qp-amount{font-size:22px;font-weight:600;color:var(--c-text);font-variant-numeric:tabular-nums;white-space:nowrap}',
            '.qp-card-meta{margin-top:12px;padding-top:12px;border-top:1px solid var(--c-line);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--c-text-dim)}',
            '.qp-card-meta .qp-debt{color:#dc2626}',
            '.qp-actions{display:flex;gap:8px;flex-wrap:wrap}',
            '.qp-actions a{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;line-height:1;text-decoration:none;white-space:nowrap}',
            '.qp-foot{display:flex;align-items:center;gap:6px;margin-top:16px;font-size:12px;color:var(--c-text-dim)}',
            '.qp-foot button{border:0;background:transparent;color:inherit;cursor:pointer;padding:4px;border-radius:6px;line-height:0}',
            '.qp-foot button:hover{background:color-mix(in srgb,var(--c-text) 8%,transparent);color:var(--c-text)}',
            '.qp-foot button.is-spin svg{animation:qpSpin .8s linear infinite}',
            '@keyframes qpSpin{to{transform:rotate(360deg)}}',
            '.qp-links{margin-top:6px;font-size:12px}',
            '.qp-links a{color:var(--c-text-soft);text-decoration:underline;text-underline-offset:2px;margin-right:14px}',
            '.qp-skel{height:14px;border-radius:6px;background:color-mix(in srgb,var(--c-text) 7%,transparent)}',
        ].join('\n');
        document.head.appendChild(st);
    }

    function meterRow(label, sub, pct, right, cls, aria) {
        var w = clamp(pct, 0, 100);
        var shown = w > 0 ? Math.max(w, 1.2) : 0;
        return '<div class="qp-row">'
            + '<div class="qp-label"><b>' + esc(label) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>'
            + '<div class="qp-meter-wrap">'
            + '<div class="qp-meter' + (cls ? ' ' + cls : '') + '" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(w) + '" aria-label="' + esc(aria || label) + '"><i style="width:' + shown + '%"></i></div>'
            + '<span class="qp-pct">' + esc(right) + '</span>'
            + '</div></div>';
    }

    function renderPlan(host, plan, now) {
        var p = computePace(plan, now);
        var copy = pickCopy(p, now);
        var wrap = host.querySelector('.qp-wrap');
        if (wrap) wrap.setAttribute('data-tone', copy.tone);
        var body = '<div><p class="qp-headline">' + esc(copy.headline) + '</p>'
            + (copy.sub ? '<p class="qp-sub">' + esc(copy.sub) + '</p>' : '') + '</div>';
        if (p.state !== 'none' && p.state !== 'unknown') {
            var resetWord = p.isFinal ? '到期' : '重置';
            var dayIdx = Math.min(Math.max(1, Math.ceil(p.elapsedMs / DAY)), Math.max(1, Math.round(p.totalMs / DAY)));
            body += '<div class="qp-rows">'
                + meterRow('本月额度', fullDate(p.end) + ' ' + resetWord, p.usedFrac * 100, Math.round(p.usedFrac * 100) + '% 已用', '', '本月额度已用')
                + meterRow('本期时间', '第 ' + dayIdx + ' 天 / 共 ' + Math.round(p.totalMs / DAY) + ' 天', p.timeFrac * 100, '已过 ' + Math.round(p.timeFrac * 100) + '%', 'is-time', '本期时间已过')
                + '</div>';
            body += '<div class="qp-detail">已用 <b>' + fmtCny(p.used) + '</b> / ' + fmtCny(p.allowance)
                + ' · 剩余 <b>' + fmtCny(p.remaining) + '</b>'
                + (p.isFinal ? ' · 订阅 ' + esc(dayPhrase(p.expires, now)) + '到期' : ' · 订阅至 ' + esc(new Date(p.expires).toLocaleDateString(locale())))
                + '</div>';
        }
        var bodyEl = host.querySelector('.qp-body');
        if (bodyEl) bodyEl.innerHTML = body;
        var planEl = host.querySelector('.qp-plan');
        if (planEl) planEl.textContent = plan && plan.active ? (plan.display_name || plan.plan_code || '') : '未订阅';
    }

    function renderWallet(host, ok, wallet) {
        var amt = host.querySelector('.qp-amount');
        var meta = host.querySelector('.qp-wallet-meta');
        if (!amt || !meta) return;
        if (!ok) { amt.textContent = '¥—'; meta.textContent = '余额加载失败，请稍后刷新。'; return; }
        var w = wallet || {};
        amt.textContent = fmtCny(w.balance_cny);
        var bits = [];
        if (num(w.debt_cny) > 0) bits.push('<span class="qp-debt">欠费 ' + fmtCny(w.debt_cny) + '</span>');
        bits.push('累计充值 ' + fmtCny(w.cumulative_recharge_cny));
        bits.push('限速档 Tier ' + num(w.tier));
        meta.innerHTML = bits.join(' · ');
    }

    var REFRESH_SVG = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M13.5 2.5v3h-3"/></svg>';

    function syncDocsLink(host) {
        var link = host.querySelector('.qp-links a');
        if (link) link.href = english() ? '/api/en/docs/guides/rate-limits/' : '/api/docs/guides/rate-limits/';
    }

    function scaffold(host) {
        if (host.getAttribute('data-qp-ready') === '1') return;
        host.setAttribute('data-qp-ready', '1');
        host.innerHTML = ''
            + '<div class="qp-wrap" data-tone="calm">'
            + '  <div class="qp-head"><h3>你的用量</h3><span class="qp-plan" id="claudeQuotaPlanName">加载中…</span></div>'
            + '  <div class="qp-body"><div><div class="qp-skel" style="width:62%;height:20px"></div><div class="qp-skel" style="width:40%;margin-top:10px"></div></div></div>'
            + '</div>'
            + '<div class="qp-card" id="claudeApiCreditCard">'
            + '  <div class="qp-card-top"><div><h4>API 额度</h4>'
            + '    <p>用于 API 调用（cancri_sk_ 密钥）。套餐额度用完后，付费模型也会从这里按量扣费。</p></div>'
            + '    <span class="qp-amount">¥—</span></div>'
            + '  <div class="qp-card-meta"><span class="qp-wallet-meta">正在加载…</span>'
            + '    <span class="qp-actions"><a class="claude-primary-btn" href="/api/console/billing/" target="_blank" rel="noopener">充值 API 额度</a>'
            + '    <a class="claude-secondary-btn" href="./pricing.html">管理套餐</a></span></div>'
            + '</div>'
            + '<div class="qp-foot"><span class="qp-updated">正在更新…</span><button type="button" class="qp-refresh" aria-label="刷新" title="刷新">' + REFRESH_SVG + '</button></div>'
            + '<div class="qp-links"><a href="/api/docs/guides/rate-limits/" target="_blank" rel="noopener">了解额度与限速</a><a href="#" data-qp-goto="usage">查看用量明细</a></div>';
        syncDocsLink(host);
        var btn = host.querySelector('.qp-refresh');
        if (btn) btn.addEventListener('click', function () { refresh(true); });
        var go = host.querySelector('[data-qp-goto="usage"]');
        if (go) go.addEventListener('click', function (ev) {
            ev.preventDefault();
            var nav = document.querySelector('[data-snav="usage"]');
            if (nav) nav.click();
        });
    }

    function updatedLabel(at) {
        var s = Math.round((Date.now() - at) / 1000);
        if (s < 60) return '最后更新：刚刚';
        if (s < 3600) return '最后更新：' + Math.round(s / 60) + ' 分钟前';
        return '最后更新：' + Math.round(s / 3600) + ' 小时前';
    }

    function refresh(force) {
        var host = $('claudeQuotaPace');
        if (!host) return Promise.resolve(null);
        injectStyle();
        scaffold(host);
        var btn = host.querySelector('.qp-refresh');
        if (btn) btn.classList.add('is-spin');
        return load(!!force).then(function (c) {
            if (btn) btn.classList.remove('is-spin');
            var upd = host.querySelector('.qp-updated');
            if (!c) {
                if (upd) upd.textContent = token() ? '加载失败，点右侧重试' : '登录后查看额度';
                return null;
            }
            var now = Date.now();
            if (c.planOk) renderPlan(host, c.plan, now);
            else {
                var b = host.querySelector('.qp-body');
                if (b) b.innerHTML = '<div><p class="qp-sub">套餐额度加载失败，点下方刷新重试。</p></div>';
            }
            renderWallet(host, c.walletOk, c.wallet);
            if (upd) upd.textContent = updatedLabel(c.at);
            // 免费计划块（CancriFreePlanUI）会改写档位名，重绘一次让它叠在最后。
            if (window.CancriFreePlanUI && typeof window.CancriFreePlanUI.rerender === 'function') {
                try { window.CancriFreePlanUI.rerender(); } catch (e) { /* ignore */ }
            }
            return c;
        });
    }

    // 无有效套餐的用户不显示「额度」入口。body.has-active-plan 由 claude_ui.js applyTierState 维护；
    // 默认隐藏（档位未知 / 未登录 / 免费用户），拿到有效套餐后才出现，避免免费用户看到一闪。
    function injectNavGate() {
        if ($('claudeQuotaNavGate')) return;
        var st = document.createElement('style');
        st.id = 'claudeQuotaNavGate';
        st.textContent = 'body:not(.has-active-plan) .claude-snav-li:has(> [data-snav="quota"]),'
            + 'body:not(.has-active-plan) [data-snav="quota"]{display:none!important}';
        document.head.appendChild(st);
    }
    function hasActivePlan() {
        return !!(document.body && document.body.classList.contains('has-active-plan'));
    }

    function init() {
        if (!$('claudeQuotaPace')) return;
        injectNavGate();
        if (root.NexusLang) root.NexusLang.onChange(function () {
            var host = $('claudeQuotaPace');
            if (!host) return;
            syncDocsLink(host);
            if (cache && cache.planOk && hasActivePlan()) renderPlan(host, cache.plan, Date.now());
        });
        document.addEventListener('click', function (ev) {
            var t = ev.target && ev.target.closest && ev.target.closest('[data-snav="quota"]');
            if (t) setTimeout(function () { refresh(false); }, 0);
        }, true);
        window.addEventListener('cancri:auth-changed', function () { cache = null; });
        window.addEventListener('cancri:chat-history-saved', function () { if (cache) cache.at = 0; });
        if (window.location.hash === '#quota') setTimeout(function () { if (hasActivePlan()) refresh(false); }, 100);
    }

    window.CancriQuotaPace = {
        refresh: function () { return refresh(true); },
        core: api,
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(typeof window !== 'undefined' ? window : globalThis);
