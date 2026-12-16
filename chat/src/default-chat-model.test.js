import { describe, expect, it } from 'vitest';
import { CODEX_AUTO, SONNET, chooseChatModel } from './default-chat-model.js';
import { MODEL_CATALOG_FALLBACK } from './data/model-catalog-fallback.js';

const quota = active => ({ billingMode: 'plan_v4', planV4Active: active });
const available = () => true;
const pick = (q, id, allowed = available) => chooseChatModel(MODEL_CATALOG_FALLBACK, q, id, allowed);

describe('聊天默认模型', () => {
  it('有效订阅优先 Sonnet，免费和待确认时用 Codex Auto Review', () => {
    expect(pick(quota(true))).toBe('claude-sonnet-5.5');
    expect(pick(quota(false))).toBe('codex-auto-review');
    expect(pick({})).toBe(CODEX_AUTO);
    expect(pick({ ...quota(false), tier: 'paid' }, SONNET)).toBe(CODEX_AUTO);
  });
  it('尊重可用手选，体验限制或下架时不强选', () => {
    expect(pick(quota(true), CODEX_AUTO)).toBe(CODEX_AUTO);
    expect(pick(quota(true), 'unlisted')).toBe(SONNET);
    expect(pick(quota(true), SONNET, id => id !== SONNET)).toBe(CODEX_AUTO);
  });
  it('免费账号不回落到收费、禁用、媒体或翻译模型', () => {
    const models = [
      {id:CODEX_AUTO,kind:'chat',costTier:'free',gateCostTier:'paid'},
      {id:'locked',kind:'chat',costTier:'free',disabled:true},
      {id:'image',kind:'image',costTier:'free'},
      {id:'translate',kind:'translate',costTier:'free'},
    ];
    expect(chooseChatModel(models,quota(false),null,available)).toBe('');
    models.push({id:'free',kind:'chat',costTier:'free'});
    expect(chooseChatModel(models,quota(false),null,available)).toBe('free');
  });
});
