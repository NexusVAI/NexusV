// A purely visual, device-local Christmas theme. Dates are Beijing time, independent of browser timezone.
(() => {
  'use strict';
  const start = Date.parse('2026-12-24T00:00:00+08:00');
  const end = Date.parse('2026-12-26T00:00:00+08:00');
  const key = 'cancri_christmas_snow_2026';
  const cssUrl = new URL('christmas-snow.css?v=20261224', document.currentScript.src);
  if (Date.now() >= end || document.getElementById('cancri-snow-style')) return;

  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.id = 'cancri-snow-style';
  style.href = cssUrl.href;
  const sky = document.createElement('div');
  sky.id = 'cancri-snow-sky';
  sky.setAttribute('aria-hidden', 'true');
  const banner = document.createElement('section');
  banner.id = 'cancri-snow-choice';
  const lang = window.NexusLang;
  const pick = (zh, en) => lang ? lang.pick(zh, en) : zh;
  banner.innerHTML = `
    <span class="snow-copy"></span>
    <div class="snow-actions">
      <button type="button" data-snow="on"></button>
      <button type="button" data-snow="off"></button>
    </div>`;
  function updateLanguage() {
    banner.setAttribute('aria-label', pick('圣诞节外观', 'Christmas theme'));
    banner.querySelector('.snow-copy').textContent = pick('已自动应用圣诞节外观', 'Christmas theme is on');
    banner.querySelector('[data-snow="on"]').textContent = pick('持续应用至 26 日', 'Keep until Dec 26');
    banner.querySelector('[data-snow="off"]').textContent = pick('不喜欢，关掉', 'Turn off');
  }
  updateLanguage();
  if (lang) lang.onChange(updateLanguage);
  const narrow = matchMedia('(max-width: 640px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  let timer, choice, cssReady = false;

  // CSS transforms only, with negative delays so the first frame already has a light dusting.
  function flakes() {
    sky.replaceChildren();
    if (!sky.isConnected || reduced.matches) return;
    const count = narrow.matches ? 15 : 34;
    for (let i = 0; i < count; ++i) {
      const flake = document.createElement('i');
      const depth = Math.random();
      const size = 2 + depth * (narrow.matches ? 2 : 3);
      const seconds = 26 - depth * 12;
      flake.style.cssText = `left:${(i + Math.random()) / count * 100}%;width:${size}px;height:${size}px;opacity:${.55 + depth * .4};animation-duration:${seconds}s;animation-delay:${-seconds * Math.random()}s;--drift:${Math.random() * 54 - 27}px`;
      sky.append(flake);
    }
  }

  function remove() {
    banner.remove();
    document.documentElement.removeAttribute('data-snow-pending');
    sky.remove();
    sky.replaceChildren();
    document.documentElement.removeAttribute('data-cancri-snow');
    style.remove();
    cssReady = false;
  }

  function sync() {
    clearTimeout(timer);
    const now = Date.now();
    if (now >= end) {
      remove();
      lifetime.abort();
      try { localStorage.removeItem(key); } catch { /* optional preference */ }
      return;
    }
    if (now < start) {
      remove();
      timer = setTimeout(sync, Math.min(start - now, 2147483647));
      return;
    }
    timer = setTimeout(sync, end - now);
    if (choice === 'off') return remove();
    // Do not open the existing modal greeting while the choice bar's stylesheet is in flight.
    document.documentElement.toggleAttribute('data-snow-pending', !choice && !cssReady);
    if (!style.isConnected) document.head.append(style);
    if (!cssReady) return;
    document.documentElement.setAttribute('data-cancri-snow', '');
    if (!sky.isConnected) {
      document.body.append(sky);
      flakes();
    }
    sky.hidden = document.hidden;
    if (choice === 'on') banner.remove();
    else if (!banner.isConnected) document.body.append(banner);
  }

  function restore() {
    try { choice = localStorage.getItem(key); } catch { /* keep this tab's choice */ }
    sync();
  }
  style.onload = () => { cssReady = true; sync(); };
  style.onerror = remove;
  banner.addEventListener('click', event => {
    const button = event.target.closest('button[data-snow]');
    if (!button) return;
    choice = button.dataset.snow;
    try { localStorage.setItem(key, choice); } catch { /* storage blocked */ }
    sync();
  }, options);
  addEventListener('storage', event => { if (event.key === key || event.key === null) restore(); }, options);
  addEventListener('pageshow', restore, options);
  document.addEventListener('visibilitychange', restore, options);
  narrow.addEventListener('change', flakes, options);
  reduced.addEventListener('change', flakes, options);
  restore();
})();
