import { isFreeMenuModel } from './model-menu-layers.js';

export const SONNET = 'claude-sonnet-5.5';
export const CODEX_AUTO = 'codex-auto-review';

// A plan_v4 expiry overrides the legacy subscription tier. Until the account is
// known, use a free chat model and reconsider once the quota response arrives.
export function chooseChatModel(models, quota, preferred, available) {
  const paid = quota.billingMode === 'plan_v4'
    ? quota.planV4Active === true
    : quota.tier === 'paid';
  const usable = m => m && !m.disabled && m.available !== false && available(m.id);
  const saved = preferred && models.find(m => m.id === preferred);
  if (usable(saved) && (paid || isFreeMenuModel(saved))) return saved.id;
  const chat = models.filter(m => m.kind === 'chat');
  const free = m => isFreeMenuModel(m) && !m.freeUserBlocked;
  const target = chat.find(m => m.id === (paid ? SONNET : CODEX_AUTO));
  if (usable(target) && (paid || free(target))) return target.id;
  const codex = chat.find(m => m.id === CODEX_AUTO && free(m));
  if (usable(codex)) return codex.id;
  return chat.find(m => free(m) && usable(m))?.id ||
    (paid && chat.find(usable)?.id) || '';
}
