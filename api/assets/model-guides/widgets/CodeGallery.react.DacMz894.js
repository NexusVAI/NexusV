import { t as runtime } from "./jsx-runtime.CWLBoBiw.js";
import { t as Gallery } from "./Gallery.react.wuwb2_9O.js?v=20261231-i18n";

const { jsx } = runtime();
const en = document.documentElement.getAttribute("data-lang-page") === "en";

// [id, 标题, title, poster, 提示词, prompt]
const examples = [
  ["ocean-wave-simulation-5.2", "海浪模拟", "Ocean wave simulation", "5454b568aba7db5e7d47.png",
    "做一个单页海浪模拟。绘制连贯的动画，可调整风速、浪高和光线。界面保持安静。用户开启减少动效时，所有控件仍可使用。",
    "Build a single-page ocean wave simulation. Animate the waves smoothly and let users adjust wind speed, wave height, and lighting. Keep the interface quiet. All controls must work with reduced motion turned on."],
  ["brutalist-dev-landing-page-5.2", "开发者平台首页", "Developer platform landing page", "0c222d1f36735356bdb2.png",
    "用单个 HTML 页面做开发者平台首页。采用黑白排版、清晰网格和锋利边角。包含行动按钮、终端演示、可复制的代码示例和价格表。支持键盘操作和移动端。",
    "Build a landing page for a developer platform in a single HTML file. Use black-and-white typography, a strict grid, and sharp corners. Include a call to action, a terminal demo, copyable code samples, and a pricing table. Support keyboard navigation and mobile screens."],
  ["solar-system-explorer-5.2", "太阳系浏览器", "Solar system explorer", "bc98c6a2d416ef0c8f14.png",
    "做一个单页太阳系浏览器。用户可以点击行星查看信息、调整轨道速度、拖动旋转和缩放。采用暗色主题，支持键盘和触屏操作。",
    "Build a single-page solar system explorer. Let users click a planet for details, adjust orbit speed, drag to rotate, and zoom. Use a dark theme and support keyboard and touch input."],
  ["customer-journey-flow-5.2", "客户旅程流程图", "Customer journey map", "18145db7e5c89a53b5ff.png",
    "用单页展示客户从了解产品到购买的路径。用户可以编辑各阶段并拖动连接线。提供对应的键盘操作。",
    "Show the customer's path from discovery to purchase on one page. Let users edit each stage and drag the connecting lines. Provide keyboard equivalents."],
  ["asteroid-game-5.2", "小行星游戏", "Asteroid game", "b674e4c3fda295c15e2a.png",
    "做一个二维飞船游戏。包含移动、躲避小行星、得分和重新开始。说明运行方式，并测试键盘和触屏控制。",
    "Build a 2D spaceship game with movement, asteroids to dodge, scoring, and restart. Explain how to run it, and test the keyboard and touch controls."],
  ["employee-skills-matrix-5.2", "团队技能矩阵", "Team skills matrix", "88624134c380e875e14c.png",
    "做一个展示团队技能覆盖情况的页面。以成员和技能为行列，支持标记熟练度、筛选和查看缺口。用文字和颜色共同表示状态。",
    "Build a page that shows skill coverage across a team. Use people and skills as the two axes, and support proficiency levels, filters, and a view of gaps. Show status with text as well as color."],
  ["virtual-drum-kit-5.2", "虚拟鼓组", "Virtual drum kit", "d90609e53a767d66b5f0.png",
    "做一个可以用键盘或点击演奏的鼓组。提供多种鼓声、录制和回放。触屏上的鼓垫要足够大，并有清晰的反馈。",
    "Build a drum kit that users play by keyboard or by clicking. Include several drum sounds, recording, and playback. Make the pads large enough for touch and give clear feedback."],
  ["camping-gear-checklist-5.2", "露营装备清单", "Camping gear checklist", "0c58ac635b240bfde0f8.png",
    "做一个露营装备清单。支持勾选、添加装备和计算总重量。清单保存在本机，并适合在手机上使用。",
    "Build a camping gear checklist. Let users check items off, add gear, and see the total weight. Save the list on the device and make it quick to use on a phone."],
  ["weather-theatre-5.2", "天气剧场", "Weather theater", "d5b10a10abe550c00b76.png",
    "用 React 和 Canvas 做一个天气剧场。用同一套示例天气数据展示三种氛围。提供昼夜切换、舞台动画和减少动效选项。使用本地数据。",
    "Build a weather theater with React and Canvas. Show three moods from the same sample weather data. Include a day and night switch, stage animation, and a reduced-motion option. Use local data."],
  ["typing-rain-5.2", "打字雨", "Typing rain", "6688fbf7cad2d2adebb8.png",
    "做一个打字练习页面。单词逐渐落下，用户在它们触底前输入。包含难度、准确率、得分和重新开始。",
    "Build a typing practice page. Words fall slowly and the user types them before they reach the bottom. Include difficulty, accuracy, score, and restart."],
  ["holiday-card-for-kids-5.2", "互动节日贺卡", "Interactive holiday card", "ea08e4cb5e4b991c41d9.png",
    "做一个互动节日贺卡。用户可以拖放装饰，或用键盘放置。音效和雪花动画可以分别关闭。",
    "Build an interactive holiday card. Let users place decorations by dragging or by keyboard. Sound and snow can be turned off separately."],
  ["cloud-painter", "云朵画板", "Cloud painter", "00a1c73e3f303527ce00.png",
    "做一个柔和的天空画板。提供多种画笔形状、可暂停的云朵漂浮效果，以及保存为图片的功能。",
    "Build a soft sky canvas. Offer several brush shapes, drifting clouds that can be paused, and an option to save the painting as an image."],
  ["audio-step-sequencer", "音频步进音序器", "Audio step sequencer", "865895408875795cfc2c.png",
    "用 Web Audio API 做一个 16 步节奏网格。用户可以调整速度和摇摆、保存节拍并导出音频。首次播放由用户手势触发。",
    "Build a 16-step rhythm grid with the Web Audio API. Let users adjust tempo and swing, save beats, and export audio. Start the first playback from a user gesture."],
  ["farewell-message-board", "告别留言板", "Farewell message board", "658ea84c546d29ce9bbe.png",
    "做一个留言板，展示几张带照片和署名的示例留言卡。提供新增入口、长度校验和清楚的成功状态。以文字为视觉重点。",
    "Build a message board with a few sample cards that have photos and signatures. Include a way to add a message, length validation, and a clear success state. Make the text the visual focus."],
  ["csv-to-charts", "CSV 图表工具", "CSV to charts", "fc031aaca2cfd3c12648.png",
    "做一个在本地读取 CSV 的页面。提供图表类型选择、颜色设置和导出。文件为空、缺少列或值无法解析时，显示清楚的提示。",
    "Build a page that reads CSV files locally. Offer chart types, color settings, and export. Show a clear message for empty files, missing columns, and values that can't be parsed."],
  ["espresso", "咖啡订阅落地页", "Coffee subscription landing page", "598cd8f2a27e196d50a8.png",
    "为咖啡爱好者做一个订阅落地页，介绍设备、课程和套餐价格。使用写实风格的图片和清晰的行动按钮。所有资源放在本地。",
    "Build a subscription landing page for coffee lovers that presents equipment, classes, and plan prices. Use photographic images and a clear call to action. Keep all assets local."],
].map(([id, zhTitle, enTitle, file, zhPrompt, enPrompt]) => ({
  id,
  title: en ? enTitle : zhTitle,
  prompt: en ? enPrompt : zhPrompt,
  poster: `/api/assets/model-guides/img/${file}`,
}));

export function t() {
  return jsx(Gallery, { examples, type: "code" });
}
