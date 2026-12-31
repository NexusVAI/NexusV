import { t as runtime } from "./jsx-runtime.CWLBoBiw.js";
import { t as Gallery } from "./Gallery.react.wuwb2_9O.js?v=20261231-i18n";

const { jsx } = runtime();
const image = (filename) => `/api/assets/model-guides/img/${filename}`;
const en = document.documentElement.getAttribute("data-lang-page") === "en";

// Keep only previews that are already available locally; prompts are illustrative.
const examples = [
  {
    id: "indoor-pool",
    title: en ? "Sunlit indoor pool" : "阳光下的室内泳池",
    poster: image("f964ffd18d535bef0131.png"),
    prompt: en
      ? "Create an editorial interior photograph. Warm beige walls and rattan chairs surround a shallow pool. Sunlight enters through high windows and casts long shadows on the walls and floor. No people or text."
      : "生成一张杂志风格的室内建筑图。暖米色墙面和藤椅围绕浅水泳池。阳光从高窗照入，在墙面和地板投下长影。画面中没有人物和文字。",
  },
  {
    id: "bath-bomb",
    title: en ? "Bath bomb product shot" : "泡澡球产品图",
    poster: image("b553f0dc85050f0bf0b3.png"),
    prompt: en
      ? "Take a close-up product photo of a bath bomb that shows its fine surface texture. Center the subject, use soft side lighting to define its shape, and keep the background plain. No text."
      : "拍摄一张泡澡球的产品特写，展示表面的细微纹理。主体居中，用柔和侧光突出轮廓，背景简洁，不加文字。",
  },
];

export function t() {
  return jsx(Gallery, { examples, type: "image" });
}
