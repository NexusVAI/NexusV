import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// 2026-12-28：Supabase SDK 每次切回标签页都会重发 SIGNED_IN 并广播给所有标签。
// 同一账号重复收到时不许再整套重拉，否则多标签会打满网关每账号每分钟 60 次的预检限额。

const src = readFileSync(fileURLToPath(new URL('./main.js', import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

function mountAuthListener() {
  const start = src.indexOf('client.auth.onAuthStateChange((event, session) => {');
  expect(start).toBeGreaterThan(-1);
  const end = src.indexOf('\n    });', start) + '\n    });'.length;
  const calls = { ready: 0, signedOut: 0, memories: 0, history: 0, banner: 0 };
  let listener;
  const context = {
    String, Date, Promise,
    client: { auth: { onAuthStateChange: (fn) => { listener = fn; } } },
    authSessionPromise: null, authInitialized: false,
    authUserId: '', authReadyUserId: '',
    userMemoriesLoadedAt: 0, USER_MEMORY_REFRESH_MS: 5 * 60 * 1000,
    document: { hidden: false },
    CustomEvent: function (type, init) { this.type = type; this.detail = init.detail; },
    window: { dispatchEvent: (e) => { calls[e.detail.signedIn ? 'ready' : 'signedOut'] += 1; } },
    followLoginReturn: () => false, hideAuthOverlay() {}, showAuthOverlay() {}, postCrossTabMessage() {},
    hasSharedConversationHash: () => false,
    maybeShowExpirySoonBanner: () => { calls.banner += 1; },
    fetchUserMemories: () => { calls.memories += 1; context.userMemoriesLoadedAt = Date.now(); },
    renderChatHistoryList: () => { calls.history += 1; },
  };
  context.clearAccountSessionState = () => {
    context.authUserId = '';
    context.authReadyUserId = '';
    context.userMemoriesLoadedAt = 0;
  };
  context.updateAccountInfo = (user) => {
    if (context.authUserId && context.authUserId !== user.id) context.clearAccountSessionState();
    context.authUserId = user.id;
  };
  vm.createContext(context);
  vm.runInContext(src.slice(start, end), context);
  return { calls, context, emit: (event, id) => listener(event, id ? { user: { id } } : null) };
}

describe('登录就绪事件去重', () => {
  it('同一账号重复 SIGNED_IN / TOKEN_REFRESHED 只整套拉取一次', () => {
    const { calls, emit } = mountAuthListener();
    for (let i = 0; i < 10; i += 1) emit('SIGNED_IN', 'a');
    emit('TOKEN_REFRESHED', 'a');
    expect(calls).toEqual({ ready: 1, signedOut: 0, memories: 1, history: 1, banner: 1 });
  });

  it('换号、登出后重新登录都会重新拉取', () => {
    const { calls, emit } = mountAuthListener();
    emit('SIGNED_IN', 'a');
    emit('SIGNED_IN', 'b');
    emit('SIGNED_OUT');
    emit('SIGNED_IN', 'b');
    expect(calls).toMatchObject({ ready: 3, signedOut: 1, memories: 3, history: 3 });
  });

  it('记忆过期后只有可见标签页会补拉', () => {
    const { calls, context, emit } = mountAuthListener();
    emit('SIGNED_IN', 'a');
    context.userMemoriesLoadedAt = Date.now() - context.USER_MEMORY_REFRESH_MS;
    context.document.hidden = true;
    emit('SIGNED_IN', 'a');
    expect(calls.memories).toBe(1);
    context.document.hidden = false;
    emit('SIGNED_IN', 'a');
    expect(calls).toMatchObject({ ready: 1, memories: 2, history: 1 });
  });

  it('真实的 clearAccountSessionState 会清空就绪标记', () => {
    const start = src.indexOf('function clearAccountSessionState()');
    const body = src.slice(start, src.indexOf('\n  }', start));
    expect(body).toContain('authReadyUserId = "";');
    expect(body).toContain('userMemoriesLoadedAt = 0;');
  });
});
