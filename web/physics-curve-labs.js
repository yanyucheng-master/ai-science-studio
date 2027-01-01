/* 高中必修第二册两个曲线运动的实验（2027-01-01）：探究平抛运动的特点；探究向心力大小的表达式。
   教材依据：第五章第3节 10～12 页参考案例（步骤 1：小锤击打弹性金属片，A 球平抛、B 球自由下落，改变高度和击打的力度；
   步骤 2：斜槽末端水平，钢球每次从同一高度滚下，上下调节挡板 N，在白纸上记下多个位置，连成轨迹，再由竖直方向的规律确定相等的时间间隔）；
   第六章第2节 28、29 页（向心力演示器：变速塔轮、长槽和短槽，由标尺上露出的红白相间的等分标记算出两球向心力的比值，控制变量）。数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  if (!kit || !Explore) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const range = count => Array.from({ length: count }, (_, index) => index);
  const round = (value, places) => Number(value.toFixed(places));
  const SOURCE = "人教版 物理 必修第二册", G = 9.8;
  const EXAM = "如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|原因|判断|求|计算|已知|传感器|光电门|频闪|录像|手机";
  const show = visible => `data-live-style style="${visible ? "" : "display: none"}"`;

  /* ================= 探究平抛运动的特点 ================= */
  const SPEEDS = [{ name: "较低", v: 0.8 }, { name: "中等", v: 1 }, { name: "较高", v: 1.2 }], STEPS = [0.05, 0.04];
  const HEIGHTS = [0.4, 0.6, 0.8], HITS = { soft: { name: "轻", v: 0.7 }, hard: { name: "重", v: 1.3 } };
  const SLOW = 4; // 下落过程慢放 4 倍
  const GROUND = 356, DROP = { x: 168, scale: 330, gap: 20 }; // gap：A 球在 B 球右边，画面上错开 20
  const dropTime = height => Math.sqrt(2 * height / G);
  // 斜槽：倾斜部分与水平面成 45°，钢球无滑动滚下，a = 5/7·g·sin45°；末端一小段水平
  const ORIGIN = { x: 138, y: 116 }, CM = 10, LIP = 14, SLOPE = 5 / 7 * G * Math.SQRT1_2;
  const NEED = 6, DEEP = 20, SPACE = 2; // 至少 6 个印迹，最低的不小于 20 cm，相邻两个至少差 2 cm
  const rampLength = v => v * v / 2 / SLOPE * 100 * CM; // 画面上的长度
  // 印迹的水平位置（cm）：由下落高度算出，带不超过 0.06 cm 的误差
  const markAt = (p1, y) => round(SPEEDS[p1 - 1].v * Math.sqrt(2 * y / 100 / G) * 100 + (Reading.series(`projectileLab-${p1}`, y)() - 0.5) * 0.12, 2);
  // 从抛出点起，第 k 个时间间隔末的位置（cm）：y 由自由落体算出，x 在描出的轨迹上量
  function pointsOf(p1, p2) {
    const step = STEPS[p2 - 1], v = SPEEDS[p1 - 1].v;
    return range(p2 === 1 ? 5 : 6).map(k => ({ k, t: round(k * step, 2), y: round(G * (k * step) ** 2 / 2 * 100, 1), x: round(v * k * step * 100 + (k ? (Reading.series(`projectileLab-x-${p1}-${p2}`, k)() - 0.5) * 0.12 : 0), 1) }));
  }
  const levelOf = p1 => [3, -3, 2][p1 - 1]; // 一开始斜槽末端没有调平；0 表示水平，正数表示末端上翘
  const px = value => n2(ORIGIN.x + value * CM), py = value => n2(ORIGIN.y + value * CM);
  const flightPath = (v, deepest) => range(25).map(index => { const y = deepest * (index / 24) ** 2; return `${index ? "L" : "M"}${px(v * Math.sqrt(2 * y / 100 / G) * 100)} ${py(y)}`; }).join("");
  const enoughDrops = s => s.drops.length >= 3 && new Set(s.drops.map(item => item.height)).size >= 2 && new Set(s.drops.map(item => item.hit)).size >= 2;
  const enoughMarks = s => s.marks.length >= NEED && s.marks[s.marks.length - 1] >= DEEP;
  const rollTime = v => v / SLOPE;
  const throwLab = {
    id: "projectileLab", level: "senior", stageName: "高中必修2", menuTitle: "探究平抛运动的特点", menuMeta: "两球同时下落 · 描轨迹 · 求初速度", block: "力学",
    textbook: [{ book: SOURCE, chapter: "第五章 抛体运动", section: "3 实验：探究平抛运动的特点", pages: [10, 11, 12] }],
    keywords: /平抛/,
    require: [/平抛/, /探究|实验|研究|描绘|描出|验证/, /特点|规律|轨迹|分运动|(?:研究|探究)平抛(?:(?:物体|小球)的)?运动/],
    forbid: new RegExp(`${EXAM}|斜抛|斜面|落地|水平位移|射程|炮弹|飞机|水流|考虑空气|\\d+(?:\\.\\d+)?\\s*(?:m\\/s|cm|m\\b|N|牛|kg|g\\b|Hz)`),
    supported: /特点|规律|轨迹|分运动|初速度|平抛/,
    params: [
      { label: "钢球释放的高度", desc: "在斜槽上的位置越高，抛出时越快", options: SPEEDS.map(item => item.name) },
      { label: "相等的时间间隔", desc: "分析轨迹时每段取多长时间", options: STEPS.map(step => `${step} s`) }
    ],
    example: "释放的高度和时间间隔，例如“探究平抛运动的特点，钢球从斜槽上较高的位置释放，相等的时间间隔取 0.04s”",
    tokens: ["time"], used: (p1, p2) => [{ cls: "time", value: STEPS[p2 - 1] }],
    of(source) {
      const time = source.match(/(\d+(?:\.\d+)?)\s*(?:s|秒)/), named = SPEEDS.findIndex(item => source.includes(`${item.name}的位置`));
      return [Math.max(0, named) + 1, time ? STEPS.findIndex(step => Math.abs(step - Number(time[1])) < 1e-9) + 1 : 1];
    },
    ask: (p1, p2) => `探究平抛运动的特点：先比较平抛的小球和自由下落的小球，再让钢球从斜槽上${SPEEDS[p1 - 1].name}的位置滚下，描出平抛运动的轨迹，相等的时间间隔取 ${STEPS[p2 - 1]}s`,
    setup: (p1, p2) => ({ v: SPEEDS[p1 - 1].v, step: STEPS[p2 - 1], points: pointsOf(p1, p2) }),
    noteAt: { level: "note-slot", test: "note-slot", from: "note-slot", board: "note-slot", release: "note-slot", land: "note-slot", curve: "note-slot", ratio: "note-ratio", speed: "note-speed" },
    initial: ({ p1 }) => ({ height: 0, hit: "soft", fly: null, drops: [], shown: null, slot: false, level: levelOf(p1), flat: "", from: "", board: 4, run: null, marks: [], curve: false, ratio: "", speed: false }),
    act(c, action, value) {
      const { s, p1, setup } = c;
      if ((s.fly || s.run) && !["fallen", "land"].includes(action)) return { keep: true };
      if (action === "height" && !s.slot) { s.height = Math.min(2, Math.max(0, s.height + (value === "more" ? 1 : -1))); s.shown = null; s.note = null; return; }
      if (action === "hit" && !s.slot) { s.hit = value; s.shown = null; s.note = null; return; }
      if (action === "strike" && !s.slot) {
        s.fly = { height: HEIGHTS[s.height], hit: s.hit }; s.shown = null; s.note = null;
        return { later: "fallen", delay: dropTime(s.fly.height) * SLOW * 1000 + 250, motion: true };
      }
      if (action === "fallen" && s.fly) {
        s.shown = s.fly; s.fly = null;
        if (!s.drops.some(item => item.height === s.shown.height && item.hit === s.shown.hit)) s.drops = [...s.drops, s.shown];
        s.note = { tone: "good", text: "两球同时落地，只听到一声响。图上每隔相等的时间画出了两球的位置。" };
        return;
      }
      if (action === "slot" && enoughDrops(s)) { s.slot = true; s.note = null; return; }
      if (!s.slot) return;
      if (action === "level" && s.flat !== "flat") { s.level = value; s.flat = ""; s.note = null; return; }
      if (action === "test" && s.flat !== "flat") {
        s.flat = s.level === 0 ? "flat" : s.level > 0 ? "back" : "out";
        s.note = { flat: { tone: "good", text: "钢球放在末端能静止，末端已经水平。" }, back: { tone: "bad", text: "钢球往槽里滚，末端翘起来了，要往下调。" }, out: { tone: "bad", text: "钢球往槽外滚，末端向下倾斜了，要往上调。" } }[s.flat];
        return;
      }
      if (action === "from" && !s.curve) { s.from = value; s.note = null; return; }
      if (action === "board" && !s.curve) { s.board = value; s.note = null; return; }
      if (action === "release" && !s.curve) {
        if (s.flat !== "flat") { s.note = { tone: "bad", text: "斜槽末端还没有调水平，钢球飞出时的速度不是水平方向。先把钢球放在末端试一试。" }; return; }
        if (!s.from) { s.note = { tone: "bad", text: "先选好每次从哪里释放钢球。" }; return; }
        if (s.marks.some(y => Math.abs(y - s.board) < SPACE)) { s.note = { tone: "bad", text: `离已有的印迹太近。把挡板 N 移动 ${SPACE} cm 以上再做。` }; return; }
        const times = s.misses || 0, v = s.from === "same" ? setup.v : setup.v * (times % 2 ? 0.8 : 1.15);
        s.run = { v, y: s.board }; s.note = null;
        return { later: "land", delay: rollTime(v) * 1000 + Math.sqrt(2 * s.board / 100 / G) * SLOW * 1000 + 250, motion: true };
      }
      if (action === "land" && s.run) {
        const { y } = s.run;
        s.run = null;
        if (s.from !== "same") { s.misses = (s.misses || 0) + 1; s.note = { tone: "bad", text: "这次释放的位置和别的不同，抛出的速度也不同，印迹不在同一条轨迹上，不能用。每次都要从同一位置由静止释放。" }; return; }
        s.marks = [...s.marks, y].sort((a, b) => a - b);
        s.note = { tone: "good", text: `白纸上留下第 ${s.marks.length} 个印迹。${enoughMarks(s) ? "可以连成轨迹了。" : s.marks.length >= NEED ? `再往下移动挡板，记一个 ${DEEP} cm 以下的位置。` : "上下移动挡板 N，再放一次。"}` };
        return;
      }
      if (action === "curve" && enoughMarks(s) && !s.curve) { s.curve = true; s.note = { tone: "good", text: "用平滑曲线把印迹连接起来，就是钢球做平抛运动的轨迹。抛出点是坐标原点 O。" }; return; }
      if (action === "ratio" && s.curve && s.ratio !== "square") {
        s.ratio = value;
        s.note = value === "square" ? { tone: "good", text: "自由落体 y = ½gt²，相等时间末的竖直位移之比是 1 ∶ 4 ∶ 9 ∶ 16。按这个比例在轨迹上取点，相邻两点的时间间隔就相等。" }
          : { tone: "bad", text: value === "line" ? "这是匀速运动的比例。步骤 1 说明，竖直方向和自由下落的小球一样。" : "这是相邻各段位移之比，不是从抛出点算起的位移之比。" };
        return;
      }
      if (action === "speed" && s.ratio === "square" && !s.speed) {
        const last = setup.points[setup.points.length - 1], truth = last.x / 100 / last.t;
        const result = Explore.checkCalc(value, { truth, gap: 0.021, mistakes(read, near) {
          if (near(truth * 100)) return "水平位移要从厘米换成米。";
          if (near(last.x / 100 / setup.step)) return `从抛出点到这一点经过了 ${last.k} 个时间间隔，共 ${last.t} s。`;
          if (near(last.y / 100 / last.t) || near(Math.sqrt(2 * G * last.y / 100))) return "这是竖直方向的。初速度是水平方向的，要用水平位移 x。";
          return `初速度 v₀ = x/t。用最后一个点：x = ${last.x.toFixed(1)} cm，t = ${last.t} s。`;
        } });
        s.speed = result.ok;
        s.note = result.ok ? { tone: "good", text: `v₀ = x/t ≈ ${truth.toFixed(2)} m/s，这是钢球抛出时的速度。` } : { tone: "bad", text: result.message };
      }
    },
    leave(s) { s.fly = null; s.run = null; },
    frame({ s }, elapsed) {
      if (s.fly) {
        const { height, hit } = s.fly, time = Math.min(elapsed / 1000 / SLOW, dropTime(height)), y = n2(GROUND - height * DROP.scale + G * time * time / 2 * DROP.scale);
        return { ballA: `transform: translate(${n2(HITS[hit].v * time * DROP.scale)}px, ${y}px)`, ballB: `transform: translate(0, ${y}px)` };
      }
      if (!s.run) return null;
      const { v, y } = s.run, roll = rollTime(v), now = elapsed / 1000;
      if (now < roll) { const left = rampLength(v) - SLOPE * now * now / 2 * 100 * CM; return { steel: `transform: translate(${n2(-LIP - left * Math.SQRT1_2)}px, ${n2(-left * Math.SQRT1_2)}px)` }; }
      const time = Math.min((now - roll) / SLOW, Math.sqrt(2 * y / 100 / G));
      return { steel: `transform: translate(${n2(v * time * 100 * CM)}px, ${n2(G * time * time / 2 * 100 * CM)}px)` };
    },
    waiting({ s }) {
      if (!enoughDrops(s)) return `先做步骤 1：换高度、换力度，至少击打 3 次（已有 ${s.drops.length} 次）。`;
      if (!s.curve) return enoughMarks(s) ? "用平滑曲线把印迹连接起来。" : `先记录钢球经过的位置（已有 ${s.marks.length} 个印迹）。`;
      if (s.ratio !== "square") return "先确定“相等的时间间隔”。";
      return s.speed ? "" : "再算出钢球的初速度。";
    },
    questionTitle: "5. 得出结论",
    questions: () => [
      { key: "down", label: "竖直方向的分运动是", wrap: true, options: [["fall", "自由落体运动"], ["even", "匀速直线运动"]], answer: "fall", hint: "不管高度和力度怎样变，A 球和 B 球总是同时落地。" },
      { key: "side", label: "水平方向的分运动是", wrap: true, options: [["even", "匀速直线运动"], ["faster", "匀加速直线运动"]], answer: "even", hint: "看表中相等时间内的水平位移 Δx，它们相等吗？" },
      { key: "flat", label: "斜槽末端要水平，是为了使", wrap: true, options: [["v", "钢球的初速度沿水平方向"], ["fast", "钢球飞得更远"]], answer: "v", hint: "平抛运动对初速度的方向有什么要求？" },
      { key: "same", label: "每次从同一位置释放，是为了使", wrap: true, options: [["speed", "每次抛出的速度相同"], ["time", "每次下落的时间相同"]], answer: "speed", hint: "不同次的印迹要落在同一条轨迹上，需要什么相同？" }
    ],
    stage(c) {
      const { s, setup } = c, top = value => n2(GROUND - value * DROP.scale), height = HEIGHTS[s.height], still = s.shown, y0 = top(height);
      // 每隔相等的时间画出两球的位置：静止时显示上一次击打的结果
      const count = 5, trail = still ? range(count).map(index => { const time = dropTime(still.height) * index / count, y = n2(G * time * time / 2 * DROP.scale); return `<path class="rl-guide" d="M${DROP.x} ${n2(y0 + y)}H${n2(DROP.x + DROP.gap + HITS[still.hit].v * time * DROP.scale)}"/><circle class="rl-ghost" cx="${n2(DROP.x + DROP.gap + HITS[still.hit].v * time * DROP.scale)}" cy="${n2(y0 + y)}" r="8"/><circle class="rl-ghost" cx="${DROP.x}" cy="${n2(y0 + y)}" r="8"/>`; }).join("") : "";
      const ended = still ? [HITS[still.hit].v * dropTime(still.height) * DROP.scale, still.height * DROP.scale] : [0, 0];
      const length = rampLength(setup.v), list = s.ratio === "square" ? setup.points : [], tilt = s.slot ? -s.level * 2 : 0;
      const deepest = s.marks[s.marks.length - 1] || 0;
      return `<svg class="rl-meter" viewBox="0 0 560 404" role="img" aria-label="${s.slot ? `斜槽末端${s.flat === "flat" ? "水平" : "还没有调平"}，钢球从槽上滚下后做平抛运动，背板的白纸上有 ${s.marks.length} 个印迹${s.curve ? "，已连成轨迹" : ""}` : `小锤击打金属片，A 球水平抛出，B 球同时自由下落。离地高度 ${height} 米${still ? "，两球同时落地" : ""}`}">
        <text class="rl-caption" x="546" y="22" text-anchor="end">${part("tag", s.fly || s.run ? `慢放 ${SLOW} 倍` : "模拟数据", "tspan")}</text>
        ${part("dropView", `<path class="rl-table" d="M60 ${GROUND + 12}H546"/><path class="rl-stand-rod" d="M96 ${GROUND + 10}V44"/>
          ${part("rig", `<path class="rl-stand-rod rl-metal-thin" d="M96 ${n2(y0 + 12)}H152"/><path class="rl-metal rl-metal-thin" d="M${DROP.x - 10} ${n2(y0 - 16)}V${n2(y0 + 12)}"/><path class="rl-hook" d="M${DROP.x - 46} ${n2(y0 - 44)}L${DROP.x - 20} ${n2(y0 - 8)}"/><rect class="rl-weight" x="${DROP.x - 32}" y="${n2(y0 - 14)}" width="18" height="12" rx="2" transform="rotate(-36 ${DROP.x - 22} ${n2(y0 - 8)})"/><text class="rl-caption" x="${DROP.x - 50}" y="${n2(y0 - 52)}">小锤</text><path class="rl-arrow" d="M72 ${y0}V${GROUND}"/><text class="rl-unit-text" x="64" y="${n2((y0 + GROUND) / 2)}" text-anchor="end">${height} m</text>`, "g")}
          ${part("trail", trail, "g")}
          ${part("ballB", `<circle class="rl-ball-b" cx="${DROP.x}" cy="0" r="9"/>`, "g", `data-live-style style="transform: translate(0, ${n2(y0 + ended[1])}px)"`)}
          ${part("ballA", `<circle class="rl-ball-a" cx="${DROP.x + DROP.gap}" cy="0" r="9"/>`, "g", `data-live-style style="transform: translate(${n2(ended[0])}px, ${n2(y0 + ended[1])}px)"`)}
          ${part("names", still ? `<text class="rl-force-text" x="${DROP.x - 14}" y="${GROUND - 6}" text-anchor="end">B</text><text class="rl-force-text" x="${n2(DROP.x + DROP.gap + ended[0] + 16)}" y="${GROUND - 6}">A</text>` : `<text class="rl-force-text" x="${DROP.x + 1}" y="${n2(y0 - 16)}" text-anchor="middle">B</text><text class="rl-force-text" x="${DROP.x + DROP.gap + 2}" y="${n2(y0 - 16)}" text-anchor="middle">A</text>`, "g")}`, "g", show(!s.slot))}
        ${part("slotView", `<rect class="rl-sheet" x="${ORIGIN.x}" y="${ORIGIN.y - 20}" width="400" height="302"/>${part("grid", s.curve ? range(41).map(index => `<path class="${index % 5 ? "rl-grid-fine" : "rl-grid"}" d="M${px(index)} ${ORIGIN.y}V${py(28)}"/>`).join("") + range(29).map(index => `<path class="${index % 5 ? "rl-grid-fine" : "rl-grid"}" d="M${ORIGIN.x} ${py(index)}H${px(40)}"/>`).join("") + `<path class="rl-axis" d="M${px(40)} ${ORIGIN.y}H${ORIGIN.x}V${py(28)}"/><text class="rl-axis-text" x="${ORIGIN.x + 4}" y="${ORIGIN.y - 5}">O</text><text class="rl-axis-text" x="${px(40) - 2}" y="${ORIGIN.y - 6}" text-anchor="end" data-no-formula>x</text><text class="rl-axis-text" x="${ORIGIN.x - 6}" y="${py(27.6)}" text-anchor="end" data-no-formula>y</text>` : "", "g")}
          ${part("slotRail", `<path class="rl-rail-line" d="M${n2(ORIGIN.x - LIP - 106)} ${n2(ORIGIN.y + 9 - 106)}L${ORIGIN.x - LIP} ${ORIGIN.y + 9}H${ORIGIN.x}"/>${part("start", `<path class="rl-pick" d="M${n2(ORIGIN.x - LIP - length * Math.SQRT1_2 - 10)} ${n2(ORIGIN.y - length * Math.SQRT1_2 + 12)}l-13 -4l4 13Z"/>`, "g")}`, "g", `data-live-style style="transform: rotate(${tilt}deg); transform-box: view-box; transform-origin: ${ORIGIN.x - LIP}px ${ORIGIN.y + 9}px"`)}
          <text class="rl-caption" x="44" y="22">斜槽</text>
          ${part("marks", s.marks.map(y => `<circle class="rl-print" cx="${px(markAt(c.p1, y))}" cy="${py(y)}" r="4"/>`).join("") + (s.curve ? `<path class="rl-plot" d="${flightPath(setup.v, Math.max(deepest, 27))}"/>` : ""), "g")}
          ${part("cuts", list.slice(1).map(({ x, y, k }) => `<path class="rl-plot-mark" d="M${ORIGIN.x} ${py(y)}H${px(x)}V${ORIGIN.y}"/><circle class="rl-quiz-dot" cx="${px(x)}" cy="${py(y)}" r="5"/><text class="rl-unit-text" x="${px(x) + 10}" y="${py(y) + 5}">${k}T</text>`).join(""), "g")}
          ${part("board", s.curve ? "" : `<path class="rl-board-n" d="M${ORIGIN.x + 6} ${n2(py(s.board) + 4)}H${px(39)}l-12 14H${ORIGIN.x - 6}Z"/><text class="rl-unit-text" x="${px(40) + 4}" y="${n2(py(s.board) + 16)}">N</text>`, "g")}
          ${part("steel", `<circle class="rl-ball-a" cx="${ORIGIN.x}" cy="${ORIGIN.y}" r="8"/>`, "g", `data-live-style style="transform: translate(${n2(-LIP - (s.flat === "flat" ? length * Math.SQRT1_2 : 0))}px, ${n2(s.flat === "flat" ? -length * Math.SQRT1_2 : 0)}px)${s.curve ? "; display: none" : ""}"`)}`, "g", show(s.slot))}
      </svg>`;
    },
    panel(c) {
      const { s, setup } = c, busy = Boolean(s.fly || s.run), ready = enoughDrops(s), flat = s.flat === "flat", points = setup.points, last = points[points.length - 1];
      return `${part("drop", `<h4>1. 比较平抛和自由下落</h4><p class="rl-help">小锤击打金属片，A 球水平抛出，B 球同时被释放。</p>${s.slot ? "" : `${Explore.counter("height", "离地高度", `${HEIGHTS[s.height]} m`, { less: s.height > 0 && !busy, more: s.height < 2 && !busy })}${row("hit", "击打力度", [["soft", "轻"], ["hard", "重"]], s.hit, busy)}<div class="rl-actions rl-submit">${button("strike", "击打", { primary: !ready, disabled: busy })}${ready ? button("slot", "做步骤 2", { primary: true, disabled: busy }) : ""}</div>`}`)}
        ${Explore.noteBox(s)}
        ${part("drops", Explore.table(["离地高度", "力度", "落地先后"], s.drops.map(item => [`${item.height} m`, HITS[item.hit].name, "同时"]), "击打的结果会列在这里。"))}
        ${part("slotSet", Explore.step("2. 描出平抛运动的轨迹", s.slot, `<p class="rl-help">先把钢球放在斜槽末端，看它能不能静止，调到末端水平。</p>`, "换高度、换力度，至少击打 3 次以后再做。"))}
        ${part("level", s.slot && !flat ? `${slider("level", "末端高低", { min: -4, max: 4, value: s.level, disabled: busy })}<div class="rl-actions">${button("test", "把钢球放在末端", { primary: true })}</div>` : "")}
        ${part("slotRun", flat && !s.curve ? row("from", "释放位置", [["same", "每次相同"], ["any", "每次随意"]], s.from, busy) : "")}
        ${part("boardSlide", flat && !s.curve ? slider("board", "挡板 N", { min: 3, max: 27, value: s.board, disabled: busy }) : "")}
        ${part("slotGo", flat && !s.curve ? `<p class="rl-help rl-tip">挡板在抛出点下方 ${s.board} cm。</p><div class="rl-actions">${button("release", "由静止释放钢球", { primary: !enoughMarks(s), disabled: busy })}${enoughMarks(s) ? button("curve", "连成轨迹", { primary: true, disabled: busy }) : ""}</div>` : "")}
        ${Explore.noteBox(s, "note-slot")}
        ${part("ratio", Explore.step("3. 确定“相等的时间间隔”", s.curve, `<p class="rl-help">竖直方向的规律已经知道。从抛出点 O 算起，1T、2T、3T、4T 末的竖直位移之比应取</p>${row("ratio", "y 之比", [["line", "1∶2∶3∶4"], ["square", "1∶4∶9∶16"], ["odd", "1∶3∶5∶7"]], s.ratio, s.ratio === "square").replace('class="rl-row"', 'class="rl-row rl-row-wrap"')}`, "描出轨迹以后再做。"))}
        ${Explore.noteBox(s, "note-ratio")}
        ${part("analyse", Explore.step("4. 看水平方向的运动，求初速度", s.ratio === "square", `${Explore.table(["t/s", "y/cm", "x/cm", "Δx/cm"], points.slice(1).map((item, index) => [item.t.toFixed(2), item.y.toFixed(1), item.x.toFixed(1), (item.x - points[index].x).toFixed(1)]))}${s.speed ? "" : `<p class="rl-help rl-tip">用最后一个点（t = ${last.t.toFixed(2)} s）算出钢球的初速度，保留两位小数。</p>${Explore.calcForm("speed", { label: "v₀", unit: "m/s" })}`}`, "确定时间间隔以后再看。"))}
        ${Explore.noteBox(s, "note-speed")}`;
    },
    solution: ({ setup }) => { const last = setup.points[setup.points.length - 1]; return `平抛运动在竖直方向的分运动是自由落体运动，在水平方向的分运动是匀速直线运动：相等时间内的水平位移 Δx 相等。这次的初速度约为 ${(last.x / 100 / last.t).toFixed(2)} m/s。斜槽末端水平，初速度才沿水平方向；每次从同一位置释放，抛出的速度才相同。`; },
    law: "x = v₀t，y = ½gt²",
    facts: ({ s, setup }) => { const last = setup.points[setup.points.length - 1]; return [["初速度 v₀", `约 ${(last.x / 100 / last.t).toFixed(2)} m/s`], ["印迹", `${s.marks.length} 个`]]; },
    intro: "先比较平抛的小球和自由下落的小球，再描出平抛运动的轨迹。",
    how: "把曲线运动分解为两个方向的直线运动", howDetail: "先研究竖直方向，再研究水平方向；g 取 9.8 m/s²",
    readout: "两个方向分别研究",
    context: ({ s, setup }) => `学生在做“探究平抛运动的特点”，数据是模拟的。步骤 1 已击打 ${s.drops.length} 次${s.drops.length ? "，每次两球同时落地" : ""}；步骤 2 已记下 ${s.marks.length} 个印迹${s.ratio === "square" ? `，按 T=${setup.step}s 在轨迹上取点：${setup.points.slice(1).map(item => `x=${item.x}cm、y=${item.y}cm`).join("；")}` : ""}。`,
    copy: model => ({
      steps: [
        ["研究竖直方向", "用小锤击打金属片，使 A 球平抛、B 球自由下落，比较落地的先后", "改变高度和力度，多做几次。"],
        ["描轨迹", "斜槽末端调水平，每次从同一位置释放钢球，上下移动挡板，记下多个位置", "用平滑曲线连接印迹，不要连成折线。"],
        ["研究水平方向", "由竖直方向的规律确定相等的时间间隔，量出对应的水平位移", "从抛出点 O 算起。"],
        ["得出结论", model.s.solved ? model.conclusion : "看相等时间内的水平位移有什么特点，算出初速度", "两个方向的运动互不影响。"]
      ],
      mentor: "击打的力度<strong>变大</strong>，A 球在空中的时间会变长吗？",
      hint: "小提示：看 B 球。它没有受到击打，却总和 A 球<strong>同时落地</strong>。",
      challenge: "试试看：钢球从<strong>更高</strong>的位置释放，轨迹和初速度怎样变化？"
    })
  };

  /* ================= 探究向心力大小的表达式 ================= */
  const BALLS = { al: { name: "铝球", mass: 8 }, fe: { name: "钢球", mass: 24 } }; // 两种球体积相同
  const TURNS = [{ name: "较慢", base: 1, omega: 2.6 }, { name: "较快", base: 1.5, omega: 2.6 * Math.sqrt(1.5) }]; // base：铝球在半径 r 处时标尺露出的格数
  const MOST = 14, RAMP = 1, LAST = 4; // 标尺共 14 格；转动 1 s 后转速稳定，共演示 4 s
  const FOCUS = ["质量", "角速度", "半径"];
  const unitsOf = (p2, { left, right, seat, layer }) => [TURNS[p2 - 1].base * BALLS[left].mass / 8 * seat, TURNS[p2 - 1].base * BALLS[right].mass / 8 * layer * layer];
  const units = value => Number.isInteger(value) ? String(value) : value.toFixed(1);
  // 两个量之比写成最简的样子，左 ∶ 右
  const ratioText = (a, b) => a >= b ? `${Math.round(a / b)} ∶ 1` : `1 ∶ ${Math.round(b / a)}`;
  const spun = time => time < RAMP ? time * time / 2 / RAMP : time - RAMP / 2;
  const LEFT = 172, RIGHT = 406, SLOT_Y = 246, R = 44, FLAT = 0.24, CELL = 9, SCALE_TOP = 62;
  const ballAt = (x, radius, angle) => [n2(x + radius * Math.cos(angle)), n2(SLOT_Y + FLAT * radius * Math.sin(angle))];
  const slotPath = (x, length, angle) => { const [a, b] = ballAt(x, length, angle), [e, f] = ballAt(x, -length, angle); return `M${e} ${f}L${a} ${b}`; };
  const LAYERS = [{ left: 30, right: 30 }, { left: 40, right: 20 }, { left: 45, right: 15 }]; // 塔轮各层的半径，画面单位
  const kinds = { 1: row => row.left === row.right ? "same" : "different", 2: row => String(row.layer), 3: row => String(row.seat) };
  const wanted = { 1: ["same", "different"], 2: ["1", "2", "3"], 3: ["1", "2"] };
  const asks = { 1: "质量相同和质量不同的两种情况都要做。", 2: "三种塔轮组合都要做。", 3: "长槽上的两个位置都要做。" };
  const missing = ({ s, p1 }) => wanted[p1].filter(kind => !s.rows.some(item => kinds[p1](item) === kind));
  const circleLab = {
    id: "centripetalForce", level: "senior", stageName: "高中必修2", menuTitle: "探究向心力大小的表达式", menuMeta: "向心力演示器 · 控制变量 · 比较标尺", block: "力学",
    textbook: [{ book: SOURCE, chapter: "第六章 圆周运动", section: "2 向心力", pages: [28, 29] }],
    keywords: /向心力/,
    require: [/向心力/, /探究|实验|研究|验证|演示器/, /大小|表达式|关系|因素|演示器/],
    forbid: new RegExp(`${EXAM}|圆锥摆|汽车|拱桥|转弯|火车|卫星|行星|地球|绳子|细线|圆盘|砝码|\\d+(?:\\.\\d+)?\\s*(?:m\\/s|rad|cm|m\\b|N|牛|kg|g\\b|r\\/|Hz|s\\b)`),
    supported: /大小|表达式|关系|因素/,
    params: [
      { label: "研究什么", desc: "用控制变量的方法，一次只改一个量", options: FOCUS.map(name => `向心力与${name}的关系`) },
      { label: "手柄转得", desc: "匀速转动手柄的快慢", options: TURNS.map(item => item.name) }
    ],
    example: "研究哪一个关系，例如“探究向心力大小与角速度的关系，手柄转得较慢”",
    of(source) {
      const named = source.match(/(?:与|和|跟|同)\s*(?:小球|物体|球)?的?\s*(质量|角速度|(?:轨道|转动|运动|圆周)?半径)(?!\s*[、，和与及])/);
      return [/向心力的?(?:大小)?\s*(?:与|和|跟|同)/.test(source) && named && !/[、和及]\s*(?:质量|角速度|半径|线速度)/.test(source.slice(source.indexOf(named[1]) + named[1].length)) ? FOCUS.findIndex(name => named[1].includes(name)) + 1 : 1, /较快/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `用向心力演示器探究向心力大小与${FOCUS[p1 - 1]}的关系：匀速转动手柄，转得${TURNS[p2 - 1].name}，保持其他量不变，比较两个标尺露出的格数`,
    setup: () => ({}),
    noteAt: { ratio: "note-calc" },
    initial: () => ({ left: "fe", right: "fe", seat: 1, layer: 1, spin: null, last: null, first: false, rows: [] }),
    act(c, action, value) {
      const { s, p1, p2 } = c;
      if (s.spin && action !== "steady") return { keep: true };
      if (["left", "right", "seat", "layer"].includes(action) && !(s.last && s.pending)) { s[action] = action === "left" || action === "right" ? value : Number(value); s.last = null; s.note = null; return; }
      if (action === "spin" && !s.pending) {
        const changed = [s.left !== s.right && "质量", s.layer > 1 && "角速度", s.seat > 1 && "半径"].filter(Boolean), other = changed.filter(name => name !== FOCUS[p1 - 1]);
        if (other.length) { s.note = { tone: "bad", text: `这次研究${FOCUS[p1 - 1]}，两边的${other.join("、")}要相同。${{ 质量: "换成两个一样的球。", 角速度: "把皮带套在半径相等的两层塔轮上。", 半径: "把长槽里的球放回 A 处。" }[other[0]]}` }; return; }
        const now = { left: s.left, right: s.right, seat: s.seat, layer: s.layer }, [a, b] = unitsOf(p2, now);
        if (Math.max(a, b) > MOST) { s.note = { tone: "bad", text: "这样转，标尺会全部露出来，超出量程。两边都换成质量小的铝球再做。" }; return; }
        s.spin = { ...now, a, b }; s.last = null; s.note = null;
        return { later: "steady", delay: LAST * 1000, motion: true };
      }
      if (action === "steady" && s.spin) {
        s.last = s.spin; s.spin = null;
        const same = s.last.a === s.last.b;
        if (same || s.first) { keepTurn(s); s.note = { tone: "good", text: same ? `转速稳定后，两边标尺露出的格数相同，都是 ${units(s.last.a)} 格。再改变${FOCUS[p1 - 1]}，看有什么变化。` : `转速稳定后，左边露出 ${units(s.last.a)} 格，右边露出 ${units(s.last.b)} 格，已记入表中。` }; }
        else { s.pending = true; s.note = { text: "转速稳定了。数一数两边标尺露出的格数，红、白各算一格。" }; }
        return;
      }
      if (action === "ratio" && s.pending) {
        const { a, b } = s.last, truth = Math.max(a, b) / Math.min(a, b);
        const result = Explore.checkCalc(value, { truth, gap: 0.051, mistakes(read, near) {
          if (near(1 / truth)) return "除反了：用格数多的除以格数少的。";
          if (near(Math.max(a, b)) || near(Math.min(a, b))) return "这是一边的格数。要算两边格数的比值。";
          if (near(Math.max(a, b) - Math.min(a, b))) return "不是相减，是相除。";
          return "红、白各算一格，从上往下数露出的格数，套筒遮住的不算。再用多的除以少的。";
        } });
        if (!result.ok) { s.note = { tone: "bad", text: result.message }; return; }
        s.first = true; s.pending = false; keepTurn(s);
        s.note = { tone: "good", text: `左边 ${units(a)} 格，右边 ${units(b)} 格，向心力之比是 ${ratioText(a, b)}，已记入表中。后面几次由程序照同样的方法记录。` };
      }
    },
    leave(s) { s.spin = null; },
    // 两个槽由皮带带动，同一时刻的转角之比就是角速度之比；标尺露出的格数跟转速的平方成正比
    frame({ s, p2 }, elapsed) {
      if (!s.spin) return null;
      const time = Math.min(elapsed / 1000, LAST), angle = TURNS[p2 - 1].omega * spun(time), rise = Math.min(1, time / RAMP) ** 2, { seat, layer, a, b } = s.spin;
      const [x1, y1] = ballAt(LEFT, R * seat, angle), [x2, y2] = ballAt(RIGHT, R, angle * layer);
      return {
        slotL: { d: slotPath(LEFT, R * 2 + 12, angle) }, slotR: { d: slotPath(RIGHT, R + 12, angle * layer) },
        ballL: `transform: translate(${x1}px, ${y1}px)`, ballR: `transform: translate(${x2}px, ${y2}px)`,
        sleeveL: `transform: translate(0, ${n2(a * rise * CELL)}px)`, sleeveR: `transform: translate(0, ${n2(b * rise * CELL)}px)`,
        handle: { d: `M${LEFT} 372L${n2(LEFT + 30 * Math.cos(angle))} ${n2(372 + 9 * Math.sin(angle))}` }
      };
    },
    waiting(c) {
      const { s, p1 } = c;
      if (!s.rows.length && !s.pending) return "先装好两个球，匀速转动手柄。";
      if (s.pending) return "先算出两边格数的比值。";
      return missing(c).length ? asks[p1] : "";
    },
    questionTitle: "4. 得出结论",
    questions: ({ p1 }) => [
      [
        { key: "law", label: "角速度和半径一定时，向心力的大小", wrap: true, options: [["direct", "跟质量成正比"], ["square", "跟质量的平方成正比"], ["none", "跟质量无关"]], answer: "direct", hint: "质量之比是 3 ∶ 1，向心力之比是多少？" },
        { key: "omega", label: "要使两球的角速度相等，皮带应套在", wrap: true, options: [["equal", "半径相等的两层塔轮上"], ["differ", "半径不等的两层塔轮上"]], answer: "equal", hint: "皮带传动时，两轮边缘的线速度大小相等。" }
      ],
      [
        { key: "law", label: "质量和半径一定时，向心力的大小", wrap: true, options: [["direct", "跟角速度成正比"], ["square", "跟角速度的平方成正比"], ["inverse", "跟角速度成反比"]], answer: "square", hint: "角速度之比是 1 ∶ 2 和 1 ∶ 3 时，向心力之比各是多少？" },
        { key: "belt", label: "左、右塔轮半径之比为 2 ∶ 1 时，左、右角速度之比是", wrap: true, options: [["half", "1 ∶ 2"], ["two", "2 ∶ 1"], ["one", "1 ∶ 1"]], answer: "half", hint: "两轮边缘的线速度大小相等，由 v = ωr，半径大的角速度小。" }
      ],
      [
        { key: "law", label: "质量和角速度一定时，向心力的大小", wrap: true, options: [["direct", "跟半径成正比"], ["inverse", "跟半径成反比"], ["none", "跟半径无关"]], answer: "direct", hint: "半径之比是 2 ∶ 1，向心力之比是多少？" },
        { key: "omega", label: "这时皮带套在半径相等的两层塔轮上，是为了使两球的", wrap: true, options: [["w", "角速度相等"], ["v", "线速度相等"]], answer: "w", hint: "两轮转得一样快时，离转轴远的球线速度更大。" }
      ]
    ][p1 - 1].concat([{ key: "force", label: "小球做圆周运动的向心力由", wrap: true, options: [["arm", "挡板对小球的压力提供"], ["weight", "小球的重力提供"]], answer: "arm", hint: "向心力沿水平方向指向转轴，重力沿什么方向？" }]),
    stage(c) {
      const { s, p2 } = c, now = s.spin || s.last || s, busy = Boolean(s.spin), still = busy || !s.last ? 0 : 1, angle = s.last ? TURNS[p2 - 1].omega * spun(LAST) : 0, belt = LAYERS[now.layer - 1], beltY = 300 + (now.layer - 1) * 16;
      const [a, b] = s.last ? [s.last.a, s.last.b] : [0, 0];
      const place = (x, radius, turn) => { const [left, top] = ballAt(x, radius, turn); return `data-live-style style="transform: translate(${left}px, ${top}px)"`; };
      const scale = x => `${range(MOST).map(index => `<rect class="${index % 2 ? "rl-band-white" : "rl-band-red"}" x="${x - 9}" y="${SCALE_TOP + index * CELL}" width="18" height="${CELL}"/>`).join("")}`;
      const tower = (x, side) => LAYERS.map((item, index) => `<rect class="rl-body" x="${x - item[side]}" y="${293 + index * 16}" width="${item[side] * 2}" height="14" rx="2"/>`).join("");
      const ball = kind => `<circle class="${kind === "fe" ? "rl-iron" : "rl-alu"}" cx="0" cy="-6" r="10"/>`;
      return `<svg class="rl-meter" viewBox="0 14 560 380" role="img" aria-label="向心力演示器。左边长槽里是${BALLS[now.left].name}，在${now.seat === 1 ? "A 处，离转轴 r" : "B 处，离转轴 2r"}；右边短槽里是${BALLS[now.right].name}，离转轴 r。左右塔轮半径之比 ${now.layer} 比 1。${s.last ? `左边标尺露出 ${units(a)} 格，右边露出 ${units(b)} 格` : "标尺没有露出"}">
        <text class="rl-caption" x="14" y="34">模拟数据</text><text class="rl-caption" x="${LEFT}" y="52" text-anchor="middle">标尺</text><text class="rl-caption" x="${RIGHT}" y="52" text-anchor="middle">标尺</text>
        <path class="rl-metal rl-metal-thin" d="M${LEFT} ${SLOT_Y}V372M${RIGHT} ${SLOT_Y}V346"/>${tower(LEFT, "left")}${tower(RIGHT, "right")}
        ${part("belt", `<path class="rl-belt" d="M${LEFT - belt.left} ${beltY - 4}H${RIGHT + belt.right}M${LEFT - belt.left} ${beltY + 4}H${RIGHT + belt.right}"/>`, "g")}
        <text class="rl-caption" x="${(LEFT + RIGHT) / 2}" y="284" text-anchor="middle">皮带</text><text class="rl-caption" x="${LEFT - 54}" y="322" text-anchor="end">变速塔轮</text>
        <path class="rl-metal" data-part="handle" d="M${LEFT} 372L${LEFT + 30} 372"/><text class="rl-caption" x="${LEFT + 46}" y="380">手柄</text>
        <path class="rl-slot-line" data-part="slotL" d="${slotPath(LEFT, R * 2 + 12, angle)}"/><path class="rl-slot-line" data-part="slotR" d="${slotPath(RIGHT, R + 12, angle * (s.last?.layer || 1))}"/>
        ${part("ballL", part("ballLShape", ball(now.left), "g"), "g", place(LEFT, R * now.seat, angle))}${part("ballR", part("ballRShape", ball(now.right), "g"), "g", place(RIGHT, R, angle * (s.last?.layer || 1)))}
        ${scale(LEFT)}${scale(RIGHT)}
        <clipPath id="sleeveClip"><rect x="120" y="${SCALE_TOP}" width="360" height="${MOST * CELL + 40}"/></clipPath>
        <g clip-path="url(#sleeveClip)">${part("sleeveL", `<rect class="rl-sleeve" x="${LEFT - 14}" y="${SCALE_TOP}" width="28" height="${MOST * CELL + 40}" rx="3"/>`, "g", `data-live-style style="transform: translate(0, ${n2(a * CELL)}px)"`)}${part("sleeveR", `<rect class="rl-sleeve" x="${RIGHT - 14}" y="${SCALE_TOP}" width="28" height="${MOST * CELL + 40}" rx="3"/>`, "g", `data-live-style style="transform: translate(0, ${n2(b * CELL)}px)"`)}</g>
        <text class="rl-caption" x="${LEFT - 22}" y="206" text-anchor="end">套筒</text>
        ${part("where", busy || still ? "" : `<text class="rl-force-text" x="${n2(LEFT + R * now.seat)}" y="276" text-anchor="middle">${now.seat === 1 ? "A" : "B"}</text><text class="rl-force-text" x="${RIGHT + R}" y="276" text-anchor="middle">C</text>`, "g")}
        <text class="rl-caption" x="${LEFT - 104}" y="250" text-anchor="end">长槽</text><text class="rl-caption" x="${RIGHT + 66}" y="250">短槽</text>
      </svg>`;
    },
    panel(c) {
      const { s, p1 } = c, busy = Boolean(s.spin), off = busy || Boolean(s.pending) || s.solved, enough = !missing(c).length;
      const ball = [["fe", "钢球"], ["al", "铝球"]];
      return `${part("set", `<h4>1. 装好两个球和皮带</h4><p class="rl-help">研究向心力与${FOCUS[p1 - 1]}的关系，其他两个量左右要相同。钢球、铝球体积相同，质量之比 3 ∶ 1。</p>${row("left", "长槽放", ball, s.left, off)}${row("right", "短槽放", ball, s.right, off)}${row("seat", "长槽的球", [["1", "在 A（r）"], ["2", "在 B（2r）"]], String(s.seat), off)}${row("layer", "塔轮半径", [["1", "1 ∶ 1"], ["2", "2 ∶ 1"], ["3", "3 ∶ 1"]], String(s.layer), off)}<p class="rl-help rl-tip">短槽的球在 C 处，离转轴 r。塔轮半径按左 ∶ 右写。</p>`)}
        ${part("spin", `<h4>2. 匀速转动手柄</h4><div class="rl-actions">${button("spin", busy ? "正在转动…" : "匀速转动手柄", { primary: !enough, disabled: off })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("ratio", s.pending ? `<p class="rl-help">标尺露出的格数跟小球受的向心力成正比。算出两边格数的比值：多的除以少的。</p>${Explore.calcForm("ratio", { label: "比值", unit: "" })}` : "")}
        ${Explore.noteBox(s, "note-calc")}
        ${part("record", Explore.step("3. 比较向心力", s.rows.length, Explore.table(["质量<br>之比", "半径<br>之比", "角速度<br>之比", "格数", "向心力<br>之比"], s.rows.map(item => [ratioText(BALLS[item.left].mass, BALLS[item.right].mass), ratioText(item.seat, 1), ratioText(1, item.layer), `${units(item.a)}，${units(item.b)}`, ratioText(item.a, item.b)])) + '<p class="rl-help rl-tip">表中都是左 ∶ 右。</p>', "转动以后，结果会列在这里。"))}`;
    },
    solution({ p1, p2 }) {
      const all = FOCUS.every((_, index) => index + 1 === p1 || [1, 2].some(speed => Reading.peek("centripetalForce", index + 1, speed)?.solved));
      const end = all ? "三个实验合起来看，向心力的大小可以表示为 F = mω²r。" : "再研究另外两个量，就能得出完整的表达式。";
      return [
        `角速度和半径一定时，向心力的大小跟质量成正比。皮带套在半径相等的两层塔轮上，两球的角速度就相等。${end}`,
        `质量和半径一定时，向心力的大小跟角速度的平方成正比：角速度之比是 1 ∶ 2、1 ∶ 3 时，向心力之比是 1 ∶ 4、1 ∶ 9。${end}`,
        `质量和角速度一定时，向心力的大小跟半径成正比。${end}`
      ][p1 - 1] + (p2 === 2 ? "手柄转得快慢不同，两边的比值不变。" : "");
    },
    law: "控制变量",
    facts: ({ s, p1 }) => [["做了", `${s.rows.length} 次`], ["研究的量", FOCUS[p1 - 1]]],
    intro: "先装好两个球和皮带，再匀速转动手柄，比较两边标尺露出的格数。",
    how: "控制变量", howDetail: "标尺露出的格数跟小球受的向心力成正比",
    readout: "一次只改变一个量",
    context: ({ s, p1 }) => `学生在用向心力演示器做“探究向心力大小的表达式”，这次研究向心力与${FOCUS[p1 - 1]}的关系，数据是模拟的，已记录 ${s.rows.length} 次：${s.rows.map(item => `质量比 ${ratioText(BALLS[item.left].mass, BALLS[item.right].mass)}、半径比 ${ratioText(item.seat, 1)}、角速度比 ${ratioText(1, item.layer)}，格数 ${units(item.a)} 和 ${units(item.b)}`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["装球和皮带", "两个球分别放进长槽和短槽，皮带套在选好的塔轮上", "只让要研究的那个量不同。"],
        ["匀速转动", "匀速转动手柄，两个槽随塔轮转动，等标尺稳定", "横臂的挡板挤压小球，使它做匀速圆周运动。"],
        ["比较格数", "数出两边标尺露出的格数，算出比值", "标尺只能粗略比较大小。"],
        ["得出结论", model.s.solved ? model.conclusion : "改变要研究的量，再做几次，看向心力怎样变化", "还要研究另外两个量，才能得出完整的表达式。"]
      ],
      mentor: "皮带套在<strong>半径不同</strong>的两层塔轮上，哪一边转得快？",
      hint: "小提示：两轮边缘的<strong>线速度大小相等</strong>，再由 v = ωr 比较。",
      challenge: ["试试看：接着研究<strong>角速度</strong>，向心力之比还和它相等吗？", "试试看：接着研究<strong>半径</strong>，保持角速度相等。", "试试看：手柄<strong>转得快些</strong>，两边格数的比值变不变？"][model.p1 - 1]
    })
  };
  // 记下一次；同样的装法只留一行
  function keepTurn(s) {
    const same = item => ["left", "right", "seat", "layer"].every(key => item[key] === s.last[key]);
    s.rows = [...s.rows.filter(item => !same(item)), s.last];
  }

  kit.register({ [throwLab.id]: Explore.define(throwLab), [circleLab.id]: Explore.define(circleLab) });
  window.MasterLabCurve = Object.freeze({ projectile: throwLab, circle: circleLab, pointsOf, markAt, unitsOf, levelOf, dropTime, HEIGHTS });
})();
