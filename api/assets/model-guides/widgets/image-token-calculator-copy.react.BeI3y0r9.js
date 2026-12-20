const zh = {
  "Model": "模型",
  "Width (px)": "宽度（像素）",
  "Height (px)": "高度（像素）",
  "Image detail": "图片细节级别",
  "Low": "低",
  "High": "高",
  "Original": "原始",
  "Original is not supported by this model.": "此模型不支持原始细节级别（original）。",
  "Low can use more tokens than High for this model.": "对此模型，低细节级别可能比高细节级别消耗更多 token。",
  "Low and High use the same sizing limits.": "低、高细节级别使用相同的尺寸限制。",
  "This image requires {patches} patches after processing, exceeding the limit of {limit} patches per image. Reduce its dimensions and try again.": "图片处理后需要 {patches} 个 patch，超过每张图片 {limit} 个 patch 的上限。请缩小尺寸后重试。",
  "Enter valid, positive whole-number image dimensions.": "请输入大于 0 的整数宽度和高度。",
  "Image input tokens": "图片输入 token",
  "Estimated cost": "估算费用",
  "Unavailable": "暂无数据",
  "Per image, at standard input rates. {pricing}": "按标准输入价格估算单张图片。{pricing}",
  "API pricing": "API 价格",
  "Calculation details": "计算详情",
  "Fits within {dimension} × {dimension} pixels. Images are not resized to fit the patch limit. Smaller images are not enlarged.": "图片尺寸限制在 {dimension} × {dimension} 像素以内。不会为了满足 patch 上限而继续缩小图片，也不会放大较小的图片。",
  "Fits within {dimension} × {dimension} pixels, then within {patches} patches. Smaller images are not enlarged.": "先缩放至 {dimension} × {dimension} 像素以内，再限制到 {patches} 个 patch 以内。较小的图片不会被放大。",
  "Fixed {tokens} image tokens, regardless of image dimensions.": "无论图片尺寸如何，均固定使用 {tokens} 个图片 token。",
  "Base image tokens plus tokens for each {tile} × {tile} tile.": "基础图片 token 加上每个 {tile} × {tile} 像素图块的 token。",
  "The API rejects images above {limit} patches after resizing. See the {limits}.": "缩放后超过 {limit} 个 patch 的图片会被 API 拒绝。参见{limits}。",
  "image input limits": "图片输入要求",
  "Size after resizing": "缩放后尺寸",
  "{width} × {height} px": "{width} × {height} 像素",
  "{size} × {size} patches": "{size} × {size} 像素 patch",
  "{size} × {size} tiles": "{size} × {size} 像素图块",
  "Token multiplier": "token 倍率",
  "Base tokens": "基础 token",
  "Tokens per tile": "每个图块的 token",
  "Input price per 1M tokens": "每百万输入 token 价格",
  "Excludes other prompt tokens, caching, long-context pricing, and data-residency adjustments. Billing can differ by one token due to rounding.": "不含提示词中的其他 token、缓存、长上下文定价及数据驻留调整。四舍五入可能让实际计费相差 1 个 token。",
  "GPT Image 2.5 (Sunburst and Flare)": "GPT Image 2.5（Sunburst 和 Flare）",
  "Quality": "质量",
  "Quality setting": "质量设置",
  "low": "低",
  "medium": "中",
  "high": "高",
  "xhigh": "超高",
  "max": "最高",
  "Width": "宽度",
  "Height": "高度",
  "Output tokens": "输出 token",
  "Invalid size": "尺寸无效",
  "Estimated image output cost": "图像输出估算费用",
  "Per image at {price} USD per million image output tokens. Excludes text and image input tokens and streaming partial images.": "单张图像按每百万图像输出 token {price} 美元估算。不含文本和图像输入 token，也不含流式预览图。",
  "Size rules": "尺寸要求",
};

const placeholders = /\{([A-Za-z][A-Za-z0-9_]*)\}/gu;
const localize = (text) => Object.hasOwn(zh, text) ? zh[text] : text;

function format(text, values = {}) {
  return localize(text).replace(placeholders, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
}

function formatWithNodes(text, values) {
  return localize(text).split(placeholders).map((part, i) => i % 2 ? Object.hasOwn(values, part) ? values[part] : `{${part}}` : part);
}

export { format as n, formatWithNodes as t };
