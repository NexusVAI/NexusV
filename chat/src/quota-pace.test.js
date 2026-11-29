import { describe, expect, it } from "vitest";
import "../claude_quota_pace.js";

const { computePace, pickCopy, dayPhrase } = globalThis.CancriQuotaPaceCore;

const DAY = 86400000;
// 2026-11-29（周日）12:00 本地时间
const NOW = new Date(2026, 10, 29, 12, 0, 0).getTime();

function plan({ startDaysAgo = 10, periodDays = 30, used = 0, allowance = 45, finalPeriod = false } = {}) {
  const start = NOW - startDaysAgo * DAY;
  const end = start + periodDays * DAY;
  return {
    active: true,
    display_name: "Plus",
    allowance_cny: allowance,
    used_cny: used,
    remaining_cny: Math.max(0, allowance - used),
    period_start: new Date(start).toISOString(),
    period_end: new Date(end).toISOString(),
    expires_at: new Date(finalPeriod ? end : end + 30 * DAY).toISOString(),
  };
}

describe("computePace (monthly plan_v4 period)", () => {
  it("no plan / inactive plan", () => {
    expect(computePace(null, NOW).state).toBe("none");
    expect(computePace({ active: false }, NOW).state).toBe("none");
  });

  it("projects exhaustion before the period resets when burning fast", () => {
    // 10 天用掉 30/45 → 每天 3 元，剩 15 元 → 5 天后耗尽；离重置还有 20 天
    const p = computePace(plan({ used: 30 }), NOW);
    expect(p.state).toBe("hot");
    expect(p.msToEmpty / DAY).toBeCloseTo(5, 5);
    expect(p.earlyMs / DAY).toBeCloseTo(15, 5);
  });

  it("mildly fast is 'fast', not 'hot'", () => {
    // 10 天用 18/45 → 每天 1.8，剩 27 → 15 天；离重置 20 天
    expect(computePace(plan({ used: 18 }), NOW).state).toBe("fast");
  });

  it("on-track usage is steady", () => {
    // 10 天用 14/45（1.4/天），剩 31 → 22 天 > 20 天，期末剩约 3/45
    expect(computePace(plan({ used: 14 }), NOW).state).toBe("steady");
  });

  it("light usage early in the month is chill", () => {
    expect(computePace(plan({ used: 3 }), NOW).state).toBe("chill");
  });

  it("near the end with lots left is surplus (快蹬)", () => {
    const p = computePace(plan({ startDaysAgo: 25, used: 10 }), NOW);
    expect(p.state).toBe("surplus");
    expect(pickCopy(p, NOW).headline).toMatch(/快蹬|冲刺/);
  });

  it("empty / idle / warmup", () => {
    expect(computePace(plan({ used: 45 }), NOW).state).toBe("empty");
    expect(computePace(plan({ used: 0 }), NOW).state).toBe("idle");
    expect(computePace(plan({ startDaysAgo: 0.1, used: 1 }), NOW).state).toBe("warmup");
  });

  it("knows when the current period is the last one (到期 instead of 重置)", () => {
    expect(computePace(plan({ used: 30, finalPeriod: true }), NOW).isFinal).toBe(true);
    expect(computePace(plan({ used: 30 }), NOW).isFinal).toBe(false);
    expect(pickCopy(computePace(plan({ used: 45, finalPeriod: true }), NOW), NOW).sub).toMatch(/到期/);
  });

  it("hot copy tells the user to slow down and names the day", () => {
    const c = pickCopy(computePace(plan({ used: 30 }), NOW), NOW);
    expect(c.tone).toBe("danger");
    expect(c.headline + c.sub).toMatch(/12月4日|周五/);
  });
});

describe("dayPhrase", () => {
  it("uses relative words near-term and weekday names further out", () => {
    expect(dayPhrase(NOW + 2 * 3600000, NOW)).toBe("今天");
    expect(dayPhrase(NOW + DAY, NOW)).toBe("明天");
    expect(dayPhrase(NOW + 2 * DAY, NOW)).toBe("后天");
    // 周日 + 5 天 = 下周五（周一起算）
    expect(dayPhrase(NOW + 5 * DAY, NOW)).toBe("下周五（12月4日）");
    expect(dayPhrase(NOW + 20 * DAY, NOW)).toBe("12月19日（周六）");
  });
});
