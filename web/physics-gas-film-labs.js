/* 高中选择性必修第三册两个热学实验（2027-01-02）：用油膜法估测油酸分子的大小；探究气体等温变化的规律。
   教材依据：第一章第2节 7～9 页（油酸在酒精中稀释；用注射器数滴数，求 1 滴溶液中纯油酸的体积；撒爽身粉，滴 1 滴，
   等油膜稳定后在带方格的玻璃板上描轮廓，不足半个的舍去，多于半个的算一个；d = V/S）；
   第二章第2节 23～25 页（注射器和橡胶套封闭一段空气柱，缓慢推拉柱塞，读长度和压强；先画 p–V 图像，再画 p–1/V 图像；
   “做一做”换用压强传感器）。数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  const Graph = window.MasterLabGraph;
  if (!kit || !Explore || !Graph) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const range = count => Array.from({ length: count }, (_, index) => index);
  const round = (value, places) => Number(value.toFixed(places));
  const wide = html => html.replace('class="rl-row"', 'class="rl-row rl-row-wrap"');
  const SOURCE = "人教版 物理 选择性必修第三册";
  const EXAM = "如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|误差|原因|判断|求(?!出)|计算|已知";

  /* ================= 用油膜法估测油酸分子的大小 ================= */
  const MIX = [{ text: "1 mL 油酸配成 500 mL", total: 500, drops: 100 }, { text: "1 mL 油酸配成 1000 mL", total: 1000, drops: 60 }];
  const TIMES = ["第 1 次", "第 2 次", "第 3 次"];
  const SIDE = 2, COLS = 12, ROWS = 10; // 小方格边长 2 cm；玻璃板 24 cm × 20 cm
  const DRIP = 3.2, SPREAD = 2.4; // 数滴数、油膜展开在画面上用的时间，s
  const films = new Map();
  // 各方格被油膜盖住的比例：每格取 10 条水平线，算出线段在轮廓内的长度；有接近半格的就返回 null
  function sharesOf(middle, outline) {
    const share = Array(COLS * ROWS).fill(0), points = outline.map(([x, y]) => [(x + middle[0]) / SIDE, (y + middle[1]) / SIDE]);
    for (let line = 0; line < ROWS * 10; line++) {
      const y = (line + 0.5) / 10, cuts = [];
      points.forEach(([x1, y1], index) => { const [x2, y2] = points[(index + 1) % points.length]; if ((y1 <= y) !== (y2 <= y)) cuts.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1)); });
      cuts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let col = Math.floor(cuts[k]); col < cuts[k + 1]; col++) share[Math.floor(line / 10) * COLS + col] += (Math.min(col + 1, cuts[k + 1]) - Math.max(col, cuts[k])) / 10;
    }
    return share.some(value => value > 0.43 && value < 0.57) ? null : share;
  }
  // 一次实验的条件：1 mL 溶液的滴数、油膜的轮廓、各方格被油膜盖住的比例
  function filmOf(p1, p2) {
    const key = `${p1}:${p2}`;
    if (films.has(key)) return films.get(key);
    const random = Reading.series("oilFilm", p1 * 10 + p2), mix = MIX[p1 - 1], drops = mix.drops + Reading.between(random, -2, 2);
    const volume = 1 / mix.total / drops, area = volume / (8.4e-8 * (1 + (random() - 0.5) * 0.08)); // mL（cm³）、cm²
    for (;;) {
      const waves = [[2, 0.1], [3, 0.06], [5, 0.035]].map(([k, size]) => [k, size * (0.6 + random() * 0.6), random() * 6.283]);
      const shape = angle => 1 + waves.reduce((sum, [k, size, from]) => sum + size * Math.cos(k * angle + from), 0);
      const unit = range(720).reduce((sum, index) => sum + shape(index * Math.PI / 360) ** 2 / 2 * Math.PI / 360, 0);
      const size = Math.sqrt(area / unit), middle = [COLS * SIDE / 2 + (random() - 0.5), ROWS * SIDE / 2 + (random() - 0.5)];
      const outline = range(72).map(index => { const angle = index * Math.PI / 36; return [Math.cos(angle) * size * shape(angle), Math.sin(angle) * size * shape(angle)]; });
      // 碰到玻璃板的边，量不准：换一个形状
      if (outline.some(([x, y]) => Math.abs(x + middle[0] - COLS * SIDE / 2) > COLS * SIDE / 2 - 0.4 || Math.abs(y + middle[1] - ROWS * SIDE / 2) > ROWS * SIDE / 2 - 0.4)) continue;
      const share = sharesOf(middle, outline);
      // 接近半格的方格看不准，也换一个形状
      if (!share) continue;
      const film = { drops, volume, size, middle, share, outline, full: share.filter(value => value > 0.999).length, touched: share.filter(value => value > 0).length, count: share.filter(value => value > 0.5).length };
      films.set(key, Object.freeze(film));
      return film;
    }
  }
  const areaOf = film => film.count * SIDE * SIDE; // cm²
  const sizeOf = film => film.volume * 1e-6 / (areaOf(film) * 1e-4) * 1e10; // 10⁻¹⁰ m
  const PLATE = { x: 176, y: 44, cell: 29 }, CMS = PLATE.cell / SIDE;
  const spreadAt = time => 1 - Math.exp(-time * 2.2); // 油酸散开得先快后慢
  const filmLab = {
    id: "oilFilm", level: "senior", stageName: "选择性必修3", menuTitle: "用油膜法估测油酸分子的大小", menuMeta: "数滴数 · 描轮廓 · 数方格 · 算直径", block: "热学", badge: "估测实验",
    textbook: [{ book: SOURCE, chapter: "第一章 分子动理论", section: "2 实验：用油膜法估测油酸分子的大小", pages: [7, 8, 9] }],
    keywords: /油膜|油酸/,
    require: [/油膜|油酸/, /测|实验/, /分子/],
    forbid: new RegExp(`${EXAM}|阿伏加德罗|摩尔|布朗|薄膜|玻璃板上画|滴入浅盘|轮廓(?:内|中|约|共|如)|\\d+(?:\\.\\d+)?\\s*(?:cm|m²|m2|滴|个)`),
    supported: /分子|大小|直径|油膜/,
    params: [
      { label: "油酸酒精溶液", desc: "油酸在酒精中稀释", options: MIX.map(item => item.text) },
      { label: "做第几次", desc: "每次油膜的形状不同", options: TIMES }
    ],
    example: "溶液的配制，例如“用油膜法估测油酸分子的大小，1mL 油酸配成 1000mL 溶液，第 2 次”",
    tokens: ["volume"], used: p1 => [{ cls: "volume", value: 1 }, { cls: "volume", value: MIX[p1 - 1].total }],
    of(source) {
      const mix = source.match(/1\s*(?:mL|ml|毫升)\s*(?:的)?(?:纯)?油酸.{0,8}?(\d+)\s*(?:mL|ml|毫升)/), time = source.match(/第\s*([1-3一二三])\s*次/);
      return [mix ? MIX.findIndex(item => item.total === Number(mix[1])) + 1 : /\d\s*(?:mL|ml|毫升|L\b)/.test(source) ? 0 : 1, time ? "123".indexOf(time[1]) + 1 || "一二三".indexOf(time[1]) + 1 : 1];
    },
    ask: (p1, p2) => `用油膜法估测油酸分子的大小：1mL 油酸配成 ${MIX[p1 - 1].total}mL 油酸酒精溶液，第 ${p2} 次实验，测出每滴溶液中纯油酸的体积和油膜的面积，算出油酸分子的直径`,
    setup: (p1, p2) => ({ mix: MIX[p1 - 1], film: filmOf(p1, p2) }),
    noteAt: { drip: "note", dripped: "note", volume: "note", powder: "note-film", amount: "note-film", drop: "note-film", spread: "note-film", trace: "note-film", full: "note-count", count: "note-count", area: "note-size", size: "note-size" },
    initial: () => ({ dripping: false, drops: 0, volume: false, powder: "", amount: "one", spreading: false, film: "", full: false, count: false, area: false, size: false }),
    act(c, action, value) {
      const { s, setup: { mix, film } } = c;
      if ((s.dripping || s.spreading) && !["dripped", "spread"].includes(action)) return { keep: true };
      if (action === "drip" && !s.drops) { s.dripping = true; s.note = null; return { later: "dripped", delay: DRIP * 1000, motion: true }; }
      if (action === "dripped" && s.dripping) { s.dripping = false; s.drops = film.drops; s.note = { tone: "good", text: `注射器里的 1 mL 溶液一共滴了 ${film.drops} 滴。一滴太小，量不准，测很多滴再平均。` }; return; }
      if (action === "volume" && s.drops && !s.volume) {
        const truth = film.volume * 1e5, result = Explore.checkCalc(value, { truth, gap: 0.016, mistakes(read, near) {
          if (near(1 / film.drops * 1e5) || near(1 / film.drops * 1e3) || near(1 / film.drops)) return `这是 1 滴溶液的体积，其中大部分是酒精。还要乘以油酸所占的比例 1/${mix.total}。`;
          if (near(1e5 / mix.total)) return `这是 1 mL 溶液中的油酸，还要除以滴数 ${film.drops}。`;
          if ([0.001, 0.01, 0.1, 10, 100, 1000, 1e-5].some(scale => near(truth * scale))) return "数字对，10 的次数不对。后面已经写了 ×10⁻⁵ mL。";
          return `1 滴溶液的体积是 1/${film.drops} mL，其中油酸占 1/${mix.total}。`;
        } });
        s.volume = result.ok;
        s.note = result.ok ? { tone: "good", text: `V = 1/${film.drops} mL × 1/${mix.total} ≈ ${truth.toFixed(2)}×10⁻⁵ mL。` } : { tone: "bad", text: result.message };
        return;
      }
      if ((action === "powder" || action === "amount") && s.volume && !s.film) { s[action] = value; s.note = null; return; }
      if (action === "drop" && s.volume && !s.film) {
        if (!s.powder) { s.note = { tone: "bad", text: "先选怎样撒爽身粉。" }; return; }
        if (s.powder === "none") { s.note = { tone: "bad", text: "油膜是透明的，没有爽身粉，看不清它的边界。换一盘水，先撒粉。" }; return; }
        if (s.powder === "thick") { s.note = { tone: "bad", text: "粉太厚，油酸推不开，不能形成单分子油膜。换一盘水，只撒薄薄一层。" }; return; }
        if (s.amount === "many") { s.note = { tone: "bad", text: "滴得太多，油膜会铺满浅盘，碰到盘壁，面积量不准。只滴 1 滴。" }; return; }
        s.spreading = true; s.note = null;
        return { later: "spread", delay: SPREAD * 1000, motion: true };
      }
      if (action === "spread" && s.spreading) { s.spreading = false; s.film = "moving"; s.note = { text: "油酸在水面上散开，把爽身粉推向四周。油膜还在微微收缩、变形。" }; return; }
      if (action === "trace" && s.film === "moving") {
        if (value === "now") { s.note = { tone: "bad", text: "油膜的形状还没有稳定，现在描出的面积不准。" }; return; }
        s.film = "traced"; s.note = { tone: "good", text: "等形状稳定以后，把带方格的玻璃板放在浅盘上，描下了油膜的轮廓。" }; return;
      }
      if (action === "full" && s.film === "traced" && !s.full) { s.full = true; s.note = { text: `完整的方格有 ${film.full} 个，已经涂上颜色。再数边缘上多于半个的。` }; return; }
      if (action === "count" && s.film === "traced" && !s.count) {
        const result = Explore.checkCalc(value, { truth: film.count, gap: 2, mistakes(read) {
          if (Math.abs(read - film.full) <= 1) return "这只是完整的方格。边缘上多于半个的也要算一个。";
          if (Math.abs(read - film.touched) <= 1) return "碰到轮廓的都算进去了。不足半个的要舍去。";
          if (Math.abs(read - areaOf(film)) <= 4) return "这里只填方格的个数，面积下一步再算。";
          return read < film.count ? "数少了。多于半个的都算一个。" : "数多了。不足半个的舍去。";
        } });
        s.count = result.ok;
        s.note = result.ok ? { tone: "good", text: `多于半个的算一个，不足半个的舍去，一共约 ${film.count} 个方格。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "area" && s.count && !s.area) {
        const truth = areaOf(film), result = Explore.checkCalc(value, { truth, gap: 0.5, mistakes(read, near) {
          if (near(film.count) || near(film.count * SIDE)) return `小方格的边长是 ${SIDE} cm，一个方格的面积是 ${SIDE * SIDE} cm²。`;
          return `S = 方格数 × 一个方格的面积 = ${film.count} × ${SIDE} cm × ${SIDE} cm。`;
        } });
        s.area = result.ok;
        s.note = result.ok ? { tone: "good", text: `S = ${film.count} × ${SIDE * SIDE} cm² = ${truth} cm²。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "size" && s.area && !s.size) {
        const truth = sizeOf(film), result = Explore.checkCalc(value, { truth, gap: 0.16, mistakes(read, near) {
          if ([1e-4, 1e-3, 0.01, 0.1, 10, 100, 1000, 1e4].some(scale => near(truth * scale))) return "数字对，单位没有换算好：1 mL = 10⁻⁶ m³，1 cm² = 10⁻⁴ m²。";
          if (near(truth * mix.total) || near(truth * film.drops)) return "V 要用 1 滴溶液中纯油酸的体积。";
          if (near(1 / truth) || near(100 / truth) || near(10 / truth)) return "除反了：d = V/S。";
          return `d = V/S，V = ${(film.volume * 1e5).toFixed(2)}×10⁻¹¹ m³，S = ${areaOf(film)}×10⁻⁴ m²。`;
        } });
        s.size = result.ok;
        s.note = result.ok ? { tone: "good", text: `d = V/S ≈ ${truth.toFixed(1)}×10⁻¹⁰ m。` } : { tone: "bad", text: result.message };
      }
    },
    leave(s) { s.dripping = false; s.spreading = false; },
    frame({ s, setup: { film } }, elapsed) {
      if (s.dripping) {
        const pass = Math.min(1, elapsed / 1000 / DRIP), fall = pass * film.drops % 1;
        return { plunger: `transform: translate(0, ${n2(pass * 96)}px)`, bead: `transform: translate(0, ${n2(fall * fall * 62)}px)`, dripText: { text: `${Math.min(film.drops, Math.ceil(pass * film.drops))} 滴` } };
      }
      if (s.spreading) return { film: `transform: translate(${n2(PLATE.x + film.middle[0] * CMS)}px, ${n2(PLATE.y + film.middle[1] * CMS)}px) scale(${n2(Math.max(0.01, spreadAt(Math.min(elapsed / 1000, SPREAD))) * 1000) / 1000})` };
      return null;
    },
    waiting({ s }) {
      if (!s.volume) return "先测出 1 滴溶液中纯油酸的体积。";
      if (s.film !== "traced") return "再形成油膜，描下它的轮廓。";
      if (!s.count) return "数出轮廓内的方格数。";
      return s.size ? "" : "再算出油膜的面积和厚度。";
    },
    questionTitle: "5. 得出结论",
    questions: () => [
      { key: "layer", label: "能用油膜的厚度表示分子的直径，是因为", wrap: true, options: [["one", "油膜由单层油酸分子紧密排成"], ["thin", "油膜又薄又透明"]], answer: "one", hint: "建立的模型是：分子看成球，一个挨一个地排在水面上，只有一层。" },
      { key: "order", label: "油酸分子直径的数量级是", wrap: true, options: [["small", "10⁻¹⁰ m"], ["mid", "10⁻⁶ m"], ["tiny", "10⁻¹⁵ m"]], answer: "small", hint: "看刚才算出的 d。" },
      { key: "wine", label: "用酒精稀释油酸，是为了", wrap: true, options: [["spread", "使油酸充分展开，形成单分子油膜"], ["color", "使油膜的颜色更明显"]], answer: "spread", hint: "1 滴纯油酸有多少？能在浅盘里铺成一层分子吗？酒精后来到哪里去了？" },
      { key: "powder", label: "撒爽身粉，是为了", wrap: true, options: [["edge", "看清油膜的轮廓"], ["slow", "使油酸不溶于水"]], answer: "edge", hint: "有油膜的地方没有粉。" }
    ],
    stage(c) {
      const { s, setup: { film } } = c, { x, y, cell } = PLATE, width = COLS * cell, height = ROWS * cell, place = scale => `data-live-style style="transform: translate(${n2(x + film.middle[0] * CMS)}px, ${n2(y + film.middle[1] * CMS)}px) scale(${scale})"`;
      const path = `M${film.outline.map(([a, b]) => `${n2(a * CMS)} ${n2(b * CMS)}`).join("L")}Z`, traced = s.film === "traced";
      const speck = Reading.series("oilFilm-powder", 1), dust = range(260).map(() => `M${n2(x + 4 + speck() * (width - 8))} ${n2(y + 4 + speck() * (height - 8))}h1.6`).join("");
      return `<svg class="rl-meter" viewBox="0 0 560 372" role="img" aria-label="左边是装油酸酒精溶液的注射器和烧杯，右边是浅盘${s.film ? "，水面上有一块油膜" : ""}${traced ? "，上面放着带方格的玻璃板，小方格边长 2 厘米，已描出油膜的轮廓" : ""}">
        <text class="rl-caption" x="14" y="24">模拟数据</text>
        <rect class="rl-tube" x="58" y="66" width="40" height="120" rx="4"/><rect class="rl-water" x="61" y="84" width="34" height="100"/>${range(6).map(index => `<path class="rl-tick" d="M98 ${84 + index * 20}h-10"/>`).join("")}<path class="rl-tube" d="M70 186H86L80 208H76Z"/>
        ${part("plunger", '<rect class="rl-lens-back" x="61" y="-20" width="34" height="104"/><rect class="rl-body" x="61" y="76" width="34" height="9"/><path class="rl-metal rl-metal-thin" d="M78 76V-6M62 -6H94"/>', "g", `data-live-style style="transform: translate(0, ${s.drops ? 96 : 0}px)"`)}
        ${part("bead", s.dripping ? '<circle class="rl-water-drop" cx="78" cy="214" r="4"/>' : "", "g", 'data-live-style style="transform: translate(0, 0)"')}
        <path class="rl-water" d="M42 306H114V334H42Z"/><path class="rl-beaker" d="M38 270V336H118V270"/>
        ${part("dripText", s.drops ? `${s.drops} 滴` : "1 mL", "text", 'class="rl-unit-text" x="78" y="362" text-anchor="middle" data-no-formula')}
        <rect class="rl-tray" x="${x - 12}" y="${y - 12}" width="${width + 24}" height="${height + 24}" rx="10"/><rect class="rl-water" x="${x}" y="${y}" width="${width}" height="${height}"/>
        ${part("dust", s.powder && s.powder !== "none" ? `<path class="rl-powder${s.powder === "thick" ? " is-thick" : ""}" d="${dust}"/>` : "", "g")}
        ${part("film", part("filmShape", s.spreading || s.film ? `<path class="rl-film" d="${path}"/>` : "", "g"), "g", place(s.film ? 1 : 0.01))}
        ${part("plate", traced ? `${s.full ? film.share.map((value, index) => value > 0.999 ? `<rect class="rl-cell-full" x="${x + index % COLS * cell}" y="${y + Math.floor(index / COLS) * cell}" width="${cell}" height="${cell}"/>` : "").join("") : ""}<path class="rl-plate-grid" d="${range(COLS + 1).map(index => `M${x + index * cell} ${y}V${y + height}`).join("")}${range(ROWS + 1).map(index => `M${x} ${y + index * cell}H${x + width}`).join("")}"/><path class="rl-trace" d="${path}" transform="translate(${n2(x + film.middle[0] * CMS)} ${n2(y + film.middle[1] * CMS)})"/><text class="rl-caption" x="${x + width}" y="${y + height + 32}" text-anchor="end">小方格边长 ${SIDE} cm</text>` : `<text class="rl-caption" x="${x}" y="${y + height + 32}">浅盘里盛着水</text>`, "g")}
      </svg>`;
    },
    panel(c) {
      const { s, setup: { mix, film } } = c;
      return `${part("dripBox", `<h4>1. 测 1 滴溶液中纯油酸的体积</h4>${s.drops ? (s.volume ? "" : `<p class="rl-help">${mix.text}。1 mL 溶液共 ${film.drops} 滴。</p>${Explore.calcForm("volume", { label: "V", unit: "×10⁻⁵ mL" })}`) : `<p class="rl-help">${mix.text}溶液。用注射器吸取 1 mL，一滴一滴地滴入烧杯，数出滴数。</p><div class="rl-actions">${button("drip", s.dripping ? "正在滴…" : "滴入烧杯，数滴数", { primary: true, disabled: s.dripping })}</div>`}`)}
        ${Explore.noteBox(s)}
        ${part("filmBox", Explore.step("2. 形成油膜，描轮廓", s.volume, s.film === "traced" ? "" : s.film === "moving" ? `<div class="rl-actions rl-weights">${Reading.ui.choice("trace", "now", "马上描轮廓", false)}${Reading.ui.choice("trace", "wait", "等形状稳定再描", false)}</div>` : `${wide(row("powder", "撒爽身粉", [["none", "不撒"], ["thin", "薄薄一层"], ["thick", "厚厚一层"]], s.powder, s.spreading))}${row("amount", "滴溶液", [["one", "1 滴"], ["many", "10 滴"]], s.amount, s.spreading)}<div class="rl-actions rl-submit">${button("drop", s.spreading ? "正在散开…" : "滴到水面上", { primary: true, disabled: s.spreading })}</div>`, "算出体积以后再做。"))}
        ${Explore.noteBox(s, "note-film")}
        ${part("countBox", Explore.step("3. 数方格", s.film === "traced", s.count ? "" : `${s.full ? "" : `<div class="rl-actions">${button("full", "标出完整的方格")}</div>`}<p class="rl-help rl-tip">不足半个的舍去，多于半个的算一个。轮廓内共有多少个方格？</p>${Explore.calcForm("count", { label: "方格数", unit: "个" })}`, "描下轮廓以后再数。"))}
        ${Explore.noteBox(s, "note-count")}
        ${part("sizeBox", Explore.step("4. 算面积和分子的直径", s.count, s.size ? "" : s.area ? `<p class="rl-help">V = ${(film.volume * 1e5).toFixed(2)}×10⁻⁵ mL，S = ${areaOf(film)} cm²。油膜的厚度就是分子的直径，保留一位小数。</p>${Explore.calcForm("size", { label: "d", unit: "×10⁻¹⁰ m" })}` : `<p class="rl-help">方格数是 ${film.count}，小方格边长 ${SIDE} cm。</p>${Explore.calcForm("area", { label: "S", unit: "cm²" })}`, "数完方格以后再算。"))}
        ${Explore.noteBox(s, "note-size")}`;
    },
    solution: ({ setup: { film } }) => `油酸分子的直径 d = V/S ≈ ${sizeOf(film).toFixed(1)}×10⁻¹⁰ m，数量级是 10⁻¹⁰ m。这里把油酸分子看成球，认为油膜是单层分子紧密排成的，油膜的厚度就等于分子的直径。酒精溶于水并很快挥发，剩下的纯油酸充分展开；爽身粉用来看清油膜的轮廓。`,
    law: "d = V/S",
    facts: ({ setup: { film } }) => [["分子直径 d", `约 ${sizeOf(film).toFixed(1)}×10⁻¹⁰ m`], ["油膜面积 S", `${areaOf(film)} cm²`]],
    intro: "先测出 1 滴溶液中纯油酸的体积，再测出油膜的面积，估测分子的大小。",
    how: "测出宏观量，算出微观量", howDetail: "把油酸分子看成球，紧密排成一层",
    readout: "由油膜的厚度估测分子的大小",
    context: ({ s, setup: { mix, film } }) => `学生在做“用油膜法估测油酸分子的大小”，数据是模拟的。${mix.text}${s.drops ? `，1 mL 溶液 ${film.drops} 滴` : ""}；${s.count ? `轮廓内约 ${film.count} 个边长 2 cm 的方格` : s.film === "traced" ? "已描出轮廓，正在数方格" : "还没有描出轮廓"}。`,
    copy: model => ({
      steps: [
        ["测体积", "用注射器把 1 mL 油酸酒精溶液一滴一滴地滴入烧杯，记下滴数，算出 1 滴中纯油酸的体积", "不要把酒精的体积也算进去。"],
        ["形成油膜", "在水面均匀地撒薄薄一层爽身粉，滴 1 滴溶液，等形状稳定后描下轮廓", "酒精溶于水并挥发，油膜会先扩大再略微收缩。"],
        ["测面积", "数出轮廓内的方格数，乘以一个方格的面积", "方格越小，面积越准。"],
        ["算直径", model.s.solved ? model.conclusion : "油膜的体积除以面积，得到厚度", "注意单位和 10 的次数。"]
      ],
      mentor: "如果水面上的油酸<strong>没有充分展开</strong>，算出的直径会偏大还是偏小？",
      hint: "小提示：没有充分展开时，<strong>面积偏小</strong>。",
      challenge: model.p1 === 1 ? "试试看：换成<strong>更稀</strong>的溶液，油膜的面积怎样变化？直径呢？" : "试试看：换成<strong>更浓</strong>的溶液，算出的直径还差不多吗？"
    })
  };

  /* ================= 探究气体等温变化的规律 ================= */
  const AIR = 1.01, CROSS = 2, LONGS = [10, 12], TOOLS = ["压力表", "压强传感器"], FULL = 2.5; // 大气压 ×10⁵ Pa；横截面积 cm²；空气柱原长 cm；量程
  const ENOUGH = 6;
  const AIM = { 10: 8, 12: 10 }; // 推算时用的体积 cm³，超出装置能做的范围
  const pressureOf = (p1, long) => AIR * LONGS[p1 - 1] / long;
  const readAt = (p1, p2, long) => round(pressureOf(p1, long) * (1 + (Reading.series(`boyleLab-${p1}-${p2}`, Math.round(long * 2))() - 0.5) * 0.012), 2);
  // 现在看到的压强：推拉得快，来不及和外界热交换，压缩时偏高，拉伸时偏低
  const nowAt = (c, s = c.s) => { const base = s.sealed ? readAt(c.p1, c.p2, s.long) : AIR, start = LONGS[c.p1 - 1]; return s.sealed && s.hot ? round(base * (s.long < start ? 1.07 : 0.93), 2) : base; };
  const gasPlot = ({ s, p1 }) => {
    const inverse = s.axis === "inverse", points = s.rows.map(item => [inverse ? 1 / item.volume : item.volume, item.p]), y = { name: "p/10⁵ Pa", step: 0.5, max: FULL, places: 1 };
    if (!inverse) return { ok: false, svg: Graph.paper({ x: { name: "V/cm³", step: 10, max: 50, places: 0 }, y, points, curve: true, label: `p–V 图像，有 ${points.length} 个点，连成一条平滑的曲线` }) };
    const slope = Graph.slopeOf(s.turn, 0.12, FULL), fit = Graph.fit(points, slope);
    return { ok: fit.ok, fit, best: Graph.bestSlope(points), svg: Graph.paper({ x: { name: "(1/V)/cm⁻³", step: 0.02, max: 0.12, places: 2 }, y, points, slope, label: `压强随体积的倒数变化的图像，有 ${points.length} 个点，空气柱原长 ${LONGS[p1 - 1]} 厘米` }) };
  };
  const BARREL = { x: 92, low: 352, scale: 11.6 };
  const gasLab = {
    id: "boyleLab", level: "senior", stageName: "选择性必修3", menuTitle: "探究气体等温变化的规律", menuMeta: "推拉柱塞 · 读压强 · p–1/V 图像", block: "热学",
    textbook: [{ book: SOURCE, chapter: "第二章 气体、固体和液体", section: "2 气体的等温变化", pages: [23, 24, 25] }],
    keywords: /等温变化|玻意耳|气体.{0,12}压强.{0,10}体积|气体.{0,12}体积.{0,10}压强/,
    require: [/等温|玻意耳|温度不变|压强.{0,8}体积|体积.{0,8}压强/, /探究|实验|研究|验证/, /气体|空气|玻意耳/],
    forbid: new RegExp(`${EXAM}|等压变化|等容变化|查理|盖|水银|汽缸|气缸|打气|气球|足球|\\d+(?:\\.\\d+)?\\s*(?:Pa|帕|atm|L\\b|mL|cm³|cm3|℃|K\\b|mmHg|cmHg)`),
    supported: /等温|压强|体积|规律|关系|玻意耳/,
    params: [
      { label: "空气柱原来的长度", desc: "封闭时的长度，决定气体的质量", options: LONGS.map(long => `${long} cm`) },
      { label: "测压强用", desc: "课本的两种做法", options: TOOLS }
    ],
    example: "空气柱的长度和测压强的仪器，例如“探究气体等温变化的规律，空气柱原来长 12cm，用压强传感器测压强”",
    tokens: ["length"], used: p1 => [{ cls: "length", value: LONGS[p1 - 1] / 100 }],
    of(source) {
      const long = source.match(/(\d+(?:\.\d+)?)\s*(?:cm|厘米)/);
      return [long ? LONGS.indexOf(Number(long[1])) + 1 : 1, /传感器/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `探究气体等温变化的规律：用注射器封闭一段空气柱，原来长 ${LONGS[p1 - 1]}cm，缓慢推拉柱塞，用${TOOLS[p2 - 1]}测出不同体积时的压强，画出图像，找出压强与体积的关系`,
    setup: p1 => ({ start: LONGS[p1 - 1] }),
    noteAt: { grease: "note", seal: "note", pace: "note-push", long: "note-push", wait: "note-push", record: "note-push", volume: "note-push", axis: "note-graph", turn: "note-graph", predict: "note-graph" },
    initial: ({ setup }) => ({ greased: false, sealed: false, pace: "", long: setup.start, hot: false, rows: [], volume: false, axis: "", turn: Graph.TURN.start, predict: false }),
    act(c, action, value) {
      const { s, p1, p2, setup } = c, volume = long => round(long * CROSS, 1);
      if (action === "grease" && !s.greased) { s.greased = true; s.note = { tone: "good", text: "柱塞上涂了一层润滑油，既密封，又减小摩擦。" }; return; }
      if (action === "seal" && !s.sealed) {
        if (!s.greased) { s.note = { tone: "bad", text: "柱塞和筒壁之间会漏气，气体的质量就不能保持不变。先在柱塞上涂润滑油。" }; return; }
        s.sealed = true; s.note = { tone: "good", text: `${p2 === 1 ? "套上橡胶套" : "接好压强传感器"}，一段 ${setup.start} cm 长的空气柱被封闭了，它就是研究对象。这时压强等于大气压。` }; return;
      }
      if (!s.sealed) return;
      if (action === "pace") { s.pace = value; s.note = null; return; }
      if (action === "long" && !s.axis) {
        if (!s.pace) { s.note = { tone: "bad", text: "先选怎样推拉柱塞。" }; return { full: false }; }
        if (s.long !== value) { s.long = value; s.hot = s.pace === "fast"; s.note = s.hot ? { tone: "bad", text: value < setup.start ? "压得太快，空气柱来不及向外散热，温度升高了，压强偏大。" : "拉得太快，空气柱来不及吸热，温度降低了，压强偏小。" } : null; }
        return;
      }
      if (action === "wait" && s.hot) { s.hot = false; s.note = { text: "等了一会儿，空气柱的温度又和室温相同，读数稳定了。以后慢慢地推拉。" }; return; }
      if (action === "record" && !s.axis) {
        if (!s.pace) { s.note = { tone: "bad", text: "先选怎样推拉柱塞。" }; return; }
        if (s.hot) { s.note = { tone: "bad", text: "空气柱的温度变了，不是等温变化，这个读数不能用。" }; return; }
        if (s.rows.length && !s.volume) { s.note = { text: "先算出第一组的体积。" }; return; }
        if (s.rows.some(item => Math.abs(item.long - s.long) < 0.9)) { s.note = { text: "离已有的一组太近。再推拉 1 cm 以上。" }; return; }
        s.rows = [...s.rows, { long: s.long, volume: volume(s.long), p: readAt(p1, p2, s.long) }].sort((a, b) => a.long - b.long);
        s.volume = s.volume || p2 === 2;
        s.note = { tone: "good", text: `记下一组：${p2 === 1 ? `l = ${s.long.toFixed(1)} cm` : `V = ${volume(s.long).toFixed(1)} cm³`}，p = ${readAt(p1, p2, s.long).toFixed(2)}×10⁵ Pa。` };
        return;
      }
      if (action === "volume" && s.rows.length && !s.volume) {
        const one = s.rows[0], result = Explore.checkCalc(value, { truth: one.volume, gap: 0.05, mistakes(read, near) {
          if (near(one.long / CROSS)) return "是相乘，不是相除。";
          if (near(one.long)) return "这是长度。体积等于长度乘横截面积。";
          return `V = lS = ${one.long.toFixed(1)} cm × ${CROSS.toFixed(1)} cm²。`;
        } });
        s.volume = result.ok;
        s.note = result.ok ? { tone: "good", text: `V = ${one.long.toFixed(1)} cm × ${CROSS.toFixed(1)} cm² = ${one.volume.toFixed(1)} cm³。后面几组由程序照同样的方法算。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "axis" && bothSides(c) && !s.predict) {
        s.axis = value;
        s.note = value === "volume" ? { text: "p–V 图线像双曲线的一支。是不是反比，从曲线上不容易看准，换一种横轴再看。" } : { text: "压强和体积的倒数描出的点看起来在一条直线上。转动直线去拟合。" };
        return;
      }
      if (action === "turn" && s.axis === "inverse" && !s.predict) { s.turn = value; return; }
      if (action === "predict" && s.axis === "inverse" && !s.predict && gasPlot(c).ok) {
        const aim = AIM[setup.start], truth = gasPlot(c).best / aim, near0 = s.rows[0], result = Explore.checkCalc(value, { truth, gap: truth * 0.022, mistakes(read, near) {
          if (near(near0.p * aim / near0.volume)) return "体积减小，压强应该增大。p 跟 1/V 成正比。";
          if (near(gasPlot(c).best * aim) || near(gasPlot(c).best)) return "先由图线求出 pV 的值，再除以这时的体积。";
          return `图线过原点，pV 的值不变。用表中一组数据的 p·V 除以 ${aim} cm³。`;
        } });
        s.predict = result.ok;
        s.note = result.ok ? { tone: "good", text: `p ≈ ${truth.toFixed(2)}×10⁵ Pa。` } : { tone: "bad", text: result.message };
      }
    },
    waiting(c) {
      const { s } = c;
      if (!s.sealed) return "先封闭一段空气柱。";
      if (!s.rows.length || !s.volume) return "先记下一组数据，算出体积。";
      if (!bothSides(c)) return s.rows.length < ENOUGH ? `再记几组，至少 ${ENOUGH} 组（已有 ${s.rows.length} 组）。` : "压缩和拉伸两种情况都要有数据。";
      if (s.axis !== "inverse") return s.axis ? "横轴换成 1/V 再看。" : "先画出图像。";
      if (!gasPlot(c).ok) return "转动直线，使数据点均匀地分布在它的两侧。";
      return s.predict ? "" : "再用得到的规律推算一个压强。";
    },
    questionTitle: "4. 得出结论",
    questions: () => [
      { key: "law", label: "一定质量的气体，温度不变时，压强与体积", wrap: true, options: [["inverse", "成反比"], ["direct", "成正比"], ["minus", "之和不变"]], answer: "inverse", hint: "哪两个量的图线是过原点的直线？" },
      { key: "slow", label: "缓慢推拉柱塞，是为了", wrap: true, options: [["warm", "使气体的温度保持不变"], ["mass", "使气体的质量保持不变"]], answer: "warm", hint: "推得很快时，读数为什么会偏？" },
      { key: "oil", label: "在柱塞上涂润滑油，是为了", wrap: true, options: [["leak", "不漏气，使气体的质量不变"], ["cool", "使气体的温度不变"]], answer: "leak", hint: "研究对象是一定质量的气体。" }
    ],
    stage(c) {
      const { s, p2, setup } = c, { x, low, scale } = BARREL, top = n2(low - s.long * scale), now = nowAt(c), turn = value => -130 + 260 * value / FULL;
      const spot = (value, r) => { const a = turn(value) * Math.PI / 180; return `${n2(412 + r * Math.sin(a))} ${n2(168 - r * Math.cos(a))}`; };
      const ticks = range(25).map(index => `<path class="${index % 2 ? "rl-tick-fine" : "rl-tick"}" d="M${x - 2} ${n2(low - index * scale)}h${index % 2 ? -8 : -14}"/>${index % 4 ? "" : `<text class="rl-axis-text" x="${x - 20}" y="${n2(low - index * scale + 5)}" text-anchor="end">${p2 === 1 ? index : index * CROSS}</text>`}`).join("");
      const meter = p2 === 1 ? `<path class="rl-hose" d="M${x + 29} 12H412V58"/><circle class="rl-case" cx="412" cy="168" r="112"/><circle class="rl-face" cx="412" cy="168" r="98"/>${range(51).map(index => `<path class="${index % 10 ? "rl-minor" : "rl-major"}" d="M${spot(index / 20, 90)}L${spot(index / 20, index % 10 ? index % 2 ? 84 : 80 : 74)}"/>`).join("")}${range(6).map(index => { const [a, b] = spot(index / 2, 58).split(" "); return `<text class="rl-unit-text" x="${a}" y="${n2(Number(b) + 6)}" text-anchor="middle">${(index / 2).toFixed(1)}</text>`; }).join("")}<text class="rl-caption" x="412" y="236" text-anchor="middle">×10⁵ Pa</text>${part("needle", '<path class="rl-pointer" d="M412 184V84"/>', "g", `data-live-style style="transform: rotate(${n2(turn(now))}deg); transform-box: view-box; transform-origin: 412px 168px"`)}<circle class="rl-hub" cx="412" cy="168" r="8"/><text class="rl-caption" x="412" y="304" text-anchor="middle">压力表</text>`
        : `<rect class="rl-case" x="304" y="70" width="230" height="150" rx="12"/><rect class="rl-face" x="316" y="82" width="206" height="126" rx="6"/><text class="rl-caption" x="330" y="108">计算机显示</text>${part("needle", `<text class="rl-timer-text" x="330" y="152">p = ${now.toFixed(2)}</text><text class="rl-caption" x="330" y="184">×10⁵ Pa</text>`, "g")}<rect class="rl-body" x="330" y="${low - 24}" width="150" height="36" rx="6"/><text class="rl-caption" x="405" y="${low}" text-anchor="middle">压强传感器</text><path class="rl-strand" d="M405 ${low - 24}V220"/>`;
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="注射器里${s.sealed ? "封闭着" : "有"}一段空气柱，长 ${s.long.toFixed(1)} 厘米，${TOOLS[p2 - 1]}${s.sealed ? `显示 ${now.toFixed(2)} 乘 10 的 5 次方帕` : "显示大气压"}">
        <text class="rl-caption" x="546" y="24" text-anchor="end">模拟数据</text>
        <rect class="rl-tube" x="${x}" y="48" width="58" height="${low - 48}" rx="3"/>${part("air", `<rect class="${s.hot ? "rl-gas is-hot" : "rl-gas"}" x="${x + 3}" y="${top}" width="52" height="${n2(low - top)}"/>`, "g")}${ticks}<text class="rl-caption" x="${x - 6}" y="36" text-anchor="end">${p2 === 1 ? "cm" : "cm³"}</text>
        ${part("plunger", `<path class="rl-stand-rod" d="M${x + 29} -10V-260"/><rect class="rl-stopper" x="${x + 3}" y="-12" width="52" height="12" rx="2"/>`, "g", `data-live-style style="transform: translate(0, ${top}px)"`)}
        <path class="rl-tube" d="M${x + 16} ${low}H${x + 42}V${low + 14}H${x + 16}Z"/>${part("cap", !s.sealed ? "" : p2 === 1 ? `<rect class="rl-eraser" x="${x + 11}" y="${low + 8}" width="36" height="20" rx="5"/>` : `<path class="rl-hose" d="M${x + 29} ${low + 14}V${low + 30}H300V${low - 6}H330"/>`, "g")}
        ${part("names", `<text class="rl-caption" x="${x + 68}" y="${n2(Math.max(64, (top + low) / 2 + 6))}">空气柱</text>${s.sealed && p2 === 1 ? `<text class="rl-caption" x="${x + 56}" y="${low + 26}">橡胶套</text>` : ""}`, "g")}${meter}
      </svg>`;
    },
    panel(c) {
      const { s, p2, setup } = c, full = bothSides(c), graph = full && s.axis ? gasPlot(c) : null, inverse = s.axis === "inverse", aim = AIM[setup.start];
      return `${part("sealBox", `<h4>1. 封闭一段空气柱</h4>${s.sealed ? "" : `<p class="rl-help">柱塞停在空气柱长 ${setup.start} cm 处。</p><div class="rl-actions">${s.greased ? "" : button("grease", "涂润滑油", { primary: true })}${button("seal", p2 === 1 ? "套上橡胶套" : "接上传感器", { primary: s.greased })}</div>`}`)}
        ${Explore.noteBox(s)}
        ${part("paceBox", Explore.step("2. 推拉柱塞，记录数据", s.sealed, s.axis ? "" : wide(row("pace", "推拉柱塞", [["slow", "慢慢地"], ["fast", "很快地"]], s.pace)), "封闭空气柱以后再做。"))}
        ${part("longSlide", s.sealed && !s.axis ? slider("long", "柱塞位置", { min: setup.start / 2, max: setup.start * 2, step: 0.5, value: s.long }) : "")}
        ${part("recordBox", s.sealed && !s.axis ? `<div class="rl-actions">${s.hot ? button("wait", "等一会儿", { primary: true }) : ""}${button("record", "记录这一组", { primary: !full && !s.hot })}</div>` : "")}
        ${Explore.noteBox(s, "note-push")}
        ${part("volumeBox", s.rows.length && !s.volume ? `<p class="rl-help">空气柱的横截面积 S = ${CROSS.toFixed(1)} cm²，l = ${s.rows[0].long.toFixed(1)} cm。算出它的体积。</p>${Explore.calcForm("volume", { label: "V", unit: "cm³" })}` : "")}
        ${part("record", s.volume ? Explore.table([...(p2 === 1 ? ["l/cm"] : []), "V/cm³", "p/10⁵ Pa", ...(inverse ? ["(1/V)/cm⁻³"] : [])], s.rows.map(item => [...(p2 === 1 ? [item.long.toFixed(1)] : []), item.volume.toFixed(1), item.p.toFixed(2), ...(inverse ? [(1 / item.volume).toFixed(3)] : [])])) : "")}
        ${part("graph", Explore.step("3. 画图像，找规律", full, `${row("axis", "横轴取", [["volume", "体积 V"], ["inverse", "1/V"]], s.axis, s.predict)}${graph ? `${graph.svg}${graph.fit ? `<p class="rl-help">${graph.fit.text}</p>` : ""}` : ""}`, `记够 ${ENOUGH} 组、压缩和拉伸都有以后再画。`))}
        ${part("turnSlide", graph && inverse ? slider("turn", "转动直线", { min: Graph.TURN.min, max: Graph.TURN.max, value: s.turn, disabled: s.predict }) : "")}
        ${part("predictBox", graph?.ok && !s.predict ? `<p class="rl-help">用得到的规律推算：把这段空气柱压缩到 ${aim} cm³，压强是多少？保留两位小数。</p>${Explore.calcForm("predict", { label: "p", unit: "×10⁵ Pa" })}` : "")}
        ${Explore.noteBox(s, "note-graph")}`;
    },
    solution: c => `一定质量的气体，在温度不变时，压强与体积成反比：p–V 图线是双曲线的一支，p–1/V 图线是过原点的直线，pV 的值不变，这次约为 ${gasPlot(c).best.toFixed(1)}×10⁵ Pa·cm³。这个规律叫作玻意耳定律。缓慢推拉柱塞，气体的温度才不变；涂润滑油防止漏气，气体的质量才不变。`,
    law: "pV = C",
    facts: c => [["pV", `约 ${gasPlot(c).best.toFixed(1)}×10⁵ Pa·cm³`], ["数据", `${c.s.rows.length} 组`]],
    intro: "先封闭一段空气柱，再缓慢推拉柱塞，记录体积和压强。",
    how: "保持气体的质量和温度不变", howDetail: "V = lS，只让体积和压强变化",
    readout: "看哪一种图线是过原点的直线",
    context: ({ s, p1, p2 }) => `学生在做“探究气体等温变化的规律”，数据是模拟的。空气柱原长 ${LONGS[p1 - 1]}cm，用${TOOLS[p2 - 1]}测压强，已记录 ${s.rows.length} 组：${s.rows.map(item => `V=${item.volume}cm³、p=${item.p}×10⁵Pa`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["封闭空气柱", "柱塞上涂润滑油，把一段空气柱封闭在注射器里", "被封闭的空气就是研究对象。"],
        ["推拉柱塞", `缓慢地压和拉，记下空气柱的${model.p2 === 1 ? "长度" : "体积"}和压强`, "不要用手握住空气柱的部分，手会使它的温度升高。"],
        ["画图像", "先画 p–V 图像，再以 1/V 为横轴画图像", "曲线是不是双曲线不好判断，直线容易判断。"],
        ["得出结论", model.s.solved ? model.conclusion : "看哪一种图线过原点，说出压强与体积的关系", "这个规律在压强不太大、温度不太低时成立。"]
      ],
      mentor: "如果实验中<strong>漏了一点气</strong>，p–1/V 图线会怎样？",
      hint: "小提示：压缩时漏气，气体的<strong>质量变小</strong>，压强会偏小。",
      challenge: model.p1 === 1 ? "试试看：空气柱原来长 <strong>12 cm</strong>，图线的斜率变大还是变小？" : "试试看：换成 <strong>10 cm</strong>，图线的斜率变大还是变小？"
    })
  };
  function bothSides({ s, setup }) { return s.volume && s.rows.length >= ENOUGH && s.rows.some(item => item.long < setup.start - 0.9) && s.rows.some(item => item.long > setup.start + 0.9); }

  kit.register({ [filmLab.id]: Explore.define(filmLab), [gasLab.id]: Explore.define(gasLab) });
  window.MasterLabGasFilm = Object.freeze({ film: filmLab, gas: gasLab, filmOf, areaOf, sizeOf, gasPlot, readAt, pressureOf, spreadAt, AIM, LONGS, CROSS, ENOUGH });
})();
