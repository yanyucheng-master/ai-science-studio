/* 高中必修第三册：观察电容器的充、放电现象；研究导体电阻与长度、横截面积及材料的定量关系（2027-01-01）。
   教材依据：第十章第4节 38、39 页（单刀双掷开关接 1 充电、接 2 放电；电流表指针的偏转方向和示数变化；断开电源后电荷仍被保存；I–t 图像）；
   第十一章第2节 57～59 页参考案例（a、b、c、d 四段导体串联，b、c、d 各有一个因素和 a 不同，用电压之比代替电阻之比，改变滑片位置多测几组；59 页电阻率表）。
   数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  const Meters = window.MasterLabMeters;
  if (!kit || !Explore || !Meters) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const range = count => Array.from({ length: count }, (_, index) => index);
  const round = (value, places) => Number(value.toFixed(places));
  const SOURCE = "人教版 物理 必修第三册";
  const EXAM = "如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|原因|判断|求|计算|已知";

  /* ================= 观察电容器的充、放电现象 ================= */
  const VOLTS = [6, 9], CAPS = [{ name: "甲", mark: "500 μF" }, { name: "乙", mark: "1000 μF" }];
  const OHM = 2000, MICRO = [500, 1000];           // 电阻 2 kΩ
  const TAU = MICRO.map(value => value * 1e-6 * OHM); // 1 s、2 s
  const SHOW = 5.5;                                // 演示 5.5 个时间常数，电流降到最大值的 0.4%
  const FULL = 5;                                  // 电流表满偏 5 mA，零刻度在中间
  const stateAt = ({ volt, tau }, mode, time) => {
    const left = Math.exp(-time / tau);
    return mode === "charge" ? { u: volt * (1 - left), i: volt / OHM * 1000 * left } : { u: volt * left, i: -volt / OHM * 1000 * left };
  };
  const needle = i => `transform: rotate(${n2(i / FULL * 40)}deg)`;
  const GRAPH = { width: 226, height: 62, seconds: 11 };
  const capacitorLab = {
    id: "capacitorCharge", level: "senior", stageName: "高中必修3", menuTitle: "观察电容器的充、放电现象", menuMeta: "接 1 充电 · 接 2 放电 · 看两只表", block: "电学", badge: "观察实验",
    textbook: [{ book: SOURCE, chapter: "第十章 静电场中的能量", section: "4 电容器的电容", pages: [38, 39] }],
    keywords: /电容器/,
    require: [/电容器/, /充电|放电|充、放电|充放电/, /观察|实验|探究|研究/],
    forbid: new RegExp(`${EXAM}|传感器|平行板|极板间距|正对面积|电介质|带电粒子|电容大小|影响|闪光|示波|电感|\\d+(?:\\.\\d+)?\\s*(?:C|库|F|pF|Ω|欧|kΩ|A|mA|J)`),
    supported: /现象|充电|放电|充、放电|充放电|电流|电压|图像/,
    params: [
      { label: "电源电压", desc: "直流电源", options: VOLTS.map(value => `${value} V`) },
      { label: "电容器", desc: "电容不同，充电、放电的时间不同", options: CAPS.map(item => `电容器${item.name}（${item.mark}）`) }
    ],
    example: "电源电压和电容器，例如“观察电容器的充、放电现象，电源电压为 9V，用电容器乙”",
    tokens: ["voltage"], used: p1 => [{ cls: "voltage", value: VOLTS[p1 - 1] }],
    of(source) {
      const volt = source.match(/(\d+(?:\.\d+)?)\s*(?:V|伏)/);
      return [volt ? VOLTS.indexOf(Number(volt[1])) + 1 : 1, /电容器乙/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `观察电容器的充、放电现象：电源电压为 ${VOLTS[p1 - 1]}V，用电容器${CAPS[p2 - 1].name}，先把开关接 1 充电，再把开关接 2 放电，观察电流表和电压表`,
    setup: (p1, p2) => ({ volt: VOLTS[p1 - 1], tau: TAU[p2 - 1], cap: CAPS[p2 - 1] }),
    initial: () => ({ at: "open", run: "", u: 0, seen: { charge: false, hold: false, discharge: false } }),
    act(c, action, value) {
      const { s, setup } = c;
      if (s.run && action !== "settled") return { keep: true };
      if (action === "switch" && value !== s.at) {
        if (value === "1") {
          s.at = "1";
          if (s.u) { s.note = { text: "电容器已经充好电，电流为 0，电压不变。" }; return; }
          s.run = "charge"; s.note = null;
        } else if (value === "2") {
          s.at = "2";
          if (!s.u) { s.note = { tone: "bad", text: "电容器还没有带电，没有电流。先接 1 充电。" }; return; }
          s.run = "discharge"; s.note = null;
        } else {
          s.at = "open";
          if (s.u) { s.seen = { ...s.seen, hold: true }; s.note = { tone: "good", text: `开关断开，电容器和电源分开了。电压表的示数仍是 ${setup.volt.toFixed(2)} V。` }; } else s.note = { text: "电容器没有带电，两只表的示数都是 0。" };
          return;
        }
        return { later: "settled", delay: SHOW * setup.tau * 1000 + 200, motion: true };
      }
      if (action === "settled" && s.run) {
        const mode = s.run;
        s.run = ""; s.u = mode === "charge" ? setup.volt : 0;
        s.seen = { ...s.seen, [mode]: true };
        s.note = { tone: "good", text: mode === "charge" ? "两只表的示数都稳定了。看一看图线，再把开关断开。" : "两只表的示数都回到 0。和充电时的图线比一比。" };
      }
    },
    leave(s) { if (s.run) { s.u = 0; s.run = ""; s.at = "open"; } },
    frame({ s, setup }, elapsed) {
      if (!s.run) return null;
      const time = Math.min(elapsed / 1000, SHOW * setup.tau), { u, i } = stateAt(setup, s.run, time);
      return { needle: needle(i), voltText: { text: `${u.toFixed(2)} V` }, [s.run === "charge" ? "chargeReveal" : "dischargeReveal"]: { width: n2(time / GRAPH.seconds * GRAPH.width) } };
    },
    waiting({ s }) {
      if (!s.seen.charge) return "先把开关接 1，给电容器充电。";
      if (!s.seen.hold) return "充好电以后，把开关断开，看电压表的示数。";
      return s.seen.discharge ? "" : "再把开关接 2，让电容器放电。";
    },
    questionTitle: "2. 得出结论",
    questions: () => [
      { key: "charge", label: "充电时，电流和两极板间的电压", wrap: true, options: [["down", "电流减小到 0，电压增大到稳定"], ["up", "电流和电压都一直增大"], ["same", "电流和电压都保持不变"]], answer: "down", hint: "看充电的 I–t 图线，再想电压表的示数怎样变。" },
      { key: "way", label: "放电电流的方向", wrap: true, options: [["back", "和充电时相反"], ["same", "和充电时相同"]], answer: "back", hint: "两次电流表的指针各偏向哪一边？" },
      { key: "hold", label: "充好电后断开开关，电压不变，说明", wrap: true, options: [["keep", "电荷仍保存在电容器中"], ["flow", "电源还在给它充电"]], answer: "keep", hint: "开关断开后，电容器和电源还连着吗？" },
      { key: "energy", label: "放电时，电容器储存的能量", wrap: true, options: [["turn", "通过电流做功转化为其他形式的能量"], ["stay", "仍然全部储存在电容器中"]], answer: "turn", hint: "放电结束时，两极板间的电压是多少？" }
    ],
    stage(c) {
      const { s, setup } = c, { volt, cap } = setup, shown = s.run ? (s.run === "charge" ? 0 : volt) : s.u;
      const top = volt / OHM * 1000;
      const plot = (mode, x, seen) => {
        const sign = mode === "charge" ? 1 : -1, zero = mode === "charge" ? 388 : 316, px = time => n2(x + time / GRAPH.seconds * GRAPH.width), py = i => n2(zero - i / FULL * GRAPH.height);
        const line = range(61).map(index => { const time = index / 60 * SHOW * setup.tau; return `${index ? "L" : "M"}${px(time)} ${py(stateAt(setup, mode, time).i)}`; }).join("");
        return `<path class="rl-axis" d="M${x} ${sign > 0 ? 312 : 392}V${sign > 0 ? 392 : 308}M${x - 4} ${zero}H${x + GRAPH.width + 8}"/><text class="rl-vernier-text" x="${x + 6}" y="${sign > 0 ? 322 : 390}">I</text><text class="rl-vernier-text" x="${x + GRAPH.width + 8}" y="${sign > 0 ? zero - 6 : zero + 16}" text-anchor="end">t</text><text class="rl-vernier-text" x="${x + 120}" y="${sign > 0 ? 330 : 384}" text-anchor="middle">${mode === "charge" ? "充电" : "放电"}</text>
          <clipPath id="cap-${mode}"><rect data-part="${mode}Reveal" x="${x}" y="300" width="${s.run === mode ? 0 : seen ? GRAPH.width + 4 : 0}" height="96"/></clipPath><path class="rl-plot" clip-path="url(#cap-${mode})" d="${line}"/>`;
      };
      const swing = { open: 0, 1: -24, 2: 24 }[s.at];
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="电源、单刀双掷开关、电流表、电容器、数字电压表和电阻组成的电路。开关${s.at === "open" ? "断开" : `接 ${s.at}`}。电压 ${shown.toFixed(2)} 伏${s.run ? "，正在变化" : ""}">
        <text class="rl-caption" x="14" y="20">模拟数据</text>
        <path class="rl-wire" d="M60 124V60H150M60 148V270H240M150 200V270M340 270H530V196M214 130H270M330 130H530V144M430 130V184M430 200V270"/>
        <path class="rl-symbol-line" d="M40 124H80"/><path class="rl-battery" d="M50 148H70"/><text class="rl-symbol-text" x="28" y="118">＋</text><text class="rl-caption" x="84" y="142">${volt} V</text>
        <circle class="rl-node" cx="150" cy="60" r="5"/><text class="rl-unit-text" x="150" y="46" text-anchor="middle">1</text><circle class="rl-node" cx="150" cy="200" r="5"/><text class="rl-unit-text" x="168" y="206">2</text><path class="rl-wire" d="M150 200V270"/>
        <circle class="rl-node" cx="214" cy="130" r="5"/><text class="rl-unit-text" x="222" y="118">S</text>${part("switch", `<path class="rl-symbol-line" d="M214 130H132"/>`, "g", `class="rl-throw" data-live-style style="transform: rotate(${s.at === "1" ? 47 : s.at === "2" ? -47 : 0}deg)"`)}
        <g transform="translate(300 130)"><circle class="rl-face" r="52"/><path class="rl-arc" d="M${n2(-40 * Math.sin(40 * Math.PI / 180))} ${n2(18 - 40 * Math.cos(40 * Math.PI / 180))}A40 40 0 0 1 ${n2(40 * Math.sin(40 * Math.PI / 180))} ${n2(18 - 40 * Math.cos(40 * Math.PI / 180))}"/>${[-5, -2.5, 0, 2.5, 5].map(value => { const turn = value / FULL * 40 * Math.PI / 180; return `<path class="rl-tick" d="M${n2(40 * Math.sin(turn))} ${n2(18 - 40 * Math.cos(turn))}L${n2(46 * Math.sin(turn))} ${n2(18 - 46 * Math.cos(turn))}"/>`; }).join("")}<text class="rl-vernier-text" y="-32" text-anchor="middle">0</text><text class="rl-unit-text" y="44" text-anchor="middle">mA</text>
          ${part("needle", '<path class="rl-pointer" d="M0 18V-20"/>', "g", `class="rl-needle-zero" data-live-style style="${needle(0)}"`)}<circle class="rl-hub" cy="18" r="4"/></g>
        <path class="rl-capacitor" d="M406 184H454M406 200H454"/><text class="rl-unit-text" x="462" y="198">C</text>${part("plates", s.run || s.u ? '<text class="rl-force-text" x="392" y="184">＋</text><text class="rl-force-text" x="392" y="212">－</text>' : "", "g")}
        <text data-no-formula class="rl-vernier-text" x="424" y="232" text-anchor="end">${part("capText", cap.mark, "tspan")}</text>
        <rect class="rl-body" x="484" y="144" width="74" height="52" rx="6"/><text class="rl-vernier-text" x="521" y="163" text-anchor="middle">电压表</text><text data-no-formula class="rl-volt-text" x="521" y="185" text-anchor="middle">${part("voltText", `${shown.toFixed(2)} V`, "tspan")}</text>
        <rect class="rl-symbol" x="240" y="258" width="100" height="24"/><text class="rl-unit-text" x="290" y="276" text-anchor="middle">R 2 kΩ</text>
        ${part("flow", s.run ? `<path class="rl-force" d="${s.run === "charge" ? "M360 118h34m-9 -6l9 6l-9 6" : "M394 118h-34m9 -6l-9 6l9 6"}"/><text class="rl-force-text" x="377" y="106" text-anchor="middle">I</text>` : "", "g")}
        ${part("plots", `${plot("charge", 34, s.seen.charge)}${plot("discharge", 310, s.seen.discharge)}`, "g")}
      </svg>`;
    },
    panel(c) {
      const { s, setup } = c, busy = Boolean(s.run), rows = [];
      if (s.seen.charge) rows.push(["接 1", `由 ${(setup.volt / 2).toFixed(1)} 变到 0`, "向右", `由 0 变到 ${setup.volt}`]);
      if (s.seen.hold) rows.push(["断开", "0", "不偏", `${setup.volt}，不变`]);
      if (s.seen.discharge) rows.push(["接 2", `由 ${(setup.volt / 2).toFixed(1)} 变到 0`, "向左", `由 ${setup.volt} 变到 0`]);
      return `${part("switchRow", `<h4>1. 充电、断开、放电</h4><p class="rl-help">电流从电流表左端流入时，指针向右偏。每次都盯住两只表，看示数怎样变。</p>${row("switch", "开关 S", [["1", "接 1"], ["open", "断开"], ["2", "接 2"]], s.at, busy || s.solved)}`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["开关", "电流<br>I/mA", "指针", "电压<br>U/V"], rows, "观察到的现象会列在这里。"))}`;
    },
    solution: () => "充电时，电流从电源正极流向电容器的正极板，电流逐渐减小到 0，两极板间的电压增大到稳定。断开开关后电压不变，电荷仍保存在电容器中。放电时，电流方向和充电时相反，电流和电压都减小到 0，储存的能量通过电流做功转化为其他形式的能量。",
    law: "充电、放电都是短暂的，稳定后电流为 0",
    facts: ({ setup }) => [["充好电时的电压", `${setup.volt} V`], ["刚接通时的电流", `${(setup.volt / 2).toFixed(1)} mA`]],
    intro: "把开关接 1、断开、再接 2，观察电流表和电压表怎样变化。",
    how: "比较充电和放电时两只表的变化", howDetail: "电流表的零刻度在中间，指针可以向两边偏",
    readout: "看电流的方向和大小怎样变",
    context: ({ s, setup }) => `学生在做“观察电容器的充、放电现象”，电源 ${setup.volt}V，电容器 ${setup.cap.mark}，数据是模拟的。已观察：${[s.seen.charge && "充电", s.seen.hold && "断开后", s.seen.discharge && "放电"].filter(Boolean).join("、") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["充电", "开关接 1，电源给电容器充电，观察电流表和电压表", "注意指针偏向哪一边。"],
        ["断开", "示数稳定后断开开关，再看电压表", "电容器和电源已经分开。"],
        ["放电", "开关接 2，电容器对电阻 R 放电，观察两只表", "和充电时比较。"],
        ["得出结论", model.s.solved ? model.conclusion : "说出电流、电压怎样变化，能量到哪里去了", "可以对照 I–t 图线。"]
      ],
      mentor: "充电时，两极板间的电压越来越大，<strong>充电电流</strong>为什么越来越小？",
      hint: "小提示：电阻 R 两端的电压等于<strong>电源电压减去</strong>电容器两端的电压。",
      challenge: model.p2 === 1 ? "试试看：换成<strong>电容更大</strong>的电容器乙，充电时间怎样变？" : "试试看：把<strong>电源电压</strong>换一个值，刚接通时的电流怎样变？"
    })
  };

  /* ================= 研究导体电阻与长度、横截面积及材料的定量关系 ================= */
  // rho：电阻率，取教材 59 页的表，单位 10⁻⁷ Ω·m；长度 cm，横截面积 mm²
  const METALS = { nicr: { name: "镍铬合金", rho: 10 }, nicu: { name: "镍铜合金", rho: 5 }, mncu: { name: "锰铜合金", rho: 4.4 } };
  const GROUPS = [
    { name: "甲", list: { a: [50, 0.1, "nicr"], b: [100, 0.1, "nicr"], c: [50, 0.2, "nicr"], d: [50, 0.1, "mncu"] } },
    { name: "乙", list: { a: [40, 0.2, "nicr"], b: [120, 0.2, "nicr"], c: [40, 0.1, "nicr"], d: [40, 0.2, "nicu"] } }
  ];
  const POWER = [4.5, 6], WIRES = ["a", "b", "c", "d"], MOST = 20, LIMIT = 3; // 三节、四节干电池；滑动变阻器 20 Ω；电压表用 0～3 V
  const ohmOf = ([length, area, metal]) => METALS[metal].rho * 1e-7 * (length / 100) / (area * 1e-6);
  const wireVolts = (p1, p2, slide, name) => {
    const { list } = GROUPS[p1 - 1], total = WIRES.reduce((sum, key) => sum + ohmOf(list[key]), 0) + MOST * (1 - slide / 100);
    return round(POWER[p2 - 1] / total * ohmOf(list[name]) * (1 + (Reading.series(`wireFactors-${p1}-${p2}-${name}`, slide)() - 0.5) * 0.014), 2);
  };
  const fullSets = s => s.sets.filter(set => WIRES.every(name => name in set.u));
  const ratioMean = (s, name) => { const sets = fullSets(s); return sets.reduce((sum, set) => sum + set.u[name] / set.u.a, 0) / sets.length; };
  const wireLab = {
    id: "wireFactors", level: "senior", stageName: "高中必修3", menuTitle: "研究导体电阻与长度、横截面积及材料的定量关系", menuMeta: "四段导体串联 · 比电压 · 得比例", block: "电学",
    textbook: [{ book: SOURCE, chapter: "第十一章 电路及其应用", section: "2 导体的电阻", pages: [57, 58, 59] }],
    keywords: /电阻(?:大小)?(?:与|和|跟|同|的因素)|影响.{0,6}电阻/,
    require: [/导体|导线|金属丝|电阻丝|电阻/, /长度/, /横截面积|粗细|材料/, /研究|探究|实验/],
    forbid: new RegExp(`${EXAM}|温度|滑动变阻器的|铅笔|电阻率的测量|半径|直径|拉长|对折|\\d+(?:\\.\\d+)?\\s*(?:Ω|欧|A|mA|m\\b|cm|mm|倍)`),
    supported: /关系|因素|电阻/,
    params: [
      { label: "导体", desc: "b、c、d 各有一个因素和 a 不同", options: GROUPS.map(item => `${item.name}组`) },
      { label: "电源", desc: "换电源，各段的电压跟着变，比值变不变？", options: POWER.map(value => `${value} V`) }
    ],
    example: "哪一组导体，例如“研究导体电阻与长度、横截面积及材料的定量关系，用乙组导体”",
    tokens: ["voltage"], used: (p1, p2) => [{ cls: "voltage", value: POWER[p2 - 1] }],
    of(source) {
      const volt = source.match(/(\d+(?:\.\d+)?)\s*(?:V|伏)/);
      return [/乙组/.test(source) ? 2 : 1, volt ? POWER.indexOf(Number(volt[1])) + 1 : 1];
    },
    ask: (p1, p2) => `研究导体电阻与长度、横截面积及材料的定量关系：把${GROUPS[p1 - 1].name}组的导体 a、b、c、d 串联，电源电压为 ${POWER[p2 - 1]}V，用电压表分别测量各段两端的电压，比较电压之比`,
    setup: (p1, p2) => ({ ...GROUPS[p1 - 1], power: POWER[p2 - 1] }),
    noteAt: { ratioB: "note-ratio", ratioC: "note-ratio" },
    initial: () => ({ closed: false, slide: 30, probe: "", sets: [], ratioB: false, ratioC: false }),
    act(c, action, value) {
      const { s, p1, p2, setup } = c, now = s.sets[s.sets.length - 1];
      if (action === "power") { s.closed = value === "on"; s.note = s.closed ? { tone: "good", text: "四段导体串联，通过它们的电流相等。把电压表依次接到各段两端。" } : null; return; }
      if (action === "slide" && !s.ratioB) {
        if (s.slide === value) return;
        const broken = now && now.slide === s.slide && !WIRES.every(name => name in now.u);
        if (broken) s.sets = s.sets.slice(0, -1);
        s.slide = value;
        s.note = broken ? { tone: "bad", text: "测同一组时滑片不能动，否则电流变了，电压不能比较。这一组没有测完，已经去掉，重新测四段。" } : null;
        return;
      }
      if (action === "probe") { s.probe = value; s.note = null; return; }
      if (action === "record") {
        if (!s.closed) { s.note = { tone: "bad", text: "先闭合开关。" }; return; }
        if (!s.probe) { s.note = { tone: "bad", text: "先把电压表接到一段导体两端。" }; return; }
        const same = s.sets.find(set => set.slide === s.slide), u = wireVolts(p1, p2, s.slide, s.probe);
        if (!same && s.sets.some(set => Math.abs(set.slide - s.slide) < 15)) { s.note = { tone: "bad", text: "滑片的位置和上一组太接近，移动得远一些再测。" }; return; }
        if (same && s.probe in same.u) { s.note = { text: `这一组的 ${s.probe} 已经测过了，换一段。` }; return; }
        if (same) s.sets = s.sets.map(set => set === same ? { ...set, u: { ...set.u, [s.probe]: u } } : set); else s.sets = [...s.sets, { slide: s.slide, u: { [s.probe]: u } }];
        const done = WIRES.every(name => name in s.sets[s.sets.length - 1].u);
        s.note = { tone: "good", text: `${s.probe} 两端的电压是 ${u.toFixed(2)} V。${done ? fullSets(s).length < 2 ? "这一组测完了。移动滑片，再测一组。" : "两组都测完了。" : ""}` };
        return;
      }
      if ((action === "ratioB" || action === "ratioC" && s.ratioB) && !s[action] && fullSets(s).length >= 2) {
        const name = action === "ratioB" ? "b" : "c", truth = ratioMean(s, name);
        const result = Explore.checkCalc(value, { truth, gap: Math.max(0.03, truth * 0.03), mistakes(read, near) {
          if (near(1 / truth)) return `除反了：要用 ${name} 的电压除以 a 的电压。`;
          if (fullSets(s).some(set => near(set.u[name]))) return "这是电压，还要除以 a 两端的电压。";
          if (fullSets(s).some(set => near(set.u[name] - set.u.a))) return "不是相减，是相除。";
          return `用同一组里 ${name} 的电压除以 a 的电压，保留两位小数。`;
        } });
        s[action] = result.ok;
        const [la, sa] = setup.list.a, [lb] = setup.list.b, [, sc] = setup.list.c;
        s.note = result.ok ? { tone: "good", text: name === "b" ? `R_b ∶ R_a ≈ ${truth.toFixed(2)}，它们的长度之比是 ${n2(lb / la)}。再算 c 和 a。` : `R_c ∶ R_a ≈ ${truth.toFixed(2)}，它们的横截面积之比是 ${n2(sc / sa)}。d 和 a 的电压之比也列在表中。` } : { tone: "bad", text: result.message };
      }
    },
    waiting({ s }) {
      const sets = fullSets(s).length;
      if (sets < 2) return `移动滑片，至少测完 2 组（已有 ${sets} 组）。`;
      return !s.ratioB ? "先算出 b 和 a 的电阻之比。" : !s.ratioC ? "再算出 c 和 a 的电阻之比。" : "";
    },
    questionTitle: "3. 得出结论",
    questions: () => [
      { key: "series", label: "可以用电压之比代替电阻之比，是因为四段导体", wrap: true, options: [["same", "串联，电流相等"], ["volt", "两端的电压相等"]], answer: "same", hint: "由 U = IR，什么量相同时，U 和 R 成正比？" },
      { key: "length", label: "材料、横截面积相同时，电阻跟长度", wrap: true, options: [["direct", "成正比"], ["inverse", "成反比"], ["none", "没有关系"]], answer: "direct", hint: "比较 b 和 a：长度之比和电阻之比。" },
      { key: "area", label: "材料、长度相同时，电阻跟横截面积", wrap: true, options: [["direct", "成正比"], ["inverse", "成反比"], ["none", "没有关系"]], answer: "inverse", hint: "比较 c 和 a：横截面积之比和电阻之比。" },
      { key: "metal", label: "长度、横截面积相同，材料不同时，电阻", wrap: true, options: [["differ", "不同"], ["same", "相同"]], answer: "differ", hint: "d 和 a 只有材料不同，它们的电压相等吗？" }
    ],
    stage(c) {
      const { s, p1, p2, setup } = c, { list, power } = setup, on = s.closed && s.probe, u = on ? wireVolts(p1, p2, s.slide, s.probe) : 0;
      const places = { a: [52, 84], b: [158, 130], c: [310, 84], d: [416, 84] }; // 左端横坐标、画面长度
      const wire = name => { const [x, length] = places[name], [, area, metal] = list[name]; return `<path class="rl-wire-${metal}" style="stroke-width: ${n2(5 + area * 40)}" d="M${x} 218H${x + length}"/><circle class="rl-node" cx="${x}" cy="218" r="4"/><circle class="rl-node" cx="${x + length}" cy="218" r="4"/><text class="rl-force-text" x="${x + length / 2}" y="250" text-anchor="middle">${name}</text>`; };
      const [px, pl] = places[s.probe] || [0, 0];
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="四段导体 a、b、c、d 和滑动变阻器串联，电压表${s.probe ? `接在 ${s.probe} 两端，示数 ${u.toFixed(2)} 伏` : "还没有接"}。开关${s.closed ? "闭合" : "断开"}">
        <text class="rl-caption" x="14" y="24">模拟数据</text>
        <svg class="rl-dial-small" x="150" y="4" width="260" height="144" viewBox="16 0 528 292">${Meters.dial(Meters.METERS.voltmeter)}${part("hand", '<path class="rl-pointer" d="M280 272V78"/>', "g", `class="rl-pointer-group" data-live-style style="transform: rotate(${n2(-Meters.SWEEP + 2 * Meters.SWEEP * u / LIMIT)}deg)"`)}<circle class="rl-hub" cx="280" cy="272" r="9"/></svg>
        <text class="rl-caption" x="420" y="100">用 0～3 V</text>
        ${part("leads", s.probe ? `<path class="rl-strand" d="M${px} 212V168H230V146M${px + pl} 212V182H330V146"/>` : "", "g")}
        <path class="rl-wire" d="M52 218H30V330H70M500 218H532V330H448M136 218H158M288 218H310M394 218H416"/>${part("wires", WIRES.map(wire).join(""), "g")}
        <g transform="translate(104 330)"><path class="rl-symbol-line" d="M-34 0H-6M6 0H34M-6 -18V18"/><path class="rl-battery" d="M6 -10V10"/><text data-no-formula class="rl-caption" y="42" text-anchor="middle">${part("powerText", `${power} V`, "tspan")}</text></g>
        <path class="rl-wire" d="M138 330H182M222 330H300"/><g transform="translate(200 330)"><circle class="rl-node" cx="-18" r="4"/><circle class="rl-node" cx="18" r="4"/>${part("switch", '<path class="rl-symbol-line" d="M-18 0H16"/>', "g", `class="rl-lever-group rl-lever-small" data-live-style style="transform: rotate(${s.closed ? 0 : -28}deg)"`)}<text class="rl-caption" y="34" text-anchor="middle">S</text></g>
        <rect class="rl-symbol" x="300" y="318" width="148" height="24"/><text class="rl-caption" x="374" y="368" text-anchor="middle">滑动变阻器</text>${part("arm", '<path class="rl-arrow" d="M0 290V314m-6 -8l6 8l6 -8"/>', "g", `class="rl-tip-move" data-live-style style="transform: translate(${n2(306 + s.slide * 1.36)}px, 0)"`)}
      </svg>`;
    },
    panel(c) {
      const { s, setup } = c, sets = fullSets(s), ready = sets.length >= 2;
      const info = Explore.table(["导体", "长度<br>l/cm", "横截面积<br>S/mm²", "材料"], WIRES.map(name => { const [length, area, metal] = setup.list[name]; return [name, length, area.toFixed(1), METALS[metal].name]; }));
      const data = Explore.table(["组", ...WIRES.map(name => `U<sub>${name}</sub>/V`), ...(s.ratioC ? ["U<sub>d</sub>∶U<sub>a</sub>"] : [])], s.sets.map((set, index) => [index + 1, ...WIRES.map(name => name in set.u ? set.u[name].toFixed(2) : ""), ...(s.ratioC ? [(set.u.d / set.u.a).toFixed(2)] : [])]), "测得的电压会列在这里。");
      return `${part("info", `<h4>1. 分别测四段导体的电压</h4>${info}`)}
        ${part("power", row("power", "开关 S", [["off", "断开"], ["on", "闭合"]], s.closed ? "on" : "off", s.solved))}
        ${part("slide", slider("slide", "移动滑片", { min: 0, max: 90, step: 5, value: s.slide, disabled: s.ratioB }))}
        ${part("probe", `${row("probe", "电压表接", WIRES.map(name => [name, name]), s.probe, s.ratioB)}<div class="rl-actions rl-submit">${button("record", "记录电压", { primary: s.closed && !ready, disabled: s.ratioB })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", data)}
        ${part("ratio", Explore.step("2. 算出电阻之比", ready, `<p class="rl-help">电流相等，电阻之比等于电压之比。用同一组的数据，保留两位小数。</p>${s.ratioB ? `<p class="rl-state">R_b ∶ R_a ≈ ${ratioMean(s, "b").toFixed(2)}${s.ratioC ? `，R_c ∶ R_a ≈ ${ratioMean(s, "c").toFixed(2)}` : ""}</p>`.replace(/R_([abc])/g, "R<sub>$1</sub>") : Explore.calcForm("ratioB", { label: "U<sub>b</sub> ∶ U<sub>a</sub>", unit: "" })}${s.ratioB && !s.ratioC ? Explore.calcForm("ratioC", { label: "U<sub>c</sub> ∶ U<sub>a</sub>", unit: "" }) : ""}`, "测完 2 组以后再算。"))}
        ${Explore.noteBox(s, "note-ratio")}`.replace(/R_([abc])/g, "R<sub>$1</sub>");
    },
    solution: ({ s }) => `四段导体串联，电流相等，电阻之比等于电压之比。同种材料的导体，电阻跟长度成正比，跟横截面积成反比；长度和横截面积相同时，材料不同，电阻不同（这次 d 的电阻是 a 的 ${ratioMean(s, "d").toFixed(2)} 倍）。写成公式是 R = ρl/S，ρ 是材料的电阻率。`,
    law: "R = ρl / S",
    facts: ({ s }) => [["b 与 a 的电阻之比", ratioMean(s, "b").toFixed(2)], ["c 与 a 的电阻之比", ratioMean(s, "c").toFixed(2)]],
    intro: "把电压表依次接到四段导体两端，由电压之比得出电阻之比。",
    how: "控制变量，比较电压之比", howDetail: "四段导体串联，通过的电流相等",
    readout: "电阻之比等于电压之比",
    context: ({ s, setup }) => `学生在做“研究导体电阻与长度、横截面积及材料的定量关系”，用${setup.name}组导体，数据是模拟的，已测完 ${fullSets(s).length} 组：${fullSets(s).map(set => WIRES.map(name => `U${name}=${set.u[name]}V`).join("、")).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["连接电路", "四段导体串联，b、c、d 各有一个因素和 a 不同", "这样一次实验就能比较三个因素。"],
        ["测电压", "保持滑片不动，用电压表分别测四段导体两端的电压", "同一组数据要在同一电流下测得。"],
        ["多测几组", "移动滑片，改变电流，再测一组", "看电压之比变不变。"],
        ["得出结论", model.s.solved ? model.conclusion : "算出电阻之比，和长度之比、横截面积之比对照", "不必算出电阻的数值。"]
      ],
      mentor: "这个实验为什么<strong>不需要电流表</strong>？",
      hint: "小提示：四段导体怎样连接？通过它们的<strong>电流</strong>有什么关系？",
      challenge: "试试看：换<strong>乙组</strong>导体，横截面积变小时，电阻怎样变？"
    })
  };

  kit.register({ [capacitorLab.id]: Explore.define(capacitorLab), [wireLab.id]: Explore.define(wireLab) });
  window.MasterLabCapacitorWire = Object.freeze({ capacitor: capacitorLab, wire: wireLab, stateAt, TAU, wireVolts, ohmOf, GROUPS, ratioMean });
})();
