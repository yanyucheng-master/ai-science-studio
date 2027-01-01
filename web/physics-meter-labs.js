/* 高中必修第三册两个用电流表、电压表做的测量实验（2027-01-01）：金属丝电阻率的测量；电池电动势和内阻的测量。
   教材依据：第十一章第3节实验 2，65～67 页（测接入电路的有效长度；直径在不同位置测 3 次，或密绕后用刻度尺测总宽度；U–I 图像求电阻；ρ = πd²R/4l，和电阻率表比较）；
   第十二章第3节 89～91 页参考案例 1（滑动变阻器先调到较大的数值，再不断减小，测多组 U、I；作 U–I 图像，电压轴的起点一般不从 0 开始；也可列方程组求 E 和 r，再求平均值）。
   数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  const Graph = window.MasterLabGraph;
  const Meters = window.MasterLabMeters;
  const Resistance = window.MasterLabResistance;
  if (!kit || !Explore || !Graph || !Meters || !Resistance) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const round = (value, places) => Number(value.toFixed(places));
  const SOURCE = "人教版 物理 必修第三册";
  const EXAM = "如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|误差|原因|判断|求(?!出)|计算|已知|多用|水果|传感器";
  const AMP = 0.6, VOLT = 3; // 两只表的量程：0～0.6 A、0～3 V

  // 两只电表的表盘。amps、volts 是现在的示数
  function dials(amps, volts) {
    const face = (name, meter, x, share) => `<svg class="rl-dial-small" x="${x}" y="6" width="258" height="142" viewBox="16 0 528 292">${Meters.dial(Meters.METERS[meter])}${part(`${name}Hand`, '<path class="rl-pointer" d="M280 272V78"/>', "g", `class="rl-pointer-group" data-live-style style="transform: rotate(${n2(-Meters.SWEEP + 2 * Meters.SWEEP * Math.min(1.06, share))}deg)"`)}<circle class="rl-hub" cx="280" cy="272" r="9"/></svg>`;
    return face("amp", "ammeter", 14, amps / AMP) + face("volt", "voltmeter", 288, volts / VOLT);
  }
  const switchMark = (x, y, closed) => `<g transform="translate(${x} ${y})"><path class="rl-gap" d="M-20 -14H20V6H-20Z"/><circle class="rl-node" cx="-18" r="4"/><circle class="rl-node" cx="18" r="4"/>${part("switch", '<path class="rl-symbol-line" d="M-18 0H16"/>', "g", `class="rl-lever-group rl-lever-small" data-live-style style="transform: rotate(${closed ? 0 : -28}deg)"`)}<text class="rl-caption" y="30" text-anchor="middle">S</text></g>`;
  const meterMark = (x, y, letter) => `<g transform="translate(${x} ${y})"><circle class="rl-symbol" r="15"/><text class="rl-unit-text" y="6" text-anchor="middle">${letter}</text></g>`;
  const cellMark = (x, y, label) => `<g transform="translate(${x} ${y})"><path class="rl-gap" d="M-7 -20H7V20H-7Z"/><path class="rl-symbol-line" d="M-6 -16V16"/><path class="rl-battery" d="M6 -9V9"/><text class="rl-caption" y="34" text-anchor="middle">${label}</text></g>`;
  const tail = "M96 260H40V172H520V386H442V326"; // 主回路：上边一条线，经滑动变阻器回到电源

  /* ================= 金属丝电阻率的测量 ================= */
  const METALS = [{ name: "锰铜合金", rho: 4.4 }, { name: "镍铜合金", rho: 5 }, { name: "镍铬合金", rho: 10 }]; // 10⁻⁷ Ω·m，教材 59 页
  const WIRES = [
    { name: "甲", metal: 2, long: 60, whole: 68.5, d: 0.4 },
    { name: "乙", metal: 1, long: 80, whole: 87.2, d: 0.35 },
    { name: "丙", metal: 0, long: 75, whole: 83.6, d: 0.32 }
  ];
  const WAYS = ["螺旋测微器", "密绕法和刻度尺"], TURNS = 40;
  const ohmOf = wire => METALS[wire.metal].rho * 1e-7 * (wire.long / 100) / (Math.PI * (wire.d / 1000) ** 2 / 4);
  const WIRE_MOST = 20, WIRE_VOLT = 3; // 滑动变阻器 20 Ω，电源 3 V
  // 三次测长度（cm）、三次测直径（mm）、密绕后的总宽度（mm）
  const sizesOf = p1 => {
    const wire = WIRES[p1 - 1], shake = Reading.series("resistivityLab", p1);
    return { long: [0, 1, 2].map(() => round(wire.long + (shake() - 0.5) * 0.12, 2)), d: [0, 1, 2].map(() => round(wire.d + (shake() - 0.5) * 0.005, 3)), width: round(wire.d * TURNS + (shake() - 0.5) * 0.1, 1) };
  };
  const average = list => list.reduce((sum, item) => sum + item, 0) / list.length;
  const wireNow = (p1, s) => {
    const ohm = ohmOf(WIRES[p1 - 1]), amps = s.closed ? WIRE_VOLT / (ohm + WIRE_MOST * (1 - s.slide / 100)) : 0, shake = Reading.series(`resistivityLab-${p1}`, s.slide);
    return { amps, volts: amps * ohm, i: round(amps * (1 + (shake() - 0.5) * 0.012), 3), u: round(amps * ohm * (1 + (shake() - 0.5) * 0.012), 2) };
  };
  const diameterOf = (p1, p2) => { const sizes = sizesOf(p1); return p2 === 1 ? average(sizes.d) : sizes.width / TURNS; };
  const wirePlot = ({ s }) => {
    const points = s.rows.map(item => [item.i, item.u]), x = { name: "I/A", step: 0.1, max: AMP, places: 1 }, y = { name: "U/V", step: 0.5, max: VOLT, places: 1 };
    const slope = Graph.slopeOf(s.turn, x.max, y.max), fit = Graph.fit(points, slope);
    return { slope, fit, best: Graph.bestSlope(points), svg: Graph.paper({ x, y, points, slope, label: `电压—电流图像，有 ${points.length} 个点` }) };
  };
  const rhoOf = (p1, p2, ohm) => Math.PI * (diameterOf(p1, p2) / 1000) ** 2 * ohm / (4 * average(sizesOf(p1).long) / 100) * 1e7; // 10⁻⁷ Ω·m
  const NEED = 5;
  const wireLab = {
    id: "resistivityLab", level: "senior", stageName: "高中必修3", menuTitle: "金属丝电阻率的测量", menuMeta: "测长度和直径 · U–I 图像 · 算电阻率", block: "电学", badge: "测量实验",
    textbook: [{ book: SOURCE, chapter: "第十一章 电路及其应用", section: "3 实验：导体电阻率的测量", pages: [65, 66, 67] }],
    keywords: /电阻率/,
    require: [/电阻率/, /测|实验/, /金属丝|金属|导体|电阻丝|合金/],
    forbid: new RegExp(`${EXAM}|温度|水样|纯净水|溶液|电导率|关系|\\d+(?:\\.\\d+)?\\s*(?:Ω|欧|V|伏|A|安|cm|mm|m\\b)`),
    supported: /电阻率|测量|图像/,
    params: [
      { label: "金属丝", desc: "三种材料，做完查表判断是哪一种", options: WIRES.map(item => `金属丝${item.name}`) },
      { label: "测直径的方法", desc: "课本的两种方案", options: WAYS }
    ],
    example: "金属丝和测直径的方法，例如“测量金属丝乙的电阻率，用密绕法测直径”",
    of: source => [Math.max(1, WIRES.findIndex(item => new RegExp(`(?:金属丝|电阻丝|导体)\\s*${item.name}`).test(source)) + 1), /密绕|缠绕|累积/.test(source) ? 2 : 1],
    ask: (p1, p2) => `测量金属丝${WIRES[p1 - 1].name}的电阻率：测出接入电路的有效长度，用${WAYS[p2 - 1]}测出直径，用电压表和电流表测多组数据，由 U–I 图像得出电阻，再算出电阻率`,
    setup: (p1, p2) => ({ wire: WIRES[p1 - 1], sizes: sizesOf(p1), way: WAYS[p2 - 1] }),
    noteAt: { part: "note", long: "note", sized: "note", diameter: "note-size", power: "note-meter", slide: "note-meter", record: "note-meter", ohm: "note-ohm", rho: "note-rho" },
    initial: () => ({ span: "", longs: 0, sized: 0, diameter: false, closed: false, slide: 40, rows: [], turn: Graph.TURN.start, ohm: false, rho: false }),
    act(c, action, value) {
      const { s, p1, p2, setup } = c, { sizes } = setup;
      if (action === "span" && !s.longs) {
        s.span = value;
        s.note = value === "whole" ? { tone: "bad", text: "接线柱外面的两小段没有电流通过，不能算进去。要测的是接入电路的有效长度。" } : { tone: "good", text: "两个接线柱之间的一段才有电流通过，这是有效长度。" };
        return;
      }
      if (action === "long" && s.longs < 3) {
        if (s.span !== "between") { s.note = { tone: "bad", text: "先选对要测哪一段。" }; return; }
        s.longs += 1; s.note = { tone: "good", text: `第 ${s.longs} 次：l = ${sizes.long[s.longs - 1].toFixed(2)} cm。${s.longs < 3 ? "再测一次。" : `三次的平均值是 ${average(sizes.long).toFixed(2)} cm。`}` };
        return;
      }
      if (action === "sized" && s.longs === 3 && s.sized < (p2 === 1 ? 3 : 1)) {
        s.sized += 1;
        s.note = { tone: "good", text: p2 === 1 ? `在第 ${s.sized} 个位置：d = ${sizes.d[s.sized - 1].toFixed(3)} mm。${s.sized < 3 ? "换一个位置再测。" : "三个位置都测完了，求平均值。"}` : `紧密缠绕 ${TURNS} 圈，用刻度尺测得总宽度是 ${sizes.width.toFixed(1)} mm。` };
        return;
      }
      if (action === "diameter" && s.sized === (p2 === 1 ? 3 : 1) && !s.diameter) {
        const truth = diameterOf(p1, p2), result = Explore.checkCalc(value, { truth, gap: 0.0011, mistakes(read, near) {
          if (p2 === 2 && near(TURNS / sizes.width)) return "除反了：用总宽度除以圈数。";
          if (p2 === 2 && near(sizes.width / (TURNS - 1))) return `${TURNS} 圈的总宽度里有 ${TURNS} 个直径。`;
          if (near(truth / 2)) return "这是半径，要的是直径。";
          return p2 === 1 ? "把三个位置的直径相加，再除以 3，保留三位小数。" : `总宽度除以 ${TURNS}，保留三位小数。`;
        } });
        s.diameter = result.ok;
        s.note = result.ok ? { tone: "good", text: `d ≈ ${truth.toFixed(3)} mm。再接通电路测电阻。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "power" && s.diameter) {
        if (value === "off") { s.closed = false; s.note = null; return; }
        if (s.slide > 3) { s.note = { tone: "bad", text: "闭合开关前，先把滑片移到最左端，使接入的电阻最大。" }; return; }
        s.closed = true; s.note = { tone: "good", text: "电路接通。移动滑片，记录多组电压和电流。" };
        return;
      }
      if (action === "slide" && !s.ohm) { s.slide = value; if (s.note?.tone === "bad") s.note = null; return; }
      if (action === "record" && s.closed && !s.ohm) {
        const { amps, i, u } = wireNow(p1, s);
        if (amps > AMP) { s.note = { tone: "bad", text: "电流超过了电流表的最大刻度，把滑片往左移。" }; return; }
        if (s.rows.some(item => Math.abs(item.i - i) < 0.035)) { s.note = { tone: "bad", text: "和已经记过的电流太接近。移动滑片，让电流变化大一些再记。" }; return; }
        s.rows = [...s.rows, { i, u }].sort((a, b) => a.i - b.i);
        s.note = { tone: "good", text: `第 ${s.rows.length} 组：U = ${u.toFixed(2)} V，I = ${i.toFixed(3)} A。` };
        return;
      }
      if (action === "turn" && s.rows.length >= NEED && !s.ohm) { s.turn = value; return; }
      if (action === "ohm" && s.rows.length >= NEED && !s.ohm && wirePlot(c).fit.ok) {
        const { best } = wirePlot(c), result = Explore.checkCalc(value, { truth: best, gap: best * 0.035, mistakes(read, near) {
          if (near(1 / best)) return "除反了：纵轴是 U，斜率 U/I 才是电阻。";
          return "在直线上取一个离原点远的点，读出 U 和 I，用 U 除以 I。";
        } });
        s.ohm = result.ok;
        s.note = result.ok ? { tone: "good", text: `图线的斜率就是电阻，R ≈ ${best.toFixed(2)} Ω。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "rho" && s.ohm && !s.rho) {
        const truth = rhoOf(p1, p2, wirePlot(c).best), result = Explore.checkCalc(value, { truth, gap: truth * 0.03, mistakes(read, near) {
          if (near(truth * 4)) return "横截面积 S = πd²/4，你可能把直径当成了半径。";
          if (near(truth / Math.PI)) return "横截面积里漏乘了 π。";
          if (near(truth * 100) || near(truth / 100)) return "长度要换成米。";
          if ([10, 1e3, 1e4, 1e6, 0.1, 1e-3, 1e-4, 1e-6, 1e-7].some(factor => near(truth * factor))) return "数字对，10 的次数不对。直径换成米后要平方：(10⁻³)² = 10⁻⁶。这里填的是 10⁻⁷ 前面的数。";
          return "用 ρ = πd²R/(4l) 计算，d 和 l 都换成米。";
        } });
        s.rho = result.ok;
        s.note = result.ok ? { tone: "good", text: `ρ ≈ ${truth.toFixed(1)} × 10⁻⁷ Ω·m。查电阻率表，判断是哪种材料。` } : { tone: "bad", text: result.message };
      }
    },
    waiting(c) {
      const { s, p2 } = c;
      if (s.longs < 3) return `先测有效长度，共测 3 次（已测 ${s.longs} 次）。`;
      if (s.sized < (p2 === 1 ? 3 : 1)) return "再测金属丝的直径。";
      if (!s.diameter) return "先算出直径。";
      if (s.rows.length < NEED) return `移动滑片，至少记 ${NEED} 组电压和电流（已记 ${s.rows.length} 组）。`;
      if (!wirePlot(c).fit.ok) return "转动直线，使数据点均匀地分布在它的两侧。";
      return !s.ohm ? "由图线的斜率算出电阻。" : s.rho ? "" : "算出电阻率。";
    },
    questionTitle: "5. 得出结论",
    questions: ({ setup }) => [
      { key: "metal", label: "和电阻率表比较，这根金属丝最可能是", wrap: true, options: METALS.map((item, index) => [String(index), item.name]), answer: String(setup.wire.metal), hint: `表中：${METALS.map(item => `${item.name} ${item.rho === 10 ? "1.0 × 10⁻⁶" : `${item.rho.toFixed(1)} × 10⁻⁷`} Ω·m`).join("，")}。` },
      { key: "span", label: "长度要测两个接线柱之间的一段，因为", wrap: true, options: [["flow", "只有这一段接入电路"], ["easy", "这一段测起来方便"]], answer: "flow", hint: "电阻 R 是哪一段金属丝的电阻？" },
      { key: "fine", label: "直径要用更精密的方法测，因为它", wrap: true, options: [["thin", "很小，直接用刻度尺测误差太大"], ["long", "比长度更不容易变化"]], answer: "thin", hint: "刻度尺的分度值是 1 mm，金属丝的直径只有零点几毫米。" }
    ],
    stage(c) {
      const { s, p1, setup } = c, now = wireNow(p1, s);
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="电流表、电压表和电路：金属丝与电流表、滑动变阻器串联，电压表并联在金属丝两端。开关${s.closed ? `闭合，电压约 ${now.volts.toFixed(2)} 伏，电流约 ${now.amps.toFixed(2)} 安` : "断开"}">
        ${dials(now.amps, now.volts)}<path class="rl-wire" d="${tail}"/><path class="rl-wire" d="M286 172V214H336M364 214H434V172"/>
        ${cellMark(92, 172, "3 V")}${switchMark(160, 172, s.closed)}${meterMark(236, 172, "A")}
        <path class="rl-gap" d="M290 166H430V178H290Z"/><path class="rl-wire-nicr" style="stroke-width: 5" d="M274 166L286 172H434L446 166"/>${meterMark(350, 214, "V")}<circle class="rl-node" cx="286" cy="172" r="5"/><circle class="rl-node" cx="434" cy="172" r="5"/>
        ${part("wireName", `<text class="rl-unit-text" x="360" y="160" text-anchor="middle">金属丝${setup.wire.name}</text>${s.span ? `<path class="rl-force" d="${s.span === "between" ? "M286 188H434M286 182v12M434 182v12" : "M272 188H448M272 182v12M448 182v12"}"/>` : ""}`, "g")}
        ${Resistance.rheostat(312, s.slide, { active: [s.slide, 100] })}<text class="rl-caption" x="14" y="392">模拟数据</text>
      </svg>`;
    },
    panel(c) {
      const { s, p1, p2, setup } = c, { sizes } = setup, enough = s.rows.length >= NEED, plots = enough ? wirePlot(c) : null, sizedAll = s.sized === (p2 === 1 ? 3 : 1);
      const lengths = s.longs ? Explore.table(["次数", ...sizes.long.slice(0, s.longs).map((_, index) => index + 1), ...(s.longs === 3 ? ["平均"] : [])], [["l（cm）", ...sizes.long.slice(0, s.longs).map(value => value.toFixed(2)), ...(s.longs === 3 ? [average(sizes.long).toFixed(2)] : [])]]) : "";
      const diameters = !s.sized ? "" : p2 === 1 ? Explore.table(["位置", ...sizes.d.slice(0, s.sized).map((_, index) => index + 1)], [["d（mm）", ...sizes.d.slice(0, s.sized).map(value => value.toFixed(3))]]) : `<p class="rl-state">${TURNS} 圈，总宽度 ${sizes.width.toFixed(1)} mm</p>`;
      return `${part("long", `<h4>1. 测有效长度和直径</h4>${row("span", "用刻度尺测", [["between", "两接线柱之间"], ["whole", "整根金属丝"]], s.span, s.longs > 0).replace('class="rl-row"', 'class="rl-row rl-row-wrap"')}<div class="rl-actions rl-submit">${button("long", s.longs === 3 ? "长度已测 3 次" : "测一次长度", { primary: s.span === "between" && s.longs < 3, disabled: s.longs === 3 })}</div>${lengths}`)}
        ${part("size", s.longs < 3 ? "" : `<div class="rl-actions">${button("sized", p2 === 1 ? sizedAll ? "直径已测 3 次" : "用螺旋测微器测一个位置" : sizedAll ? "总宽度已测" : `密绕 ${TURNS} 圈，测总宽度`, { primary: !sizedAll, disabled: sizedAll })}</div>${diameters}`)}
        ${Explore.noteBox(s)}
        ${part("diameter", sizedAll ? s.diameter ? `<p class="rl-state">d ≈ ${diameterOf(p1, p2).toFixed(3)} mm</p>` : `<p class="rl-help">算出直径${p2 === 1 ? "的平均值" : ""}，保留三位小数。</p>${Explore.calcForm("diameter", { label: "d", unit: "mm" })}` : "")}
        ${Explore.noteBox(s, "note-size")}
        ${part("meter", Explore.step("2. 测多组电压和电流", s.diameter, row("power", "开关 S", [["off", "断开"], ["on", "闭合"]], s.closed ? "on" : "off", s.ohm), "测出长度和直径以后再接通电路。"))}
        ${part("slider", s.diameter ? slider("slide", "滑片 P", { min: 0, max: 100, value: s.slide, disabled: s.ohm }) : "")}
        ${part("save", s.diameter ? `<div class="rl-actions">${button("record", "记录这一组", { primary: s.closed && !enough, disabled: !s.closed || s.ohm })}</div>` : "")}
        ${Explore.noteBox(s, "note-meter")}
        ${part("record", s.rows.length ? Explore.table(["次数", "电流<br>I/A", "电压<br>U/V"], s.rows.map((item, index) => [index + 1, item.i.toFixed(3), item.u.toFixed(2)])) : "")}
        ${part("graph", Explore.step("3. 作 U–I 图像，求电阻", plots, plots ? `${plots.svg}<p class="rl-help">${plots.fit.text}</p>` : "", `记够 ${NEED} 组以后再画。`))}
        ${part("turn", plots ? slider("turn", "转动直线", { min: Graph.TURN.min, max: Graph.TURN.max, value: s.turn, disabled: s.ohm }) : "")}
        ${part("ohm", plots?.fit.ok && !s.ohm ? `<p class="rl-help">由图线的斜率求出金属丝的电阻，保留两位小数。</p>${Explore.calcForm("ohm", { label: "R", unit: "Ω" })}` : "")}
        ${Explore.noteBox(s, "note-ohm")}
        ${part("rho", Explore.step("4. 算出电阻率", s.ohm, s.rho ? `<p class="rl-state">ρ ≈ ${rhoOf(p1, p2, wirePlot(c).best).toFixed(1)} × 10⁻⁷ Ω·m</p>` : `<p class="rl-help">S = πd²/4，ρ = RS/l = πd²R/(4l)。l、d 换成米，填 10⁻⁷ 前面的数。</p>${s.ohm ? `<p class="rl-state">R ≈ ${wirePlot(c).best.toFixed(2)} Ω，l ≈ ${average(sizes.long).toFixed(2)} cm，d ≈ ${diameterOf(p1, p2).toFixed(3)} mm</p>` : ""}${Explore.calcForm("rho", { label: "ρ", unit: "×10⁻⁷ Ω·m" })}`, "求出电阻以后再算。"))}
        ${Explore.noteBox(s, "note-rho")}`;
    },
    solution: c => `金属丝${c.setup.wire.name}的电阻约为 ${wirePlot(c).best.toFixed(2)} Ω，由 ρ = πd²R/(4l) 算出电阻率约为 ${rhoOf(c.p1, c.p2, wirePlot(c).best).toFixed(1)} × 10⁻⁷ Ω·m，最接近${METALS[c.setup.wire.metal].name}（表中是 ${METALS[c.setup.wire.metal].rho === 10 ? "1.0 × 10⁻⁶" : `${METALS[c.setup.wire.metal].rho.toFixed(1)} × 10⁻⁷`} Ω·m）。公式里直径要平方，直径的误差影响最大。`,
    law: "ρ = πd²R / (4l)",
    facts: c => [["电阻 R", `约 ${wirePlot(c).best.toFixed(2)} Ω`], ["电阻率 ρ", `约 ${rhoOf(c.p1, c.p2, wirePlot(c).best).toFixed(1)} × 10⁻⁷ Ω·m`]],
    intro: "先测金属丝的有效长度和直径，再测电阻，算出电阻率。",
    how: "由 R = ρl/S 求电阻率", howDetail: "测出电阻、有效长度和直径三个量",
    readout: "三个量都要测准",
    context: ({ s, setup }) => `学生在做“金属丝电阻率的测量”，用${setup.way}测直径，数据是模拟的，长度已测 ${s.longs} 次，已记 ${s.rows.length} 组电压和电流：${s.rows.map(item => `U=${item.u}V、I=${item.i}A`).join("；") || "还没有"}。不要告诉他是哪种材料，也不要替他算电阻率。`,
    copy: model => ({
      steps: [
        ["测长度", "用刻度尺测接入电路的有效长度，反复测多次求平均值", "不是金属丝的总长度。"],
        ["测直径", model.p2 === 1 ? "用螺旋测微器在不同位置测 3 次，求平均值" : `把金属丝紧密缠绕在圆柱形物体上，用总宽度除以圈数`, "直径很小，不能直接用刻度尺测。"],
        ["测电阻", "改变滑片的位置，测多组电压和电流，作 U–I 图像，由斜率求电阻", "闭合开关前，滑动变阻器接入的电阻要最大。"],
        ["得出结论", model.s.solved ? model.conclusion : "算出电阻率，和表中的数值比较，判断材料", "单位要统一用米、欧姆。"]
      ],
      mentor: "长度、直径、电阻三个量中，哪一个的<strong>误差</strong>对结果影响最大？",
      hint: "小提示：看公式里哪一个量要<strong>平方</strong>。",
      challenge: model.p2 === 1 ? "试试看：改用<strong>密绕法</strong>测直径，结果相差多少？" : "试试看：改用<strong>螺旋测微器</strong>测直径，结果相差多少？"
    })
  };

  /* ================= 电池电动势和内阻的测量 ================= */
  const CELLS = [{ name: "旧干电池甲", e: 1.45, r: 0.9 }, { name: "旧干电池乙", e: 1.38, r: 1.25 }, { name: "新干电池", e: 1.55, r: 0.35 }];
  const METHODS = ["作 U–I 图像", "列方程组求平均值"], CELL_MOST = 20, GROUPS = 6, FAR = 3; // 第 k 组和第 k + 3 组配成一对
  const cellNow = (p1, s) => {
    const { e, r } = CELLS[p1 - 1], amps = s.closed ? e / (r + CELL_MOST * (1 - s.slide / 100)) : 0, shake = Reading.series(`batteryEmf-${p1}`, s.slide);
    return { amps, volts: s.closed ? e - amps * r : 0, i: round(amps, 3), u: round(e - amps * r + (shake() - 0.5) * 0.008, 3) };
  };
  const AXES = { zero: { min: 0, step: 0.5 }, near: { min: 0.6, step: 0.2 } };
  const cellPlot = ({ s }) => {
    const points = s.rows.map(item => [item.i, item.u]), x = { name: "I/A", step: 0.1, max: AMP, places: 1 }, axis = AXES[s.axis || "zero"], y = { name: "U/V", step: axis.step, min: axis.min, max: s.axis === "near" ? 1.6 : 2, places: 1 };
    const line = Graph.lineOf(s.left, s.right, x.max, y.max, y.min), fit = Graph.fitEnds(points, line, x.max, y.max, y.min);
    return { points, line, fit, best: Graph.bestLine(points), svg: Graph.paper({ x, y, points, line: s.axis === "near" ? line : null, label: `路端电压—电流图像，有 ${points.length} 个点，纵轴从 ${axis.min} 伏开始` }) };
  };
  // 第 k 组和第 k + 3 组联立：U₁ = E − I₁r，U₂ = E − I₂r
  const pairOf = (rows, k) => { const a = rows[k], b = rows[k + FAR], r = (a.u - b.u) / (b.i - a.i); return { a, b, r, e: a.u + a.i * r }; };
  const pairs = s => s.rows.length >= GROUPS ? [0, 1, 2].map(k => pairOf(s.rows, k)) : [];
  const resultOf = c => { if (c.p2 === 1) { const { best } = cellPlot(c); return { e: best.start, r: -best.slope }; } const list = pairs(c.s); return { e: average(list.map(item => item.e)), r: average(list.map(item => item.r)) }; };
  const cellLab = {
    id: "batteryEmf", level: "senior", stageName: "高中必修3", menuTitle: "电池电动势和内阻的测量", menuMeta: "改变外电阻 · 测 U 和 I · 求 E 和 r", block: "电学", badge: "测量实验",
    textbook: [{ book: SOURCE, chapter: "第十二章 电能 能量守恒定律", section: "3 实验：电池电动势和内阻的测量", pages: [89, 90, 91] }],
    keywords: /电动势/,
    require: [/电动势/, /内阻|内电阻/, /测|实验/],
    forbid: new RegExp(`${EXAM}|电阻箱|只有|只用|蓄电池|太阳能|欧姆表|最大功率|输出功率|电动势为|内阻为|\\d+(?:\\.\\d+)?\\s*(?:Ω|欧|V|伏|A|安)`),
    supported: /电动势|内阻|内电阻|图像|平均值/,
    params: [
      { label: "电池", desc: "旧电池的内阻大一些，容易测量", options: CELLS.map(item => item.name) },
      { label: "处理数据", desc: "课本的两种方法", options: METHODS }
    ],
    example: "电池和处理数据的方法，例如“测量新干电池的电动势和内阻，作 U–I 图像”",
    of: source => [/新(?:的)?干?电池/.test(source) ? 3 : /电池乙/.test(source) ? 2 : 1, /方程/.test(source) ? 2 : 1],
    ask: (p1, p2) => `测量${CELLS[p1 - 1].name}的电动势和内阻：用滑动变阻器改变外电路的电阻，测出多组路端电压和电流，${p2 === 1 ? "作出 U–I 图像，求出电动势和内阻" : "列方程组算出几组电动势和内阻，再取平均值"}`,
    setup: p1 => ({ cell: CELLS[p1 - 1] }),
    noteAt: { emf: "note-result", inner: "note-result", axis: "note-graph" },
    initial: () => ({ closed: false, slide: 60, rows: [], axis: "", left: 50, right: 50, inner: false, emf: false }),
    act(c, action, value) {
      const { s, p1, p2 } = c, locked = s.inner || s.emf;
      if (action === "power") {
        if (value === "off") { s.closed = false; s.note = null; return; }
        if (s.slide > 3) { s.note = { tone: "bad", text: "闭合开关前，先把滑片移到最左端，使接入的电阻最大，电流最小。" }; return; }
        s.closed = true; s.note = { tone: "good", text: "电路接通。电压表测的是路端电压。逐渐减小电阻，记录多组数据。" };
        return;
      }
      if (action === "slide" && !locked) {
        s.slide = value;
        if (s.closed && cellNow(p1, s).amps > AMP) { s.closed = false; s.note = { tone: "bad", text: "电流超过了电流表的最大刻度，开关已断开。滑片往左移一些，不要使电池接近短路。" }; } else if (s.note?.tone === "bad") s.note = null;
        return;
      }
      if (action === "record" && s.closed && !locked) {
        if (s.rows.length >= (p2 === 2 ? GROUPS : 8)) { s.note = { text: "数据已经够了。" }; return; }
        const { i, u } = cellNow(p1, s), most = Math.max(0, ...s.rows.map(item => item.i));
        if (s.rows.some(item => Math.abs(item.i - i) < 0.045)) { s.note = { tone: "bad", text: "和已经记过的电流太接近。移动滑片，让电流变化大一些再记。" }; return; }
        s.rows = [...s.rows, { i, u }].sort((a, b) => a.i - b.i);
        s.note = { tone: "good", text: `第 ${s.rows.length} 组：U = ${u.toFixed(3)} V，I = ${i.toFixed(3)} A。${s.rows.length > 1 && i > most ? "电流变大，路端电压变小。" : ""}` };
        return;
      }
      if (action === "axis" && s.rows.length >= GROUPS && !locked) {
        s.axis = value; s.left = 50; s.right = 50;
        s.note = value === "zero" ? { tone: "bad", text: "数据点挤在图的上方很小的区域，画直线和读数的误差都很大。电压轴换一个合适的起点。" } : { tone: "good", text: "电压轴从 0.6 V 开始，数据点分布在整张图上。注意：这时横轴不再是 U = 0 的线。" };
        return;
      }
      if ((action === "left" || action === "right") && s.axis === "near" && !locked) { s[action] = value; return; }
      if (action === "inner" && !s.inner && innerReady(c)) {
        const truth = p2 === 1 ? resultOf(c).r : pairs(s)[0].r, { e } = resultOf(c), pair = p2 === 2 ? pairs(s)[0] : null;
        const result = Explore.checkCalc(value, { truth, gap: Math.max(0.03, truth * 0.06), mistakes(read, near) {
          if (near(1 / truth)) return "除反了：内阻是电压的变化量除以电流的变化量。";
          if (read < 0 && near(-truth)) return "内阻不是负数，取斜率的绝对值。";
          if (p2 === 1 && Math.abs(read - e / ((e - AXES.near.min) / truth)) < 0.06) return "图线和横轴的交点不是短路电流，因为电压轴不从 0 开始。要用斜率的绝对值 ΔU/ΔI。";
          if (s.rows.some(item => Math.abs(read - item.u / item.i) < 0.05)) return "这是外电路的电阻 U/I，不是内阻。内阻要用 ΔU/ΔI。";
          return p2 === 1 ? "在直线上取两个离得远的点，用电压的差除以电流的差。" : `U₁ − U₄ = (I₄ − I₁) r，也就是 ${(pair.a.u - pair.b.u).toFixed(3)} V 除以 ${(pair.b.i - pair.a.i).toFixed(3)} A。`;
        } });
        s.inner = result.ok;
        s.note = result.ok ? { tone: "good", text: `r = ΔU/ΔI ≈ ${truth.toFixed(2)} Ω。再求电动势。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "emf" && s.inner && !s.emf) {
        const truth = p2 === 1 ? resultOf(c).e : pairs(s)[0].e, first = s.rows[0];
        const result = Explore.checkCalc(value, { truth, gap: 0.0151, mistakes(read, near) {
          if (Math.abs(read - first.u) < 0.003) return "这是第 1 组的路端电压，还要加上内电路的电压 Ir。";
          if (p2 === 1) return "图线延长到 I = 0，和纵轴的交点就是断路时的路端电压，等于电动势。";
          return "把第 1 组的 U、I 和求出的 r 代入 E = U + Ir。";
        } });
        s.emf = result.ok;
        s.note = result.ok ? { tone: "good", text: p2 === 1 ? `图线和纵轴的交点是断路时的路端电压，E ≈ ${truth.toFixed(2)} V。` : `E ≈ ${truth.toFixed(2)} V。另外两对数据照同样的方法由程序算出，再求平均值。` } : { tone: "bad", text: result.message };
      }
    },
    waiting(c) {
      const { s, p2 } = c;
      if (s.rows.length < GROUPS) return `逐渐减小电阻，至少记 ${GROUPS} 组数据（已记 ${s.rows.length} 组）。`;
      if (p2 === 1 && s.axis !== "near") return s.axis ? "电压轴换一个合适的起点。" : "先选电压轴的起点，作出图像。";
      if (p2 === 1 && !cellPlot(c).fit.ok) return "调直线的两端，使数据点均匀地分布在它的两侧。";
      return !s.inner ? "先求出内阻。" : s.emf ? "" : "再求出电动势。";
    },
    questionTitle: "3. 得出结论",
    questions: ({ p2 }) => [
      { key: "fall", label: "电流增大时，路端电压减小，是因为", wrap: true, options: [["inner", "内电路的电压 Ir 增大"], ["emf", "电池的电动势减小"]], answer: "inner", hint: "E = U + Ir，E 不变时，I 增大，Ir 怎样变？" },
      p2 === 1 ? { key: "meet", label: "图线和纵轴的交点表示", wrap: true, options: [["emf", "断路时的路端电压，等于电动势"], ["short", "短路时的电流"]], answer: "emf", hint: "纵轴上各点的电流是多少？" }
        : { key: "many", label: "要测多组数据再求平均值，是为了", wrap: true, options: [["less", "减小误差"], ["safe", "保护电池"]], answer: "less", hint: "只用两组数据，其中一组测得不准会怎样？" },
      { key: "old", label: "常选旧干电池做这个实验，因为它的", wrap: true, options: [["big", "内阻较大，电压变化明显"], ["small", "内阻较小，电压几乎不变"]], answer: "big", hint: "内阻很小时，电流变化，路端电压的变化大不大？" }
    ],
    stage(c) {
      const { s, p1, setup } = c, now = cellNow(p1, s);
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="电流表、电压表和电路：电池、开关、电流表、滑动变阻器串联，电压表并联在电池和开关两端，测路端电压。开关${s.closed ? `闭合，电压约 ${now.volts.toFixed(2)} 伏，电流约 ${now.amps.toFixed(2)} 安` : "断开"}">
        ${dials(now.amps, now.volts)}<path class="rl-wire" d="${tail}"/><path class="rl-wire" d="M62 172V222H150M180 222H262V172"/>
        ${cellMark(118, 172, "E  r")}${switchMark(206, 172, s.closed)}${meterMark(165, 222, "V")}${meterMark(360, 172, "A")}<circle class="rl-node" cx="62" cy="172" r="4"/><circle class="rl-node" cx="262" cy="172" r="4"/>
        ${part("cellName", `<text class="rl-unit-text" x="470" y="160" text-anchor="middle">${setup.cell.name}</text>`, "g")}
        ${Resistance.rheostat(312, s.slide, { active: [s.slide, 100] })}<text class="rl-caption" x="14" y="392">模拟数据</text>
      </svg>`;
    },
    panel(c) {
      const { s, p2 } = c, enough = s.rows.length >= GROUPS, locked = s.inner || s.emf, plots = p2 === 1 && enough && s.axis ? cellPlot(c) : null, list = p2 === 2 ? pairs(s) : [];
      const first = list[0];
      const work = p2 === 1
        ? `${row("axis", "电压轴", [["zero", "从 0 开始"], ["near", "从 0.6 V 开始"]], s.axis, locked)}${plots ? `${plots.svg}${s.axis === "near" ? `<p class="rl-help">${plots.fit.text}</p>` : ""}` : ""}`
        : enough ? `<p class="rl-help">第 1 组和第 4 组、第 2 组和第 5 组、第 3 组和第 6 组各配成一对。由 E = U + Ir，先算第一对：</p><p class="rl-state">${first.a.u.toFixed(3)} + ${first.a.i.toFixed(3)} r = ${first.b.u.toFixed(3)} + ${first.b.i.toFixed(3)} r</p>${s.emf ? Explore.table(["数据", "r/Ω", "E/V"], [...list.map((item, index) => [`${index + 1} 和 ${index + 1 + FAR}`, item.r.toFixed(2), item.e.toFixed(3)]), ["平均", resultOf(c).r.toFixed(2), resultOf(c).e.toFixed(2)]]) : ""}` : "";
      return `${part("power", `<h4>1. 测多组电压和电流</h4>${row("power", "开关 S", [["off", "断开"], ["on", "闭合"]], s.closed ? "on" : "off", s.solved)}`)}
        ${part("slider", slider("slide", "滑片 P", { min: 0, max: 100, value: s.slide, disabled: locked }))}
        ${part("save", `<div class="rl-actions">${button("record", "记录这一组", { primary: s.closed && !enough, disabled: !s.closed || locked })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["次数", "电流<br>I/A", "路端电压<br>U/V"], s.rows.map((item, index) => [index + 1, item.i.toFixed(3), item.u.toFixed(3)]), "记下的数据会列在这里。"))}
        ${part("work", Explore.step(p2 === 1 ? "2. 作 U–I 图像，求 E 和 r" : "2. 列方程组，求 E 和 r", enough, work, `记够 ${GROUPS} 组以后再做。`))}
        ${Explore.noteBox(s, "note-graph")}
        ${part("ends", plots && s.axis === "near" ? `${slider("left", "直线左端", { ...Graph.ENDS, value: s.left, disabled: locked })}${slider("right", "直线右端", { ...Graph.ENDS, value: s.right, disabled: locked })}` : "")}
        ${part("calc", innerReady(c) && !s.emf ? s.inner ? `<p class="rl-help">${p2 === 1 ? "图线和纵轴相交处，电流是 0。读出电动势，保留两位小数。" : "把第 1 组的数据代入 E = U + Ir，保留两位小数。"}</p>${Explore.calcForm("emf", { label: "E", unit: "V" })}` : `<p class="rl-help">${p2 === 1 ? "U = E − Ir，内阻等于图线斜率的绝对值。" : "由上面的方程解出 r。"}保留两位小数。</p>${Explore.calcForm("inner", { label: "r", unit: "Ω" })}` : s.emf ? `<p class="rl-state">E ≈ ${resultOf(c).e.toFixed(2)} V，r ≈ ${resultOf(c).r.toFixed(2)} Ω</p>` : "")}
        ${Explore.noteBox(s, "note-result")}`;
    },
    solution: c => { const { e, r } = resultOf(c); return `${c.setup.cell.name}的电动势 E ≈ ${e.toFixed(2)} V，内阻 r ≈ ${r.toFixed(2)} Ω。由 U = E − Ir，电流增大时，内电路的电压增大，路端电压减小。${c.p2 === 1 ? "图线和纵轴的交点是电动势，斜率的绝对值是内阻；电压轴不从 0 开始时，横轴上的交点不是短路电流。" : "多测几组再求平均值，比只用两组数据误差小。"}旧干电池的内阻较大，电压变化明显，容易测量。`; },
    law: "U = E − Ir",
    facts: c => { const { e, r } = resultOf(c); return [["电动势 E", `约 ${e.toFixed(2)} V`], ["内阻 r", `约 ${r.toFixed(2)} Ω`]]; },
    intro: "用滑动变阻器改变外电路的电阻，测出多组路端电压和电流。",
    how: "E = U + Ir", howDetail: "电压表测路端电压，电流表测通过电池的电流",
    readout: "多测几组，减小误差",
    context: ({ s, setup, p2 }) => `学生在做“电池电动势和内阻的测量”，用${setup.cell.name}，处理数据的方法是${METHODS[p2 - 1]}，数据是模拟的，已记 ${s.rows.length} 组：${s.rows.map(item => `U=${item.u}V、I=${item.i}A`).join("；") || "还没有"}。不要替他算出 E 和 r。`,
    copy: model => ({
      steps: [
        ["连接电路", "电池、开关、电流表、滑动变阻器串联，电压表测路端电压", "闭合开关前，滑动变阻器接入的电阻要最大。"],
        ["多测几组", "不断减小电阻，记下多组电压和电流", "电流不要太大，更不能使电池短路。"],
        ["处理数据", model.p2 === 1 ? "作 U–I 图像，由截距和斜率求 E 和 r" : "每两组数据列一个方程组，求出几组 E 和 r", model.p2 === 1 ? "电压轴的起点要选得合适。" : "配对的两组数据，电流要相差大一些。"],
        ["得出结论", model.s.solved ? model.conclusion : "写出这节电池的电动势和内阻", "单位分别是伏特和欧姆。"]
      ],
      mentor: "为什么不能只测<strong>两组</strong>数据？",
      hint: "小提示：每个数据都有<strong>误差</strong>，多测几组有什么好处？",
      challenge: model.p1 === 3 ? "试试看：换成<strong>旧干电池</strong>，图线会变陡还是变平？" : "试试看：换成<strong>新干电池</strong>，图线会变陡还是变平？"
    })
  };
  function innerReady(c) { const { s, p2 } = c; return s.rows.length >= GROUPS && (p2 === 2 || (s.axis === "near" && cellPlot(c).fit.ok)); }

  kit.register({ [wireLab.id]: Explore.define(wireLab), [cellLab.id]: Explore.define(cellLab) });
  window.MasterLabMeterLabs = Object.freeze({ wire: wireLab, cell: cellLab, sizesOf, ohmOf, diameterOf, rhoOf, wirePlot, wireNow, cellPlot, cellNow, resultOf, pairs, WIRES, METALS, CELLS });
})();
