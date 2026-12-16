/* global clearTimeout, setTimeout, document, URL */
// 仅显式选择的本地视频。帧不挂在附件/历史/生成对象上，只在构造 Chat 请求时读取。
const ROUTE = 'gpt-6.3-astra-key';
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_SECONDS = 60;
const MAX_FRAMES = 4;
const MAX_FRAME_EDGE = 768;
const MAX_FRAME_CHARS = 512 * 1024;
const AUDIO_EXT = /\.(wav|mp3|m4a|aac|flac|ogg|opus|weba|oga|aiff?|wma)$/i;
const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)$/i;
const mediaParts = new WeakMap();
const HISTORY_SUFFIX = '（媒体仅本轮可用，未保存，重发需重新选择）';
const ROUTE_ERROR = '本地视频抽帧仅限 GPT-6.3 Astra 官KEY 线路，请切回该线路或移除附件。';
export const AUDIO_UNSUPPORTED = '暂不支持音频附件。视频仅发送画面，不含声音。';

export function isAstraMediaRoute(modelId, resolvedModelId) {
  return modelId === ROUTE && resolvedModelId === ROUTE;
}

export function localMediaKind(file) {
  if (/^audio\//i.test(file?.type) || AUDIO_EXT.test(file?.name)) return 'audio';
  if (/^video\//i.test(file?.type) || VIDEO_EXT.test(file?.name)) return 'video';
  return '';
}

function checkDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_SECONDS) {
    throw new Error(`视频时长无效或超过 ${MAX_SECONDS} 秒，请先剪辑后重试。`);
  }
}

function waitForMedia(element, event, start) {
  return new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer);
      element.removeEventListener(event, ready);
      element.removeEventListener('error', failed);
      if (error) reject(error);
      else resolve();
    };
    const ready = () => finish();
    const failed = () => finish(new Error('浏览器无法读取视频画面，请转为 MP4 或 WebM 后重试。'));
    const timer = setTimeout(() => finish(new Error('本地媒体读取超时，请剪短或转码后重试。')), 6000);
    element.addEventListener(event, ready);
    element.addEventListener('error', failed);
    try { start(); } catch { failed(); }
  });
}

async function sampleVideo(video) {
  const { videoWidth: width, videoHeight: height, duration } = video;
  if (!width || !height || width * height > 4096 * 2160) {
    throw new Error('无法读取画面或视频分辨率过高，请降低分辨率后重试。');
  }
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, MAX_FRAME_EDGE / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('此浏览器无法提取视频画面。');
  const frames = [];
  const count = Math.min(MAX_FRAMES, Math.ceil(duration));
  for (let i = 0; i < count; i++) {
    const time = duration * (i + 0.5) / count;
    await waitForMedia(video, 'seeked', () => { video.currentTime = time; });
    if (video.readyState < 2) throw new Error('视频抽帧失败，请更换视频格式。');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', 0.75);
    if (!url.startsWith('data:image/jpeg;base64,') || url.length > MAX_FRAME_CHARS) {
      throw new Error('视频抽帧失败或画面过大，请先降低分辨率。');
    }
    frames.push({ type: 'image_url', image_url: { url, detail: 'auto' } });
  }
  return frames;
}

export async function prepareLocalMedia(file, options) {
  if (localMediaKind(file) === 'audio') throw new Error(AUDIO_UNSUPPORTED);
  if (!isAstraMediaRoute(options.modelId, options.resolvedModelId)) throw new Error(ROUTE_ERROR);
  if (options.mediaPicker !== true) throw new Error('视频请通过「添加文件或照片」显式选择，不支持粘贴或拖入。');
  if (!VIDEO_EXT.test(file.name)) {
    throw new Error('不支持此视频格式，请使用本地 MP4 或 WebM 文件。');
  }
  if (!(file.size > 0 && file.size <= Math.min(MAX_BYTES, options.maxSize || MAX_BYTES))) {
    throw new Error('视频不能为空或超过 8 MiB，请先剪辑或压缩。');
  }
  const element = document.createElement('video');
  element.muted = true;
  element.preload = 'metadata';
  element.playsInline = true;
  const url = URL.createObjectURL(file);
  let parts;
  try {
    await waitForMedia(element, 'loadedmetadata', () => { element.src = url; });
    checkDuration(element.duration);
    parts = await sampleVideo(element);
  } finally {
    element.removeAttribute('src');
    element.load();
    URL.revokeObjectURL(url);
  }
  const summary = `视频已在本地抽取 ${parts.length} 帧，仅发送画面，不含声音`;
  const item = Object.freeze({ name: file.name, localMedia: true, summary });
  mediaParts.set(item, parts);
  return item;
}

export function mediaForTurn(items, modelId, resolvedModelId) {
  const item = items.find(a => a.localMedia);
  if (!item) {
    // 其他视频编辑线路的原始视频不能切换到这里后被当作图片/文本或静默丢弃。
    if (modelId === ROUTE && items.some(a => a.isVideo || localMediaKind(a))) {
      throw new Error('请移除原附件，在当前线路重新选择本地视频。');
    }
    return null;
  }
  if (!isAstraMediaRoute(modelId, resolvedModelId)) throw new Error(ROUTE_ERROR);
  if (items.length !== 1 || !mediaParts.has(item)) throw new Error('请重新选择单个视频文件。');
  return item;
}

export function mediaHistoryText(query, item) {
  return `${query}\n\n${item.summary}${HISTORY_SUFFIX}`;
}

export function isMediaHistory(content) {
  return typeof content === 'string' && content.includes('\n\n') && content.endsWith(HISTORY_SUFFIX);
}

export function mediaOriginalQuery(content) {
  return isMediaHistory(content) ? content.slice(0, content.lastIndexOf('\n\n')) : content;
}

// 只改请求副本，历史、重试、增量保存、标题与后续回合均不会接触视频帧。
export function withMediaForChat(messages, item, modelId, resolvedModelId) {
  if (!isAstraMediaRoute(modelId, resolvedModelId)) throw new Error(ROUTE_ERROR);
  const parts = mediaParts.get(item);
  let index = messages.length - 1;
  while (index >= 0 && messages[index].role !== 'user') index--;
  if (!parts || typeof messages[index]?.content !== 'string') throw new Error('视频已失效，请重新选择。');
  const copy = messages.slice();
  const text = `${item.summary}。\n${messages[index].content}`;
  copy[index] = { role: 'user', content: [...parts, { type: 'text', text }] };
  return copy;
}
