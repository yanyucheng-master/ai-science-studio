/* 高中选择性必修第一册两个光学测量实验（2027-01-02）：测量玻璃的折射率；用双缝干涉测量光的波长。
   教材依据：第四章第1节 87、88 页（两面平行的玻璃砖，描出两边 a、a′，插大头针 A、B，
   隔着玻璃砖观察，插 C 挡住 A、B 的像，插 D 挡住前三个，画出光路，测入射角和折射角）；
   第4节 101～103 页（光源、滤光片、单缝、双缝、遮光筒、毛玻璃屏、测量头；先调光束沿轴线，单缝与双缝平行；
   分划板中心刻线对齐亮条纹中心，测 n 条亮条纹间的距离 a，Δx = a/(n−1)，λ = dΔx/l；换滤光片、换双缝再比较）。
   数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  const Graph = window.MasterLabGraph;
  if (!kit || !Explore || !Graph) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const round = (value, places) => Number(value.toFixed(places));
  const wide = html => html.replace('class="rl-row"', 'class="rl-row rl-row-wrap"');
  const show = visible => `data-live-style style="${visible ? "" : "display: none"}"`;
  const SOURCE = "人教版 物理 选择性必修第一册";
  const EXAM = "如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|误差|原因|判断|求(?!出)|计算|已知|传感器";

  /* ================= 测量玻璃的折射率 ================= */
  const RAD = Math.PI / 180;
  const GLASS = [{ name: "甲", n: 1.52 }, { name: "乙", n: 1.66 }], FIRST = [30, 45, 60];
  const ANGLES = [20, 30, 40, 45, 60, 70], NEED = 5;
  const sin = deg => Math.sin(deg * RAD);
  // 量角器读到 0.5°；折射角由折射定律算出，带不超过 0.3° 的误差
  const refracted = (p1, angle) => Math.asin(sin(angle) / GLASS[p1 - 1].n) / RAD;
  const measured = (p1, angle) => Math.round((refracted(p1, angle) + (Reading.series(`refractiveIndex-${p1}`, angle)() - 0.5) * 0.6) * 2) / 2;
  const TOP = 168, LOW = 288, ENTER = 210, FAR = 116, NEAR = 62; // 玻璃砖两边的纵坐标、入射点、大头针到界面的距离
  const MOVE = 9; // 视线偏一格在画面上的距离
  function pathOf(p1, angle) {
    const inner = refracted(p1, angle), out = ENTER + (LOW - TOP) * Math.tan(inner * RAD), dx = Math.sin(angle * RAD), dy = Math.cos(angle * RAD);
    const before = length => [n2(ENTER - dx * length), n2(TOP - dy * length)], after = length => [n2(out + dx * length), n2(LOW + dy * length)];
    return { inner, out: n2(out), a: before(FAR), b: before(NEAR - 14), c: after(NEAR - 22), d: after(FAR - 14), before, after };
  }
  const offsetOf = p1 => p1 === 1 ? 4 : -4; // 眼睛、大头针 D 一开始偏开的格数
  const glassPlot = ({ s, p1 }) => {
    const points = s.rows.map(item => [round(sin(item.inner), 3), round(sin(item.angle), 3)]), slope = Graph.slopeOf(s.turn, 0.7, 1), fit = Graph.fit(points, slope);
    return { slope, fit, best: Graph.bestSlope(points), svg: Graph.paper({ x: { name: "sin θ₂", step: 0.1, max: 0.7, places: 1 }, y: { name: "sin θ₁", step: 0.2, max: 1, places: 1 }, points, slope, label: `sin θ₁ 随 sin θ₂ 变化的图像，有 ${points.length} 个点，玻璃砖${GLASS[p1 - 1].name}` }) };
  };
  const glassLab = {
    id: "refractiveIndex", level: "senior", stageName: "选择性必修1", menuTitle: "测量玻璃的折射率", menuMeta: "插大头针 · 画光路 · sin θ₁–sin θ₂ 图像", block: "光学", badge: "测量实验",
    textbook: [{ book: SOURCE, chapter: "第四章 光", section: "1 光的折射", pages: [87, 88] }],
    keywords: /折射率/,
    require: [/折射率/, /测|实验/, /玻璃|折射率的(?:测量|测定|实验)/],
    forbid: new RegExp(`${EXAM}|水的|液体|酒精|油|全反射|半圆|三棱镜|光纤|光导|临界|激光|光速|传播速度|\\d+(?:\\.\\d+)?\\s*(?:cm|mm|m\\b|nm)|√`),
    supported: /折射率|测量|测定/,
    params: [
      { label: "玻璃砖", desc: "两块玻璃砖的材料不同", options: GLASS.map(item => `玻璃砖${item.name}`) },
      { label: "第一次的入射角", desc: "后面几次再换别的角度", options: FIRST.map(angle => `${angle}°`) }
    ],
    example: "玻璃砖和第一次的入射角，例如“测量玻璃砖乙的折射率，第一次的入射角取 45°”",
    tokens: ["angle"], used: (p1, p2) => [{ cls: "angle", value: FIRST[p2 - 1] }],
    of(source) {
      const angle = source.match(/(\d+(?:\.\d+)?)\s*(?:°|度)/);
      return [/玻璃砖?\s*乙/.test(source) ? 2 : 1, angle ? FIRST.indexOf(Number(angle[1])) + 1 : 1];
    },
    ask: (p1, p2) => `测量玻璃的折射率：用两面平行的玻璃砖${GLASS[p1 - 1].name}，第一次的入射角取 ${FIRST[p2 - 1]}°，插大头针确定光路，测出入射角和折射角，改变入射角重复实验，由图像得出折射率`,
    setup: (p1, p2) => ({ first: FIRST[p2 - 1] }),
    noteAt: { angle: "note", pins: "note", eye: "note-see", pinC: "note-see", dee: "note-see", pinD: "note-see", lift: "note-see", which: "note-angle", ratio: "note-angle", more: "note-more", index: "note-more" },
    initial: ({ p1, setup }) => ({ drawn: false, gap: "", pinned: false, angle: setup.first, eye: offsetOf(p1), c: false, dee: -offsetOf(p1), d: false, lifted: false, which: "", ratio: false, rows: [], turn: Graph.TURN.start, index: false }),
    act(c, action, value) {
      const { s, p1, setup } = c;
      if (action === "edges" && !s.drawn) { s.drawn = true; s.note = { tone: "good", text: "白纸上描出了玻璃砖的两个边 a 和 a′。画线时不要把玻璃砖的光学面当尺子用。" }; return; }
      if (action === "gap" && s.drawn && !s.pinned) { s.gap = value; s.note = null; return; }
      if (action === "pins" && s.drawn && !s.pinned) {
        if (!s.gap) { s.note = { tone: "bad", text: "先选 A、B 两针隔多远。" }; return; }
        if (s.gap === "close") { s.note = { tone: "bad", text: "两针靠得太近，针稍微插偏一点，画出的光线方向就偏很多。隔远一些。" }; return; }
        s.pinned = true;
        s.note = { tone: "good", text: `大头针 A、B 确定了入射光线 AO，入射角是 ${setup.first}°。再到玻璃砖的另一侧去看。` };
        return;
      }
      if (action === "eye" && s.pinned && !s.c) { s.eye = value; s.note = null; return; }
      if (action === "pinC" && s.pinned && !s.c) {
        if (s.eye !== 0) { s.note = { tone: "bad", text: "透过玻璃砖看，A、B 的像还没有重合。移动眼睛，直到 B 把 A 挡住，再插 C。" }; return; }
        s.c = true; s.note = { tone: "good", text: "从这里看，C 把 A、B 的像都挡住了。再插 D。" }; return;
      }
      if (action === "dee" && s.c && !s.d) { s.dee = value; s.note = null; return; }
      if (action === "pinD" && s.c && !s.d) {
        if (s.dee !== 0) { s.note = { tone: "bad", text: "D 没有挡住 C 和 A、B 的像，这四个点不在同一条光路上。移动 D 再看。" }; return; }
        s.d = true; s.note = { tone: "good", text: "D 把前三个都挡住了。C、D 确定了从玻璃砖射出的光线。" }; return;
      }
      if (action === "lift" && s.d && !s.lifted) { s.lifted = true; s.note = { tone: "good", text: "移开玻璃砖和大头针，连接 AB、CD，交 a 于 O，交 a′ 于 O′，OO′ 就是玻璃中的折射光线。过 O 点画出法线。" }; return; }
      if (action === "which" && s.lifted && s.which !== "normal") {
        s.which = value;
        s.note = value === "normal" ? { tone: "good", text: `量得入射角 θ₁ = ${setup.first.toFixed(1)}°，折射角 θ₂ = ${measured(p1, setup.first).toFixed(1)}°。` } : { tone: "bad", text: "折射角是折射光线和法线的夹角，不是和界面的夹角。" };
        return;
      }
      if (action === "ratio" && s.which === "normal" && !s.ratio) {
        const one = setup.first, two = measured(p1, one), truth = sin(one) / sin(two), result = Explore.checkCalc(value, { truth, gap: 0.011, mistakes(read, near) {
          if (near(one / two)) return "不是角度之比，是两个角的正弦之比。";
          if (near(1 / truth)) return "除反了：n = sin θ₁ ÷ sin θ₂，光从空气射入玻璃，n 大于 1。";
          if (near(Math.cos(one * RAD) / Math.cos(two * RAD)) || near(Math.cos(two * RAD) / Math.cos(one * RAD))) return "要用正弦，不是余弦。";
          if (near(Math.sin(one) / Math.sin(two)) || near(Math.abs(Math.sin(one) / Math.sin(two)))) return "计算器要设成角度制。";
          return `n = sin ${one}° ÷ sin ${two.toFixed(1)}°，保留两位小数。`;
        } });
        s.ratio = result.ok;
        if (result.ok) s.rows = [{ angle: one, inner: two }];
        s.note = result.ok ? { tone: "good", text: `n = sin ${one}° / sin ${two.toFixed(1)}° ≈ ${truth.toFixed(2)}。只测一次误差较大，再换几个入射角。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "more" && s.ratio && !s.index) {
        const angle = Number(value);
        s.angle = angle;
        if (s.rows.some(item => item.angle === angle)) { s.note = { text: "这个入射角已经测过了，图上是它的光路。" }; return; }
        s.rows = [...s.rows, { angle, inner: measured(p1, angle) }].sort((a, b) => a.angle - b.angle);
        s.note = { tone: "good", text: `入射角 ${angle}° 时，照同样的方法插针画光路，折射角是 ${measured(p1, angle).toFixed(1)}°。` };
        return;
      }
      if (action === "turn" && s.rows.length >= NEED && !s.index) { s.turn = value; return; }
      if (action === "index" && s.rows.length >= NEED && !s.index && glassPlot(c).fit.ok) {
        const truth = glassPlot(c).best, result = Explore.checkCalc(value, { truth, gap: truth * 0.028, mistakes(read, near) {
          if (near(1 / truth)) return "除反了：斜率是纵坐标 sin θ₁ 除以横坐标 sin θ₂。";
          return "在直线上取一个离原点远的点，用它的 sin θ₁ 除以 sin θ₂。";
        } });
        s.index = result.ok;
        s.note = result.ok ? { tone: "good", text: `图线的斜率约为 ${truth.toFixed(2)}。` } : { tone: "bad", text: result.message };
      }
    },
    waiting(c) {
      const { s } = c;
      if (!s.d) return s.pinned ? "先插好大头针 C 和 D。" : "先描出玻璃砖的两边，插好大头针 A、B。";
      if (!s.ratio) return "先画出光路，量出两个角，算一次折射率。";
      if (s.rows.length < NEED) return `再换几个入射角，至少测 ${NEED} 组（已有 ${s.rows.length} 组）。`;
      if (!glassPlot(c).fit.ok) return "转动直线，使数据点均匀地分布在它的两侧。";
      return s.index ? "" : "再求出图线的斜率。";
    },
    questionTitle: "5. 得出结论",
    questions: () => [
      { key: "law", label: "入射角改变时，不变的是", wrap: true, options: [["sine", "sin θ₁ 与 sin θ₂ 之比"], ["angle", "θ₁ 与 θ₂ 之比"], ["minus", "θ₁ 与 θ₂ 之差"]], answer: "sine", hint: "哪两个量画出的图线是过原点的直线？" },
      { key: "slope", label: "这条图线的斜率表示", wrap: true, options: [["n", "玻璃的折射率"], ["one", "玻璃折射率的倒数"]], answer: "n", hint: "纵轴是空气中的角，横轴是玻璃中的角，n = sin θ₁ / sin θ₂。" },
      { key: "side", label: "射出玻璃砖的光线与入射光线", wrap: true, options: [["par", "平行，但发生了侧移"], ["same", "在同一条直线上"], ["cross", "不平行"]], answer: "par", hint: "看图中 AO 和 O′D 的方向。" }
    ],
    stage(c) {
      const { s, p1 } = c, way = pathOf(p1, s.angle), pin = ([x, y], name, side = 1) => `<circle class="rl-pin" cx="${x}" cy="${y}" r="4.5"/><text class="rl-force-text" x="${n2(x + 12 * side)}" y="${n2(y + 5)}" text-anchor="${side > 0 ? "start" : "end"}">${name}</text>`;
      const along = (at, off) => { const dx = Math.cos(s.angle * RAD), dy = -Math.sin(s.angle * RAD); return [n2(at[0] + dx * off * MOVE / 3), n2(at[1] + dy * off * MOVE / 3)]; }; // 垂直于光线方向移开
      const sight = way.after(150), from = along(way.after(18), s.eye), to = along(sight, s.eye);
      // 眼睛看到的：A、B 的像（越远的针随视线偏得越多），前面是 C、D
      const seen = (off, tall, tone) => `<path class="${tone}" d="M${n2(448 + off)} ${96 - tall}V96"/>`;
      const view = !s.pinned ? "" : s.c && !s.d ? seen(0, 62, "rl-seen-far") + seen(0, 46, "rl-seen-near") + seen(s.dee * 6, 34, "rl-seen-now") : s.c ? seen(0, 62, "rl-seen-now") : seen(s.eye * 11, 62, "rl-seen-far") + seen(s.eye * 6, 46, "rl-seen-near");
      const arcR = 40, first = s.lifted || s.rows.length;
      const arc = (angle, down) => { const a = angle * RAD, k = down ? 1 : -1; return `<path class="rl-angle" d="M${ENTER} ${TOP + k * arcR}A${arcR} ${arcR} 0 0 0 ${n2(ENTER + k * arcR * Math.sin(a))} ${n2(TOP + k * arcR * Math.cos(a))}"/>`; };
      return `<svg class="rl-meter" viewBox="0 0 560 420" role="img" aria-label="白纸上的玻璃砖${GLASS[p1 - 1].name}${s.pinned ? "，一侧插着大头针 A、B" : ""}${s.c ? "，另一侧插着 C" : ""}${s.d ? "和 D" : ""}${first ? `，已画出入射角 ${s.angle} 度时的光路` : ""}">
        <rect class="rl-sheet" x="14" y="14" width="532" height="392"/><text class="rl-caption" x="534" y="394" text-anchor="end">模拟数据</text>
        ${part("glass", first ? "" : `<rect class="rl-glass" x="96" y="${TOP}" width="330" height="${LOW - TOP}"/><text class="rl-caption" x="414" y="${TOP + 66}" text-anchor="end">玻璃砖${GLASS[p1 - 1].name}</text>`, "g")}
        ${part("edges", s.drawn ? `<path class="rl-edge" d="M70 ${TOP}H452M70 ${LOW}H452"/><text class="rl-force-text" x="460" y="${TOP + 6}">a</text><text class="rl-force-text" x="460" y="${LOW + 6}">a′</text>` : "", "g")}
        ${part("rays", first ? `<path class="rl-ray-in" d="M${way.before(150).join(" ")}L${ENTER} ${TOP}"/><path class="rl-ray-out" d="M${ENTER} ${TOP}L${way.out} ${LOW}"/><path class="rl-ray-in" d="M${way.out} ${LOW}L${way.after(s.angle > 60 ? 130 : 112).join(" ")}"/>
          <path class="rl-guide" d="M${ENTER} ${TOP - 96}V${TOP + 84}"/><text class="rl-caption" x="${ENTER + 6}" y="${TOP - 84}">N</text><text class="rl-caption" x="${ENTER - 6}" y="${TOP + 84}" text-anchor="end">N′</text>${arc(s.angle, false)}${arc(way.inner, true)}
          <text class="rl-force-text" x="${n2(ENTER - 62 * Math.sin(s.angle * RAD / 2))}" y="${n2(TOP - 56 * Math.cos(s.angle * RAD / 2))}" text-anchor="middle">θ₁</text><text class="rl-force-text" x="${n2(ENTER + 62 * Math.sin(way.inner * RAD / 2))}" y="${n2(TOP + 62)}" text-anchor="middle">θ₂</text>
          <text class="rl-force-text" x="${ENTER + 8}" y="${TOP - 8}">O</text><text class="rl-force-text" x="${way.out + 10}" y="${LOW - 8}">O′</text>` : s.pinned ? `<path class="rl-guide" d="M${way.before(150).join(" ")}L${ENTER} ${TOP}"/>` : "", "g")}
        ${part("pinsAB", s.pinned ? pin(way.a, "A", -1) + pin(way.b, "B", -1) : "", "g")}
        ${part("sight", s.pinned && !s.lifted ? `${!s.c ? `<path class="rl-sight" d="M${from.join(" ")}L${to.join(" ")}"/>` : ""}<g transform="translate(${!s.c ? to.join(" ") : sight.join(" ")})"><path class="rl-eye" d="M-15 0Q0 -12 15 0Q0 12 -15 0Z"/><circle class="rl-pupil" r="5"/></g>` : "", "g")}
        ${part("pinsCD", `${s.c ? pin(way.c, "C") : ""}${s.d ? pin(way.d, "D") : s.c ? pin(along(way.d, s.dee), "D?") : ""}`, "g")}
        ${part("view", s.pinned && !s.lifted ? `<rect class="rl-lens-back" x="368" y="24" width="168" height="84" rx="10"/>${view}<rect class="rl-lens-frame" x="368" y="24" width="168" height="84" rx="10"/><text class="rl-caption" x="452" y="128" text-anchor="middle">眼睛看到的</text>` : "", "g")}
      </svg>`;
    },
    panel(c) {
      const { s, p1, setup } = c, enough = s.rows.length >= NEED, graph = enough ? glassPlot(c) : null;
      return `${part("set", `<h4>1. 放玻璃砖，插大头针 A、B</h4>${s.drawn ? (s.pinned ? '<p class="rl-help">A、B 已插好。</p>' : `${row("gap", "两针相隔", [["close", "约 1 cm"], ["far", "约 5 cm"]], s.gap)}<div class="rl-actions rl-submit">${button("pins", "插上 A、B", { primary: true })}</div>`) : `<p class="rl-help">木板上铺白纸，放好玻璃砖。</p><div class="rl-actions">${button("edges", "描出两个边 a、a′", { primary: true })}</div>`}`)}
        ${Explore.noteBox(s)}
        ${part("see", Explore.step("2. 隔着玻璃砖观察，插 C、D", s.pinned, s.d ? "" : `<p class="rl-help">${s.c ? "移动 D，使它把前三个都挡住。" : "移动眼睛，使 B 的像把 A 的像挡住。"}右上角是眼睛看到的样子。</p>`, "插好 A、B 以后再看。"))}
        ${part("eyeSlide", s.pinned && !s.c ? slider("eye", "眼睛左右", { min: -8, max: 8, value: s.eye }) : "")}
        ${part("deeSlide", s.c && !s.d ? slider("dee", "D 左右", { min: -8, max: 8, value: s.dee }) : "")}
        ${part("pinning", s.pinned && !s.lifted ? `<div class="rl-actions">${!s.c ? button("pinC", "插上 C", { primary: true }) : !s.d ? button("pinD", "插上 D", { primary: true }) : button("lift", "移开玻璃砖，画光路", { primary: true })}</div>` : "")}
        ${Explore.noteBox(s, "note-see")}
        ${part("angles", Explore.step("3. 测入射角和折射角", s.lifted, s.ratio ? "" : `${wide(row("which", "折射角是", [["face", "OO′ 与界面 a 的夹角"], ["normal", "OO′ 与法线的夹角"]], s.which, s.which === "normal"))}${s.which === "normal" ? `<p class="rl-help rl-tip">θ₁ = ${setup.first.toFixed(1)}°，θ₂ = ${measured(p1, setup.first).toFixed(1)}°。用这一组数据算出折射率，保留两位小数。</p>${Explore.calcForm("ratio", { label: "n", unit: "" })}` : ""}`, "画出光路以后再测。"))}
        ${Explore.noteBox(s, "note-angle")}
        ${part("more", Explore.step("4. 换几个入射角，画图像", s.ratio, `${wide(row("more", "入射角", ANGLES.map(angle => [String(angle), `${angle}°`]), String(s.angle), s.index))}${Explore.table(["θ₁", "θ₂", "sin θ₁", "sin θ₂"], s.rows.map(item => [`${item.angle.toFixed(1)}°`, `${item.inner.toFixed(1)}°`, sin(item.angle).toFixed(3), sin(item.inner).toFixed(3)]))}`, "算出第一次以后再做。"))}
        ${part("graph", graph ? `${graph.svg}<p class="rl-help">${graph.fit.text}</p>` : "")}
        ${part("turnSlide", graph ? slider("turn", "转动直线", { min: Graph.TURN.min, max: Graph.TURN.max, value: s.turn, disabled: s.index }) : "")}
        ${part("slope", graph?.fit.ok && !s.index ? `<p class="rl-help">求出图线的斜率，保留两位小数。</p>${Explore.calcForm("index", { label: "斜率", unit: "" })}` : "")}
        ${Explore.noteBox(s, "note-more")}`;
    },
    solution: c => `入射角改变时，sin θ₁ 与 sin θ₂ 之比不变，图线是过原点的直线，它的斜率就是玻璃的折射率。玻璃砖${GLASS[c.p1 - 1].name}的折射率 n ≈ ${glassPlot(c).best.toFixed(2)}。两界面平行时，射出的光线与入射光线平行，但发生了侧移。两针隔得远一些、入射角不太小，误差就小一些。`,
    law: "n = sin θ₁ / sin θ₂",
    facts: c => [["折射率 n", `约 ${glassPlot(c).best.toFixed(2)}`], ["测了", `${c.s.rows.length} 组`]],
    intro: "先插大头针确定光路，再测入射角和折射角，算出玻璃的折射率。",
    how: "用大头针确定光路", howDetail: "角度都从法线量起",
    readout: "换几个入射角，看什么不变",
    context: ({ s, p1 }) => `学生在做“测量玻璃的折射率”（插针法，两面平行的玻璃砖${GLASS[p1 - 1].name}），数据是模拟的。${s.d ? "四枚大头针已插好" : s.pinned ? "已插好 A、B，正在插 C、D" : "还没有插针"}；已测 ${s.rows.length} 组：${s.rows.map(item => `θ1=${item.angle}°、θ2=${item.inner}°`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["插 A、B", "描出玻璃砖的两边，在一侧插两枚大头针，确定入射光线", "两针隔远一些，方向才准。"],
        ["插 C、D", "在另一侧透过玻璃砖看，C 挡住 A、B 的像，D 把前三个都挡住", "看的是大头针的像，不是从玻璃砖上方看到的针。"],
        ["画光路，量角", "移开玻璃砖，连出 AO、OO′、O′D，作法线，量出入射角和折射角", "两个角都是光线和法线的夹角。"],
        ["得出结论", model.s.solved ? model.conclusion : "换几个入射角，画出 sin θ₁–sin θ₂ 图像", "画图像能减小偶然误差。"]
      ],
      mentor: "入射角越大，射出的光线<strong>侧移</strong>得越多还是越少？",
      hint: "小提示：换几个<strong>入射角</strong>，看图中 O′D 离 AO 的延长线有多远。",
      challenge: model.p1 === 1 ? "试试看：换成<strong>玻璃砖乙</strong>，同样的入射角，折射角变大还是变小？" : "试试看：换回<strong>玻璃砖甲</strong>，图线变陡还是变平？"
    })
  };

  /* ================= 用双缝干涉测量光的波长 ================= */
  const LIGHTS = [
    { key: "red", name: "红色", nm: 650, tone: "#e0281c" }, { key: "green", name: "绿色", nm: 540, tone: "#22b14c" }, { key: "blue", name: "蓝色", nm: 460, tone: "#2b62f0" }
  ];
  const SLITS = [0.18, 0.36], LONG = 700, WHOLE = 785; // 双缝间距 mm；双缝到屏、单缝到屏的距离 mm
  const gapOf = (light, slit) => LIGHTS[light].nm * 1e-6 * LONG / SLITS[slit]; // 相邻亮条纹的间距，mm
  const SPAN = 16, TOL = 0.055, LEAST = 4; // 手轮的范围（mm）；对齐允许的偏差；至少隔 4 个间距
  const originOf = (light, slit) => round(1.1 + (Reading.series("doubleSlit", light * 2 + slit)() * 0.5 + 0.2) * gapOf(light, slit), 2);
  // 手轮在 x 处时，离它最近的亮条纹：{ index, off }
  const nearest = (light, slit, x) => { const gap = gapOf(light, slit), index = Math.round((x - originOf(light, slit)) / gap); return { index, off: x - originOf(light, slit) - index * gap }; };
  const ZOOM = 30, FIELD = { x: 40, y: 226, width: 480, height: 110 };
  const clearOf = s => Math.max(0, 1 - Math.abs(s.tilt) * 0.3); // 条纹的清楚程度：单缝与双缝平行时最清楚
  const ready = s => s.height === 0 && s.placed && s.tilt === 0 && s.filter;
  const waveLab = {
    id: "doubleSlit", level: "senior", stageName: "选择性必修1", menuTitle: "用双缝干涉测量光的波长", menuMeta: "调光路 · 转手轮测条纹 · 算波长", block: "光学", badge: "测量实验",
    textbook: [{ book: SOURCE, chapter: "第四章 光", section: "4 实验：用双缝干涉测量光的波长", pages: [101, 102, 103] }],
    keywords: /双缝/,
    require: [/双缝/, /测量|测定|测出|测光|实验/, /波长/],
    forbid: new RegExp(`${EXAM}|激光|薄膜|劈尖|衍射|单色光照射|第\\s*\\d+\\s*条|\\d+(?:\\.\\d+)?\\s*(?:nm|cm|m\\b|Hz)`),
    supported: /波长|双缝|测量|测定/,
    params: [
      { label: "滤光片", desc: "先测这种颜色的光", options: LIGHTS.map(item => item.name) },
      { label: "双缝间的距离", desc: "器材上已标明", options: SLITS.map(d => `${d.toFixed(2)} mm`) }
    ],
    example: "滤光片和双缝间的距离，例如“用双缝干涉测量光的波长，用绿色滤光片，双缝间的距离为 0.36mm”",
    tokens: ["length"], used: (p1, p2) => [{ cls: "length", value: SLITS[p2 - 1] / 1000 }],
    of(source) {
      const slit = source.match(/(\d+(?:\.\d+)?)\s*(?:mm|毫米)/), color = LIGHTS.findIndex(item => new RegExp(`${item.name[0]}(?:色|光)`).test(source));
      return [Math.max(0, color) + 1, slit ? SLITS.findIndex(d => Math.abs(d - Number(slit[1])) < 1e-9) + 1 : 1];
    },
    ask: (p1, p2) => `用双缝干涉测量光的波长：用${LIGHTS[p1 - 1].name}滤光片，双缝间的距离为 ${SLITS[p2 - 1].toFixed(2)}mm，调好光路，用测量头测出条纹间的距离，算出波长，再换滤光片和双缝比较`,
    setup: (p1, p2) => ({ light: LIGHTS[p1 - 1], d: SLITS[p2 - 1] }),
    noteAt: { lamp: "note", height: "note", place: "note", tilt: "note", filter: "note", span: "note-wheel", wheel: "note-wheel", mark: "note-wheel", gap: "note-calc", wave: "note-calc", light: "note-more", slit: "note-more" },
    initial: ({ p1, p2 }) => ({ lamp: false, height: p2 === 1 ? 3 : -3, placed: false, tilt: p1 === 2 ? -3 : 3, filter: false, span: "", wheel: 0, marks: [], gap: false, wave: false, light: p1 - 1, slit: p2 - 1, rows: [] }),
    act(c, action, value) {
      const { s, p1, p2, setup } = c, light = p1 - 1, slit = p2 - 1, real = gapOf(light, slit);
      if (action === "lamp" && !s.lamp) { s.lamp = true; s.note = { text: "先取下双缝。调节光源的高度，使光束沿遮光筒的轴线把屏照亮。" }; return; }
      if (action === "height" && !s.placed) { s.height = value; s.note = null; return; }
      if (action === "place" && !s.placed) {
        if (!s.lamp) { s.note = { tone: "bad", text: "先打开光源。" }; return; }
        if (s.height !== 0) { s.note = { tone: "bad", text: "屏还不够亮，光束没有沿着遮光筒的轴线。先调节光源的高度，再放单缝和双缝。" }; return; }
        s.placed = true; s.note = { tone: "good", text: "单缝和双缝放好了，缝的中点在轴线上。现在还没有放滤光片，又不平行，条纹模糊。" }; return;
      }
      if (action === "filter" && s.placed && !s.filter) { s.filter = true; s.note = { tone: "good", text: `滤光片放在单缝前，只有${setup.light.name}的光通过，成为单色光。` }; return; }
      if (action === "tilt" && s.placed && !s.marks.length) { s.tilt = value; s.note = value === 0 ? { tone: "good", text: "单缝与双缝平行，条纹最清楚。" } : null; return; }
      if (action === "span" && ready(s) && s.span !== "double") {
        s.span = value;
        s.note = value === "double" ? { tone: "good", text: `用刻度尺测得双缝到屏的距离 l = ${LONG.toFixed(1)} mm。` } : { tone: "bad", text: "干涉发生在双缝右边的空间，l 是双缝到屏的距离。" };
        return;
      }
      if (action === "wheel" && s.span === "double" && !s.gap) { s.wheel = round(value, 1); s.note = null; return; }
      if (action === "mark" && s.span === "double" && s.marks.length < 2) {
        const at = nearest(light, slit, s.wheel);
        if (Math.abs(at.off) > TOL) { s.note = { tone: "bad", text: "中心刻线没有对齐亮条纹的中心。转动手轮再调。" }; return; }
        if (s.marks.length && Math.abs(at.index - s.marks[0].index) < LEAST) { s.note = { tone: "bad", text: "只隔了很少几条，测量误差大。继续转动手轮，至少到第 5 条亮条纹。" }; return; }
        s.marks = [...s.marks, { index: at.index, x: s.wheel }];
        s.note = { tone: "good", text: s.marks.length === 1 ? `把这一条定为第 1 条，手轮读数 ${s.wheel.toFixed(2)} mm。向一个方向转动手轮，边转边数。` : `手轮读数 ${s.wheel.toFixed(2)} mm。数一数，这是第几条？` };
        return;
      }
      if (action === "again" && s.marks.length && !s.gap) { s.marks = []; s.note = { text: "重新对齐第 1 条亮条纹。" }; return; }
      const [one, two] = s.marks;
      if (action === "gap" && two && !s.gap) {
        const a = Math.abs(two.x - one.x), count = Math.abs(two.index - one.index), truth = a / count, result = Explore.checkCalc(value, { truth, gap: Math.max(0.006, truth * 0.004), mistakes(read, near) {
          if (near(a)) return "这是几条亮条纹间的总距离 a，还要除以间隔数。";
          if (near(a / (count + 1))) return "n 条亮条纹之间只有 n − 1 个间隔。";
          if (near(a / (count - 1)) || near(a / (count + 2)) || near(a / (count - 2))) return "条数数错了。看图中刻线经过了几条亮条纹。";
          return `a = ${a.toFixed(2)} mm，Δx = a/(n − 1)，n 是从第 1 条数到这一条的条数。`;
        } });
        s.gap = result.ok;
        s.note = result.ok ? { tone: "good", text: `从第 1 条到第 ${count + 1} 条，Δx = ${a.toFixed(2)} mm ÷ ${count} ≈ ${truth.toFixed(2)} mm。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "wave" && s.gap && !s.wave) {
        const gap = waveGap(s), truth = gap * setup.d / LONG * 1e6, result = Explore.checkCalc(value, { truth, gap: truth * 0.009, mistakes(read, near) {
          if ([1e-6, 1e-5, 1e-4, 1e-3, 0.01, 0.1, 10, 100, 1000].some(scale => near(truth * scale))) return "数字对，10 的次数不对：1 mm = 10⁶ nm，d、Δx、l 先都用 mm。";
          if (near(gap * LONG / setup.d) || near(gap * LONG / setup.d * 1e6)) return "d 和 l 用反了：λ = Δx·d/l。";
          if (near(setup.d * LONG / gap) || near(setup.d / gap / LONG * 1e6)) return "Δx 应该在分子上：λ = Δx·d/l。";
          return `λ = Δx·d/l，d = ${setup.d.toFixed(2)} mm，l = ${LONG} mm，Δx = ${gap.toFixed(3)} mm。`;
        } });
        s.wave = result.ok;
        if (result.ok) s.rows = [{ light, slit, gap: round(gap, 2), nm: Math.round(truth) }];
        s.note = result.ok ? { tone: "good", text: `λ ≈ ${Math.round(truth)} nm。再换滤光片、换双缝，看条纹怎样变化。` } : { tone: "bad", text: result.message };
        return;
      }
      if ((action === "light" || action === "slit") && s.wave) {
        s[action] = Number(value);
        const seen = s.rows.some(item => item.light === s.light && item.slit === s.slit), gap = gapOf(s.light, s.slit) * (1 + (Reading.series("doubleSlit-more", s.light * 2 + s.slit)() - 0.5) * 0.012);
        if (!seen) s.rows = [...s.rows, { light: s.light, slit: s.slit, gap: round(gap, 2), nm: Math.round(gap * SLITS[s.slit] / LONG * 1e6) }];
        s.note = { tone: "good", text: `${LIGHTS[s.light].name}，d = ${SLITS[s.slit].toFixed(2)} mm：照同样的方法测得 Δx ≈ ${(seen ? s.rows.find(item => item.light === s.light && item.slit === s.slit).gap : gap).toFixed(2)} mm。` };
      }
    },
    waiting({ s, p1, p2 }) {
      if (!ready(s)) return "先调好光路，放上滤光片，使条纹清楚。";
      if (!s.wave) return s.marks.length < 2 ? "先测双缝到屏的距离，再转动手轮测条纹。" : "先算出相邻亮条纹的间距和波长。";
      const color = s.rows.some(item => item.light !== p1 - 1 && s.rows.some(other => other.light !== item.light && other.slit === item.slit)), slit = s.rows.some(item => s.rows.some(other => other.light === item.light && other.slit !== item.slit));
      return !color ? "换一种颜色的滤光片再看，双缝不变。" : !slit ? `换成 ${SLITS[p2 === 1 ? 1 : 0].toFixed(2)} mm 的双缝再看，颜色不变。` : "";
    },
    questionTitle: "5. 得出结论",
    questions: () => [
      { key: "color", label: "双缝不变，波长较长的光，相邻亮条纹的间距", options: [["big", "较大"], ["small", "较小"]], answer: "big", hint: "比较表中同一个 d、不同颜色的两行。", wrap: true },
      { key: "slit", label: "光的颜色不变，双缝间的距离变大，条纹间距", options: [["big", "变大"], ["small", "变小"]], answer: "small", hint: "比较表中同一种颜色、不同 d 的两行。", wrap: true },
      { key: "many", label: "测多条亮条纹间的距离再求 Δx，是为了", wrap: true, options: [["error", "减小测量误差"], ["clear", "使条纹更清楚"]], answer: "error", hint: "Δx 很小。一次读数的误差平均分到几个间隔里，会怎样？" },
      { key: "single", label: "单缝的作用是", wrap: true, options: [["line", "相当于一个线光源，把双缝照亮"], ["color", "使光成为单色光"]], answer: "line", hint: "使光成为单色光的是哪个器材？" }
    ],
    stage(c) {
      const { s } = c, lit = s.lamp, gap = gapOf(s.light, s.slit), tone = s.filter ? LIGHTS[s.light].tone : "#f4f1e6", clear = s.placed ? clearOf(s) * (s.filter ? 1 : 0.35) : 0, bright = lit ? Math.max(0.12, 1 - Math.abs(s.height) * 0.24) : 0;
      const AXIS = 104, lampY = AXIS - s.height * 7, moved = s.wave && (s.light !== c.p1 - 1 || s.slit !== c.p2 - 1);
      const left = s.placed ? FIELD.x + FIELD.width / 2 - s.wheel * ZOOM : 0; // 分划板中心刻线在视野中央，条纹随手轮移动
      const center = n2(left + originOf(s.light, s.slit) * ZOOM), wideOf = n2(gap * ZOOM);
      const pattern = s.placed ? `<linearGradient id="slitFringe" gradientUnits="userSpaceOnUse" x1="${n2(center - wideOf / 2)}" x2="${n2(center + wideOf / 2)}" y1="0" y2="0" spreadMethod="repeat">${[[0, 0], [0.15, 0.2], [0.25, 0.5], [0.35, 0.8], [0.5, 1], [0.65, 0.8], [0.75, 0.5], [0.85, 0.2], [1, 0]].map(([at, strong]) => `<stop offset="${at}" stop-color="${tone}" stop-opacity="${n2(1 - clear * (1 - strong))}"/>`).join("")}</linearGradient><rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" fill="url(#slitFringe)"/>` : lit ? `<rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" fill="${tone}" opacity="${n2(bright)}"/>` : "";
      const label = s.marks.length && !moved ? s.marks.map((mark, index) => { const x = left + mark.x * ZOOM; return x > FIELD.x + 8 && x < FIELD.x + FIELD.width - 8 ? `<text class="rl-fringe-text" x="${n2(x)}" y="${FIELD.y + FIELD.height - 8}" text-anchor="middle">${index ? "末条" : "第 1 条"}</text>` : ""; }).join("") : "";
      return `<svg class="rl-meter" viewBox="0 0 560 372" role="img" aria-label="双缝干涉装置：光源、透镜、${s.filter ? `${LIGHTS[s.light].name}滤光片、` : ""}${s.placed ? "单缝、双缝、" : ""}遮光筒和测量头。${s.placed ? `目镜里看到${ready(s) ? "清楚的" : "模糊的"}竖直条纹` : lit ? "屏被照亮" : "光源没有打开"}${ready(s) ? `，手轮读数 ${s.wheel.toFixed(2)} 毫米` : ""}">
        <path class="rl-metal" d="M30 166H530"/>${part("beam", lit ? `<path d="M52 ${lampY}L120 ${AXIS}H${s.filter ? 170 : s.placed ? 212 : 500}" fill="none" stroke="#ffd34d" stroke-width="5" opacity="${n2(bright * 0.8)}"/>${s.filter ? `<path d="M176 ${AXIS}H212" fill="none" stroke="${tone}" stroke-width="5" opacity=".7"/>` : ""}${s.placed ? `<path d="M212 ${AXIS}H272" fill="none" stroke="${tone}" stroke-width="5" opacity=".7"/><path d="M272 ${AXIS}L500 ${AXIS - 22}V${AXIS + 22}Z" fill="${tone}" opacity=".35"/>` : ""}` : "", "g")}
        ${part("lampMark", `<g transform="translate(44 ${lampY})"><path class="rl-stand-rod" d="M0 16V${166 - lampY}"/><circle class="${lit ? "rl-bulb-glass is-lit" : "rl-bulb-glass"}" r="16"/></g>`, "g")}
        <path class="rl-stand-rod" d="M112 132V166"/><ellipse class="rl-glass" cx="112" cy="${AXIS}" rx="8" ry="30"/>
        ${part("parts", `${s.filter ? `<rect x="168" y="76" width="10" height="56" rx="2" fill="${tone}" opacity=".8"/>` : ""}${s.placed ? `<path class="rl-slit" d="M212 72V100M212 108V136" transform="rotate(${s.tilt * 3} 212 ${AXIS})"/><path class="rl-slit" d="M272 72V98M272 102V106M272 110V136"/>` : ""}`, "g")}
        <rect class="rl-tube-dark" x="288" y="74" width="206" height="60" rx="4"/><path class="rl-screen" d="M494 72V136"/><rect class="rl-body" x="500" y="86" width="40" height="36" rx="5"/>
        <g class="rl-small-names"><text class="rl-caption" x="44" y="190" text-anchor="middle">光源</text><text class="rl-caption" x="112" y="190" text-anchor="middle">透镜</text>${part("names", `${s.filter ? '<text class="rl-caption" x="168" y="62" text-anchor="middle">滤光片</text>' : ""}${s.placed ? '<text class="rl-caption" x="212" y="190" text-anchor="middle">单缝</text><text class="rl-caption" x="272" y="190" text-anchor="middle">双缝</text>' : ""}`, "g")}<text class="rl-caption" x="390" y="190" text-anchor="middle">遮光筒</text><text class="rl-caption" x="490" y="62" text-anchor="middle">屏</text><text class="rl-caption" x="524" y="190" text-anchor="middle">测量头</text></g>
        <text class="rl-caption" x="14" y="22">模拟数据</text>
        <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" fill="#14171d"/>${part("fringes", pattern, "g")}
        ${part("marks", label, "g")}${part("hair", s.span === "double" && !moved ? `<path class="rl-hair" d="M${FIELD.x + FIELD.width / 2} ${FIELD.y}V${FIELD.y + FIELD.height}"/>` : "", "g")}
        <rect class="rl-lens-frame" x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}"/><text class="rl-caption" x="${FIELD.x}" y="${FIELD.y - 8}">目镜里看到的</text>
        ${part("wheelText", s.span === "double" && !moved ? `<text class="rl-unit-text" x="${FIELD.x + FIELD.width}" y="${FIELD.y + FIELD.height + 24}" text-anchor="end">手轮读数 ${s.wheel.toFixed(2)} mm</text>` : "", "g")}
      </svg>`;
    },
    panel(c) {
      const { s, p1, p2, setup } = c, good = ready(s), [one, two] = s.marks;
      return `${part("lightUp", `<h4>1. 调光路</h4>${s.lamp ? "" : `<p class="rl-help">先取下双缝，再打开光源。</p><div class="rl-actions">${button("lamp", "打开光源", { primary: true })}</div>`}`)}
        ${part("heightSlide", s.lamp && !s.placed ? slider("height", "光源高度", { min: -4, max: 4, value: s.height }) : "")}
        ${part("placeBox", s.lamp && !s.placed ? `<div class="rl-actions">${button("place", "放好单缝和双缝", { primary: true })}</div>` : "")}
        ${part("tiltSlide", s.placed && !s.marks.length ? slider("tilt", "转动单缝", { min: -4, max: 4, value: s.tilt }) : "")}
        ${part("filterBox", s.placed && !s.filter ? `<div class="rl-actions">${button("filter", `放上${setup.light.name}滤光片`, { primary: true })}</div>` : "")}
        ${Explore.noteBox(s)}
        ${part("spanBox", Explore.step("2. 测 l，再测条纹", good, s.span === "double" ? "" : wide(row("span", "l 是", [["single", "单缝到屏的距离"], ["double", "双缝到屏的距离"]], s.span)), "条纹清楚以后再测。"))}
        ${part("wheelSlide", s.span === "double" && !s.gap ? slider("wheel", "转动手轮", { min: 0, max: SPAN, step: 0.1, value: s.wheel, disabled: s.marks.length === 2 }) : "")}
        ${part("markBox", s.span === "double" && !s.gap ? `<div class="rl-actions">${s.marks.length < 2 ? button("mark", one ? "记下这一条" : "对齐了，定为第 1 条", { primary: true }) : ""}${one ? button("again", "重新测") : ""}</div>` : "")}
        ${Explore.noteBox(s, "note-wheel")}
        ${part("calc", Explore.step("3. 算 Δx 和波长", two, s.wave ? "" : !s.gap ? `<p class="rl-help">两次读数是 ${one?.x.toFixed(2)} mm 和 ${two?.x.toFixed(2)} mm。数出条数 n，算出相邻亮条纹间的距离，保留两位小数。</p>${Explore.calcForm("gap", { label: "Δx", unit: "mm" })}` : `<p class="rl-help">d = ${setup.d.toFixed(2)} mm，l = ${LONG.toFixed(1)} mm，Δx = ${waveGap(s).toFixed(3)} mm。算出波长。</p>${Explore.calcForm("wave", { label: "λ", unit: "nm" })}`, "记下两条亮条纹的位置以后再算。"))}
        ${Explore.noteBox(s, "note-calc")}
        ${part("compare", Explore.step("4. 换滤光片，换双缝", s.wave, `${row("light", "滤光片", LIGHTS.map((item, index) => [String(index), item.name]), String(s.light), s.solved)}${row("slit", "双缝间距", SLITS.map((d, index) => [String(index), `${d.toFixed(2)} mm`]), String(s.slit), s.solved)}${Explore.table(["颜色", "d/mm", "Δx/mm", "λ/nm"], s.rows.map(item => [LIGHTS[item.light].name, SLITS[item.slit].toFixed(2), item.gap.toFixed(2), item.nm]))}`, "算出波长以后再比较。"))}
        ${Explore.noteBox(s, "note-more")}`;
    },
    solution: ({ s, setup }) => `${setup.light.name}光的波长约为 ${s.rows[0].nm} nm。由 λ = Δx·d/l 可知，双缝不变时，波长越长，条纹间距越大，红光比蓝光的条纹宽；光的颜色不变时，双缝间的距离越大，条纹越密。单缝相当于线光源，滤光片使光成为单色光。`,
    law: "λ = Δx·d/l",
    facts: ({ s }) => [["波长 λ", `约 ${s.rows[0].nm} nm`], ["条纹间距 Δx", `${s.rows[0].gap.toFixed(2)} mm`]],
    intro: "先调好光路，看到清楚的条纹，再用测量头测出条纹间的距离，算出波长。",
    how: "测多条亮条纹间的距离，再求相邻两条的间距", howDetail: "双缝间的距离 d 已知，l 用刻度尺测",
    readout: "换滤光片、换双缝再比较",
    context: ({ s, setup }) => `学生在做“用双缝干涉测量光的波长”，数据是模拟的。${setup.light.name}滤光片，d=${setup.d}mm，l=${LONG}mm。${ready(s) ? "光路已调好" : "还在调光路"}；${s.rows.length ? `已测：${s.rows.map(item => `${LIGHTS[item.light].name} d=${SLITS[item.slit]}mm Δx=${item.gap}mm`).join("；")}` : "还没有算出波长"}。`,
    copy: model => ({
      steps: [
        ["调光路", "先取下双缝，使光束沿遮光筒的轴线把屏照亮，再放单缝、双缝和滤光片", "单缝与双缝要相互平行，条纹才清楚。"],
        ["测条纹", "转动手轮，使分划板中心刻线与亮条纹的中心对齐，记下读数，再对齐另一条", "向一个方向转动手轮，边转边数。"],
        ["算波长", "Δx = a/(n − 1)，λ = Δx·d/l", "先把单位统一。"],
        ["得出结论", model.s.solved ? model.conclusion : "换滤光片的颜色，换双缝，比较条纹的间距", "一次只换一个。"]
      ],
      mentor: "不放滤光片，用<strong>白光</strong>做，会看到怎样的条纹？",
      hint: "小提示：不同颜色的光，条纹的<strong>间距不同</strong>，会叠在一起。",
      challenge: model.p1 === 1 ? "试试看：换成<strong>蓝色</strong>，条纹变密还是变疏？" : "试试看：换成<strong>红色</strong>，条纹变密还是变疏？"
    })
  };
  function waveGap(s) { return Math.abs(s.marks[1].x - s.marks[0].x) / Math.abs(s.marks[1].index - s.marks[0].index); }

  kit.register({ [glassLab.id]: Explore.define(glassLab), [waveLab.id]: Explore.define(waveLab) });
  window.MasterLabOptics = Object.freeze({ glass: glassLab, wave: waveLab, GLASS, measured, refracted, glassPlot, LIGHTS, SLITS, LONG, gapOf, originOf, nearest, waveGap, SPAN, TOL });
})();
