// Localize only app-owned labels in areas excluded from the site's DOM translator.
// Never read text back from a message to determine what needs translating.
export const chatText = (zh) => window.NexusLang?.t(zh) ?? zh;
export const chatPick = (zh, en) => window.NexusLang?.pick(zh, en) ?? zh;
export const chatLocale = () => window.NexusLang?.locale() || 'zh-CN';

export function setChatLabel(el, source) {
  if (!el || el.dataset.chatLabel === source) return;
  el.dataset.chatLabel = source;
  el.textContent = chatText(source);
}

export function setChatHint(el, source) {
  el.dataset.chatHint = source;
  el.title = chatText(source);
  el.setAttribute('aria-label', el.title);
}

export function setComposerHint(el, source) {
  el.dataset.chatPlaceholder = source;
  el.placeholder = chatText(source);
}

export function refreshChatLabels() {
  document.querySelectorAll('[data-chat-label]').forEach((el) => {
    el.textContent = chatText(el.dataset.chatLabel);
  });
  document.querySelectorAll('[data-chat-hint]').forEach((el) => setChatHint(el, el.dataset.chatHint));
  document.querySelectorAll('[data-chat-placeholder]').forEach((el) => setComposerHint(el, el.dataset.chatPlaceholder));
}
