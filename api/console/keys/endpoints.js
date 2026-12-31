(() => {
  'use strict';

  const bar = document.querySelector('.api-keys-filter-bar');
  if (!bar) return;
  const pick = (zh, en) => window.NexusLang ? window.NexusLang.pick(zh, en) : zh;

  // cancri-code/tasks/_codex-icons/svg: lucide/Copy.svg, lucide/Check.svg, custom/app-initial-255.svg
  const copyIcon = `<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
  </svg>`;
  const checkIcon = `<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M20 6 9 17l-5-5"/>
  </svg>`;
  const boltIcon = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none">
    <path d="M11.912 21.413c-.383.45-.883.683-1.5.7-.616.016-1.116-.192-1.5-.625-.375-.434-.454-1.034-.237-1.8L9.687 16H4.575c-.567 0-1.008-.162-1.325-.488a1.68 1.68 0 0 1-.475-1.2c0-.474.154-.9.462-1.274l8.9-10.563c.384-.45.884-.683 1.5-.7.617-.017 1.113.192 1.488.625.383.433.467 1.033.25 1.8L14.312 8h5.113c.567 0 1.008.167 1.325.5.325.333.488.737.488 1.212 0 .467-.159.884-.476 1.25l-8.85 10.45Z" fill="currentColor"/>
  </svg>`;

  // OPTIONS only measures the gateway round trip, without a key or a model request.
  async function probe(url) {
    const start = performance.now();
    const response = await fetch(url, {
      method: 'OPTIONS', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    await response.text();
    return Math.round(performance.now() - start);
  }

  function latencyBand(ms) {
    if (ms <= 150) return 'green';
    if (ms <= 350) return 'yellow';
    if (ms <= 500) return 'orange';
    return 'red';
  }

  function label(button, text) {
    button.title = text;
    button.setAttribute('aria-label', text);
  }

  function endpoint(brand, logo, url) {
    const box = document.createElement('div');
    box.className = 'key-endpoint';
    box.innerHTML = `
      <img width="17" height="17" src="${logo}" alt="${brand}">
      <span class="key-endpoint-url" title="${url}">${url}</span>
      <button type="button" class="key-endpoint-copy">${copyIcon}</button>
      <button type="button" class="key-endpoint-test">${boltIcon}<span aria-live="polite"></span></button>`;

    const copy = box.querySelector('.key-endpoint-copy');
    const copyLabel = pick(`复制 ${brand} 接口地址`, `Copy ${brand} endpoint`);
    label(copy, copyLabel);
    let reset;
    copy.addEventListener('click', async () => {
      clearTimeout(reset);
      try {
        await navigator.clipboard.writeText(url);
        copy.innerHTML = checkIcon;
        copy.dataset.band = 'green';
        label(copy, pick('已复制', 'Copied'));
      } catch {
        // Leave the full address selected for manual copy if clipboard access is denied.
        const selection = window.getSelection();
        selection.selectAllChildren(box.querySelector('.key-endpoint-url'));
        copy.textContent = '!';
        copy.dataset.band = 'red';
        label(copy, pick('复制失败，已选中地址，请手动复制', "Couldn't copy. Copy the selected URL manually."));
      }
      reset = setTimeout(() => {
        copy.innerHTML = copyIcon;
        delete copy.dataset.band;
        label(copy, copyLabel);
      }, 1600);
    });

    const test = box.querySelector('.key-endpoint-test');
    const reading = test.querySelector('span');
    label(test, pick(`测试 ${brand} 网关延迟`, `Test ${brand} gateway latency`));
    test.addEventListener('click', async () => {
      if (test.disabled) return;
      test.disabled = true;
      delete test.dataset.band;
      label(test, pick(`正在测试 ${brand} 网关延迟`, `Testing ${brand} gateway latency…`));
      try {
        await probe(url);
        await probe(url);
        const ms = await probe(url);
        reading.textContent = `${ms} ms`;
        test.dataset.band = latencyBand(ms);
        label(test, pick(`${brand} 网关延迟 ${ms} ms，点击重新测速`, `${brand} gateway latency: ${ms} ms. Click to retest.`));
      } catch (error) {
        const timeout = error.name === 'TimeoutError';
        reading.textContent = timeout ? pick('超时', 'Timeout') : pick('失败', 'Failed');
        test.dataset.band = 'red';
        label(test, pick(`${brand} 测速${reading.textContent}，点击重试`, `${brand} latency test ${timeout ? 'timed out' : 'failed'}. Click to retry.`));
      } finally {
        test.disabled = false;
      }
    });
    return box;
  }

  const group = document.createElement('div');
  group.className = 'key-endpoints';
  group.append(
    endpoint('OpenAI', '/chat/openai.svg', 'https://cn.nexusvai.xyz/v1/chat/completions'),
    endpoint('Anthropic', '/api/console/keys/anthropic.svg', 'https://cn.nexusvai.xyz/v1/messages'),
  );
  bar.append(group);
})();
