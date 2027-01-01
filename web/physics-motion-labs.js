/* 高中三个用纸带研究运动的实验（2027-01-01）：小车速度随时间变化的规律；自由落体运动的规律；验证机械能守恒定律。
   教材依据：人教版必修第一册第二章第1节 36、37 页（小车停在靠近打点计时器的位置，先启动计时器再放开小车；增减槽码或在小车上放重物再做两次；
   舍掉开头过密的点，每隔 0.1 s 取计数点，作 v–t 图像），第4节 48 页（固定打点计时器，捏住纸带上端，启动后松手；改变重物的质量再做）；
   必修第二册第八章第5节 95～97 页（参考案例 1：自由下落的重物，B 点的瞬时速度等于 A、C 间的平均速度，比较动能和重力势能的变化）。
   数据是模拟的，画面里写明。打纸带、数点的练习在 physics-tape-labs.js 的 tapeVelocity，这里直接给出各计数点的距离。 */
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
  const TICK = 0.02, G = 9.8; // 电源频率 50 Hz；g 按教材 49 页取 9.8 m/s²
  const DRAG = 0.015; // 重物下落时，纸带和空气的阻力合计约 0.015 N
  // 考题、计算题和别的装置不归这几个实验
  const EXAM = "如图|某|下列|说法|不过原点|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|原因|判断|求|计算|已知|光电门|气垫|传感器|手机|频闪|滴水";
  // 计数点处的瞬时速度（m/s）：前后两个计数点之间的平均速度。x：各计数点到 0 点的距离（cm），step：计数点的时间间隔
  const speedAt = (x, k, step) => (x[k + 1] - x[k - 1]) / 100 / (2 * step);
  const SPEED_MISTAKES = (x, k, step) => (read, near) => {
    const truth = speedAt(x, k, step);
    if (near(truth * 100)) return "单位没有换算：距离要从厘米换成米。";
    if (near(truth * 2)) return `从计数点 ${k - 1} 到 ${k + 1} 经过了两个时间间隔，是 ${n2(2 * step)} s。`;
    if (near(x[k] / 100 / (k * step))) return `这是从 0 到 ${k} 的平均速度。要用计数点 ${k} 前后相邻的两个点。`;
    if (near((x[k] - x[k - 1]) / 100 / step) || near((x[k + 1] - x[k]) / 100 / step)) return `只用了一侧的一段。计数点 ${k} 要在这段时间的正中间，取 ${k - 1} 和 ${k + 1} 两点。`;
    if (near((x[k + 1] - x[k - 1]) / 100)) return "这是位移，还要除以时间。";
    return `用计数点 ${k + 1} 和 ${k - 1} 的距离相减，换成米，再除以 ${n2(2 * step)} s。`;
  };
  /* 一条画在下方的纸带。dots：全部的点（cm），marks：计数点是第几个点，names：计数点的标号；scale：1 cm 画多长 */
  function strip({ dots, marks, names, scale, y, left = 22, labels = true }) {
    const at = value => n2(left + value * scale);
    return `<rect class="rl-tape" x="8" y="${y - 13}" width="${n2(Math.min(548, at(dots[dots.length - 1]) + 12) - 8)}" height="26"/>
      ${dots.map(value => `<circle class="rl-ink" cx="${at(value)}" cy="${y}" r="2.2"/>`).join("")}
      ${labels ? marks.map((mark, index) => `<path class="rl-mark" d="M${at(dots[mark])} ${y - 21}V${y - 5}"/><text class="rl-tape-number" x="${at(dots[mark])}" y="${y - 25}" text-anchor="middle">${names[index]}</text>`).join("") : ""}`;
  }
  // 打点过程中已经打出的长度（像素）；ticks：放手后经过几个 0.02 s
  const printed = (dots, ticks, scale, left = 22) => {
    const last = Math.min(dots.length - 1, Math.floor(ticks + 1e-6));
    return last < 0 ? 0 : n2(left + dots[last] * scale + (last === dots.length - 1 ? 30 : 4));
  };
  // 表格：第一格是行名，后面一格一个计数点
  const wide = rows => `<div class="rl-table-wrap"><table class="rl-record rl-record-wide">${rows.map(([name, ...cells], index) => `<tr><th data-no-formula>${name}</th>${cells.map(cell => index ? `<td>${cell}</td>` : `<th>${cell}</th>`).join("")}</tr>`).join("")}</table></div>`;
  const powerRow = (s, off) => row("power", "计时器", [["on", "启动"], ["off", "关闭"]], s.power ? "on" : "off", off);

  /* v–t 图像：第一次实验由学生调直线两端，其余各次由程序画好。runs：[{ points, name }] */
  function speedGraph({ runs, left, right, x, y, showOthers, label }) {
    const points = runs[0].points, line = Graph.lineOf(left, right, x.max, y.max), fit = Graph.fitEnds(points, line, x.max, y.max);
    const others = showOthers ? runs.slice(1).map(run => ({ ...run, line: Graph.bestLine(run.points) })) : [];
    return { points, line, fit, best: Graph.bestLine(points), svg: Graph.paper({ x, y, points, line, others, label }) };
  }
  const endSliders = (s, off) => `${slider("left", "直线左端", { ...Graph.ENDS, value: s.left, disabled: off })}${slider("right", "直线右端", { ...Graph.ENDS, value: s.right, disabled: off })}`;
  // 由图线的斜率求加速度时常见的错误；v、t 是最后一个点的坐标
  const slopeMistakes = (best, [t, v]) => (read, near) => {
    if (near(v / t) || near((v + best.slope * 0.02) / t)) return "图线不过原点，不能直接用一个点的 v 除以 t。要在直线上取两个点，用 Δv 除以 Δt。";
    if (near(1 / best.slope)) return "除反了：加速度是 Δv 除以 Δt。";
    if (near(best.start)) return "这是图线和纵轴的交点，表示 t = 0 时的速度，不是加速度。";
    return "在直线上取两个离得远的点，读出它们的 v 和 t，用速度的差除以时间的差。";
  };

  /* ================= 探究小车速度随时间变化的规律 ================= */
  const CART = 0.5, HOOK = 0.01, LOAD = 0.1, ROUGH = 0.02; // 小车 0.5 kg，每个槽码 10 g，小车上每块重物 100 g；木板水平，阻力约为车重的 0.02 倍
  const FIRST = [4, 6, 8], STEP = 0.1, COUNT = 7, TARGET = 3, RUNS = 3; // 计数点 0～7，能算出 1～6 的速度
  const cartRate = (hooks, plus) => (hooks * HOOK - ROUGH * (CART + plus * LOAD)) * G / (CART + plus * LOAD + hooks * HOOK);
  function cartRun(hooks, plus) {
    const a = cartRate(hooks, plus), shake = Reading.series("cartMotion", hooks * 10 + plus), from = Math.ceil(0.18 / a / TICK); // 从速度约 0.18 m/s 的点开始计时
    const dots = range(from + COUNT * 5 + 3).map(index => a * (index * TICK) ** 2 / 2 * 100);
    const marks = range(COUNT + 1).map(index => from + index * 5);
    const x = marks.map((mark, index) => round(dots[mark] - dots[from] + (index ? (shake() - 0.5) * 0.16 : 0), 2));
    return { hooks, plus, a, dots, marks, x, v: range(COUNT - 1).map(index => speedAt(x, index + 1, STEP)) };
  }
  const CART_REACH = 0.6, CART_SPAN = 150, NEAR_PULLEY = 200; // 木板上能走 0.6 m，画成 150；停得离滑轮近时，起点往右移 200，只能走 50
  const cartWay = s => s.place === "far" ? CART_SPAN - 100 : CART_SPAN;
  const cartTime = (s, a) => Math.sqrt(2 * cartWay(s) / CART_SPAN * CART_REACH / a);
  const STRIP_SCALE = 9.2;
  const cartPoints = run => run.v.map((v, index) => [(index + 1) * STEP, v]);
  const cartGraph = ({ s, p2 }) => speedGraph({
    runs: s.runs.map(run => ({ points: cartPoints(run), name: p2 === 1 ? `${run.hooks * 10} g` : run.plus ? `加 ${run.plus * 100} g` : "不加" })),
    left: s.left, right: s.right, showOthers: s.slope,
    x: { name: "t/s", max: 0.7, step: 0.1, places: 1 }, y: { name: "v/(m·s⁻¹)", max: 1.4, step: 0.2, places: 1 }, label: `速度—时间图像，第 1 次实验有 6 个点${s.slope ? `，另外画出了 ${s.runs.length - 1} 次实验的图线` : ""}`
  });
  const cartLab = {
    id: "cartMotion", level: "senior", stageName: "高中必修1", menuTitle: "探究小车速度随时间变化的规律", menuMeta: "打纸带 · 算速度 · 画 v–t 图像", block: "力学",
    textbook: [{ book: "人教版 物理 必修第一册", chapter: "第二章 匀变速直线运动的研究", section: "1 实验：探究小车速度随时间变化的规律", pages: [36, 37] }],
    keywords: /速度(?:随|与|和|跟)时间/,
    require: [/小车/, /速度(?:随|与|和|跟)时间/, /探究|实验|研究|测量/],
    forbid: new RegExp(`${EXAM}|加速度(?:与|和|跟)|汽车|列车|位移(?:随|与|和|跟)|自由落体|斜面|机械能|\\d+(?:\\.\\d+)?\\s*(?:m\\/s|cm|N|牛|Hz)`),
    supported: /规律|关系|图像|变化|v\s*[-–—]\s*t/,
    params: [
      { label: "第一次挂的槽码", desc: "每个槽码 10 g", options: FIRST.map(hooks => `${hooks * 10} g`) },
      { label: "后两次改变", desc: "换条件再做两次，比较 v–t 图线", options: ["增减槽码", "在小车上放重物"] }
    ],
    example: "第一次挂的槽码，例如“探究小车速度随时间变化的规律，第一次挂 60g 槽码，再增减槽码做两次”",
    tokens: ["mass"], used: p1 => [{ cls: "mass", value: FIRST[p1 - 1] * HOOK }],
    of(source) {
      const mass = source.match(/(\d+(?:\.\d+)?)\s*(kg|千克|g|克)/), grams = mass ? Number(mass[1]) * (/^(?:kg|千克)$/.test(mass[2]) ? 1000 : 1) : FIRST[0] * 10;
      return [FIRST.findIndex(hooks => Math.abs(hooks * 10 - grams) < 1e-9) + 1, /小车上(?:放|加|增加|放置)|(?:放|加)(?:上|置)?重物/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `探究小车速度随时间变化的规律：第一次挂 ${FIRST[p1 - 1] * 10}g 的槽码，用打点计时器记录小车的运动，再${cartLab.params[1].options[p2 - 1]}做两次，作出 v–t 图像`,
    setup: p1 => ({ first: FIRST[p1 - 1] }),
    noteAt: { speed: "note-speed", slope: "note-slope", ...Object.fromEntries(["release", "stop", "hooks", "plus", "power"].map(name => [name, s => s.speed ? "note-again" : "note"])) },
    initial: ({ p1 }) => ({ place: "", power: false, hooks: FIRST[p1 - 1], plus: 0, next: null, last: null, short: false, rest: 0, speed: false, runs: [], left: 50, right: 50, slope: false }),
    act(c, action, value) {
      const { s, p2 } = c, again = s.runs.length > 0;
      if (s.next && action !== "stop") return { keep: true };
      if (action === "place" && !again) { Object.assign(s, { place: value, note: null, rest: 0, last: null, short: false }); return; }
      if (action === "power") { s.power = value === "on"; s.note = null; return; }
      if (action === "hooks" || action === "plus") {
        const [least, most] = action === "hooks" ? [3, 10] : [0, 3];
        s[action] = Math.min(most, Math.max(least, s[action] + (value === "more" ? 1 : -1))); s.note = null; s.rest = 0;
        return;
      }
      if (action === "release" && !(s.last && !s.speed && !s.short)) {
        if (!s.place) { s.note = { tone: "bad", text: "先把小车放到木板上，选好它停在哪里。" }; return; }
        if (s.runs.some(run => run.hooks === s.hooks && run.plus === s.plus)) { s.note = { tone: "bad", text: p2 === 1 ? "这个条件已经做过了。增减槽码以后再做。" : "这个条件已经做过了。改变小车上的重物以后再做。" }; return; }
        s.next = cartRun(s.hooks, s.plus); s.note = null; s.short = false;
        return { later: "stop", delay: cartTime(s, s.next.a) * 1000 + 300, motion: true };
      }
      if (action === "stop" && s.next) {
        const run = s.next;
        s.next = null; s.rest = cartWay(s);
        if (!s.power) { s.last = null; s.note = { tone: "bad", text: "打点计时器没有启动，纸带上没有点。要先启动计时器，再放开小车。" }; return; }
        s.power = false;
        if (s.place === "far") { s.last = run; s.short = true; s.note = { tone: "bad", text: "小车离滑轮太近，没走多远就停了，纸带上能用的点不够。让小车停在靠近打点计时器的位置。" }; return; }
        s.last = run;
        if (!s.speed) { s.note = { tone: "good", text: "打好了，立即关闭电源。开头的点太密，舍掉，从看得清的一点开始标 0，每 5 个点取一个计数点。" }; return; }
        s.runs = [...s.runs, run];
        s.note = { tone: "good", text: `第 ${s.runs.length} 次的速度已用同样的方法算出，记入表中。` };
        return;
      }
      if (action === "speed" && s.last && !s.short && !s.speed) {
        const { x } = s.last, truth = speedAt(x, TARGET, STEP);
        const result = Explore.checkCalc(value, { truth, gap: 0.011, mistakes: SPEED_MISTAKES(x, TARGET, STEP) });
        s.speed = result.ok;
        if (result.ok) s.runs = [s.last];
        s.note = result.ok ? { tone: "good", text: `v₃ ≈ ${truth.toFixed(2)} m/s。其他计数点照同样的方法由程序算出。${p2 === 1 ? "增减槽码" : "在小车上放重物"}，更换纸带，再做两次。` } : { tone: "bad", text: result.message };
        return;
      }
      if ((action === "left" || action === "right") && s.runs.length >= RUNS && !s.slope) { s[action] = value; return; }
      if (action === "slope" && !s.slope && s.runs.length >= RUNS && cartGraph(c).fit.ok) {
        const { best, points } = cartGraph(c), result = Explore.checkCalc(value, { truth: best.slope, gap: Math.max(0.03, best.slope * 0.06), mistakes: slopeMistakes(best, points[points.length - 1]) });
        s.slope = result.ok;
        s.note = result.ok ? { tone: "good", text: `第 1 次实验的加速度 a = Δv/Δt ≈ ${best.slope.toFixed(2)} m/s²。另外几次的图线也画在图上，比较它们的倾斜程度。` } : { tone: "bad", text: result.message };
      }
    },
    leave(s) { s.next = null; s.rest = 0; },
    frame({ s }, elapsed) {
      if (!s.next) return null;
      const { a, dots } = s.next, time = Math.min(elapsed / 1000, cartTime(s, a)), moved = n2(a * time * time / 2 / CART_REACH * CART_SPAN), from = s.place === "far" ? NEAR_PULLEY : 0;
      return {
        cart: `transform: translate(${n2(from + moved)}px, 0)`, hang: `transform: translate(0, ${moved}px)`,
        reveal: { width: s.power ? printed(dots, time / TICK, STRIP_SCALE) : 0 }
      };
    },
    waiting(c) {
      const { s } = c;
      if (!s.last || s.short) return s.runs.length ? "再放开小车做一次。" : "先打出一条纸带。";
      if (!s.speed) return "先算出计数点 3 的速度。";
      if (s.runs.length < RUNS) return `换条件再做，共做 ${RUNS} 次（已有 ${s.runs.length} 次）。`;
      if (!cartGraph(c).fit.ok) return "调直线的两端，使数据点均匀地分布在它的两侧。";
      return s.slope ? "" : "由图线的斜率算出加速度。";
    },
    questionTitle: "5. 得出结论",
    questions: ({ p2 }) => [
      { key: "trend", label: "小车的速度随时间", wrap: true, options: [["even", "均匀增大"], ["faster", "增大，而且增大得越来越快"], ["same", "保持不变"]], answer: "even", hint: "看表里相邻两个计数点的速度差，它们差不多相等吗？" },
      { key: "line", label: "v–t 图线是倾斜的直线，说明", wrap: true, options: [["a", "加速度不变"], ["v", "速度不变"]], answer: "a", hint: "图线的斜率 Δv/Δt 表示什么？直线上各处的斜率一样吗？" },
      { key: "steep", label: p2 === 1 ? "挂的槽码越多，图线" : "小车上的重物越多，图线", wrap: true, options: [["steep", "越陡，加速度越大"], ["flat", "越平，加速度越小"]], answer: p2 === 1 ? "steep" : "flat", hint: "比较图上几条图线的倾斜程度。" }
    ],
    stage(c) {
      const { s } = c, busy = Boolean(s.next), far = s.place === "far" ? NEAR_PULLEY : 0, run = s.next || s.last;
      const slide = (x, y) => `transform: translate(${n2(x)}px, ${n2(y)}px)${busy ? "" : "; transition: transform .4s ease-in-out"}`;
      return `<svg class="rl-meter" viewBox="0 30 560 366" role="img" aria-label="水平长木板上的小车，后面连着穿过打点计时器的纸带，前面用细绳跨过滑轮挂着 ${s.hooks} 个槽码${s.plus ? `，车上放着 ${s.plus} 块重物` : ""}。${s.last && !s.short ? `纸带上计数点到 0 点的距离是 ${s.last.x.join("、")} 厘米` : "纸带上还没有计数点"}">
        <rect class="rl-table-top" x="20" y="126" width="458" height="14" rx="3"/><path class="rl-table-leg" d="M60 140V262M372 140V262"/>
        <path class="rl-stand-rod rl-metal-thin" d="M478 133L500 118"/><circle class="rl-pulley" cx="502" cy="116" r="13"/><rect class="rl-stopper" x="462" y="112" width="8" height="14" rx="1.5"/>
        <text class="rl-caption" x="546" y="52" text-anchor="end">模拟数据</text><text class="rl-caption" x="538" y="98" text-anchor="middle">滑轮</text>
        <clipPath id="motionCart"><rect x="0" y="40" width="502" height="100"/></clipPath><clipPath id="motionHang"><rect x="490" y="116" width="70" height="216"/></clipPath>
        <g clip-path="url(#motionCart)">${part("cart", `<path class="rl-tape-side" d="M-420 104H108"/><path class="rl-string" d="M182 103H520"/><rect class="rl-cart" x="106" y="88" width="76" height="28" rx="4"/><circle class="rl-wheel" cx="122" cy="119" r="7"/><circle class="rl-wheel" cx="166" cy="119" r="7"/>${part("extra", range(s.plus).map(index => `<rect class="rl-weight" x="${112 + index * 22}" y="70" width="20" height="18" rx="2"/>`).join(""), "g")}`, "g", `data-live-style style="${slide(far + s.rest, 0)}"`)}</g>
        <rect class="rl-body" x="36" y="84" width="50" height="42" rx="5"/>${part("lamp", `<circle class="${s.power ? "rl-lamp-on" : "rl-lamp-off"}" cx="61" cy="105" r="6"/>`, "g")}<text class="rl-caption" x="61" y="76" text-anchor="middle">打点计时器</text>
        <g clip-path="url(#motionHang)">${part("hang", `<path class="rl-string" d="M515 -60V136"/>${part("hooks", range(s.hooks).map(index => `<rect class="rl-weight" x="500" y="${136 + index * 5}" width="30" height="4" rx="1.5"/>`).join(""), "g")}`, "g", `data-live-style style="${slide(0, s.rest)}"`)}</g>
        <text data-no-formula class="rl-caption" x="484" y="172" text-anchor="end">${part("hookText", `槽码 ${s.hooks * 10} g`, "tspan")}</text>
        <clipPath id="motionReveal"><rect data-part="reveal" x="0" y="300" width="${busy ? 0 : 560}" height="100"/></clipPath>
        <g clip-path="url(#motionReveal)">${part("tape", run && (busy || s.last) ? strip({ ...run, names: range(COUNT + 1), scale: STRIP_SCALE, y: 360, labels: !busy && !s.short }) : '<text class="rl-caption" x="250" y="350" text-anchor="middle">打出的纸带显示在这里</text>', "g")}</g>
        <text class="rl-caption" x="14" y="310">${part("unit", !busy && s.last && !s.short ? "相邻计数点 0.1 s" : "", "tspan")}</text>
      </svg>`;
    },
    panel(c) {
      const { s, p2 } = c, busy = Boolean(s.next), ready = s.last && !s.short, enough = s.runs.length >= RUNS, numbers = range(COUNT + 1), show = s.speed ? null : s.last;
      const plots = enough && s.speed ? cartGraph(c) : null;
      const change = p2 === 1
        ? Explore.counter("hooks", "槽码", `${s.hooks} 个（${s.hooks * 10} g）`, { less: s.hooks > 3 && !busy && !s.slope, more: s.hooks < 10 && !busy && !s.slope })
        : Explore.counter("plus", "车上重物", s.plus ? `${s.plus} 块（${s.plus * 100} g）` : "没有", { less: s.plus > 0 && !busy && !s.slope, more: s.plus < 3 && !busy && !s.slope });
      const release = `<div class="rl-actions rl-submit">${button("release", "放开小车", { primary: !enough, disabled: busy || s.slope || Boolean(ready && !s.speed) })}</div>`;
      const speeds = run => numbers.map(index => index && index < COUNT ? run.v[index - 1].toFixed(2) : "");
      return `${part("print", `<h4>1. 打出纸带</h4>${row("place", "小车停在", [["near", "靠近打点计时器"], ["far", "靠近滑轮"]], s.place, busy || s.runs.length > 0 || Boolean(ready))}${s.speed ? "" : `${powerRow(s, busy || Boolean(ready))}${release}`}`)}
        ${Explore.noteBox(s)}
        ${part("speed", s.speed ? `<h4>2. 算出瞬时速度</h4><p class="rl-state">第 1 次：v₃ ≈ ${s.runs[0].v[TARGET - 1].toFixed(2)} m/s</p>` : Explore.step("2. 算出瞬时速度", ready, `<p class="rl-help">某个计数点的瞬时速度，用它前后两个计数点之间的平均速度代表。算出计数点 ${TARGET} 的速度，保留两位小数。</p>${show && ready ? wide([["计数点", ...numbers], ["t/s", ...numbers.map(index => round(index * STEP, 1))], ["x/cm", ...show.x.map(value => value.toFixed(2))]]) : ""}${Explore.calcForm("speed", { label: "v₃", unit: "m/s" })}`, "打好纸带以后再算。"))}
        ${Explore.noteBox(s, "note-speed")}
        ${part("again", Explore.step("3. 换条件再做两次", s.speed, `${change}${powerRow(s, busy || s.slope)}${release}`, "算出第一次的速度以后再做。"))}
        ${Explore.noteBox(s, "note-again")}
        ${part("record", s.speed ? wide([["t/s", ...numbers.slice(1, COUNT).map(index => round(index * STEP, 1))], ...s.runs.map(run => [p2 === 1 ? `${run.hooks * 10} g` : `加 ${run.plus * 100} g`, ...speeds(run).slice(1, COUNT)])]) + '<p class="rl-help rl-tip">表中是各计数点的速度，单位 m/s。</p>' : "")}
        ${part("graph", Explore.step("4. 作出 v–t 图像", plots, plots ? `<p class="rl-help">图上是第 1 次实验的数据。调直线的两端，使数据点均匀地分布在它的两侧。</p>${plots.svg}<p class="rl-help">${plots.fit.text}</p>` : "", `做完 ${RUNS} 次以后再画。`))}
        ${part("ends", plots ? endSliders(s, s.slope) : "")}
        ${part("slope", plots?.fit.ok && !s.slope ? `<p class="rl-help">在直线上取两个离得远的点，由 a = Δv/Δt 算出第 1 次的加速度，保留两位小数。</p>${Explore.calcForm("slope", { label: "a", unit: "m/s²" })}` : "")}
        ${Explore.noteBox(s, "note-slope")}`;
    },
    solution: ({ s, p2 }) => `小车在槽码牵引下，速度随时间均匀增大，v–t 图线是一条倾斜的直线，加速度不变。第 1 次的加速度约为 ${Graph.bestLine(cartPoints(s.runs[0])).slope.toFixed(2)} m/s²。${p2 === 1 ? "挂的槽码越多，图线越陡，加速度越大。" : "小车上的重物越多，图线越平，加速度越小。"}`,
    law: "v–t 图线是倾斜的直线",
    facts: ({ s }) => s.runs.map((run, index) => [`第 ${index + 1} 次的加速度`, `约 ${Graph.bestLine(cartPoints(run)).slope.toFixed(2)} m/s²`]).slice(0, 3),
    intro: "先打出一条纸带，算出各计数点的瞬时速度，再看它怎样随时间变化。",
    how: "某点的瞬时速度，用前后两点间的平均速度代表", howDetail: "计数点的时间间隔 0.1 s，木板水平放置",
    readout: "图线的斜率表示加速度",
    context: ({ s, p2 }) => `学生在做“探究小车速度随时间变化的规律”，后两次${cartLab.params[1].options[p2 - 1]}，数据是模拟的，已做 ${s.runs.length} 次：${s.runs.map(run => `槽码 ${run.hooks * 10}g、车上重物 ${run.plus * 100}g，v=${run.v.map(v => v.toFixed(2)).join("、")}m/s`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["打纸带", "小车停在靠近打点计时器的位置，先启动计时器，再放开小车", "打完后立即关闭电源。"],
        ["算速度", "舍掉开头过密的点，每隔 0.1 s 取一个计数点，算出各点的瞬时速度", "用前后两个计数点之间的平均速度代表。"],
        ["换条件", model.p2 === 1 ? "增减槽码，更换纸带，再做两次" : "在小车上放重物，更换纸带，再做两次", "每次只改变一个条件。"],
        ["得出结论", model.s.solved ? model.conclusion : "以 t 为横轴、v 为纵轴描点，画出图线", "有些点不在线上时，让它们均匀分布在两侧。"]
      ],
      mentor: "图线和纵轴的<strong>交点</strong>不在原点，它表示什么？",
      hint: "小提示：计时起点不是刚放手的那一刻，这时小车<strong>已经有速度</strong>。",
      challenge: model.p2 === 1 ? "试试看：换成<strong>在小车上放重物</strong>，图线会怎样变化？" : "试试看：换成<strong>增减槽码</strong>，图线会怎样变化？"
    })
  };

  /* ================= 重物下落：装置图和运动过程，后两个实验共用 ================= */
  const WEIGHTS = [{ name: "甲", mass: 0.1 }, { name: "乙", mass: 0.2 }, { name: "丙", mass: 0.3 }];
  const fallRate = mass => G - DRAG / mass;
  const SLOW = 4, FALL = { reach: 0.9, span: 176, scale: 5.8 }; // 慢放 4 倍；下落 0.9 m 画成 176
  const fallTime = a => Math.sqrt(2 * FALL.reach / a);
  const fallen = (a, elapsed) => { const time = Math.min(elapsed / 1000 / SLOW, fallTime(a)); return { time, moved: n2(a * time * time / 2 / FALL.reach * FALL.span) }; };
  function fallStage({ s, mass, run, marks, names, low = 0, lean = false, label }) {
    const busy = Boolean(s.next), size = 15 + mass * 40, tape = run && (busy || s.last);
    return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="${label}">
      <path class="rl-table" d="M90 306H400"/><path class="rl-stand-rod" d="M140 306V18"/><path class="rl-metal rl-metal-thin" d="M140 62H214"/>
      <text class="rl-caption" x="14" y="24">模拟数据</text><text class="rl-caption" x="546" y="24" text-anchor="end">${part("slowText", busy ? `慢放 ${SLOW} 倍` : "", "tspan")}</text>
      <clipPath id="fallClip"><rect x="180" y="0" width="200" height="303"/></clipPath>
      <rect class="rl-body" x="206" y="40" width="76" height="46" rx="6"/>
      <g clip-path="url(#fallClip)">${part("fall", `${part("band", `<path class="rl-tape-side" d="M${lean ? 262 : 250} -250L250 92"/>`, "g")}<path class="rl-hook" d="M250 92V104"/><rect class="rl-clip-block" x="243" y="88" width="14" height="9" rx="2"/>${part("weight", `<rect class="rl-iron" x="${n2(250 - size / 2)}" y="104" width="${n2(size)}" height="${n2(size)}" rx="3"/>`, "g")}`, "g", `data-live-style style="transform: translate(0, ${n2(s.rest + low)}px)${busy ? "" : "; transition: transform .4s ease-in-out"}"`)}</g>
      <rect class="rl-coil-box" x="214" y="46" width="24" height="34" rx="3"/>${part("lamp", `<circle class="${s.power ? "rl-lamp-on" : "rl-lamp-off"}" cx="270" cy="63" r="6"/>`, "g")}
      ${part("holes", `<path class="rl-post" d="${lean ? "M256 36V44M266 36V44M244 82V90M254 82V90" : "M245 36V44M255 36V44M245 82V90M255 82V90"}"/>`, "g")}
      ${part("hand", busy || s.rest ? "" : '<path class="rl-hand-shape" d="M256 6h34a10 10 0 0 1 0 20h-34a6 6 0 0 1 0-11h8a5 5 0 0 1-8-9Z"/>', "g")}
      <text class="rl-caption" x="300" y="58">打点计时器</text><text class="rl-caption" x="300" y="78">（竖直固定）</text>${part("weightText", `<text class="rl-caption" x="300" y="128">重物 ${Math.round(mass * 1000)} g</text>`, "g")}<text class="rl-caption" x="200" y="114" text-anchor="end">夹子</text><path class="rl-guide" d="M204 108L240 94"/>
      <clipPath id="fallReveal"><rect data-part="reveal" x="0" y="314" width="${busy ? 0 : 560}" height="86"/></clipPath>
      <g clip-path="url(#fallReveal)">${part("tape", tape ? strip({ dots: run.dots, marks, names, scale: FALL.scale, y: 366, labels: !busy }) : '<text class="rl-caption" x="280" y="366" text-anchor="middle">打出的纸带显示在这里</text>', "g")}</g>
    </svg>`;
  }
  // 放手后打出的全部的点，单位 cm；放手的瞬间正好打下第一个点
  const fallDots = a => range(Math.floor(fallTime(a) / TICK + 1e-6) + 1).map(index => a * (index * TICK) ** 2 / 2 * 100);
  function fallFrame(s, a, elapsed, low = 0) {
    const { time, moved } = fallen(a, elapsed);
    return { fall: `transform: translate(0, ${n2(moved + low)}px)`, reveal: { width: s.power ? printed(s.next.dots, time / TICK, FALL.scale) : 0 } };
  }

  /* ================= 研究自由落体运动的规律 ================= */
  const GAPS = [{ gap: 2, count: 7, target: 4 }, { gap: 3, count: 6, target: 3 }], SKIP = 3; // 从第 4 个点开始标 0，开头几个点太密
  function dropRun(index, p2) {
    const { gap, count } = GAPS[p2 - 1], step = gap * TICK, a = fallRate(WEIGHTS[index].mass), dots = fallDots(a), marks = range(count + 1).map(k => SKIP + k * gap), shake = Reading.series(`freeFall-${p2}`, index + 1);
    const x = marks.map((mark, k) => round(dots[mark] - dots[SKIP] + (k ? (shake() - 0.5) * 0.08 : 0), 2));
    return { index, a, dots, marks, x, v: range(count - 1).map(k => speedAt(x, k + 1, step)) };
  }
  const dropPoints = (run, step) => run.v.map((v, k) => [(k + 1) * step, v]);
  const dropRate = (run, step) => Graph.bestLine(dropPoints(run, step)).slope;
  const dropGraph = ({ s, setup }) => speedGraph({
    runs: s.runs.map(run => ({ points: dropPoints(run, setup.step), name: "" })).slice(0, 1), left: s.left, right: s.right, showOthers: false,
    x: { name: "t/s", max: 0.4, step: 0.1, places: 1 }, y: { name: "v/(m·s⁻¹)", max: 5, step: 1, places: 0 }, label: `重物下落的速度—时间图像，有 ${setup.count - 1} 个点`
  });
  const fallLab = {
    id: "freeFall", level: "senior", stageName: "高中必修1", menuTitle: "研究自由落体运动的规律", menuMeta: "打纸带 · v–t 图像 · 测重力加速度", block: "力学",
    textbook: [{ book: "人教版 物理 必修第一册", chapter: "第二章 匀变速直线运动的研究", section: "4 自由落体运动", pages: [48, 49] }],
    keywords: /自由落体|自由下落|重力加速度|重物下落/,
    require: [/自由落体|自由下落|重物下落|重力加速度/, /探究|实验|研究|测/, /规律|加速度|特点/, /打点计时器|纸带|重物(?:自由)?下落|自由落体(?:运动)?的?(?:规律|加速度|特点)/],
    forbid: new RegExp(`${EXAM}|单摆|摆长|机械能|动能|势能|守恒|抛|高度|楼|落地|小车|滴|牛顿管|羽毛|\\d+(?:\\.\\d+)?\\s*(?:m\\/s|cm|m\\b|N|牛|Hz|s\\b|秒)`),
    supported: /规律|加速度|特点|图像|g\b/,
    params: [
      { label: "第一次用的重物", desc: "三个铁制重物，质量不同", options: WEIGHTS.map(item => `重物${item.name}（${Math.round(item.mass * 1000)} g）`) },
      { label: "计数点", desc: "隔几个点取一个，时间间隔不同", options: ["每 2 个点取一个", "每 3 个点取一个"] }
    ],
    example: "重物和计数点，例如“用打点计时器研究自由落体运动的规律，用重物乙，每 3 个点取一个计数点”",
    tokens: ["mass"], used: p1 => [{ cls: "mass", value: WEIGHTS[p1 - 1].mass }],
    of(source) {
      const mass = source.match(/(\d+(?:\.\d+)?)\s*(kg|千克|g|克)/), named = WEIGHTS.findIndex(item => source.includes(`重物${item.name}`));
      const index = mass ? WEIGHTS.findIndex(item => Math.abs(item.mass - Number(mass[1]) * (/^(?:kg|千克)$/.test(mass[2]) ? 1 : 0.001)) < 1e-9) : Math.max(0, named);
      return [mass && named >= 0 && named !== index ? 0 : index + 1, /每(?:隔)?\s*[3三]\s*个/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `用打点计时器研究自由落体运动的规律：先用重物${WEIGHTS[p1 - 1].name}，${fallLab.params[1].options[p2 - 1]}计数点，作出 v–t 图像，测出重物下落的加速度，再换质量不同的重物重做`,
    setup: (p1, p2) => ({ ...GAPS[p2 - 1], step: round(GAPS[p2 - 1].gap * TICK, 2) }),
    noteAt: { speed: "note-speed", slope: "note-slope", ...Object.fromEntries(["drop", "stop", "which", "power"].map(name => [name, s => s.slope ? "note-again" : "note"])) },
    initial: ({ p1 }) => ({ hold: "", power: false, which: p1 - 1, next: null, last: null, rest: 0, speed: false, runs: [], left: 50, right: 50, slope: false }),
    act(c, action, value) {
      const { s, p2, setup } = c;
      if (s.next && action !== "stop") return { keep: true };
      if (action === "hold" && !s.last) { s.hold = value; s.note = null; s.rest = 0; return; }
      if (action === "power") { s.power = value === "on"; s.note = null; return; }
      if (action === "which" && s.slope) { s.which = Number(value); s.rest = 0; s.note = null; return; }
      if (action === "drop" && !(s.last && !s.slope)) {
        if (!s.hold) { s.note = { tone: "bad", text: "先捏住纸带上端，选好重物停在哪里。" }; return; }
        if (s.runs.some(run => run.index === s.which)) { s.note = { tone: "bad", text: "这个重物已经做过了，换一个质量不同的。" }; return; }
        if (s.hold === "low") { s.note = { tone: "bad", text: "重物离计时器太远，离地面又近，下落的距离太短，纸带上打不出多少点。让重物停在靠近计时器的位置。" }; return; }
        s.next = dropRun(s.which, p2); s.note = null;
        return { later: "stop", delay: fallTime(s.next.a) * SLOW * 1000 + 300, motion: true };
      }
      if (action === "stop" && s.next) {
        const run = s.next;
        s.next = null; s.rest = FALL.span;
        if (!s.power) { s.note = { tone: "bad", text: "打点计时器没有启动，纸带上没有点。要先启动计时器，再松手。" }; return; }
        s.power = false; s.last = run;
        if (!s.slope) { s.note = { tone: "good", text: `打好了，关闭电源。舍掉开头过密的点，标出 0，每 ${setup.gap} 个点取一个计数点，时间间隔是 ${setup.step} s。` }; return; }
        s.runs = [...s.runs, run];
        s.note = { tone: "good", text: `用同样的方法算出，重物${WEIGHTS[run.index].name}下落的加速度约为 ${dropRate(run, setup.step).toFixed(2)} m/s²。` };
        return;
      }
      if (action === "speed" && s.last && !s.speed) {
        const { x } = s.last, truth = speedAt(x, setup.target, setup.step);
        const result = Explore.checkCalc(value, { truth, gap: 0.021, mistakes: SPEED_MISTAKES(x, setup.target, setup.step) });
        s.speed = result.ok;
        if (result.ok) s.runs = [s.last];
        s.note = result.ok ? { tone: "good", text: `v ≈ ${truth.toFixed(2)} m/s。其他计数点照同样的方法由程序算出，描在图上。` } : { tone: "bad", text: result.message };
        return;
      }
      if ((action === "left" || action === "right") && s.speed && !s.slope) { s[action] = value; return; }
      if (action === "slope" && s.speed && !s.slope && dropGraph(c).fit.ok) {
        const { best, points } = dropGraph(c), result = Explore.checkCalc(value, { truth: best.slope, gap: best.slope * 0.035, mistakes: slopeMistakes(best, points[points.length - 1]) });
        s.slope = result.ok;
        s.note = result.ok ? { tone: "good", text: `重物${WEIGHTS[s.runs[0].index].name}下落的加速度约为 ${best.slope.toFixed(2)} m/s²。换质量不同的重物，重做实验。` } : { tone: "bad", text: result.message };
      }
    },
    leave(s) { s.next = null; s.rest = 0; },
    frame: ({ s }, elapsed) => s.next ? fallFrame(s, s.next.a, elapsed) : null,
    waiting(c) {
      const { s } = c;
      if (!s.last) return "先打出一条纸带。";
      if (!s.speed) return `先算出计数点 ${c.setup.target} 的速度。`;
      if (!dropGraph(c).fit.ok) return "调直线的两端，使数据点均匀地分布在它的两侧。";
      if (!s.slope) return "由图线的斜率算出加速度。";
      return s.runs.length < WEIGHTS.length ? `三个重物都要做（已做 ${s.runs.length} 个）。` : "";
    },
    questionTitle: "5. 得出结论",
    questions: () => [
      { key: "trend", label: "重物自由下落时", wrap: true, options: [["even", "速度均匀增大，加速度不变"], ["more", "加速度越来越大"], ["same", "速度不变"]], answer: "even", hint: "v–t 图线是什么形状？它的斜率变不变？" },
      { key: "mass", label: "换用质量不同的重物，加速度", wrap: true, options: [["same", "基本相同"], ["big", "质量越大，加速度明显越大"]], answer: "same", hint: "表中质量变成了 3 倍，加速度变了百分之几？" },
      { key: "small", label: "测得的值比 9.8 m/s² 略小，主要因为", wrap: true, options: [["drag", "纸带和空气有阻力"], ["mass", "重物的质量不够准"]], answer: "drag", hint: "实验中没有用到重物的质量。下落时除了重力，还受到什么力？" }
    ],
    stage: ({ s, setup }) => fallStage({
      s, mass: WEIGHTS[s.which].mass, run: s.next || s.last, marks: (s.next || s.last)?.marks || [], names: range(setup.count + 1), low: s.hold === "low" ? 110 : 0,
      label: `打点计时器竖直固定在铁架台上，纸带穿过计时器，下端用夹子夹着 ${Math.round(WEIGHTS[s.which].mass * 1000)} 克的重物。${s.last ? `纸带上计数点到 0 点的距离是 ${s.last.x.join("、")} 厘米` : "纸带上还没有计数点"}`
    }),
    panel(c) {
      const { s, setup } = c, busy = Boolean(s.next), numbers = range(setup.count + 1), plots = s.speed ? dropGraph(c) : null, k = setup.target;
      const drop = off => `<div class="rl-actions rl-submit">${button("drop", "松手", { primary: !off, disabled: off || busy })}</div>`;
      const first = s.runs[0] || s.last, allDone = s.runs.length >= WEIGHTS.length;
      return `${part("print", `<h4>1. 打出纸带</h4>${row("hold", "重物停在", [["high", "靠近计时器"], ["low", "离计时器很远"]], s.hold, busy || Boolean(s.last))}${s.slope ? "" : `${powerRow(s, busy || Boolean(s.last))}${drop(Boolean(s.last))}`}`)}
        ${Explore.noteBox(s)}
        ${part("speed", Explore.step("2. 算出各点的速度", first, first ? `${s.speed ? "" : `<p class="rl-help">计数点 ${k} 的瞬时速度，等于它前后两个计数点之间的平均速度。算出来，保留两位小数。</p>`}${wide([["点", ...numbers], ["t/s", ...numbers.map(index => index ? (index * setup.step).toFixed(2) : "0")], ["x/cm", ...first.x.map(value => value.toFixed(2))], ...(s.speed ? [["v", ...numbers.map(index => index && index < setup.count ? first.v[index - 1].toFixed(2) : "")]] : [])])}${s.speed ? '<p class="rl-help rl-tip">v 的单位是 m/s。</p>' : Explore.calcForm("speed", { label: "v", unit: "m/s" })}` : "", "打好纸带以后再算。"))}
        ${Explore.noteBox(s, "note-speed")}
        ${part("graph", Explore.step("3. 作出 v–t 图像，求加速度", plots, plots ? `<p class="rl-help">调直线的两端，使数据点均匀地分布在它的两侧。</p>${plots.svg}<p class="rl-help">${plots.fit.text}</p>` : "", "算出速度以后再画。"))}
        ${part("ends", plots ? endSliders(s, s.slope) : "")}
        ${part("slope", plots?.fit.ok && !s.slope ? `<p class="rl-help">在直线上取两个离得远的点，由 a = Δv/Δt 算出重物下落的加速度。</p>${Explore.calcForm("slope", { label: "a", unit: "m/s²" })}` : "")}
        ${Explore.noteBox(s, "note-slope")}
        ${part("again", Explore.step("4. 换质量不同的重物", s.slope, `${row("which", "重物", WEIGHTS.map((item, index) => [String(index), `${Math.round(item.mass * 1000)} g`]), String(s.which), busy || allDone)}${powerRow(s, busy || allDone)}${drop(allDone)}`, "测出第一个重物的加速度以后再做。"))}
        ${Explore.noteBox(s, "note-again")}
        ${part("record", s.slope ? Explore.table(["重物的质量<br>m/g", "加速度<br>a/(m·s⁻²)"], [...s.runs].sort((a, b) => a.index - b.index).map(run => [Math.round(WEIGHTS[run.index].mass * 1000), dropRate(run, setup.step).toFixed(2)])) : "")}`;
    },
    solution: ({ s, setup }) => { const rates = s.runs.map(run => dropRate(run, setup.step)); return `重物下落时速度均匀增大，自由落体运动是匀加速直线运动。质量不同的重物，加速度基本相同${rates.length > 1 ? `，都在 ${Math.min(...rates).toFixed(2)}～${Math.max(...rates).toFixed(2)} m/s² 之间` : ""}，接近当地的重力加速度。纸带和空气有阻力，所以测得的值略小。`; },
    law: "v = gt，g ≈ 9.8 m/s²",
    facts: ({ s, setup }) => s.runs.slice(0, 3).map(run => [`${Math.round(WEIGHTS[run.index].mass * 1000)} g 重物的加速度`, `约 ${dropRate(run, setup.step).toFixed(2)} m/s²`]),
    intro: "让重物拖着纸带下落，由纸带算出各点的速度，再看它怎样随时间变化。",
    how: "由 v–t 图线的斜率求加速度", howDetail: "电源频率 50 Hz，每隔 0.02 s 打一个点",
    readout: "图线的斜率表示加速度",
    context: ({ s, setup }) => `学生在做“研究自由落体运动的规律”，每 ${setup.gap} 个点取一个计数点，数据是模拟的，已做 ${s.runs.length} 个重物${s.slope ? `：${s.runs.map(run => `${Math.round(WEIGHTS[run.index].mass * 1000)}g，a=${dropRate(run, setup.step).toFixed(2)}m/s²`).join("；")}` : "，还没有算出加速度"}。`,
    copy: model => ({
      steps: [
        ["打纸带", "打点计时器竖直固定，捏住纸带上端，先启动计时器，再松手", "重物要停在靠近计时器的位置。"],
        ["算速度", "标出计数点，用前后两点间的平均速度代表中间点的瞬时速度", "开头的点太密，舍掉。"],
        ["画图像", "作出 v–t 图像，由斜率求加速度", "图线不过原点，是因为计时起点不是松手的那一刻。"],
        ["得出结论", model.s.solved ? model.conclusion : "换质量不同的重物重做，比较加速度", "加速度和质量有没有关系？"]
      ],
      mentor: "为什么选<strong>质量大、体积小</strong>的重物？",
      hint: "小提示：比较阻力和重力，<strong>重力越大</strong>，阻力的影响越小。",
      challenge: "试试看：换一种<strong>计数点间隔</strong>，测出的加速度一样吗？"
    })
  };

  /* ================= 验证机械能守恒定律 ================= */
  const E_STEP = 0.04, NAMES = { 0: "O", 3: "A", 4: "B", 5: "C", 6: "D", 7: "E", 8: "F", 9: "G" }, FULL = 10, CHECK = 6, LATE = [5, 6, 7, 8, 9], ROWS = 4; // 每 2 个点是一个间隔；O 是第一个点；CHECK：学生自己算的 D 点
  function energyRun(p1) {
    const a = fallRate(WEIGHTS[p1 - 1].mass), dots = fallDots(a);
    return { a, dots, h: range(FULL + 1).map(k => round(dots[k * 2], 2)) };
  }
  // 从起点 from 到第 k 点：重力势能的减少量和动能的增加量（J）
  function energyOf(p1, from, k) {
    const { mass } = WEIGHTS[p1 - 1], { h } = energyRun(p1), speed = index => index ? speedAt(h, index, E_STEP) : 0;
    const fall = (h[k] - h[from]) / 100, v0 = speed(from), v = speed(k);
    return { k, h: h[k], fall, v0, v, lost: mass * G * fall, gained: mass * (v * v - v0 * v0) / 2 };
  }
  const energyLab = {
    id: "energyConservation", level: "senior", stageName: "高中必修2", menuTitle: "验证机械能守恒定律", menuMeta: "重物下落 · 算速度 · 比较能量变化", block: "力学", badge: "验证实验",
    textbook: [{ book: "人教版 物理 必修第二册", chapter: "第八章 机械能守恒定律", section: "5 实验：验证机械能守恒定律", pages: [95, 96, 97] }],
    keywords: /机械能(?:是否)?守恒/,
    require: [/机械能守恒/, /验证|实验|探究|研究/, /定律|实验|自由下落|重物|打点计时器|验证机械能(?:是否)?守恒/],
    forbid: new RegExp(`${EXAM}|弹簧|单摆|摆球|细线|斜面|圆弧|轨道|滑块|小球|系统|条件|抛|落地|高度|v\\s*[²2]|\\d+(?:\\.\\d+)?\\s*(?:m\\/s(?!²|\\^?2)|cm|m(?![\\/\\w])|N|牛|Hz|s\\b|秒)`),
    supported: /机械能|守恒|定律|能量|动能|势能/,
    params: [
      { label: "重物的质量", desc: "三个铁制重物，质量不同", options: WEIGHTS.map(item => `${Math.round(item.mass * 1000)} g`) },
      { label: "起始位置", desc: "从哪一点开始比较能量的变化", options: ["打下的第一个点 O", "下落途中的点 A"] }
    ],
    example: "重物的质量和起始位置，例如“验证机械能守恒定律，重物质量为 200g，从第一个点 O 开始比较”",
    tokens: ["mass", "g"], used: p1 => [{ cls: "mass", value: WEIGHTS[p1 - 1].mass }, { cls: "g", value: G }],
    of(source) {
      const mass = source.match(/(\d+(?:\.\d+)?)\s*(kg|千克|g|克)(?![\w/])/), kilos = mass ? Number(mass[1]) * (/^(?:kg|千克)$/.test(mass[2]) ? 1 : 0.001) : WEIGHTS[0].mass;
      return [WEIGHTS.findIndex(item => Math.abs(item.mass - kilos) < 1e-9) + 1, /途中|点\s*A|A\s*点/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `用打点计时器验证机械能守恒定律：质量为 ${Math.round(WEIGHTS[p1 - 1].mass * 1000)}g 的重物拖着纸带自由下落，从${energyLab.params[1].options[p2 - 1]} 开始，比较动能的增加量和重力势能的减少量`,
    setup: (p1, p2) => ({ mass: WEIGHTS[p1 - 1].mass, from: p2 === 1 ? 0 : 3 }),
    noteAt: { speed: "note-speed", lost: "note-energy", gained: "note-energy", to: "note-more" },
    initial: () => ({ holes: "", power: false, next: null, last: null, rest: 0, speed: false, lost: false, gained: false, rows: [], to: 0 }),
    act(c, action, value) {
      const { s, p1, setup } = c, one = energyOf(p1, setup.from, CHECK), grams = setup.mass * 1000;
      if (s.next && action !== "stop") return { keep: true };
      if (action === "holes" && !s.last) { s.holes = value; s.note = null; s.rest = 0; return; }
      if (action === "power" && !s.last) { s.power = value === "on"; s.note = null; return; }
      if (action === "drop" && !s.last) {
        if (!s.holes) { s.note = { tone: "bad", text: "先装好打点计时器，调好两个限位孔。" }; return; }
        s.next = energyRun(p1); s.note = null;
        return { later: "stop", delay: fallTime(s.next.a) * SLOW * 1000 + 300, motion: true };
      }
      if (action === "stop" && s.next) {
        const run = s.next;
        s.next = null; s.rest = FALL.span;
        if (!s.power) { s.note = { tone: "bad", text: "打点计时器没有启动，纸带上没有点。要先启动计时器，再松手。" }; return; }
        if (s.holes === "off") { s.note = { tone: "bad", text: "两个限位孔不在同一条竖直线上，纸带和限位孔的摩擦很大，这条纸带不能用。重新调好再做。" }; s.power = false; return; }
        s.power = false; s.last = run;
        s.note = { tone: "good", text: "打好了，关闭电源。第一个点标为 O，后面每隔一个点取一个计数点，量出它们到 O 点的距离 h。" };
        return;
      }
      if (action === "speed" && s.last && !s.speed) {
        const { h } = s.last, truth = one.v;
        const result = Explore.checkCalc(value, { truth, gap: 0.011, mistakes(read, near) {
          if (near(G * CHECK * E_STEP) || near(Math.sqrt(2 * G * h[CHECK] / 100))) return "这个值像是用 v = gt 或 v² = 2gh 算的。那样就已经认定没有阻力了，不能再用来验证。要用纸带上测得的距离算。";
          if (near(truth * 100)) return "单位没有换算：距离要从厘米换成米。";
          if (near(truth * 2)) return "从 C 到 E 经过两个时间间隔，是 0.08 s。";
          if (near(h[CHECK] / 100 / (CHECK * E_STEP))) return "这是从 O 到 D 的平均速度，不是 D 点的瞬时速度。";
          return "D 点的瞬时速度等于 C、E 之间的平均速度：用 C、E 的 h 相减，换成米，再除以 0.08 s。";
        } });
        s.speed = result.ok;
        s.note = result.ok ? { tone: "good", text: `D 点的速度 v ≈ ${truth.toFixed(2)} m/s。${setup.from ? `用同样的方法算出 A 点的速度 v₀ ≈ ${one.v0.toFixed(2)} m/s。` : "O 点的速度是 0。"}` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "lost" && s.speed && !s.lost) {
        const truth = one.lost, result = Explore.checkCalc(value, { truth, gap: Math.max(0.002, truth * 0.012), mistakes(read, near) {
          if (near(truth * 100)) return "下落的高度要从厘米换成米。";
          if (near(truth * 1000)) return "质量要从克换成千克。";
          if (near(truth * 1e5)) return "质量换成千克，高度换成米，再计算。";
          if (near(truth / G)) return "漏乘了 g。重力势能的减少量是 mgΔh。";
          if (setup.from && near(setup.mass * G * one.h / 100)) return "起始位置是 A 点，Δh 要用 D 和 A 的 h 相减。";
          return `重力势能的减少量 = mgΔh，m = ${setup.mass} kg，g 取 9.8 m/s²，Δh 用米作单位。`;
        } });
        s.lost = result.ok;
        s.note = result.ok ? { tone: "good", text: `重力势能减少了 ${truth.toFixed(3)} J。再算动能增加了多少。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "gained" && s.lost && !s.gained) {
        const truth = one.gained, result = Explore.checkCalc(value, { truth, gap: Math.max(0.002, truth * 0.012), mistakes(read, near) {
          if (near(truth * 2)) return "漏乘了 1/2。动能是 ½mv²。";
          if (near(truth * 1000)) return "质量要从克换成千克。";
          if (near(setup.mass * one.v / 2)) return "速度没有平方。";
          if (setup.from && near(setup.mass * one.v ** 2 / 2)) return "这是 D 点的动能。起始位置是 A 点，还要减去 A 点的动能。";
          if (setup.from && near(setup.mass * (one.v - one.v0) ** 2 / 2)) return "要先各自平方再相减：v² − v₀²，不是 (v − v₀)²。";
          return setup.from ? "动能的增加量 = ½mv² − ½mv₀²，v 是 D 点的速度，v₀ 是 A 点的速度。" : "O 点的动能是 0，动能的增加量 = ½mv²，v 是 D 点的速度。";
        } });
        s.gained = result.ok;
        if (result.ok) { s.rows = [one]; s.to = CHECK; }
        s.note = result.ok ? { tone: "good", text: `动能增加了 ${truth.toFixed(3)} J，和 ${grams.toFixed(0)} g 重物减少的重力势能比一比。换几个终点再看。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "to" && s.gained) {
        s.to = Number(value);
        const row = energyOf(p1, setup.from, s.to);
        if (!s.rows.some(item => item.k === row.k)) s.rows = [...s.rows, row].sort((a, b) => a.k - b.k);
        s.note = null;
      }
    },
    leave(s) { s.next = null; s.rest = 0; },
    frame: ({ s }, elapsed) => s.next ? fallFrame(s, s.next.a, elapsed) : null,
    waiting({ s }) {
      if (!s.last) return "先打出一条纸带。";
      if (!s.speed) return "先算出 D 点的速度。";
      if (!s.lost) return "先算出重力势能的减少量。";
      if (!s.gained) return "再算出动能的增加量。";
      return s.rows.length < ROWS ? `换几个终点，至少比较 ${ROWS} 组（已有 ${s.rows.length} 组）。` : "";
    },
    questionTitle: "5. 得出结论",
    questions: () => [
      { key: "equal", label: "在误差范围内，动能的增加量与重力势能的减少量", wrap: true, options: [["same", "相等，机械能守恒"], ["more", "不相等，机械能不守恒"]], answer: "same", hint: "看表中最后一列：两者相差百分之几？" },
      { key: "loss", label: "动能的增加量总是略小一点，因为", wrap: true, options: [["drag", "有阻力，一部分机械能转化成了内能"], ["mass", "重物的质量测得不准"]], answer: "drag", hint: "两个量里都有 m，质量测得不准会影响它们的比较吗？" },
      { key: "speed", label: "速度不能用 v = gt 计算，因为", wrap: true, options: [["circle", "它已经认定没有阻力，等于用结论证明结论"], ["hard", "时间太短，不好计算"]], answer: "circle", hint: "v = gt 在什么条件下才成立？要验证的是什么？" }
    ],
    stage: ({ s, p1, setup }) => {
      const marks = Object.keys(NAMES).map(key => Number(key) * 2);
      return fallStage({ s, mass: setup.mass, run: s.next || s.last, marks, names: Object.values(NAMES), lean: s.holes === "off", label: `打点计时器竖直固定在铁架台上，纸带下端夹着 ${Math.round(WEIGHTS[p1 - 1].mass * 1000)} 克的重物。${s.last ? `纸带上 ${Object.entries(NAMES).map(([k, name]) => `${name} 点到 O 点 ${s.last.h[k].toFixed(2)} 厘米`).join("，")}` : "纸带上还没有点"}` });
    },
    panel(c) {
      const { s, setup, p1 } = c, busy = Boolean(s.next), keys = Object.keys(NAMES).map(Number), from = NAMES[setup.from], one = energyOf(p1, setup.from, CHECK);
      return `${part("print", `<h4>1. 打出纸带</h4>${row("holes", "限位孔", [["on", "在同一竖直线上"], ["off", "左右错开"]], s.holes, busy || Boolean(s.last))}${powerRow(s, busy || Boolean(s.last))}<div class="rl-actions rl-submit">${button("drop", s.last ? "已打好纸带" : "松手", { primary: !s.last, disabled: busy || Boolean(s.last) })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("speed", Explore.step("2. 量出距离，算出速度", s.last, s.last ? `${wide([["点", ...keys.map(k => NAMES[k])], ["h/cm", ...keys.map(k => s.last.h[k].toFixed(2))]])}<p class="rl-help rl-tip">A 到 G 各相邻两点间隔 0.04 s。${s.speed ? "" : "D 点的瞬时速度等于 C、E 间的平均速度。算出来，保留两位小数。"}</p>${s.speed ? "" : Explore.calcForm("speed", { label: "v", unit: "m/s" })}` : "", "打好纸带以后再算。"))}
        ${Explore.noteBox(s, "note-speed")}
        ${part("energy", Explore.step(`3. 比较 ${from} 到 D 的能量变化`, s.speed, `<p class="rl-help">m = ${setup.mass} kg，g 取 9.8 m/s²，结果保留三位小数。${s.speed ? `D 点 v = ${one.v.toFixed(2)} m/s${setup.from ? `，A 点 v₀ = ${one.v0.toFixed(2)} m/s` : ""}。` : ""}</p>${s.lost ? `<p class="rl-state">重力势能减少 ${one.lost.toFixed(3)} J${s.gained ? `，动能增加 ${one.gained.toFixed(3)} J` : ""}</p>` : Explore.calcForm("lost", { label: "mgΔh", unit: "J" })}${s.lost && !s.gained ? Explore.calcForm("gained", { label: "动能增加", unit: "J" }) : ""}`, "算出速度以后再比较。"))}
        ${Explore.noteBox(s, "note-energy")}
        ${part("more", Explore.step("4. 换几个终点再比较", s.gained, `<p class="rl-help">起点不变，选不同的终点，其余由程序照同样的方法算出。</p>${row("to", "终点", LATE.map(k => [String(k), NAMES[k]]), String(s.to), s.solved)}${Explore.table(["终点", "v/(m·s⁻¹)", "势能减少<br>/J", "动能增加<br>/J", "相差"], s.rows.map(item => [NAMES[item.k], item.v.toFixed(2), item.lost.toFixed(3), item.gained.toFixed(3), `${((1 - item.gained / item.lost) * 100).toFixed(1)}%`]))}`, "算出 D 点的结果以后再换。"))}`;
    },
    solution: () => "重物下落时，动能的增加量和重力势能的减少量在误差范围内相等，机械能守恒。纸带和空气有阻力，一小部分机械能转化成了内能，所以动能的增加量略小。两个量里都有 m，不测质量也能比较。",
    law: "½mv₂² − ½mv₁² = mgh₁ − mgh₂",
    facts: ({ s }) => { const last = s.rows[s.rows.length - 1]; return last ? [[`到 ${NAMES[last.k]} 点：势能减少`, `${last.lost.toFixed(3)} J`], [`到 ${NAMES[last.k]} 点：动能增加`, `${last.gained.toFixed(3)} J`]] : []; },
    intro: "让重物拖着纸带自由下落，由纸带算出速度，再比较动能和重力势能的变化。",
    how: "比较 ½mv² 的增加量和 mgh 的减少量", howDetail: "g 取 9.8 m/s²，速度由纸带上测得的距离算出",
    readout: "比较动能和重力势能的变化",
    context: ({ s, setup }) => `学生在做“验证机械能守恒定律”（重物自由下落），m=${setup.mass}kg，以 ${NAMES[setup.from]} 点为起始位置，数据是模拟的，已比较 ${s.rows.length} 组：${s.rows.map(item => `到 ${NAMES[item.k]} 点，势能减少 ${item.lost.toFixed(3)}J，动能增加 ${item.gained.toFixed(3)}J`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["打纸带", "两个限位孔在同一条竖直线上，先启动计时器，再松手", "选质量大、体积小的重物，减小阻力的影响。"],
        ["算速度", "量出各点到 O 点的距离，用相邻两点间的平均速度代表中间点的瞬时速度", "不能用 v = gt 计算速度。"],
        ["比较能量", "算出重力势能的减少量 mgΔh 和动能的增加量", "单位用千克、米、秒。"],
        ["得出结论", model.s.solved ? model.conclusion : "换几个终点，看两个量是不是总接近", "两个位置离得远一些，测量误差的影响小一些。"]
      ],
      mentor: "这个实验其实可以<strong>不测重物的质量</strong>，为什么？",
      hint: "小提示：把 mgΔh 和 ½mv² 写在等号两边，<strong>m 能不能约去</strong>？",
      challenge: "试试看：换<strong>质量更大</strong>的重物，两个量相差的百分比怎样变化？"
    })
  };

  kit.register({ [cartLab.id]: Explore.define(cartLab), [fallLab.id]: Explore.define(fallLab), [energyLab.id]: Explore.define(energyLab) });
  window.MasterLabMotion = Object.freeze({ cart: cartLab, fall: fallLab, energy: energyLab, cartRun, cartRate, cartGraph, cartTime, dropRun, dropRate, dropGraph, fallTime, energyOf, energyRun, WEIGHTS });
})();
