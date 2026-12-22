/*! 节日礼物的画面：点阵雪山视差 + 侧面像素小蟹滑雪板、点阵挂件、像素数字。零依赖，由 holiday-gift.js 按需加载。
 * window.HolidayScene = { scene(canvas, { ground, cell, px }), garland(canvas), glyph(el) }
 * 画布离开页面后动画自动停止。 */
(() => {
  "use strict";

  const SNOW = "241,240,232";
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mod = (a, n) => ((a % n) + n) % n;

  // 固定种子：每次打开都是同一片雪山
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

  function fitCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const box = canvas.getBoundingClientRect();
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    return { ctx: canvas.getContext("2d"), dpr, w: canvas.width, h: canvas.height, box };
  }

  function dot(ctx, cx, cy, r, alpha) {
    ctx.fillStyle = `rgba(${SNOW},${alpha})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── 背景图层：先算格子，再烘成可横向循环的长条 ──────────────────

  /** cell(x, 离地行数) 返回 null（天空）或 0..1 亮度；0 = 实体但不画点，用来挡住后面的层 */
  function bakeLayer(cols, rows, cellPx, radius, cell) {
    const make = () => Object.assign(document.createElement("canvas"), { width: cols * cellPx, height: rows * cellPx });
    const dots = make();
    const mask = make();
    const d = dots.getContext("2d");
    const m = mask.getContext("2d");
    for (let x = 0; x < cols; x++) {
      for (let up = 0; up < rows; up++) {
        const a = cell(x, up);
        if (a === null) continue;
        const y = rows - 1 - up;
        m.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
        if (a > 0) dot(d, (x + 0.5) * cellPx, (y + 0.5) * cellPx, radius, a);
      }
    }
    return { dots, mask, width: cols * cellPx, height: rows * cellPx };
  }

  /** peaks: [x, 高, 左坡, 右坡]（单位：格） */
  function mountainCell(cols, peaks, gain, seed) {
    const rand = rng(seed);
    const jag = Array.from({ length: cols }, () => rand());
    const ridge = Array.from({ length: cols }, (_, x) => {
      let best = { h: -1 };
      for (const [px, ph, sl, sr] of peaks) {
        const dx = mod(x - px + cols / 2, cols) - cols / 2;
        const drop = Math.abs(dx) * (dx < 0 ? sl : sr);
        const h = ph - drop - (Math.abs(dx) > 1 ? jag[x] * 1.3 : 0);
        if (h > best.h) best = { h, dx, ph };
      }
      return best;
    });
    return (x, up) => {
      const r = ridge[x];
      if (up > r.h) return null;
      const depth = r.h - up;
      if (depth < 1) return 0.85 * gain;
      const fromTop = r.ph - up;
      const lit = r.dx < Math.sin(fromTop * 0.9) * 1.6 + fromTop * 0.12;
      const snowLine = r.ph * 0.42 + [0, 2, 3, 1, -1, 1][x % 6];
      const snowy = fromTop < snowLine;
      let tone = snowy ? (lit ? 0.95 : 0.3) : lit ? 0.42 : 0.16;
      tone *= Math.min(1, 0.35 + up / 9); // 山脚融进雾里
      return tone > dither(x, up) ? (0.3 + 0.65 * tone) * gain : 0;
    };
  }

  function forestCell(cols, trees) {
    const grid = new Map();
    for (const [cx, height] of trees) {
      for (let r = 0; r < height; r++) {
        const up = height - r;
        const half = Math.floor(r * 0.27 + (r % 4) * 0.55);
        for (let dx = -half; dx <= half; dx++) {
          const x = mod(cx + dx, cols);
          const snowOnBough = r % 4 === 3 || r === 0;
          const tone = snowOnBough ? (dx <= 0 ? 1 : 0.75) : dx < 0 ? 0.8 : 0.42;
          grid.set(`${x},${up}`, tone > dither(x, up) ? 0.3 + 0.68 * tone : 0);
        }
      }
      grid.set(`${cx},0`, 0.5);
    }
    // 树外留一格空白，轮廓才能从雪山里分出来
    for (const key of [...grid.keys()]) {
      const [x, up] = key.split(",").map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1]]) {
        const near = `${mod(x + dx, cols)},${up + dy}`;
        if (!grid.has(near)) grid.set(near, 0);
      }
    }
    return (x, up) => grid.get(`${x},${up}`) ?? null;
  }

  function drawLayer(ctx, layer, offset, bottom, viewW) {
    const y = bottom - layer.height;
    const start = -Math.round(mod(offset, layer.width));
    for (const [img, op] of [[layer.mask, "destination-out"], [layer.dots, "source-over"]]) {
      ctx.globalCompositeOperation = op;
      for (let x = start; x < viewW; x += layer.width) ctx.drawImage(img, x, y);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  // ── 小蟹：侧身朝右。配色取自 cancri-crab.js，钳子沿用原形状 ───────

  const INK = {
    R: "#F2532F", S: "#D63B22", E: "#2A1512",
    B: "#3F78D8", L: "#8DB9F5", N: "#234A99",
    Y: "#FFB020", O: "#B96F12",
  };
  const BODY = [
    "....RRRRRR....",
    "..RRRRRRRRRR..",
    ".RRRRRRRRRRRR.",
    ".RRRRRRRRREERR",
    "RRRRRRRRRREERR",
    "RRRRRRRRRREERR",
    "RRRRRRRRRRRRRR",
    "RRRRRRRRRRRRRR",
    ".SSSSSSSSSSSS.",
    "..SSSSSSSSSS..",
    "....SSSSSS....",
  ];
  const BODY_BLINK = BODY.map((row, i) => (i === 3 || i === 4 ? row.replace("EE", "RR") : row));
  const CLAW = [
    ".RRRR..",
    "RRRRRR.",
    "RRR....",
    "RR.....",
    "RR...RR",
    "RRRRRRR",
    ".RRRRR.",
  ];
  // 远侧的钳子拖在身后，整只用暗色
  const CLAW_BACK = CLAW.map((row) => [...row].reverse().join("").replaceAll("R", "S"));
  const HAT = [
    "....BBBBB....",
    "..BBLBBLBBB..",
    ".BBLBBLBBLBB.",
    ".BLBBLBBLBBB.",
    "BBBBBBBBBBBBB",
    "LNLLNLLNLLNLL",
    "LNLLNLLNLLNLL",
  ];
  const POM = [".LL.", "LBLL", "LLBL", ".LL."];
  const LEGS = [
    [[12, 23], [11, 24], [10, 25], [10, 26], [11, 27]],
    [[15, 23], [14, 24], [14, 25], [14, 26], [14, 27]],
    [[18, 23], [19, 24], [19, 25], [19, 26], [19, 27]],
    [[21, 23], [22, 24], [23, 25], [23, 26], [22, 27]],
  ];
  const SPRITE = { cols: 34, rows: 31, pivot: 17 };

  /** 返回当前姿势的格子表 Map("x,y" → 色号)；tilt 按列错位，旋转时仍是整格像素 */
  function crabCells({ frame, air, tilt, blink }) {
    const cells = new Map();
    const put = (x, y, ink) => cells.set(`${x},${y + Math.round((x - SPRITE.pivot) * -tilt)}`, ink);
    const stamp = (art, ox, oy) =>
      art.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && put(ox + x, oy + y, INK[ch])));
    const bob = air ? 1 : [0, 0, 1, 1][frame % 4];
    const flap = air ? -4 : [0, -1, -1, 0][frame % 4];

    // 后钳（远侧）→ 腿 → 板 → 身体 → 帽子 → 前钳
    for (const [x, y] of [[10, 20], [9, 20], [8, 20], [8, 21], [7, 20], [7, 21]]) put(x, y + bob + (flap >> 1), INK.S);
    stamp(CLAW_BACK, 2, 15 + bob + (flap >> 1));
    for (const leg of LEGS) for (const [x, y] of leg) { put(x, y, INK.S); put(x + 1, y, INK.S); }
    for (const x of [10, 14, 19, 22]) for (let i = 0; i < 3; i++) put(x + i, 28, INK.N);
    for (let x = 6; x <= 28; x++) put(x, 29, INK.Y);
    for (let x = 8; x <= 26; x++) put(x, 30, INK.O);
    for (const [x, y] of [[4, 28], [5, 28], [29, 28], [30, 28], [31, 27]]) put(x, y, INK.Y);
    stamp(blink ? BODY_BLINK : BODY, 10, 13 + bob);
    const wind = [0, 1, 0, -1][(frame >> 1) % 4];
    for (const [x, y] of [[13, 6], [14, 6], [13, 7], [14, 7], [15, 6]]) put(x, y + bob, INK.B);
    stamp(POM, 11, 3 + bob + (air ? -1 : Math.min(0, wind)));
    stamp(HAT, 11, 7 + bob);
    for (const [x, y] of [[23, 20], [24, 20], [24, 19], [25, 19], [25, 18], [26, 18], [26, 17]]) put(x, y + bob, INK.S);
    stamp(CLAW, 25, 11 + bob + (air ? -2 : -flap >> 1));
    return cells;
  }

  // ── 卡片场景 ───────────────────────────────────────────────

  const SPEED = { far: 9, near: 22, trees: 58, ground: 135 }; // CSS px/s，越近越快
  const POSE_FPS = 10;
  const RUN = { period: 7.5, rampAt: 3.6, rampLen: 44, rampH: 12, airTime: 0.95, airH: 26 };

  /** ground：雪面离画布顶部；cell：背景点距；px：小蟹一格的边长。单位都是 CSS px */
  function mountScene(canvas, { ground: groundY, cell: cellCss, px: pxCss }) {
    const scale = pxCss / 3; // 动作幅度跟着小蟹大小走
    let view, layers, unit, quiet;
    let sparks = [];
    let hopAt = -Infinity;
    let lastPose = -1;
    let wasAir = false;
    let clock = 0;
    const rand = rng(77);
    const flakes = Array.from({ length: 34 }, () => ({ x: rand(), y: rand(), v: 0.5 + rand(), a: 0.18 + rand() * 0.5 }));
    const tracks = Array.from({ length: 26 }, () => ({ x: rand() * 900, row: 1 + Math.floor(rand() * 3), len: 1 + Math.floor(rand() * 4) }));

    function build() {
      view = fitCanvas(canvas);
      const cell = Math.max(2, Math.round(cellCss * view.dpr));
      unit = { cell, r: cell * 0.29, px: Math.max(1, Math.round(pxCss * view.dpr)) };
      // 文字区不下雪，否则雪点像字上的污渍
      quiet = [...canvas.parentElement.querySelectorAll(".hc-title, .hc-perks")].map((el) => {
        const b = el.getBoundingClientRect();
        return [b.left - view.box.left - 8, b.top - view.box.top - 8, b.right - view.box.left + 8, b.bottom - view.box.top + 8].map((v) => v * view.dpr);
      });
      const farPeaks = [[14, 17, 0.8, 0.62], [38, 22, 0.95, 0.8], [61, 15, 0.7, 0.75], [88, 20, 0.75, 0.9], [112, 16, 0.8, 0.6], [140, 23, 0.9, 0.75], [168, 17, 0.7, 0.8]];
      const nearPeaks = [[20, 13, 0.62, 0.5], [55, 10, 0.5, 0.6], [92, 15, 0.7, 0.55], [130, 9, 0.45, 0.5], [160, 13, 0.6, 0.7]];
      const trees = [[6, 13], [13, 9], [20, 15], [47, 10], [53, 14], [82, 8], [88, 12], [95, 16], [102, 10], [134, 13], [141, 9]];
      layers = {
        far: bakeLayer(186, 26, cell, unit.r, mountainCell(186, farPeaks, 0.6, 5)),
        near: bakeLayer(184, 18, cell, unit.r, mountainCell(184, nearPeaks, 0.5, 9)),
        trees: bakeLayer(160, 18, cell, unit.r, forestCell(160, trees)),
      };
    }

    /** 小蟹此刻的离地高度、倾角，以及雪坡位置（CSS px，相对小蟹中心） */
    function ride(t) {
      const p = mod(t, RUN.period) - RUN.rampAt;
      const climb = RUN.rampLen / SPEED.ground;
      let lift = 0, tilt = 0, air = false;
      if (p >= 0 && p < climb) {
        lift = (p / climb) * RUN.rampH;
        tilt = 0.2;
      } else if (p >= climb && p < climb + RUN.airTime) {
        const k = (p - climb) / RUN.airTime;
        lift = RUN.rampH * (1 - k) + 4 * RUN.airH * k * (1 - k);
        tilt = 0.24 * (1 - 1.7 * k);
        air = true;
      }
      const h = (t - hopAt) / 0.6;
      if (h >= 0 && h < 1) {
        lift += 4 * 18 * h * (1 - h);
        tilt += 0.16 * (1 - 2 * h);
        air = true;
      }
      return { lift: lift * scale, tilt, air, rampX: -p * SPEED.ground };
    }

    function spray(n, power, x, y) {
      for (let i = 0; i < n; i++) {
        sparks.push({ x, y, vx: -(50 + rand() * 90) * power, vy: -(25 + rand() * 75) * power, life: 0.35 + rand() * 0.4 });
      }
    }

    function draw(t, dt) {
      const { ctx, dpr, w, h } = view;
      const { cell, r, px } = unit;
      const ground = Math.round(groundY * dpr);
      const cx = Math.round(w / 2);
      const state = ride(t);
      ctx.clearRect(0, 0, w, h);

      for (const f of flakes) {
        const x = mod(f.x * w - t * f.v * 26 * dpr, w);
        const y = mod(f.y * ground + t * f.v * 13 * dpr, ground);
        if (quiet.some(([l, tp, rt, b]) => x > l && x < rt && y > tp && y < b)) continue;
        dot(ctx, x, y, r * (0.65 + f.v * 0.25), f.a * Math.min(1, (ground - y) / (30 * dpr)));
      }
      drawLayer(ctx, layers.far, t * SPEED.far * dpr, ground, w);
      drawLayer(ctx, layers.near, t * SPEED.near * dpr, ground, w);
      drawLayer(ctx, layers.trees, t * SPEED.trees * dpr, ground, w);

      // 雪面虚线固定不动：等距点高速平移会产生倒转错觉，速度感交给下面的雪痕
      for (let x = cell / 2; x < w; x += cell) dot(ctx, x, ground + cell / 2, r * 1.15, 0.95);
      const span = Math.max(900 * dpr, w + 60 * dpr);
      for (const k of tracks) {
        const x = mod(k.x * dpr - t * SPEED.ground * dpr, span) - 30 * dpr;
        for (let i = 0; i < k.len; i++) dot(ctx, x + i * cell, ground + (k.row + 0.5) * cell, r * 0.9, 0.42 - k.row * 0.09);
      }

      // 雪坡
      const rampCols = Math.round((RUN.rampLen * dpr) / cell);
      for (let i = 0; i < rampCols; i++) {
        const x = cx + state.rampX * dpr + i * cell;
        if (x < -cell || x > w + cell) continue;
        const top = Math.round(((i + 1) / rampCols) * ((RUN.rampH * scale) / cellCss));
        for (let j = 1; j <= top; j++) dot(ctx, x, ground + cell / 2 - j * cell, r * 1.15, j === top ? 0.95 : 0.5);
      }

      // 雪沫
      const poseNo = Math.floor(t * POSE_FPS);
      if (poseNo !== lastPose && dt > 0 && !state.air) spray(2, 0.8, -36, 0);
      if (wasAir && !state.air) spray(16, 1.35, -8, 0);
      wasAir = state.air;
      lastPose = poseNo;
      sparks = sparks.filter((s) => (s.life -= dt) > 0);
      ctx.fillStyle = `rgb(${SNOW})`;
      for (const s of sparks) {
        s.vy += 260 * dt;
        s.x += s.vx * dt;
        s.y = Math.min(0, s.y + s.vy * dt);
        ctx.globalAlpha = Math.min(1, s.life * 3.5);
        const snap = (v) => Math.round((v * dpr) / px) * px;
        ctx.fillRect(cx + snap(s.x * scale), ground - px + snap(s.y * scale), px, px);
      }
      ctx.globalAlpha = 1;

      // 小蟹：先挖一圈底色描边，再上色，免得和背后的点混在一起
      const cells = crabCells({ frame: poseNo, air: state.air, tilt: state.tilt, blink: mod(t, 3.7) < 0.12 });
      const left = cx - SPRITE.pivot * px;
      const top = ground - SPRITE.rows * px - Math.round((state.lift * dpr) / px) * px;
      const at = (key) => key.split(",").map(Number);
      ctx.globalCompositeOperation = "destination-out";
      for (const key of cells.keys()) {
        const [x, y] = at(key);
        // 描边不越过雪面，否则会把虚线啃掉
        const y0 = top + (y - 1) * px;
        ctx.fillRect(left + (x - 1) * px, y0, px * 3, Math.min(px * 3, ground - y0));
      }
      ctx.globalCompositeOperation = "source-over";
      for (const [key, ink] of cells) {
        const [x, y] = at(key);
        ctx.fillStyle = ink;
        ctx.fillRect(left + x * px, top + y * px, px, px);
      }
    }

    build();
    canvas.addEventListener("pointerdown", () => {
      if (!REDUCED && !ride(clock).air) hopAt = clock;
    });
    return {
      resize() { build(); draw(clock, 0); },
      tick(dt) { clock += dt; draw(clock, dt); },
    };
  }

  // ── 挂件 ─────────────────────────────────────────────────
  // # 实体（自动只描边、内部稀疏暗点），* 强制亮点

  const ORNAMENTS = {
    skis: [
      ".##....##.", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "****..****",
      "####..####", "****..****", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####",
    ],
    mitten: [
      "..********.", "..********.", "..********.", "..########.", ".##########", ".##########", "###########", "###########",
      "###########", "##.########", "...########", "...########", "...########", "....######.", ".....####..",
    ],
    board: [
      "..###..", ".#####.", "#######", "#######", "#######", "##***##", "#######", "#######", "#######", "#######",
      "#######", "##***##", "#######", "#######", ".#####.", "..###..",
    ],
    beanie: [
      "......***......", ".....*****.....", "......***......", "....#######....", "..###########..", ".#############.", ".#############.",
      "###############", "###############", "***************", "*.*.*.*.*.*.*.*", "***************",
    ],
    skate: [
      "#######.........", "#######.........", "########........", "#######*........", "########*.......", "#########*......", "##############..",
      "###############.", "################", "################", "...*.......*....", "...*.......*....", "****************",
    ],
    crab: [
      ".###.......###.", "#####.....#####", "##..#.....#..##", "#####.....#####", ".###.......###.", "..#.#######.#..", "..###########..",
      ".####*###*####.", ".####*###*####.", ".#############.", "..###########..", "#..#########..#", "..#..#...#..#..",
    ],
    scarf: [
      "..#########..", ".###########.", "#############", ".###########.", "...####.####.", "...####.####.", "...****.####.", "...####.****.",
      "...****.####.", "...####.****.", "...####.####.", "...*.*..####.", "........*.*..",
    ],
  };
  const ORDER = ["crab", "skate", "scarf", "mitten", "skis", "beanie", "board"];

  function mountGarland(canvas) {
    let view, cell, items;
    const ROPE = 27;

    function build() {
      view = fitCanvas(canvas);
      cell = Math.max(2, Math.round(4.5 * view.dpr));
      const step = 92 * view.dpr;
      const n = Math.ceil(view.w / step / 2);
      items = [];
      for (let i = -n; i <= n; i++) {
        const art = ORNAMENTS[ORDER[mod(i, ORDER.length)]];
        const cx = Math.round(view.w / 2 + i * step);
        items.push({ art, cx, i, string: 5 + mod(i * 2, 3) * 2 });
      }
    }

    function draw(t) {
      const { ctx, dpr, w, h } = view;
      const r = cell * 0.31;
      const y0 = Math.round(ROPE * dpr);
      ctx.clearRect(0, 0, w, h);
      for (let x = mod(w / 2, cell * 2); x < w; x += cell * 2) dot(ctx, x, y0, r * 1.25, 0.72);
      for (const it of items) {
        const sway = REDUCED ? 0 : Math.sin(t * 1.1 + it.i * 1.7) * 0.035;
        const plot = (col, row, a, k = 1) => dot(ctx, it.cx + (col + row * sway) * cell, y0 + row * cell, r * k, a);
        for (let s = 1; s < it.string; s++) plot(0, s, 0.4, 0.7);
        const solid = (x, y) => (it.art[y]?.[x] ?? ".") !== ".";
        it.art.forEach((line, y) => [...line].forEach((ch, x) => {
          if (ch === ".") return;
          const edge = ch === "*" || !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
          if (!edge && (x + y * 2) % 5) return;
          plot(x - (line.length - 1) / 2, it.string + y, edge ? 0.92 : 0.32, edge ? 1 : 0.7);
        }));
      }
    }

    build();
    let clock = 0;
    return { resize() { build(); draw(clock); }, tick(dt) { clock += dt; draw(clock); } };
  }

  // ── 像素字标 ───────────────────────────────────────────────

  const GLYPHS = {
    "¥": ["##..##", "##..##", ".####.", "..##..", "######", "..##..", "######", "..##..", "..##.."],
    "5": ["######", "##....", "##....", "#####.", "....##", "....##", "....##", "##..##", ".####."],
    "0": [".####.", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."],
    "8": [".####.", "##..##", "##..##", "##..##", ".####.", "##..##", "##..##", "##..##", ".####."],
    ".": ["..", "..", "..", "..", "..", "..", "..", "##", "##"],
  };

  function renderGlyph(el) {
    const chars = [...el.dataset.glyph].map((ch) => GLYPHS[ch]);
    const art = chars[0].map((_, y) => chars.map((rows) => rows[y]).join("."));
    const path = art.flatMap((row, y) => [...row].map((ch, x) => (ch === "#" ? `M${x} ${y}h1v1h-1z` : ""))).join("");
    el.innerHTML = `<svg viewBox="0 0 ${art[0].length} ${art.length}" shape-rendering="crispEdges" aria-hidden="true"><path d="${path}"/></svg>`;
  }

  // ── 启动 ─────────────────────────────────────────────────

  function run(canvas, view) {
    const sizes = new ResizeObserver(() => canvas.isConnected && view.resize());
    sizes.observe(canvas);
    view.resize();
    if (REDUCED) return;
    let last = performance.now();
    const loop = (now) => {
      if (!canvas.isConnected) return sizes.disconnect();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); // 切回标签页时不跳帧
      last = now;
      view.tick(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  window.HolidayScene = {
    scene: (canvas, options) => run(canvas, mountScene(canvas, options)),
    garland: (canvas) => run(canvas, mountGarland(canvas)),
    glyph: renderGlyph,
  };
})();
