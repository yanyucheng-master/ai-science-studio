/* 用电流表测量电流、用电压表测量电压（2026-12-22，仪器读数练习）。
   教材依据：人教版九年级全一册第十五章第4节（56、57 页）、第十六章第1节（68、69 页）。
   学生自己选接线柱、试触、闭合开关，再读表盘填示数；读对以前页面不给出示数。
   两只表共用一张表盘：30 小格，上排、下排各对应一个接线柱。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { n2 } = kit.helpers;
  const { part, button, row } = Reading.ui;
  const TICKS = 30;
  const SWEEP = 48; // 指针从 -48° 转到 +48°
  const exact = (ticks, division) => Number((ticks * division).toFixed(2));

  const METERS = {
    ammeter: {
      id: "ammeterReading", name: "电流表", quantity: "电流", letter: "A", symbol: "I", unit: "A", units: { A: 1, mA: 0.001 },
      menuTitle: "用电流表测量电流", title: "用电流表测量电流：接线与读数", connect: "串联",
      textbook: { chapter: "第十五章 电流和电路", section: "第4节 电流的测量", pages: [56, 57] },
      ranges: [
        { terminal: "0.6", max: 0.6, division: 0.02, row: "lower", rowText: "下排", labels: ["0", "0.2", "0.4", "0.6"], from: 6, to: 29 },
        { terminal: "3", max: 3, division: 0.1, row: "upper", rowText: "上排", labels: ["0", "1", "2", "3"], from: 7, to: 28 }
      ],
      places: ["电源正极和小灯泡之间", "小灯泡和电源负极之间"],
      placeLabel: "电流表的位置", placeNote: "换一个位置再测一次，比较两次示数",
      placeOf: source => /负极之间/.test(source) ? 2 : 1,
      same: "电流表换到另一个位置，示数不变。",
      after: "读完示数要尽快断开开关，减少电池损耗。",
      small: "没有超出测量范围，但指针偏转很小。被测电流不超过 0.6A，改接“0.6”接线柱读得更准。",
      keywords: /电流表/, require: [/电流表/, /测量|练习|读数|读出|使用/],
      forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|规则|区别|不同|干电池|蓄电池|家庭电路|能否|是否|故障|损坏|烧坏|内阻|改装|串联电路|并联电路|规律|关系|电压|电阻|变阻器|功率|多用|示数(?:之比|变|为|是)|L1|L2|R1|R2|\bG\b/
    },
    voltmeter: {
      id: "voltmeterReading", name: "电压表", quantity: "电压", letter: "V", symbol: "U", unit: "V", units: { V: 1, mV: 0.001 },
      menuTitle: "用电压表测量电压", title: "用电压表测量电压：接线与读数", connect: "并联",
      textbook: { chapter: "第十六章 电压 电阻", section: "第1节 电压", pages: [68, 69] },
      ranges: [
        { terminal: "3", max: 3, division: 0.1, row: "lower", rowText: "下排", labels: ["0", "1", "2", "3"], from: 8, to: 28 },
        { terminal: "15", max: 15, division: 0.5, row: "upper", rowText: "上排", labels: ["0", "5", "10", "15"], from: 7, to: 28 }
      ],
      places: ["小灯泡两端", "电源两端"],
      placeLabel: "测哪里的电压", placeNote: "先测小灯泡两端，再测电源两端，比较两次示数",
      placeOf: source => /电源两端/.test(source) && !/灯泡两端/.test(source) ? 2 : 1,
      same: "只有一个用电器时，用电器两端的电压等于电源两端的电压。",
      after: "读完示数后断开开关。",
      small: "没有超出测量范围。测得的电压不超过 3V，改接“3”接线柱读得更准。",
      keywords: /电压表/, require: [/电压表/, /测量|练习|读数|读出|使用/],
      forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|规则|区别|不同|干电池|蓄电池|家庭电路|能否|是否|故障|损坏|烧坏|内阻|改装|串联电路|并联电路|规律|关系|电流|电阻|变阻器|功率|多用|示数(?:之比|变|为|是)|L1|L2|R1|R2/
    }
  };

  /* ---------- 题目：题号 → 示数 ---------- */
  function puzzle(meter, number) {
    const random = Reading.series(meter.id, number);
    const index = random() < 0.55 ? 0 : 1;
    const range = meter.ranges[index];
    let ticks = Reading.between(random, range.from, range.to);
    if (ticks % 10 === 0) ticks += 1; // 不正好指在有数字的刻度上
    return { index, range, ticks, truth: exact(ticks, range.division) };
  }

  /* ---------- 接线与通电 ---------- */
  // 接线结果：ok 可以读数；其余各有一条说明。turn 是指针偏转占满刻度的比例
  function wiring(meter, question, { input, output }) {
    if (!input || !output) return { code: "missing", turn: 0, text: "两根导线都要接到接线柱上。" };
    if (input !== "-" && output !== "-") return { code: "noNegative", turn: 0, text: `两根导线都接在红色接线柱上，没有接“－”接线柱，${meter.name}不能工作。` };
    if (input === "-") return { code: "reversed", turn: -0.06, text: `指针反向偏转：电流要从红色接线柱流进，从“－”接线柱流出。两根导线接反了，容易损坏${meter.name}。` };
    const range = meter.ranges.find(item => item.terminal === input);
    const turn = question.truth / range.max;
    if (turn > 1) return { code: "over", range, turn: 1.07, text: `指针超过了最大刻度：被测${meter.quantity}超出 0～${range.max}${meter.unit} 的测量范围，可能损坏${meter.name}。断开开关，改接“${meter.ranges[1].terminal}”接线柱。` };
    if (range !== question.range) return { code: "coarse", range, turn, text: meter.small };
    return { code: "ok", range, turn, text: "" };
  }

  function act(meter, s, action, value, question) {
    const link = () => wiring(meter, question, s);
    if (action === "input" || action === "output") {
      if (s.solved) return;
      const opposite = action === "input" ? "output" : "input";
      const powered = s.power === "closed";
      s[action] = value;
      if (s[opposite] === value) s[opposite] = "";
      s.power = "open";
      s.note = powered ? { text: "改接线前先断开开关，已经断开。" } : null;
      s.feedback = null;
    } else if (action === "touch") {
      const result = link();
      if (result.code === "missing") { s.note = { tone: "bad", text: result.text }; return; }
      s.power = "touch";
      s.note = result.code === "ok"
        ? { tone: "good", text: "试触：指针向右偏转，没有超出测量范围，可以闭合开关。" }
        : { tone: "bad", text: `试触：${result.text}` };
      return { later: "release", delay: 1100 };
    } else if (action === "release") {
      if (s.power === "touch") s.power = "open";
    } else if (action === "power") {
      if (s.power === "closed") { s.power = "open"; s.note = null; return; }
      const result = link();
      if (result.code === "missing") { s.note = { tone: "bad", text: result.text }; return; }
      s.power = "closed";
      s.note = result.code === "ok" ? { tone: "good", text: `${meter.name}正常工作，正对表盘读数。` } : { tone: "bad", text: result.text };
    }
  }

  // 按填的数推断错在哪里，只指出原因，不说出示数
  function mistake(meter, { range, ticks, truth }, read) {
    const other = meter.ranges.find(item => item !== range);
    if (Math.abs(read - exact(ticks, other.division)) < 1e-6) return `你读的是另一排刻度。现在接的是“${range.terminal}”接线柱，要看${range.rowText}（0～${range.max}${meter.unit}）。`;
    const common = Reading.tickMistake(read, { truth, major: Math.floor(ticks / 10) * 10 * range.division, minor: ticks % 10, per: 10, division: range.division, order: "从左边的大刻度往右数到指针" });
    if (common) return common;
    return "和指针的位置对不上。先看接的是哪个接线柱、该读哪一排，再算分度值，最后数小格。";
  }

  /* ---------- 画面 ---------- */
  const polar = (deg, radius) => ({ x: n2(280 + radius * Math.sin(deg * Math.PI / 180)), y: n2(272 - radius * Math.cos(deg * Math.PI / 180)) });
  function dial(meter) {
    const [lower, upper] = meter.ranges;
    const ticks = Array.from({ length: TICKS + 1 }, (_, index) => {
      const deg = -SWEEP + (2 * SWEEP * index) / TICKS;
      const a = polar(deg, 186);
      const b = polar(deg, index % 10 === 0 ? 210 : index % 5 === 0 ? 203 : 197);
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${index % 10 === 0 ? "rl-major" : "rl-minor"}"/>`;
    }).join("");
    const labels = (range, radius) => range.labels.map((text, index) => { const p = polar(-SWEEP + (2 * SWEEP * index) / 3, radius); return `<text x="${p.x}" y="${n2(p.y + 7)}" text-anchor="middle">${text}</text>`; }).join("");
    const from = polar(-SWEEP, 186), to = polar(SWEEP, 186);
    return `<rect class="rl-case" x="24" y="8" width="512" height="292" rx="20"/><path class="rl-face" d="M46 292V44a14 14 0 0 1 14-14H500a14 14 0 0 1 14 14V292Z"/>
      <path class="rl-arc" d="M${from.x} ${from.y}A186 186 0 0 1 ${to.x} ${to.y}"/>${ticks}
      <g class="rl-scale">${labels(upper, 226)}${labels(lower, 164)}</g><text class="rl-letter" x="280" y="206" text-anchor="middle">${meter.letter}</text>`;
  }
  function terminals(meter, s) {
    const spots = [["-", 120, "－"], [meter.ranges[0].terminal, 280, meter.ranges[0].terminal], [meter.ranges[1].terminal, 440, meter.ranges[1].terminal]];
    const lead = (value, kind) => { const spot = spots.find(item => item[0] === value); return spot ? `<path class="rl-lead rl-lead-${kind}" d="M${spot[1]} 334V392"/><text class="rl-lead-text rl-lead-${kind}" x="${spot[1] + 14}" y="384">${kind === "in" ? "流入" : "流出"}</text>` : ""; };
    return `${lead(s.input, "in")}${lead(s.output, "out")}${spots.map(([value, x, text]) => `<circle class="rl-post ${value === "-" ? "is-negative" : "is-positive"}" cx="${x}" cy="326" r="15"/><text class="rl-post-text" x="${x - 26}" y="333" text-anchor="end">${text}</text>`).join("")}`;
  }
  function pointerStyle(link, s) {
    const turn = s.power === "open" ? 0 : link.turn;
    return `transform: rotate(${n2(-SWEEP + 2 * SWEEP * turn)}deg)`;
  }

  // 电路示意：电流表串联在所选位置，电压表并联在所选对象两端；被测电路本身接法正确
  function circuit(meter, s, link, place) {
    const on = s.power !== "open";
    const lit = on && (meter === METERS.voltmeter || (link.code !== "noNegative" && link.code !== "missing"));
    const symbol = (x, y) => `<circle class="rl-symbol" cx="${x}" cy="${y}" r="17"/><text class="rl-symbol-text" x="${x}" y="${y + 7}" text-anchor="middle">${meter.letter}</text>`;
    const lampX = 180;
    const body = meter === METERS.ammeter
      ? symbol(place === 1 ? 84 : 276, 46)
      : place === 1
        ? `<path class="rl-wire" d="M136 46V92H224V46"/>${symbol(180, 92)}<circle class="rl-node" cx="136" cy="46" r="4"/><circle class="rl-node" cx="224" cy="46" r="4"/>`
        : `<path class="rl-wire" d="M66 156V104H154V156"/>${symbol(110, 104)}<circle class="rl-node" cx="66" cy="156" r="4"/><circle class="rl-node" cx="154" cy="156" r="4"/>`;
    return `<svg viewBox="0 0 360 200" role="img" aria-label="电路图：电源、开关、小灯泡依次相连，${meter.name}${meter === METERS.ammeter ? "串联在" : "并联在"}${meter.places[place - 1]}，开关${on ? "闭合" : "断开"}">
      <path class="rl-wire" d="M30 46H330V156H30Z"/>${lit ? `<circle class="rl-glow" cx="${lampX}" cy="46" r="30"/>` : ""}
      <circle class="rl-symbol" cx="${lampX}" cy="46" r="17"/><path class="rl-symbol-line" d="M168 34L192 58M192 34L168 58"/>
      <rect class="rl-gap" x="101" y="132" width="16" height="48"/><path class="rl-symbol-line" d="M102 134V178"/><path class="rl-battery" d="M117 144V168"/><text class="rl-symbol-text" x="92" y="184" text-anchor="end">＋</text><text class="rl-symbol-text" x="128" y="184">－</text>
      <rect class="rl-gap" x="226" y="140" width="48" height="32"/><circle class="rl-node" cx="226" cy="156" r="4"/><circle class="rl-node" cx="274" cy="156" r="4"/><path class="rl-symbol-line" d="M226 156L${on ? "274 156" : "268 132"}"/><text class="rl-symbol-text" x="250" y="186" text-anchor="middle">S</text>
      ${body}</svg>`;
  }

  const solution = (meter, question) => `接“${question.range.terminal}”接线柱，测量范围 0～${question.range.max}${meter.unit}，看${question.range.rowText}；每小格 ${question.range.division}${meter.unit}，指针向右偏转 ${question.ticks} 小格，示数为 ${question.truth}${meter.unit}。`;

  const stage = (meter, s, question, place) => {
    const link = wiring(meter, question, s);
    return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="${meter.name}表盘：上排刻度 0 到 ${meter.ranges[1].max}，下排刻度 0 到 ${meter.ranges[0].max}，从左到右共 ${TICKS} 小格。示数需要自己读">
          ${dial(meter)}
          ${part("pointer", `<path class="rl-pointer" d="M280 272V92"/>`, "g", `class="rl-pointer-group" data-live-style style="${pointerStyle(link, s)}"`)}
          <circle class="rl-hub" cx="280" cy="272" r="11"/>
          ${part("posts", terminals(meter, s), "g")}
        </svg>
        ${part("circuit", circuit(meter, s, link, place), "div", `class="rl-circuit"`)}`;
  };
  const panel = (meter, s) => {
    const options = [["-", "－"], ...meter.ranges.map(range => [range.terminal, range.terminal])];
    return `${part("wires", `<h4>1. 接线</h4><p class="rl-help">${meter.name}和${meter === METERS.ammeter ? "被测用电器" : "被测部分"}${meter.connect}。选两根导线各接哪个接线柱。</p>
          ${row("input", "电流流入", options, s.input, s.solved)}${row("output", "电流流出", options, s.output, s.solved)}`)}
        ${part("power", `<h4>2. 通电</h4><div class="rl-actions">${button("touch", "试触", { disabled: s.solved || s.power !== "open" })}${button("power", s.power === "closed" ? "断开开关" : "闭合开关", { primary: s.power !== "closed" && !s.solved, disabled: s.power === "touch" })}</div>`)}`;
  };

  /* ---------- 模板 ---------- */
  const list = {};
  for (const meter of Object.values(METERS)) {
    const series = meter === METERS.ammeter;
    list[meter.id] = Reading.define({
      id: meter.id, name: meter.name, menuTitle: meter.menuTitle, menuMeta: "选接线柱 · 试触 · 自己读示数", title: meter.title, block: "电学",
      textbook: [{ book: "人教版 物理 九年级全一册", ...meter.textbook }],
      keywords: meter.keywords, require: meter.require, forbid: meter.forbid,
      supported: /测量|示数|读数|读出|练习|接线柱|电流|电压/,
      second: { label: meter.placeLabel, desc: meter.placeNote, options: meter.places, of: meter.placeOf, phrase: place => `${meter.name}接在${meter.places[place - 1]}` },
      doing: "选择合适的接线柱，读出示数。",
      symbol: meter.symbol, units: meter.units,
      puzzle: number => puzzle(meter, number),
      // 换测量位置时沿用已选好的接线柱，开关重新断开
      initial: (question, number, place) => {
        const other = Reading.peek(meter.id, number, place === 1 ? 2 : 1);
        return { input: other?.input || "", output: other?.output || "", power: "open" };
      },
      act: (s, action, value, question) => act(meter, s, action, value, question),
      ready: (s, question) => s.power === "closed" && wiring(meter, question, s).code === "ok",
      mistake: (s, question, read) => mistake(meter, question, read),
      describe: (s, question) => ({
        value: `${question.truth} ${meter.unit}`,
        solution: solution(meter, question),
        facts: [["测量范围", `0～${question.range.max} ${meter.unit}`], ["分度值", `${question.range.division} ${meter.unit}`]],
        detail: `${question.range.division} ${meter.unit} × ${question.ticks} = ${question.truth} ${meter.unit}`
      }),
      stage: (s, question, place) => stage(meter, s, question, place),
      panel: s => panel(meter, s),
      readStep: 3,
      intro: `先选接线柱，再闭合开关，自己读出${meter.name}的示数。`,
      how: "示数 = 分度值 × 小格数", howDetail: "看接线柱定测量范围，算出分度值，再数小格",
      teach: "接线", after: meter.after, hint: "提示：两个大刻度之间有 10 个小格。", same: meter.same,
      copy: model => ({
        steps: [
          ["连接电路", `${meter.name}和${series ? "被测用电器串联" : "被测部分并联"}，电流从红色接线柱流进，从“－”接线柱流出`, series ? "电流表不允许直接接到电源两极。" : "“－”接线柱靠近电源的负极。"],
          ["选测量范围", "不知道大小时先试触，或先用较大的测量范围", `被测${meter.quantity}不能超过所选的最大测量值。`],
          ["读出示数", model.formulaDetail, "先看接的是哪个接线柱、该读哪一排，再确定分度值，最后数小格。"],
          ["比较示数", model.s.solved ? model.conclusion : meter.placeNote, "记录时写上单位。"]
        ],
        mentor: series ? "闭合开关前，为什么要先<strong>试触</strong>？" : "两排刻度，该读<strong>哪一排</strong>？",
        hint: "小提示：先看接的是哪个<strong>接线柱</strong>，它决定测量范围和分度值。",
        challenge: `试试看：读对以后换“${meter.placeLabel}”，看<strong>示数</strong>变不变。`
      })
    });
  }
  kit.register(list);
  window.MasterLabMeters = Object.freeze({ METERS, puzzle, wiring, mistake, dial, SWEEP });
})();
