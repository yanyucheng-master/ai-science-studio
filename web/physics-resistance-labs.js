/* 练习使用滑动变阻器、用电流表和电压表测量电阻（2026-12-22）。
   教材依据：人教版九年级全一册第十六章第4节 82～84 页（四个接线柱、串联接入、滑片怎样移动灯变亮、接通前滑片放在电阻最大处）；
   第十七章第3节 101、102 页（选测量范围；闭合开关前电流最小；改变滑片多测几组；分别算电阻再求平均值）。 */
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
  const FROM = 132, WIDTH = 296; // 电阻丝左端的横坐标、长度
  const END = 100;               // 滑片位置 0～100

  // 滑动变阻器：下面 A、B 接电阻丝两端，上面 C、D 接金属杆；active 是接入电路的一段（0～100）
  function rheostat(y, slide, { active = null, name = "" } = {}) {
    const turns = range(37).map(index => { const x = FROM + index * WIDTH / 36, on = active && index / 36 * 100 >= active[0] - 1.5 && index / 36 * 100 <= active[1] + 1.5; return `<path class="${on ? "rl-coil is-on" : "rl-coil"}" d="M${n2(x)} ${y - 15}V${y + 15}"/>`; }).join("");
    return `<rect class="rl-tube-body" x="${FROM - 14}" y="${y - 13}" width="${WIDTH + 28}" height="26" rx="8"/>${part("coil", turns, "g")}
      <path class="rl-metal" d="M96 ${y - 52}H464"/>
      ${part("slide", `<rect class="rl-slider-block" x="-13" y="${y - 64}" width="26" height="24" rx="5"/><path class="rl-slider-leg" d="M0 ${y - 40}V${y - 16}"/><text class="rl-scale-text" x="0" y="${y - 72}" text-anchor="middle">P</text>`, "g", `class="rl-drag rl-slide-now" data-reading-drag="slide" data-drag-step="${n2(WIDTH / END * 1000) / 1000}" data-live-style style="transform: translate(${n2(FROM + slide / END * WIDTH)}px, 0)"`)}${name}`;
  }

  /* ================= 练习使用滑动变阻器 ================= */
  const TERMINALS = { A: [118, 346], B: [442, 346], C: [96, 248], D: [464, 248] };
  const NAMES = Object.keys(TERMINALS);
  const VOLT = 3, LAMP = 5; // 两节干电池，小灯泡按 5Ω 计算
  const isLow = name => name === "A" || name === "B";
  // 选的两个接线柱 → 接入的一段电阻丝；fixed：移动滑片时电阻不变
  function segment(picks, slide) {
    const low = picks.filter(isLow), high = picks.filter(name => !isLow(name));
    if (picks.length < 2) return null;
    if (low.length === 2) return { fixed: true, from: 0, to: 100, share: 1 };
    if (high.length === 2) return { fixed: true, from: 0, to: 0, share: 0 };
    return low[0] === "A" ? { fixed: false, from: 0, to: slide, share: slide / 100 } : { fixed: false, from: slide, to: 100, share: 1 - slide / 100 };
  }
  const use = {
    id: "rheostatUse", menuTitle: "练习使用滑动变阻器", menuMeta: "选接线柱 · 移滑片 · 看灯的亮暗", block: "电学",
    textbook: [{ book: "人教版 物理 九年级全一册", chapter: "第十六章 电压 电阻", section: "第4节 变阻器", pages: [82, 83, 84] }],
    keywords: /滑动变阻器/,
    require: [/滑动变阻器/, /练习|使用|改变|控制|调节/, /使用|灯/],
    forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|原因|判断|故障|电压表|定值电阻|待测|伏安|功率|规律|关系|最大值|最小值|范围|R1|R2|R₁|R₂|铅笔芯|电位器|变阻箱|\d+(?:\.\d+)?\s*(?:Ω|欧|V|伏|A|安|W|瓦)/,
    supported: /使用|亮|暗|改变|控制|调节/,
    params: [
      { label: "要求", desc: "接法不同，滑片移动的效果相反", options: ["滑片向右移，灯变亮", "滑片向左移，灯变亮"] },
      { label: "变阻器规格", desc: "最大电阻和允许通过的最大电流", options: ["甲：20Ω 2A", "乙：50Ω 1.5A"] }
    ],
    example: "要求，例如“练习使用滑动变阻器，滑片向左移时灯变亮”",
    of: source => [/向左移?(?:动)?(?:时|，|,|小灯泡|灯|$)[^，。]{0,6}(?:变)?亮|左移[^，。]{0,8}亮/.test(source) ? 2 : 1, /变阻器乙/.test(source) ? 2 : 1],
    ask: (p1, p2) => `练习使用滑动变阻器：把滑动变阻器和小灯泡串联，选两个接线柱，使滑片${p1 === 1 ? "向右" : "向左"}移动时小灯泡变亮，用变阻器${p2 === 1 ? "甲" : "乙"}`,
    setup: (p1, p2) => ({ right: p1 === 1, most: p2 === 1 ? 20 : 50, limit: p2 === 1 ? 2 : 1.5 }),
    initial: () => ({ ends: [], slide: 50, closed: false, checked: false, tried: { fixed: false, zero: false }, low: null, high: null }),
    act(c, action, value) {
      const { s, setup } = c;
      const reset = () => { s.closed = false; s.checked = false; s.low = s.high = null; };
      if (action === "end" && !s.solved) {
        s.ends = s.ends.includes(value) ? s.ends.filter(name => name !== value) : [...s.ends.slice(-1), value];
        reset();
        const part2 = segment(s.ends, s.slide);
        if (!part2) { s.note = { text: "再选一个接线柱。" }; return; }
        const pair = [...s.ends].sort().join("、");
        if (s.ends.every(isLow)) { s.tried = { ...s.tried, fixed: true }; s.note = { tone: "bad", text: `接 ${pair}：整段电阻丝都接入，移动滑片，电阻不变。` }; }
        else if (!s.ends.some(isLow)) { s.tried = { ...s.tried, zero: true }; s.note = { tone: "bad", text: `接 ${pair}：只接入金属杆，电阻几乎为零，不能改变灯的亮暗。` }; }
        else { s.checked = true; s.note = { tone: "good", text: `接 ${pair}：接入的是 ${s.ends.includes("A") ? "A 到 P" : "P 到 B"} 这一段电阻丝，移动滑片可以改变电阻。` }; }
      } else if (action === "slide") {
        s.slide = value;
        if (s.closed) {
          const share = segment(s.ends, value).share;
          s.low = Math.min(s.low ?? share, share); s.high = Math.max(s.high ?? share, share);
          s.note = null;
        }
        if (s.note?.tone === "bad") s.note = null;
      } else if (action === "power") {
        if (value === "open") { s.closed = false; s.note = null; return; }
        const now = segment(s.ends, s.slide);
        if (!s.checked) { s.note = { tone: "bad", text: "先选好接线柱：一上一下，才能改变接入的电阻。" }; return; }
        if (now.share < 0.97) { s.note = { tone: "bad", text: "接通电路前，要把滑片移到接入电阻最大的位置，防止电流过大。" }; return; }
        s.closed = true; s.low = s.high = now.share;
        s.note = { tone: "good", text: "电路接通，灯较暗。移动滑片，看灯的亮暗和电流表的示数。" };
      }
    },
    waiting({ s, setup: { right } }) {
      if (!s.tried.fixed || !s.tried.zero) return `先把上面两个、下面两个接线柱各试一次，看会怎样（还差${[!s.tried.fixed && "A、B", !s.tried.zero && "C、D"].filter(Boolean).join("和")}）。`;
      if (!s.checked) return "再选一上一下两个接线柱，接入电路。";
      if (s.ends.includes("A") === right) return `现在滑片向${right ? "右" : "左"}移，接入的电阻变大，灯会变暗。换一个下面的接线柱。`;
      if (s.high === null) return "把滑片移到电阻最大处，再闭合开关。";
      return s.high - s.low > 0.5 ? "" : "移动滑片，看灯由暗变亮。";
    },
    questionTitle: "3. 说出使用方法",
    questions: () => [
      { key: "same", label: "电阻不变的是", wrap: true, options: [["AB", "A 和 B"], ["CD", "C 和 D"], ["AC", "A 和 C"]], answer: "AB", hint: "A、B 接的是整段电阻丝的两端。" },
      { key: "none", label: "电阻很小的是", wrap: true, options: [["AB", "A 和 B"], ["CD", "C 和 D"], ["BD", "B 和 D"]], answer: "CD", hint: "C、D 之间只有一根金属杆。" },
      { key: "before", label: "接通前滑片放在", wrap: true, options: [["most", "接入电阻最大处"], ["least", "接入电阻最小处"]], answer: "most", hint: "接通前要让电流最小，防止烧坏灯泡。" },
      { key: "bright", label: "灯变亮时", options: [["down", "电阻变小"], ["up", "电阻变大"]], answer: "down", hint: "看图上接入的那段电阻丝，灯变亮时是变短还是变长？" }
    ],
    stage({ s, setup: { most, limit } }) {
      const now = segment(s.ends, s.slide), amps = s.closed ? VOLT / (LAMP + now.share * most) : 0, glow = s.closed ? Math.min(1, (amps / 0.6) ** 1.4 + 0.06) : 0;
      const [first, second] = s.ends;
      // 从电路两端的引线走到选中的接线柱：下面的接线柱从底下绕过去
      const lead = (name, x, side) => {
        if (!name) return `<path class="rl-strand rl-strand-open" d="M${x} 150V176"/>`;
        const [tx, ty] = TERMINALS[name], lane = side < 0 ? 40 : 520;
        return isLow(name) ? `<path class="rl-strand" d="M${x} 150H${lane}V${side < 0 ? 382 : 370}H${tx}V${ty}"/>` : `<path class="rl-strand" d="M${x} 150H${lane}V${side < 0 ? 196 : 206}H${tx}V${ty}"/>`;
      };
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="group" aria-label="电源、开关、小灯泡、电流表和滑动变阻器组成的电路。${s.closed ? `电路接通，电流约 ${amps.toFixed(2)} 安` : "开关断开"}">
          <path class="rl-wire" d="M60 150V52H500V150"/>
          <g transform="translate(130 52)"><path class="rl-gap" d="M-7 -20H7V20H-7Z"/><path class="rl-symbol-line" d="M-6 -18V18"/><path class="rl-battery" d="M6 -10V10"/><text class="rl-caption" y="42" text-anchor="middle">3 V</text></g>
          <g transform="translate(220 52)"><path class="rl-gap" d="M-20 -14H20V6H-20Z"/><circle class="rl-node" cx="-18" r="4"/><circle class="rl-node" cx="18" r="4"/>${part("switch", '<path class="rl-symbol-line" d="M-18 0H16"/>', "g", `class="rl-lever-group rl-lever-small" data-live-style style="transform: rotate(${s.closed ? 0 : -28}deg)"`)}<text class="rl-caption" y="32" text-anchor="middle">S</text></g>
          <g transform="translate(320 52)">${part("glow", `<circle class="rl-bulb-glow" r="38" style="opacity: ${n2(glow * 100) / 100}"/>`, "g")}<circle class="rl-symbol" r="18"/><path class="rl-symbol-line" d="M-13 -13L13 13M-13 13L13 -13"/><text class="rl-caption" y="46" text-anchor="middle">小灯泡</text></g>
          <g transform="translate(424 52)"><circle class="rl-symbol" r="18"/><text class="rl-scale-text" y="8" text-anchor="middle">A</text><text data-no-formula class="rl-caption" y="46" text-anchor="middle">${part("amps", s.closed ? `${amps.toFixed(2)} A` : "0 A", "tspan")}</text></g>
          ${part("leads", `${lead(first, 60, -1)}${lead(second, 500, 1)}`, "g")}
          ${rheostat(300, s.slide, { active: now && now.share > 0 ? [now.from, now.to] : null })}
          <path class="rl-metal rl-metal-thin" d="M118 346V313M442 346V313"/><text class="rl-caption" x="280" y="342" text-anchor="middle">${most}Ω ${limit}A</text>
          ${part("ends", NAMES.map(name => { const [x, y] = TERMINALS[name], on = s.ends.includes(name); return `<g class="rl-tap${on ? " is-used" : ""}" data-reading-action="end" data-value="${name}" role="button" tabindex="0" aria-pressed="${on}" aria-label="接线柱 ${name}" transform="translate(${x} ${y})"><circle class="rl-hit" r="30"/><circle class="rl-ring" r="16"/><circle class="rl-post-dot" r="9"/><text class="rl-scale-text" x="${{ A: 24, B: -24, C: -18, D: 20 }[name]}" y="${isLow(name) ? 10 : -14}" text-anchor="middle">${name}</text></g>`; }).join(""), "g")}
        </svg>`;
    },
    panel({ s, setup: { right } }) {
      return `${part("ends-help", `<h4>1. 选两个接线柱</h4><p class="rl-help">点图中的 A、B、C、D，选两个接入电路。要求：滑片向${right ? "右" : "左"}移时灯变亮。红色的是接入电路的电阻丝。</p>`)}
        ${Explore.noteBox(s)}
        ${part("power", Explore.step("2. 接通电路，移动滑片", s.checked, row("power", "开关 S", [["open", "断开"], ["closed", "闭合"]], s.closed ? "closed" : "open", !s.checked), "接线柱选对以后再接通。"))}
        ${part("slider", s.checked ? slider("slide", "滑片 P", { min: 0, max: END, value: s.slide }) : "")}`;
    },
    solution: ({ setup: { right } }) => `滑动变阻器要和用电器串联，接线柱一上一下。下面接 ${right ? "B" : "A"}，滑片向${right ? "右" : "左"}移动时，接入的电阻丝变短，电阻变小，电流变大，灯变亮。接通电路前，滑片要放在接入电阻最大的位置。`,
    law: "接入的电阻丝越短，电阻越小",
    intro: "先试试不同的接线柱，再接通电路，移动滑片看灯的亮暗。",
    how: "改变接入电路的电阻丝长度", howDetail: "接线柱一上一下，和用电器串联",
    readout: "一上一下，先调到最大",
    context: ({ s }) => `学生在做“练习使用滑动变阻器”，现在选的接线柱是 ${s.ends.join("、") || "还没有选"}，开关${s.closed ? "闭合" : "断开"}。`,
    copy: model => ({
      steps: [
        ["观察结构", "找到电阻丝、滑片、金属杆和四个接线柱", "与滑片接触处的绝缘层被刮去，电阻丝才能和滑片相连。"],
        ["选接线柱", "把两个接线柱接入电路，和小灯泡串联", "上面两个、下面两个都不能改变电阻。"],
        ["接通电路", "先把滑片移到接入电阻最大处，再闭合开关", "电流不能超过变阻器允许通过的最大电流。"],
        ["改变亮暗", model.s.solved ? model.conclusion : "移动滑片，看灯的亮暗和电流怎样变", "想一想接入的电阻丝变长还是变短。"]
      ],
      mentor: "滑动变阻器上标着 <strong>20Ω 2A</strong>，这两个数各表示什么？",
      hint: "小提示：一个是最大<strong>电阻</strong>，一个是允许通过的最大<strong>电流</strong>。",
      challenge: "试试看：改成滑片<strong>向左</strong>移时灯变亮，该换哪个接线柱？"
    })
  };

  /* ================= 伏安法测电阻 ================= */
  const MOST = 20; // 滑动变阻器最大 20Ω
  const RESISTORS = [5.2, 8.3, 10.3, 12.4]; // 读到最近的刻度后，每组算出的电阻会略有不同
  const RANGES = { amp: Meters.METERS.ammeter.ranges, volt: Meters.METERS.voltmeter.ranges };
  const snap = (value, division) => Number((Math.round(value / division + 1e-9) * division).toFixed(2));
  const mean = rows => rows.reduce((sum, item) => sum + item.u / item.i, 0) / rows.length;
  const measure = {
    id: "resistanceMeasure", menuTitle: "用电流表和电压表测量电阻", menuMeta: "选量程 · 多测几组 · 求平均值", block: "电学",
    textbook: [{ book: "人教版 物理 九年级全一册", chapter: "第十七章 欧姆定律", section: "第3节 电阻的测量", pages: [101, 102] }],
    keywords: /伏安法|测量?.{0,12}电阻/,
    require: [/伏安法|电流表和电压表|电压表和电流表/, /测.{0,12}(?:电阻|阻值)/],
    forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|原因|判断|故障|小灯泡|灯泡|灯丝|内阻|电阻率|金属丝|内接|外接|电源电动势|规律|关系|多用|功率|只用|缺|示数|R1|R2|R₁|R₂|\d+(?:\.\d+)?\s*(?:Ω|欧|V|伏|A|安|W|瓦)/,
    supported: /电阻|阻值|平均值|伏安法/,
    params: [
      { label: "待测电阻器", desc: "四个电阻器，阻值不同", options: ["甲", "乙", "丙", "丁"] },
      { label: "电源", desc: "电压不同，测量范围也要换", options: ["两节干电池", "四节干电池"] }
    ],
    example: "电阻器，例如“用电流表和电压表测量电阻器丙的电阻”",
    of: source => [Math.max(1, ["甲", "乙", "丙", "丁"].findIndex(name => new RegExp(`(?:电阻器|电阻|待测)\\s*${name}`).test(source)) + 1), /四节/.test(source) ? 2 : 1],
    ask: (p1, p2) => `用电流表和电压表测量电阻：待测电阻器${measure.params[0].options[p1 - 1]}，电源用${measure.params[1].options[p2 - 1]}，移动滑动变阻器的滑片，多测几组电压和电流，求出电阻的平均值`,
    setup: (p1, p2) => ({ ohm: RESISTORS[p1 - 1], source: p2 === 1 ? 3 : 6 }),
    initial: () => ({ amp: "", volt: "", slide: 40, closed: false, rows: [] }),
    act(c, action, value) {
      const { s } = c;
      if (s.solved && action !== "slide") return;
      if (action === "amp" || action === "volt") {
        if (s.closed) { s.note = { tone: "bad", text: "换测量范围要先断开开关。" }; return; }
        s[action] = value; s.note = null;
      } else if (action === "slide") {
        s.slide = value;
        if (s.closed) guard(c);
      } else if (action === "power") {
        if (value === "open") { s.closed = false; s.note = null; return; }
        if (!s.amp || !s.volt) { s.note = { tone: "bad", text: "先给电流表和电压表选好测量范围。" }; return; }
        if (s.slide > 3) { s.note = { tone: "bad", text: "闭合开关前，先把滑片移到最左端：这时接入的电阻最大，电流最小。" }; return; }
        s.closed = true;
        guard(c) && (s.note = { tone: "good", text: "电路接通。移动滑片，改变电阻器两端的电压，记下几组数据。" });
      } else if (action === "record" && s.closed) {
        const now = reading(c), last = s.rows.length;
        if (last >= 5) return;
        if (now.weak) { s.note = { tone: "bad", text: `${now.weak}的指针偏转太小，读不准。断开开关，换用小的测量范围。` }; return; }
        if (s.rows.some(item => Math.abs(item.u - now.u) < 0.3 - 1e-9)) { s.note = { tone: "bad", text: "和已经记过的电压太接近。移动滑片，让电压变化大一些再记。" }; return; }
        s.rows = [...s.rows, { u: now.u, i: now.i }];
        s.note = { tone: "good", text: `第 ${last + 1} 组：U = ${now.u} V，I = ${now.i} A。` };
      }
    },
    waiting: ({ s }) => s.rows.length < 3 ? `改变滑片的位置，至少记 3 组数据（已记 ${s.rows.length} 组）。` : "",
    questionTitle: "3. 算出电阻",
    form({ s }, locked) {
      return `<p class="rl-help">每一组都用 R = U / I 算出电阻，再求平均值。除不尽时保留一位小数。</p>${Reading.ui.answerForm({ label: "R =", units: { "Ω": 1 }, ready: !locked, record: s })}`;
    },
    judge({ s, setup: { ohm } }, value) {
      const truth = mean(s.rows), typed = Reading.readNumber(value.text);
      return Reading.check({
        text: value.text, unit: value.unit, units: { "Ω": 1 }, truth: typed !== null && Math.abs(typed - truth) <= 0.06 + truth * 0.004 ? typed : truth, // 每步取舍不同，差一点也算对
        mistakes(read) {
          const near = (a, b) => Math.abs(a - b) <= 0.03 * Math.abs(b);
          if (near(read, 1 / truth)) return "电压除以电流才是电阻，你可能把两个数除反了。";
          if (near(read, s.rows.reduce((sum, item) => sum + item.u * item.i, 0) / s.rows.length)) return "电阻等于电压除以电流，不是相乘。";
          if (s.rows.some(item => near(read, item.u / item.i)) || near(read, ohm)) return "接近了。要把每一组的电阻都算出来，再求平均值。";
          return "和数据对不上。先用 R = U / I 算出每一组的电阻，再相加除以组数。";
        }
      });
    },
    stage(c) {
      const { s, setup: { source } } = c, now = reading(c);
      const face = (name, meter, x, ranges, picked, value) => {
        const chosen = ranges.find(item => item.terminal === picked), share = chosen ? Math.min(1.06, value / chosen.max) : 0;
        return `<svg class="rl-dial-small" x="${x}" y="6" width="258" height="142" viewBox="16 0 528 292">${Meters.dial(Meters.METERS[meter])}${part(`${name}Hand`, '<path class="rl-pointer" d="M280 272V78"/>', "g", `class="rl-pointer-group" data-live-style style="transform: rotate(${n2(-Meters.SWEEP + 2 * Meters.SWEEP * share)}deg)"`)}<circle class="rl-hub" cx="280" cy="272" r="9"/></svg>`;
      };
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="group" aria-label="电流表、电压表和电路：待测电阻器与电流表、滑动变阻器串联，电压表并联在电阻器两端。开关${s.closed ? "闭合" : "断开"}">
          ${face("amp", "ammeter", 14, RANGES.amp, s.amp, now.amps)}${face("volt", "voltmeter", 288, RANGES.volt, s.volt, now.volts)}
          <path class="rl-wire" d="M96 260H40V172H520V386H442V326"/>
          <path class="rl-wire" d="M296 172V214H336M364 214H424V172"/>
          <g transform="translate(92 172)"><path class="rl-gap" d="M-7 -20H7V20H-7Z"/><path class="rl-symbol-line" d="M-6 -16V16"/><path class="rl-battery" d="M6 -9V9"/><text class="rl-caption" x="0" y="34" text-anchor="middle">${source} V</text></g>
          <g transform="translate(160 172)"><path class="rl-gap" d="M-20 -14H20V6H-20Z"/><circle class="rl-node" cx="-18" r="4"/><circle class="rl-node" cx="18" r="4"/>${part("switch", '<path class="rl-symbol-line" d="M-18 0H16"/>', "g", `class="rl-lever-group rl-lever-small" data-live-style style="transform: rotate(${s.closed ? 0 : -28}deg)"`)}<text class="rl-caption" y="30" text-anchor="middle">S</text></g>
          <g transform="translate(236 172)"><circle class="rl-symbol" r="15"/><text class="rl-unit-text" y="6" text-anchor="middle">A</text></g>
          <g transform="translate(360 172)"><rect class="rl-symbol" x="-30" y="-11" width="60" height="22"/><text class="rl-unit-text" y="6" text-anchor="middle">R</text></g>
          <g transform="translate(350 214)"><circle class="rl-symbol" r="15"/><text class="rl-unit-text" y="6" text-anchor="middle">V</text></g>
          <circle class="rl-node" cx="296" cy="172" r="4"/><circle class="rl-node" cx="424" cy="172" r="4"/>
          ${rheostat(312, s.slide, { active: [s.slide, 100] })}
        </svg>`;
    },
    panel(c) {
      const { s } = c, choose = (name, label, ranges, unit) => row(name, label, ranges.map(item => [item.terminal, `0～${item.max}${unit}`]), s[name], s.solved);
      const table = Explore.table(s.solved ? ["次数", "电压<br>U (V)", "电流<br>I (A)", "电阻<br>R (Ω)"] : ["次数", "电压<br>U (V)", "电流<br>I (A)"], s.rows.map((item, index) => [index + 1, item.u, item.i, ...(s.solved ? [n2(Math.round(item.u / item.i * 10) / 10)] : [])]), "记下的数据会列在这里。");
      return `${part("ranges", `<h4>1. 选测量范围</h4>${choose("amp", "电流表", RANGES.amp, "A")}${choose("volt", "电压表", RANGES.volt, "V")}`)}
        ${part("power", `<h4>2. 改变电压，多测几组</h4>${row("power", "开关 S", [["open", "断开"], ["closed", "闭合"]], s.closed ? "closed" : "open", s.solved)}`)}
        ${part("slider", slider("slide", "滑片 P", { min: 0, max: END, value: s.slide }))}
        ${part("save", `<div class="rl-actions">${button("record", "记录这一组", { primary: s.closed && s.rows.length < 3, disabled: !s.closed || s.solved || s.rows.length >= 5 })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", table)}`;
    },
    solution: ({ s }) => `${s.rows.map((item, index) => `R${"₁₂₃₄₅"[index]} ≈ ${n2(Math.round(item.u / item.i * 10) / 10)}Ω`).join("，")}，平均值约为 ${n2(Math.round(mean(s.rows) * 10) / 10)}Ω。改变电压多测几组，求出平均值，可以减小误差。`,
    law: "R = U / I",
    intro: "先选好测量范围，再改变滑片的位置，记下几组电压和电流。",
    how: "R = U / I", howDetail: "电压表测电阻器两端的电压，电流表测通过它的电流",
    readout: "多次测量，求平均值",
    facts: ({ s }) => [["电阻平均值", `${n2(Math.round(mean(s.rows) * 10) / 10)} Ω`], ["测量组数", `${s.rows.length} 组`]],
    context: ({ s }) => `学生在做“用电流表和电压表测量电阻”，已记录 ${s.rows.length} 组数据：${s.rows.map(item => `U=${item.u}V、I=${item.i}A`).join("；") || "还没有"}。不要替他算出电阻的平均值。`,
    copy: model => ({
      steps: [
        ["连接电路", "电压表并联在待测电阻器两端，电流表和它串联", "用滑动变阻器来改变电阻器两端的电压。"],
        ["选测量范围", "估计电压和电流的大小，选合适的测量范围", "指针不能超过最大刻度，偏转也不能太小。"],
        ["多测几组", "闭合开关前先使电路中的电流最小，再移动滑片", "每次让电压变化得明显一些。"],
        ["算出电阻", model.s.solved ? model.conclusion : "每组算一次电阻，再求平均值", "多次测量求平均值是为了减小误差。"]
      ],
      mentor: "多次测量求平均值，换成<strong>小灯泡</strong>还合适吗？",
      hint: "小提示：小灯泡越亮，灯丝的<strong>温度</strong>越高。",
      challenge: "试试看：换成<strong>四节干电池</strong>，测量范围要不要换？"
    })
  };
  // 滑片在 0 时变阻器全部接入（20Ω），在 100 时不接入
  function reading({ s, setup: { ohm, source } }) {
    const amps = s.closed ? source / (ohm + MOST * (1 - s.slide / 100)) : 0, volts = amps * ohm;
    const amp = RANGES.amp.find(item => item.terminal === s.amp), volt = RANGES.volt.find(item => item.terminal === s.volt);
    const over = s.closed && (amps > amp.max * 1.001 ? "电流表" : volts > volt.max * 1.001 ? "电压表" : "");
    // 大的测量范围上偏转不到五分之一，而小的够用：读不准
    const weak = s.closed && !over && (amp.max === 3 && amps < 0.55 ? "电流表" : volt.max === 15 && volts < 2.8 ? "电压表" : "");
    return { amps, volts, over, weak, u: volt ? snap(volts, volt.division) : 0, i: amp ? snap(amps, amp.division) : 0 };
  }
  function guard(c) {
    const { s } = c, now = reading(c);
    if (!now.over) { if (s.note?.tone === "bad") s.note = null; return true; }
    s.closed = false;
    s.note = { tone: "bad", text: `${now.over}的指针超过最大刻度，开关已断开。换用大的测量范围。` };
    return false;
  }

  kit.register({ [use.id]: Explore.define(use), [measure.id]: Explore.define(measure) });
  window.MasterLabResistance = Object.freeze({ use, measure, segment, reading, mean, rheostat });
})();
