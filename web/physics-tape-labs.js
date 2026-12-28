/* 用打点计时器做的两个高中实验（2026-12-22）：测量纸带的平均速度和瞬时速度；探究加速度与力、质量的关系。
   教材依据：人教版必修第一册第一章第2节 18 页（安装纸带、启动电源、拉动纸带、关闭电源，每隔 0.02 s 打一次点），
   第3节 22～24 页（每 5 个点或 3 个点取一个计数点，v = Δx/Δt，两点越近越接近瞬时速度，v–t 图像）；
   第四章第2节 88～92 页（控制变量，平衡阻力，槽码的质量比小车小很多，a–F 图像和 a–1/m 图像）。数据是模拟的，画面里写明。 */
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
  const TICK = 0.02; // 电源频率 50 Hz，每隔 0.02 s 打一个点
  const SOURCE = "人教版 物理 必修第一册";

  /* ================= 测量纸带的平均速度和瞬时速度 ================= */
  // 手拉纸带时 u（0～1）时刻的位移，单位 cm，乘以总时间；三条纸带快慢变化不同
  const MOTIONS = [
    { name: "甲", at: u => 20 * u + 22 * u * u, trend: "up" },
    { name: "乙", at: u => 62 * u - 21 * u * u, trend: "down" },
    // 最快处在 u = 2/3：不能落在 D–G 的正中间，否则 D–G 的平均速度会凑巧更接近 E 点
    { name: "丙", at: u => 26 * u + 34 * 6.75 * (u ** 3 / 3 - u ** 4 / 4), trend: "both" }
  ];
  /* 纸带上的点按打出的先后排好（cm，时间间隔都是 TICK）。
     printedAt：经过 ticks 个间隔时，最后打出的是第几个点；movedAt：这时纸带被拉过的距离（两点之间按匀速算） */
  const printedAt = (list, ticks) => Math.min(list.length - 1, Math.floor(ticks + 1e-6));
  function movedAt(list, ticks) {
    const index = printedAt(list, ticks), from = list[index];
    return from - list[0] + (index < list.length - 1 ? (list[index + 1] - from) * (ticks - index) : 0);
  }
  const TRENDS = [["up", "越来越大"], ["down", "越来越小"], ["both", "先变大后变小"]];
  const CROWD = [-0.62, -0.46, -0.24]; // 刚启动时挤在一起的几个点，不用
  const PLACES = [{ gap: 5, count: 5, from: 2 }, { gap: 3, count: 6, from: 3 }]; // from：D 是第几个计数点
  const SLOW = 5, HAND = 92; // 真实过程只有半秒左右，放慢 5 倍演示；拉完时手在图上移动 HAND
  const STRIP = { x: 44, y: 172, scale: 21.5 }, LENS = { y: 226, height: 164, scale: 130, middle: 280 };

  const speedLab = {
    id: "tapeVelocity", level: "senior", stageName: "高中必修1", menuTitle: "用打点计时器测量速度", menuMeta: "打纸带 · 取计数点 · 画 v–t 图像", title: "测量纸带的平均速度和瞬时速度", block: "力学", badge: "测量实验",
    textbook: [
      { book: SOURCE, chapter: "第一章 运动的描述", section: "2 时间 位移", pages: [18] },
      { book: SOURCE, chapter: "第一章 运动的描述", section: "3 位置变化快慢的描述——速度", pages: [22, 23, 24] }
    ],
    keywords: /打点计时器|电火花计时器|纸带|瞬时速度/,
    require: [/打点计时器|电火花计时器|纸带|直线运动(?:的)?物体的瞬时速度/, /平均速度|瞬时速度|(?:练习|学习)使用|计时器的使用|测量?速度|测出速度/],
    forbid: /如图|某|下列|说法|不过原点|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|原因|判断|加速度|小车|汽车|重物|重锤|自由落体|机械能|动能|动量|误差|求|计算|已知|\d+(?:\.\d+)?\s*(?:cm|mm|厘米|毫米|m\/s|V|伏)/,
    supported: /速度|使用|v\s*[-–—]\s*t/,
    params: [
      { label: "纸带", desc: "三次拉动，快慢变化不同", options: MOTIONS.map(item => `纸带${item.name}`) },
      { label: "计数点", desc: "隔几个点取一个，时间间隔不同", options: ["每 5 个点取一个", "每 3 个点取一个"] }
    ],
    example: "计数点的取法，例如“用打点计时器测量纸带的平均速度和瞬时速度，每 3 个点取一个计数点”",
    tokens: ["frequency"], used: () => [{ cls: "frequency", value: 50 }],
    of: source => [Math.max(1, MOTIONS.findIndex(item => source.includes(`纸带${item.name}`)) + 1), /每(?:隔)?\s*[3三]\s*个(?:点|计时点)/.test(source) ? 2 : 1],
    ask: (p1, p2) => `用打点计时器测量纸带的平均速度和瞬时速度：手拉${speedLab.params[0].options[p1 - 1]}，${speedLab.params[1].options[p2 - 1]}计数点，并画出 v–t 图像`,
    setup(p1, p2) {
      const { gap, count, from } = PLACES[p2 - 1], total = gap * count * TICK, move = MOTIONS[p1 - 1];
      const dots = range(gap * count + 2).map(index => round(move.at(index / (gap * count)) * total, 2)); // 读到 0.1 mm
      return { gap, count, from, dots, step: round(gap * TICK, 2), trend: move.trend, mark: from * gap };
    },
    noteAt: { mark: "note-take", speed: "note-calc" },
    initial: () => ({ under: "", power: false, pulled: false, out: false, at: 0, taken: 1, speed: false, spans: {}, span: "", curve: false }),
    act(c, action, value) {
      const { s, setup } = c, { gap, count, dots } = setup;
      if (s.out && !s.pulled && action !== "pulled") return { keep: true };
      if (action === "under" && !s.pulled) { s.under = value; s.note = null; return; }
      if (action === "power") {
        s.power = value === "on";
        s.note = s.pulled && !s.power ? { tone: "good", text: "取下纸带。开头几个点挤在一起，看不清，从后面能看清的一个点开始，标为 0。" } : null;
        return;
      }
      if (action === "pull" && !s.pulled && !s.out) {
        if (!s.under) { s.note = { tone: "bad", text: "先把纸带穿过限位孔，选好它和复写纸的上下位置。" }; return; }
        s.out = true; s.note = null;
        return { later: "pulled", delay: (CROWD.length + dots.length - 1) * TICK * SLOW * 1000 + 250, motion: true };
      }
      if (action === "pulled" && s.out) {
        if (s.power && s.under === "yes") { s.pulled = true; s.note = { tone: "good", text: "纸带上打出了一行小点。关闭电源，再取下纸带。" }; return; }
        s.out = false;
        s.note = { tone: "bad", text: s.power ? "振针打在复写纸上，可是纸带在复写纸上面，印不出点。把纸带放到复写纸下面，再拉一次。" : "没有接通电源，振针不振动，纸带上没有点。先接通电源，再拉动纸带。" };
        return;
      }
      if (action === "dot" || action === "step") {
        s.at = Math.min(dots.length - 1, Math.max(0, action === "dot" ? value : s.at + (value === "more" ? 1 : -1)));
        if (s.note?.tone === "bad") s.note = null;
        return;
      }
      if (action === "mark" && s.taken <= count) {
        const last = (s.taken - 1) * gap, passed = s.at - last, name = s.taken;
        if (passed === gap) {
          s.taken += 1;
          s.note = { tone: "good", text: `计数点 ${name} 到 0 的距离 x = ${dots[s.at].toFixed(2)} cm，已记入表中。` };
        } else s.note = { tone: "bad", text: passed <= 0 ? `要从计数点 ${name - 1} 往后数。` : `从计数点 ${name - 1} 到这里${passed > gap ? "有" : "只有"} ${passed} 个间隔，是 ${n2(passed * TICK)} s。${passed === gap - 1 ? "起点本身不算，" : ""}要数 ${gap} 个间隔，也就是 ${setup.step} s。` };
        return;
      }
      if (action === "speed" && !s.speed && s.taken > count) {
        const k = setup.from + 1, dx = dots[k * gap] - dots[setup.mark], truth = dx / 100 / setup.step;
        const result = Explore.checkCalc(value, { truth, gap: 0.011, mistakes(read, near) {
          if (near(dx / setup.step)) return "单位没有换算：Δx 要换成米，再除以时间。";
          if (near(dots[k * gap] / 100 / setup.step)) return `x 是到起始点的距离。要用计数点 ${k - 1} 和 ${k} 之间的位移 Δx。`;
          if (near(dx / 100 / TICK)) return `0.02 s 是相邻两个点的时间。相邻计数点之间有 ${gap} 个间隔。`;
          if (near(dx / 100)) return "这是位移，还要除以时间。";
          return `Δx 是计数点 ${k} 和 ${k - 1} 的 x 相减，Δt = ${gap} × 0.02 s。`;
        } });
        s.speed = result.ok;
        s.note = result.ok ? { tone: "good", text: `v = Δx/Δt = ${n2(dx / 100 * 10000) / 10000} m ÷ ${setup.step} s ≈ ${truth.toFixed(2)} m/s。其他各段照同样的方法算出，填在表里，并描在图上。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "span" && s.speed) {
        const size = value === "F" ? 3 : 5, dx = dots[setup.mark + size] - dots[setup.mark];
        s.span = value; s.spans = { ...s.spans, [value]: { dx, dt: n2(size * TICK), v: dx / 100 / (size * TICK) } }; s.note = null;
        return;
      }
      if (action === "curve" && s.speed) { s.curve = !s.curve; }
    },
    leave(s) { if (s.out && !s.pulled) s.out = false; },
    // 每隔 0.02 s 打出一个点，手走过的距离和纸带上的点是同一组数
    frame({ s, setup }, elapsed) {
      if (!s.out || s.pulled) return null;
      const list = [...CROWD, ...setup.dots], ticks = elapsed / 1000 / SLOW / TICK, last = printedAt(list, ticks);
      return {
        pull: `transform: translate(${n2(movedAt(list, ticks) / (list[list.length - 1] - list[0]) * HAND)}px, 0)`,
        printed: { width: n2(STRIP.x + list[last] * STRIP.scale + (last === list.length - 1 ? 20 : 4)) }
      };
    },
    waiting({ s, setup }) {
      if (!s.pulled) return "先打出一条纸带。";
      if (s.taken <= setup.count) return `先取计数点，还差 ${setup.count + 1 - s.taken} 个。`;
      if (!s.speed) return "先算出表里空着的那一段速度。";
      if (!s.spans.F || !s.spans.G) return "D–G 和 D–F 两段都要看一看。";
      return s.curve ? "" : "用平滑曲线把图上的点连起来。";
    },
    questionTitle: "5. 得出结论",
    questions: ({ setup }) => [
      { key: "near", label: "更接近 E 点瞬时速度的是", wrap: true, options: [["G", "D、G 间的平均速度"], ["F", "D、F 间的平均速度"]], answer: "F", hint: "两点离 E 点越近，这段时间里快慢的差异越小。" },
      { key: "tiny", label: "两点取得太近，会使", wrap: true, options: [["error", "测量误差增大"], ["exact", "结果一定更准"]], answer: "error", hint: "位移只有几毫米时，刻度尺读数的一点误差影响就很大。" },
      { key: "trend", label: "纸带的速度", wrap: true, options: TRENDS, answer: setup.trend, hint: "看 v–t 图像上的点是升高还是降低。" }
    ],
    stage(c) {
      const { s, p1, setup } = c, { gap, count, dots, mark } = setup;
      const at = value => n2(STRIP.x + value * STRIP.scale), end = at(dots[dots.length - 1]);
      const dot = (value, y, r) => `<circle class="rl-ink" cx="${n2(value)}" cy="${y}" r="${r}"/>`;
      const letters = s.speed ? [["D", mark], ["E", mark + 1], ["F", mark + 3], ["G", mark + 5]] : [];
      const printing = s.out && !s.pulled && s.power && s.under === "yes"; // 正在打点：点一个一个出现，拉完才标数
      const strip = !s.pulled && !printing ? "" : `<rect class="rl-tape" x="14" y="${STRIP.y - 13}" width="${n2(Math.min(546, end + 14) - 14)}" height="26"/>
        ${[...CROWD, ...dots].map(value => dot(at(value), STRIP.y, 2.6)).join("")}
        ${printing ? "" : range(s.taken).map(index => `<path class="rl-mark" d="M${at(dots[index * gap])} ${STRIP.y - 24}V${STRIP.y - 5}"/><text class="rl-unit-text" x="${at(dots[index * gap])}" y="${STRIP.y - 28}" text-anchor="middle">${index}</text>`).join("")}
        ${letters.map(([name, index]) => `<text class="rl-force-text" x="${at(dots[index])}" y="${STRIP.y + 32}" text-anchor="middle">${name}</text>`).join("")}
        ${s.span ? `<path class="rl-span" d="M${at(dots[mark])} ${STRIP.y - 13}H${at(dots[mark + (s.span === "F" ? 3 : 5)])}V${STRIP.y + 13}H${at(dots[mark])}Z"/>` : ""}`;
      const top = LENS.y + 14, rulerTop = LENS.y + 76, big = value => n2(value * LENS.scale), most = Math.ceil(dots[dots.length - 1]) + 2;
      const lens = !s.pulled ? "" : `<rect class="rl-tape" x="${big(-3)}" y="${top}" width="${big(most + 5)}" height="52"/>${[...CROWD, ...dots].map(value => dot(big(value), top + 34, 6)).join("")}
        ${range(s.taken).map(index => `<text class="rl-scale-text" x="${big(dots[index * gap])}" y="${top + 20}" text-anchor="middle">${index}</text>`).join("")}
        <rect class="rl-ruler" x="${big(-0.4)}" y="${rulerTop}" width="${big(most + 0.8)}" height="100"/>
        ${range(most * 10 + 1).map(index => `<path class="${index % 10 ? "rl-minor" : "rl-major"}" d="M${big(index / 10)} ${rulerTop}v${index % 10 === 0 ? 34 : index % 5 === 0 ? 26 : 18}"/>${index % 10 ? "" : `<text class="rl-scale-text" x="${big(index / 10)}" y="${rulerTop + 58}" text-anchor="middle">${index / 10}${index ? "" : " cm"}</text>`}`).join("")}`;
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="打点计时器和纸带${p1}。${s.pulled ? `纸带上有 ${dots.length} 个清楚的点，已取 ${s.taken - 1} 个计数点，放大镜对准第 ${s.at} 个点` : "纸带上还没有点"}">
          <clipPath id="tapeLens"><rect x="14" y="${LENS.y}" width="532" height="${LENS.height}" rx="12"/></clipPath>
          <clipPath id="tapePrinted"><rect data-part="printed" x="0" y="130" width="${printing ? 0 : 560}" height="90"/></clipPath>
          <path class="rl-table" d="M14 118H546"/>
          <rect class="rl-body" x="22" y="58" width="92" height="56" rx="8"/><text class="rl-unit-text" x="68" y="82" text-anchor="middle">电源</text>
          ${part("lamp", `<circle class="${s.power ? "rl-lamp-on" : "rl-lamp-off"}" cx="68" cy="98" r="7"/>`, "g")}<path class="rl-strand" d="M114 70C140 66 146 50 168 50M114 88C140 88 146 68 168 64"/>
          <rect class="rl-body" x="150" y="92" width="190" height="22" rx="4"/><rect class="rl-coil-box" x="164" y="42" width="58" height="50" rx="5"/><text class="rl-caption" x="193" y="73" text-anchor="middle">线圈</text>
          ${part("pull", part("tape", s.under ? `<path class="rl-tape-side" d="M36 ${s.under === "no" ? 79 : 89}H392"/><path class="rl-hook" d="M392 84h16"/><path class="rl-hand-shape" d="M408 70h34a14 14 0 0 1 0 28h-34a8 8 0 0 1 0-16h8a6 6 0 0 1-8-12Z"/>` : "", "g"), "g", `data-live-style style="transform: translate(${s.pulled ? HAND : 0}px, 0)${s.out ? "" : "; transition: transform .35s ease-out"}"`)}
          <path class="rl-carbon" d="M262 ${s.under === "no" ? 88 : 80}h44"/>
          <path class="rl-metal rl-metal-thin" d="M222 58H284"/><path class="rl-hook${s.power ? " rl-buzz" : ""}" d="M284 58V76"/>
          <path class="rl-post" d="M324 92V74M334 92V74"/>
          <text class="rl-caption" x="284" y="46" text-anchor="middle">振针</text><text class="rl-caption" x="240" y="108" text-anchor="middle">复写纸</text><path class="rl-guide" d="M264 100L278 84"/><text class="rl-caption" x="352" y="60">限位孔</text><path class="rl-guide" d="M350 62L333 74"/>
          <text class="rl-caption" x="546" y="24" text-anchor="end">${part("slow", s.out && !s.pulled ? `慢放 ${SLOW} 倍` : "模拟数据", "tspan")}</text>
          <g clip-path="url(#tapePrinted)">${part("strip", strip || `<text class="rl-caption" x="280" y="178" text-anchor="middle">打出的纸带显示在这里</text>`, "g")}</g>
          ${part("pointer", part("arrow", s.pulled ? `<path class="rl-pick" d="M0 ${STRIP.y + 6}l-8 14h16Z"/>` : "", "g"), "g", `class="rl-tip-move" data-live-style style="transform: translate(${at(dots[s.at])}px, 0)"`)}
          <g clip-path="url(#tapeLens)"><rect class="rl-lens-back" x="14" y="${LENS.y}" width="532" height="${LENS.height}"/>
            ${part("lens", part("zoom", lens, "g"), "g", `class="rl-tip-move" data-live-style style="transform: translate(${n2(LENS.middle - dots[s.at] * LENS.scale)}px, 0)"`)}</g>
          <rect class="rl-lens-frame" x="14" y="${LENS.y}" width="532" height="${LENS.height}" rx="12"/>
          ${part("line", s.pulled ? `<path class="rl-sight" d="M${LENS.middle} ${LENS.y + 56}V${LENS.y + 112}"/><text class="rl-caption" x="534" y="${LENS.y + LENS.height - 10}" text-anchor="end">放大</text>` : "", "g")}
        </svg>`;
    },
    panel(c) {
      const { s, setup } = c, { gap, count, dots, from } = setup, marks = range(count + 1), taken = s.taken > count, k = from + 1;
      const x = index => index < s.taken ? dots[index * gap].toFixed(2) : "", dx = index => dots[index * gap] - dots[(index - 1) * gap];
      const cells = make => marks.map(index => `<td>${make(index)}</td>`).join("");
      const table = `<div class="rl-table-wrap"><table class="rl-record rl-record-wide"><tr><th>计数点</th>${marks.map(index => `<th>${index}</th>`).join("")}</tr><tr><th data-no-formula>x/cm</th>${cells(x)}</tr><tr><th data-no-formula>Δx/cm</th>${cells(index => index && index < s.taken ? dx(index).toFixed(2) : "")}</tr><tr><th data-no-formula>v/(m/s)</th>${cells(index => index && s.speed ? (dx(index) / 100 / setup.step).toFixed(2) : index === k && taken ? "?" : "")}</tr></table></div>`;
      const points = s.speed ? marks.slice(1).map(index => [(index - 0.5) * setup.step, dx(index) / 100 / setup.step]) : [];
      return `${part("print", `<h4>1. 打一条纸带</h4>${row("under", "纸带放在", [["yes", "复写纸下面"], ["no", "复写纸上面"]], s.under, s.pulled)}${row("power", "电源", [["on", "接通"], ["off", "关闭"]], s.power ? "on" : "off", s.taken > 1)}<div class="rl-actions rl-submit">${button("pull", s.pulled ? "已打好纸带" : "拉动纸带", { primary: !s.pulled, disabled: s.pulled || s.out })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("take", Explore.step(`2. 每 ${gap} 个点取一个计数点`, s.pulled && !s.power, `<p class="rl-help">从 0 点往后数，时间间隔是 ${gap} × 0.02 s = ${setup.step} s。红色箭头指着的点，下面有放大图。</p>${slider("dot", "移动箭头", { min: 0, max: dots.length - 1, value: s.at, disabled: !s.pulled || s.power || taken })}<div class="rl-actions rl-step-row">${["less", "more"].map(value => `<button type="button" data-reading-action="step" data-value="${value}"${!s.pulled || s.power || taken ? " disabled" : ""}>${value === "less" ? "前一个点" : "后一个点"}</button>`).join("")}${button("mark", taken ? "已取完" : `标为计数点 ${s.taken}`, { primary: s.pulled && !s.power && !taken, disabled: !s.pulled || s.power || taken })}</div>`, s.pulled ? "关闭电源，取下纸带以后再取。" : "打好纸带以后再取。"))}
        ${Explore.noteBox(s, "note-take")}
        ${part("record", Explore.step("3. 算出各段的平均速度", s.taken > 1, table, "取好计数点以后再算。"))}
        ${part("calc", !taken || s.speed ? "" : `<p class="rl-help">算出计数点 ${k - 1} 到 ${k} 这一段的平均速度，保留两位小数。</p>${Explore.calcForm("speed", { label: "v", unit: "m/s" })}`)}
        ${Explore.noteBox(s, "note-calc")}
        ${part("graph", !s.speed ? '<h4>4. 看瞬时速度和 v–t 图像</h4><p class="rl-help">算出速度以后再看。</p>' : `<h4>4. 看瞬时速度和 v–t 图像</h4><p class="rl-help">E 是 D 后面的第一个点。取包含 E 点的一段，用这段的平均速度代表 E 点的瞬时速度。</p>${row("span", "取哪一段", [["G", "D–G"], ["F", "D–F"]], s.span, s.solved)}${Explore.table(["取的一段", "Δx/cm", "Δt/s", "v/(m/s)"], ["G", "F"].filter(name => s.spans[name]).map(name => [`D–${name}`, s.spans[name].dx.toFixed(2), s.spans[name].dt, s.spans[name].v.toFixed(3)]))}
          <p class="rl-help rl-tip">每段的平均速度描在这段时间的中间。</p>${Graph.paper({ x: { name: "t/s", max: setup.step * count > 0.4 ? 0.5 : 0.4, step: 0.1, places: 1 }, y: { name: "v/(m·s⁻¹)", max: 0.8, step: 0.2, places: 1 }, points, curve: s.curve, label: `速度—时间图像，有 ${points.length} 个点${s.curve ? "，已连成平滑曲线" : ""}` })}<div class="rl-actions">${button("curve", s.curve ? "去掉曲线" : "用平滑曲线连起来", { primary: !s.curve, disabled: s.solved })}</div>`)}`;
    },
    solution: ({ s, setup }) => `D、F 两点离 E 点更近，算出的 ${s.spans.F ? `${s.spans.F.v.toFixed(2)} m/s ` : "平均速度"}更接近 E 点的瞬时速度；但两点太近，位移的测量误差会增大，要选合适的间隔。从 v–t 图像看，这条纸带的速度${TRENDS.find(([key]) => key === setup.trend)[1]}。`,
    law: "v = Δx / Δt",
    facts: ({ s }) => s.spans.F ? [["E 点的瞬时速度", `约 ${s.spans.F.v.toFixed(2)} m/s`]] : [],
    intro: "先打出一条纸带，再取计数点，测出各点到起始点的距离。",
    how: "v = Δx / Δt", howDetail: "电源频率 50 Hz，每隔 0.02 s 打一个点",
    readout: "时间间隔越小，越接近瞬时速度",
    context: ({ s, setup }) => `学生在做“测量纸带的平均速度和瞬时速度”，每 ${setup.gap} 个点取一个计数点，数据是模拟的，已取 ${s.taken - 1} 个计数点。`,
    copy: model => ({
      steps: [
        ["打纸带", "纸带穿过限位孔，压在复写纸下面，先接通电源，再拉动纸带", "电磁打点计时器用约 8 V 的交变电源。"],
        ["取计数点", "从能看清的点开始标 0，每几个点取一个计数点", "数的是间隔，起始点本身不算。"],
        ["算速度", "测出各计数点到 0 点的距离 x，相减得到 Δx，再除以 Δt", "距离读到 0.1 mm，计算时换成米。"],
        ["得出结论", model.s.solved ? model.conclusion : "比较 D–G、D–F 两段的平均速度，画出 v–t 图像", "两点取得越近越好吗？想一想刻度尺的误差。"]
      ],
      mentor: "为什么测量<strong>各点到 0 点</strong>的距离，不一段一段地量？",
      hint: "小提示：每移动一次刻度尺，都会多一次<strong>对齐</strong>的误差。",
      challenge: "试试看：换成<strong>纸带丙</strong>，它的 v–t 图像是什么形状？"
    })
  };

  /* ================= 探究加速度与力、质量的关系 ================= */
  const G = 9.8, HOOK = 0.01, PLUS = 0.2, T = 0.1; // 每个槽码 10 g；小车上每次加 0.2 kg；计数点间隔 0.1 s
  const CARTS = [0.5, 0.8], NEED = 5;
  const pull = hooks => hooks * HOOK * G;
  // 一次运动：槽码和小车一起加速；纸带上取 5 个计数点，量出 4 段位移（cm）
  function runOnce(p1, p2, hooks, plus) {
    const mass = CARTS[p2 - 1] + plus * PLUS, shake = Reading.series(`accelerationLab-${p2}`, hooks * 10 + plus)();
    const real = pull(hooks) / (mass + hooks * HOOK) * (1 + (shake - 0.5) * 0.016);
    const at = time => ((0.15 + 0.2 * real) * time + real * time * time / 2) * 100; // 从计数点 0 起的位移，cm
    const parts = range(4).map(index => round(at((index + 1) * T) - at(index * T), 2)), dots = range(21).map(index => at(index * TICK));
    return { dots, hooks, plus, mass: round(mass, 1), force: round(pull(hooks), 2), parts, a: round((parts[2] + parts[3] - parts[0] - parts[1]) / 4 / 100 / T ** 2, 3) };
  }
  /* 小车的运动过程。木板上能走 REACH 米，画面上是 SPAN 个单位；放手前先用 BACK 毫秒把小车拿回起点。
     drawn：画在下面的那段纸带，从 since 秒开始每隔 0.02 s 打一个点（cm） */
  const REACH = 0.5, SPAN = 110, BACK = 350, PUSH = 0.3, SLOPE = 0.15; // 轻推后的初速度 0.3 m/s；木板每垫高一格，加速度改变 0.15 m/s²
  const TAPE = { x: 122, scale: 20.4, most: 20.3 };
  function tripOf({ s, setup }) {
    if (s.rolling === "run") {
      const { a, dots } = s.next;
      return { at: time => a * time * time / 2, total: Math.sqrt(2 * REACH / a), drawn: dots, since: 0.15 / a + 0.2 };
    }
    const a = (s.tilt - setup.level) * SLOPE, at = time => PUSH * time + a * time * time / 2;
    const total = a < 0 && PUSH * PUSH / 2 / -a < REACH ? PUSH / -a : Math.abs(a) < 1e-9 ? REACH / PUSH : (Math.sqrt(PUSH * PUSH + 2 * a * REACH) - PUSH) / a;
    return { at, total, drawn: range(Math.floor(total / TICK + 1e-6) + 1).map(index => at(index * TICK) * 100).filter(value => value <= TAPE.most), since: 0 };
  }
  const tripTime = c => (c.s.rest ? BACK : 0) + tripOf(c).total * 1000;
  const accelLab = {
    id: "accelerationLab", level: "senior", stageName: "高中必修1", menuTitle: "探究加速度与力、质量的关系", menuMeta: "平衡阻力 · 控制变量 · 画图像", block: "力学",
    textbook: [{ book: SOURCE, chapter: "第四章 运动和力的关系", section: "2 实验：探究加速度与力、质量的关系", pages: [88, 89, 90, 91, 92] }],
    keywords: /加速度(?:与|和|跟|同|a)|牛顿第二定律/,
    require: [/加速度(?:与|和|跟|同|a)|牛顿第二定律/, /探究|实验|研究|验证/, /力|质量|牛顿第二定律/, /关系|牛顿第二定律/],
    forbid: /如图|某|下列|说法|不过原点|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|原因|判断|求|计算|已知|斜面|位移之比|黑板擦|气垫|光电门|传感器|力传感|向心|角|重力加速度|自由落体|时间的关系|\d+(?:\.\d+)?\s*(?:N|牛|m\/s|s\b|秒|Hz|cm)/,
    supported: /关系|图像|牛顿第二定律/,
    params: [
      { label: "研究什么", desc: "用控制变量的方法，一次只改一个量", options: ["a 与 F 的关系", "a 与 m 的关系"] },
      { label: "小车的质量", desc: "换一辆小车再做", options: CARTS.map(mass => `${mass.toFixed(1)} kg`) }
    ],
    example: "研究哪一个关系，例如“探究加速度与质量的关系，小车质量为 0.8kg”",
    tokens: ["mass"], used: (p1, p2) => [{ cls: "mass", value: CARTS[p2 - 1] }],
    of(source) {
      const mass = source.match(/(\d+(?:\.\d+)?)\s*(kg|千克|g|克)/), kilos = mass ? Number(mass[1]) * (/^(?:kg|千克)$/.test(mass[2]) ? 1 : 0.001) : CARTS[0];
      return [/加速度(?:与|和|跟|同)\s*(?:小车|物体)?的?\s*质量|a\s*(?:与|和|跟)\s*m|a\s*[-–—]\s*(?:m|1\/m)/.test(source) ? 2 : 1, CARTS.findIndex(value => Math.abs(value - kilos) < 1e-9) + 1];
    },
    ask: (p1, p2) => p1 === 1 ? `探究加速度与力的关系：小车质量为 ${CARTS[p2 - 1]}kg，保持不变，改变槽码的个数，测出小车的加速度，作出 a–F 图像` : `探究加速度与质量的关系：小车质量为 ${CARTS[p2 - 1]}kg，在小车上逐次增加砝码，保持槽码的个数不变，测出小车的加速度，作出图像`,
    setup: (p1, p2) => ({ cart: CARTS[p2 - 1], level: p2 === 1 ? 4 : 6, most: Math.round(CARTS[p2 - 1] / 10 / HOOK) }),
    noteAt: { accel: "note-calc" },
    initial: ({ p1 }) => ({ tilt: 0, push: "", hooks: p1 === 1 ? 1 : 4, plus: 0, rolling: "", rest: 0, trial: null, next: null, last: null, first: false, rows: [], axis: p1 === 1 ? "F" : "", turn: Graph.TURN.start }),
    act(c, action, value) {
      const { s, p1, p2, setup } = c, balanced = s.push === "even";
      if (s.rolling && action !== "stop") return { keep: true };
      if (action === "tilt" && !s.rows.length && !s.last) { s.tilt = value; s.push = ""; s.note = null; s.trial = null; s.rest = 0; return; }
      if (action === "push" && !s.last) {
        s.push = ""; s.note = null; s.rolling = "push";
        s.trial = tripOf(c).drawn;
        return { later: "stop", delay: tripTime(c) + 200, motion: true };
      }
      if (action === "stop" && s.rolling === "push") {
        s.rest = tripOf(c).at(tripOf(c).total) / REACH * SPAN;
        s.rolling = "";
        s.push = s.tilt === setup.level ? "even" : s.tilt < setup.level ? "slow" : "fast";
        if (s.push === "even") s.rest = 0;
        s.note = { slow: { tone: "bad", text: "小车越走越慢，停了下来：点越来越密。木板还要再垫高一些。" }, fast: { tone: "bad", text: "小车越走越快：点越来越疏。木板垫得太高了，要放低一些。" }, even: { tone: "good", text: "纸带上的点均匀分布，小车做匀速运动，阻力已经平衡。小车放回原处，挂上槽码，开始测量。" } }[s.push];
        return;
      }
      if (action === "stop" && s.rolling === "run") {
        s.last = s.next; s.next = null; s.rolling = ""; s.rest = SPAN;
        if (!s.first) s.note = { text: "纸带上每 5 个点取一个计数点，量出了 4 段位移。用它们算出加速度。" };
        else { keep(s); s.note = { tone: "good", text: `第 ${s.rows.length} 组：a = ${s.last.a.toFixed(3)} m/s²，已记入表中。` }; }
        return;
      }
      if (action === "hooks" || action === "plus") {
        s[action] = Math.min(action === "hooks" ? 9 : 5, Math.max(action === "hooks" ? 1 : 0, s[action] + (value === "more" ? 1 : -1)));
        s.note = null; s.rest = 0;
        return;
      }
      if (action === "run") {
        if (!balanced) { s.note = { tone: "bad", text: "还没有平衡阻力。这时小车受到的合力不等于拉力，先完成第 1 步。" }; return; }
        if (s.hooks > setup.most) { s.note = { tone: "bad", text: `槽码共 ${s.hooks * 10} g，和小车相比不算小了，拉力会明显小于槽码的重力。减少槽码。` }; return; }
        const held = s.rows[0];
        if (held && p1 === 1 && s.plus !== held.plus) { s.note = { tone: "bad", text: "研究 a 与 F 的关系时，小车的质量要保持不变。把小车上的砝码改回来。" }; return; }
        if (held && p1 === 2 && s.hooks !== held.hooks) { s.note = { tone: "bad", text: `研究 a 与 m 的关系时，拉力要保持不变。槽码改回 ${held.hooks} 个。` }; return; }
        s.next = runOnce(p1, p2, s.hooks, s.plus);
        s.rolling = "run"; s.note = null;
        return { later: "stop", delay: tripTime(c) + 350, motion: true };
      }
      if (action === "accel" && s.last && !s.first) {
        const [x1, x2, x3, x4] = s.last.parts, near3 = [x2 - x1, x3 - x2, x4 - x3, (x4 - x1) / 3].map(dx => dx / 100 / T ** 2), truth = s.last.a, typed = Reading.readNumber(value?.text);
        const result = Explore.checkCalc(value, { truth: near3.find(item => typed !== null && Math.abs(item - typed) <= 0.0151) ?? truth, gap: Math.max(0.015, truth * 0.03), mistakes(read, near) {
          if (near(truth * 100)) return "单位没有换算：位移要换成米。";
          if (near(truth * T)) return "Δx 要除以 T²，你可能只除以了 T。";
          if (near(truth / 4) || near(truth * 4)) return "用逐差法时，(x₃ + x₄) − (x₁ + x₂) = 4aT²。";
          if (near(truth * 25)) return "T 是相邻计数点的时间，5 × 0.02 s = 0.1 s。";
          return "相邻两段位移的差 Δx = aT²，T = 0.1 s。先算 x₂ − x₁，再换成米。";
        } });
        if (!result.ok) { s.note = { tone: "bad", text: result.message }; return; }
        s.first = true; keep(s);
        s.note = { tone: "good", text: `a ≈ ${truth.toFixed(3)} m/s²，记为第 1 组。后面几组照同样的方法由程序算出。${p1 === 1 ? "改变槽码的个数，再做几次。" : "在小车上加砝码，再做几次。"}` };
        return;
      }
      if (action === "axis" && s.rows.length >= NEED) { s.axis = value; s.note = null; return; }
      if (action === "turn") s.turn = value;
    },
    leave(s) { s.rolling = ""; s.next = null; s.rest = 0; },
    // 小车、槽码的位置和纸带上的点都由同一个加速度算出：拉力越大，走完同样的路用时越短
    frame(c, elapsed) {
      const { s } = c;
      if (!s.rolling) return null;
      const { at, total, drawn, since } = tripOf(c), time = elapsed / 1000 - (s.rest ? BACK / 1000 : 0);
      const travel = n2(time < 0 ? s.rest * -time * 1000 / BACK : at(Math.min(time, total)) / REACH * SPAN);
      const last = Math.min(drawn.length - 1, Math.floor((time - since) / TICK + 1e-6));
      return {
        cart: `transform: translate(${-travel}px, 0)`,
        hang: `transform: translate(0, ${travel}px)`,
        reveal: { width: last < 0 ? 0 : n2(TAPE.x + drawn[last] * TAPE.scale + (last === drawn.length - 1 ? 40 : 4)) }
      };
    },
    waiting(c) {
      const { s, p1 } = c;
      if (s.push !== "even") return "先平衡阻力。";
      if (s.rows.length < NEED) return `至少测 ${NEED} 组（已有 ${s.rows.length} 组）。`;
      if (p1 === 2 && s.axis !== "1/m") return s.axis ? "a–m 图线是曲线，很难看出是不是反比。横轴换成 1/m 再看。" : "先选横轴，画出图像。";
      return plot(c).fit.ok ? "" : "转动直线，使数据点均匀地分布在它的两侧。";
    },
    questionTitle: "4. 得出结论",
    questions: ({ p1 }) => p1 === 1 ? [
      { key: "law", label: "质量一定时，a 与 F", wrap: true, options: [["direct", "成正比"], ["inverse", "成反比"], ["none", "没有关系"]], answer: "direct", hint: "数据点落在一条过原点的直线附近。" },
      { key: "tilt", label: "平衡阻力是为了使", wrap: true, options: [["net", "小车受的合力等于拉力"], ["fast", "小车跑得更快"]], answer: "net", hint: "没有平衡时，合力是拉力减去阻力。" },
      { key: "small", label: "槽码的质量要比小车", wrap: true, options: [["less", "小很多"], ["more", "大很多"]], answer: "less", hint: "这样，拉力才近似等于槽码的重力。" }
    ] : [
      { key: "law", label: "拉力一定时，a 与 m", wrap: true, options: [["direct", "成正比"], ["inverse", "成反比"], ["none", "没有关系"]], answer: "inverse", hint: "a–1/m 图线过原点，说明 a 与 1/m 成正比，那么 a 与 m 呢？" },
      { key: "axis", label: "横轴取 1/m 是因为", wrap: true, options: [["line", "直线比曲线容易判断"], ["unit", "质量不能作横轴"]], answer: "line", hint: "比较刚才的两幅图：哪一幅能一眼看出规律？" },
      { key: "again", label: "给小车加砝码以后", wrap: true, options: [["no", "不用重新平衡阻力"], ["yes", "要重新平衡阻力"]], answer: "no", hint: "质量变大，重力沿木板的分力和阻力都按同样的倍数变大。" }
    ],
    stage(c) {
      const { s, setup } = c, load = s.push === "even", busy = Boolean(s.rolling);
      // 停着的时候才带过渡：加砝码、换槽码时把小车拿回起点
      const slide = (x, y) => `transform: translate(${n2(x)}px, ${n2(y)}px)${busy ? "" : "; transition: transform .4s ease-in-out"}`;
      const drawn = busy ? tripOf(c).drawn : s.last?.dots || s.trial, parts = busy ? null : s.last?.parts, marks = parts ? parts.reduce((list, item) => [...list, list[list.length - 1] + item], [0]) : [], at = value => n2(TAPE.x + value * TAPE.scale), tilt = `rotate(${n2(-s.tilt * 0.45)}deg)`;
      return `<svg class="rl-meter" viewBox="0 62 560 334" role="img" aria-label="一端垫高的长木板，小车后面连着穿过打点计时器的纸带，前面用细绳跨过滑轮挂着 ${load ? `${s.hooks} 个槽码` : "槽码（还没有挂上）"}。${parts ? `纸带上四段位移是 ${parts.join("、")} 厘米` : ""}">
          <path class="rl-table" d="M96 214H546"/><path class="rl-table-leg" d="M130 216V262M520 216V262"/><text class="rl-caption" x="14" y="84">模拟数据</text>
          ${part("wedge", `<path class="rl-weight" d="M470 212V${n2(200 - s.tilt * 3)}H500V212Z"/>`, "g")}
          ${part("board", `<rect class="rl-table-top" x="104" y="186" width="420" height="14" rx="3"/><circle class="rl-pulley" cx="92" cy="180" r="13"/><path class="rl-stand-rod rl-metal-thin" d="M92 180L108 192"/><rect class="rl-stopper" x="138" y="171" width="8" height="15" rx="1.5"/>`, "g", `class="rl-board" data-live-style style="transform: ${tilt}"`)}
          <clipPath id="cartClip"><rect x="92" y="60" width="468" height="160"/></clipPath><clipPath id="hangClip"><rect x="40" y="180" width="70" height="220"/></clipPath>
          <g clip-path="url(#cartClip)">${part("cartTilt", part("cart", `<path class="rl-tape-side" d="M344 162H640"/>${part("string", load ? '<path class="rl-string" d="M0 167H262"/>' : "", "g")}<rect class="rl-cart" x="262" y="148" width="82" height="28" rx="4"/><circle class="rl-wheel" cx="280" cy="179" r="7"/><circle class="rl-wheel" cx="326" cy="179" r="7"/>
            ${part("extra", `${range(s.plus).map(index => `<rect class="rl-weight" x="${268 + index * 15}" y="130" width="12" height="18" rx="2"/>`).join("")}<text class="rl-cart-text" x="303" y="168" text-anchor="middle">${(setup.cart + s.plus * PLUS).toFixed(1)} kg</text>`, "g")}`, "g", `data-live-style style="${slide(-s.rest, 0)}"`), "g", `class="rl-board" data-live-style style="transform: ${tilt}"`)}</g>
          <g clip-path="url(#hangClip)">${part("hang", part("hooks", load ? `<path class="rl-string" d="M79 60V206"/>${range(s.hooks).map(index => `<rect class="rl-weight" x="64" y="${206 + index * 7}" width="30" height="6" rx="1.5"/>`).join("")}` : "", "g"), "g", `data-live-style style="${slide(0, s.rest)}"`)}</g>
          ${part("timer", '<rect class="rl-body" x="462" y="146" width="48" height="40" rx="5"/><text class="rl-caption" x="486" y="136" text-anchor="middle">打点计时器</text>', "g", `class="rl-board" data-live-style style="transform: ${tilt}"`)}
          <text class="rl-caption" x="20" y="200">${part("load", load ? "槽码" : "", "tspan")}</text>
          <clipPath id="tapeReveal"><rect data-part="reveal" x="0" y="270" width="${busy ? 0 : 560}" height="126"/></clipPath>
          <g clip-path="url(#tapeReveal)">${part("tape", drawn ? `<rect class="rl-tape" x="104" y="300" width="${n2(at(drawn[drawn.length - 1]) - 90)}" height="30"/>${drawn.map(value => `<circle class="rl-ink" cx="${at(value)}" cy="315" r="2.4"/>`).join("")}${!parts ? "" : marks.map((value, index) => `<path class="rl-mark" d="M${at(value)} 290V310"/><text class="rl-unit-text" x="${at(value)}" y="286" text-anchor="middle">${index}</text>`).join("") + parts.map((item, index) => `<text class="rl-unit-text" x="${n2((at(marks[index]) + at(marks[index + 1])) / 2)}" y="352" text-anchor="middle">${item.toFixed(2)}</text>`).join("") + '<text class="rl-caption" x="546" y="384" text-anchor="end">单位：cm，相邻计数点 0.1 s</text>'}` : '<text class="rl-caption" x="320" y="320" text-anchor="middle">打出的纸带显示在这里</text>', "g")}</g>
        </svg>`;
    },
    panel(c) {
      const { s, p1, setup } = c, balanced = s.push === "even", busy = Boolean(s.rolling), enough = s.rows.length >= NEED;
      const plots = enough && s.axis ? plot(c) : null;
      const heads = p1 === 1 ? ["次数", "拉力<br>F/N", "加速度<br>a/(m·s⁻²)"] : ["次数", "质量<br>m/kg", ...(s.axis === "1/m" ? ["1/m<br>/kg⁻¹"] : []), "加速度<br>a/(m·s⁻²)"];
      return `${part("balance", `<h4>1. 平衡阻力</h4><p class="rl-help">先不挂槽码，把木板的一端垫高，轻推小车，看它能不能拖着纸带匀速运动。</p>`)}
        ${part("tilt", slider("tilt", "垫高木板", { min: 0, max: 10, value: s.tilt, disabled: Boolean(s.last) || busy }))}
        ${part("push", `<div class="rl-actions">${button("push", balanced ? "阻力已平衡" : "轻推小车", { primary: !balanced, disabled: Boolean(s.last) || busy })}</div>`)}
        ${part("change", Explore.step(`2. ${p1 === 1 ? "质量不变，改变拉力" : "拉力不变，改变质量"}`, balanced, `${Explore.counter("hooks", "槽码", `${s.hooks} 个（${s.hooks * 10} g）`, { less: s.hooks > 1 && !s.solved && !busy, more: s.hooks < 9 && !s.solved && !busy })}${Explore.counter("plus", "车上砝码", `${s.plus ? `${s.plus} 个（${(s.plus * PLUS).toFixed(1)} kg）` : "没有"}`, { less: s.plus > 0 && !s.solved && !busy, more: s.plus < 5 && !s.solved && !busy })}
          <div class="rl-actions rl-submit">${button("run", "接通电源，放开小车", { primary: balanced && !enough && (s.first || !s.last), disabled: busy || s.solved || Boolean(s.last && !s.first) })}</div>`, "平衡阻力以后再测。"))}
        ${Explore.noteBox(s)}
        ${part("calc", s.last && !s.first ? `<p class="rl-help">相邻相等时间内的位移差 Δx = aT²，T = 0.1 s。用纸带上的数据算出加速度，保留两位小数。</p>${Explore.calcForm("accel", { label: "a", unit: "m/s²" })}` : "")}
        ${Explore.noteBox(s, "note-calc")}
        ${part("record", Explore.table(heads, s.rows.map((item, index) => [index + 1, ...(p1 === 1 ? [item.force.toFixed(2)] : [item.mass.toFixed(1), ...(s.axis === "1/m" ? [(1 / item.mass).toFixed(2)] : [])]), item.a.toFixed(3)]), balanced ? "测得的数据会列在这里。" : ""))}
        ${part("graph", !enough ? `<h4>3. 画出图像</h4><p class="rl-help">测够 ${NEED} 组以后再画。</p>` : `<h4>3. 画出图像</h4>${p1 === 1 ? "" : row("axis", "横轴取", [["m", "m"], ["1/m", "1/m"]], s.axis, s.solved)}${plots ? `${plots.svg}<p class="rl-help">${plots.text}</p>` : ""}`)}
        ${part("turn", plots?.fit ? slider("turn", "转动直线", { min: Graph.TURN.min, max: Graph.TURN.max, value: s.turn, disabled: s.solved }) : "")}`;
    },
    solution({ s, p1, p2, setup }) {
      const other = Reading.peek("accelerationLab", 3 - p1, p2)?.solved ? "两个实验合起来看：a 与 F 成正比，与 m 成反比。" : "";
      return p1 === 1
        ? `小车质量一定时，a–F 图线是过原点的直线，加速度与拉力成正比。平衡阻力后，小车受的合力才等于拉力；槽码的质量比小车小很多，拉力才近似等于槽码的重力。${other}`
        : `小车受的拉力一定时，a–1/m 图线是过原点的直线，a 与 1/m 成正比，也就是加速度与质量成反比。平衡阻力后，加砝码不用重新平衡。${other}`;
    },
    law: "控制变量",
    facts: ({ s, p1 }) => [["测量组数", `${s.rows.length} 组`], ["保持不变的量", p1 === 1 ? `m = ${s.rows[0].mass.toFixed(1)} kg` : `F = ${s.rows[0].force.toFixed(2)} N`]],
    intro: "先平衡阻力，再一次只改变一个量，测出小车的加速度。",
    how: "控制变量", howDetail: "拉力近似等于槽码的重力，加速度由纸带算出",
    readout: "一次只改变一个量",
    context: ({ s, p1 }) => `学生在做“探究加速度与力、质量的关系”，这次研究${accelLab.params[0].options[p1 - 1]}，数据是模拟的，已测 ${s.rows.length} 组：${s.rows.map(item => `F=${item.force}N、m=${item.mass}kg、a=${item.a}m/s²`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["平衡阻力", "不挂槽码，垫高木板，使小车能拖动纸带匀速运动", "纸带上的点均匀分布，就说明平衡好了。"],
        ["控制变量", model.p1 === 1 ? "保持小车质量不变，改变槽码的个数" : "保持槽码个数不变，在小车上增加砝码", "槽码的质量要比小车小很多。"],
        ["测加速度", "先接通电源，再放开小车，由纸带上的点算出加速度", "相邻相等时间内的位移差 Δx = aT²。"],
        ["得出结论", model.s.solved ? model.conclusion : "画出图像，看图线是不是过原点的直线", "曲线不好判断时，换一个量作横轴。"]
      ],
      mentor: "如果<strong>没有平衡阻力</strong>，a–F 图线会怎样？",
      hint: "小提示：拉力比阻力小的时候，小车<strong>动不起来</strong>，加速度是多少？",
      challenge: model.p1 === 1 ? "试试看：再研究<strong>加速度与质量</strong>的关系，横轴该取什么？" : "试试看：换<strong>质量大</strong>的小车，再做一次。"
    })
  };
  // 记下一组；同样的条件只留一组，按拉力或质量从小到大排
  function keep(s) {
    const same = item => item.hooks === s.last.hooks && item.plus === s.last.plus;
    s.rows = [...s.rows.filter(item => !same(item)), s.last];
  }
  function plot({ s, p1 }) {
    const inverse = s.axis === "1/m", points = s.rows.map(item => [p1 === 1 ? item.force : inverse ? 1 / item.mass : item.mass, item.a]).sort((a, b) => a[0] - b[0]);
    const size = p1 === 1 ? 0.1 : 0.5, x = { name: p1 === 1 ? "F/N" : inverse ? "1/m /kg⁻¹" : "m/kg", step: size, max: Graph.roomFor(points.map(([value]) => value), size, size * 3), places: 1 };
    const y = { name: "a/(m·s⁻²)", step: 0.2, max: Graph.roomFor(points.map(([, value]) => value), 0.2, 0.4), places: 1 };
    const curved = p1 === 2 && !inverse, slope = curved ? null : Graph.slopeOf(s.turn, x.max, y.max), fit = curved ? null : Graph.fit(points, slope);
    return { points, slope, fit, svg: Graph.paper({ x, y, points, slope, curve: curved, label: `${y.name} 随 ${x.name} 变化的图像，有 ${points.length} 个点` }), text: curved ? "点落在一条曲线上，m 越大 a 越小。很难直接看出是不是双曲线。" : fit.text };
  }

  kit.register({ [speedLab.id]: Explore.define(speedLab), [accelLab.id]: Explore.define(accelLab) });
  window.MasterLabTape = Object.freeze({ speed: speedLab, accel: accelLab, runOnce, plot, tripOf });
})();
