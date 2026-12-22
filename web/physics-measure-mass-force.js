/* 用托盘天平测量物体的质量、用弹簧测力计测量力（2026-12-22，仪器读数练习）。
   教材依据：人教版八年级上册第六章第1节 142 页（水平放置、游码归零、调平衡螺母、左物右码、读游码左端）；
   人教版八年级下册第七章第2节 8 页（认清测量范围和每小格、检查零刻度线、测悬挂和水平拖动的拉力）。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider, choice } = Reading.ui;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const CONCEPT = "如图|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|规则|区别|不同|能否|是否|错误|原因";

  /* ================= 托盘天平 =================
     质量都用“小格”（0.2g）做整数运算；游码在标尺上 0～25 小格 */
  const CELL = 0.2;
  const WEIGHTS = [100, 50, 20, 20, 10, 5];
  const THINGS = [
    { name: "橡皮", from: 61, to: 189 },
    { name: "铅笔", from: 21, to: 48 },
    { name: "小石块", from: 262, to: 838 }
  ];
  const grams = cells => Number((cells * CELL).toFixed(1));
  const RAIL = { x: 42, cell: 18.4 }; // 标尺放大图：零刻度线位置、每小格宽度
  const RIDER = 4;                   // 游码宽度（小格）
  const onPan = s => s.weights.reduce((sum, used, index) => sum + (used ? WEIGHTS[index] : 0), 0);
  // 大于 0 表示左边重
  function tilt(s, question) {
    if (!s.object) return s.nut - s.rider;
    const weights = onPan(s) * 5;
    return s.object === "left" ? question.cells - weights - s.rider : weights - question.cells - s.rider; // 游码的作用总在右边
  }
  const lean = value => value > 0 ? "指针偏左，左边重" : value < 0 ? "指针偏右，右边重" : "指针指在分度盘的中线处";

  const balance = {
    id: "balanceReading", name: "托盘天平", menuTitle: "用托盘天平测量物体的质量", menuMeta: "调平 · 加减砝码 · 自己读质量", title: "用托盘天平测量物体的质量", block: "力学",
    textbook: [{ book: "人教版 物理 八年级上册", chapter: "第六章 质量与密度", section: "第1节 质量", pages: [142] }],
    keywords: /天平/,
    require: [/天平/, /测|称|练习|读数|读出|使用/],
    forbid: new RegExp(`${CONCEPT}|密度|体积|量筒|盐水|液体|烧杯|水的质量|杠杆|平衡条件|化学|药品|反应|关系|规律|(?:测|称)(?!.{0,8}(?:橡皮|铅笔|石块|石头|物体)|.{0,2}质量)[^，。；：,.;:]{1,12}的质量|\\d+\\s*(?:g|kg|克|千克)`),
    supported: /测|质量|示数|读数|读出|练习|称/,
    second: {
      label: "被测物体", desc: "换一个物体再称一次", options: THINGS.map(item => item.name),
      of: source => /铅笔/.test(source) ? 2 : /石块|石头/.test(source) ? 3 : 1,
      phrase: index => `被测物体是${THINGS[index - 1].name}`
    },
    doing: "调平天平后称量，读出它的质量。",
    symbol: "m", units: { g: 1, kg: 1000 },
    puzzle(number, index) {
      const random = Reading.series(`balanceReading-${index}`, number);
      let cells = Reading.between(random, THINGS[index - 1].from, THINGS[index - 1].to);
      if (cells % 5 === 0) cells += 2; // 游码不正好停在有数字的刻度上
      const nut = Reading.between(random, 2, 4) * (random() < 0.5 ? -1 : 1);
      return { index, cells, truth: grams(cells), nut, rider: Reading.between(random, 4, 14) };
    },
    initial: question => ({ rider: question.rider, nut: question.nut, leveled: false, object: "", weights: WEIGHTS.map(() => false) }),
    act(s, action, value, question) {
      if (s.solved) return;
      const say = (tone, text) => { s.note = { tone, text }; };
      s.feedback = null;
      if (action === "zero") { s.rider = 0; say("info", `游码已移到零刻度线处。${lean(tilt(s, question))}。`); }
      else if (action === "nut") {
        s.nut += value === "right" ? -1 : 1;
        const now = s.nut - s.rider;
        say(now === 0 && s.rider === 0 ? "good" : "info", `${lean(now)}${now === 0 ? "，横梁水平平衡，可以称量" : ""}。`);
      } else if (action === "object") {
        if (!s.leveled) {
          if (s.rider !== 0) return say("bad", "称量前先把游码移到标尺左端的零刻度线处。");
          return say("bad", "横梁还没有平衡。先调平衡螺母，让指针指在分度盘的中线处。");
        }
        s.object = value;
        say(value === "left" ? "info" : "bad", value === "left" ? "用镊子向右盘加减砝码，再移游码，直到横梁恢复水平平衡。" : "物体放在左盘，砝码放在右盘。放反了，读出的质量会不对。");
      } else if (action === "weight") {
        s.weights[Number(value)] = !s.weights[Number(value)];
        say("info", `${lean(tilt(s, question))}。`);
      } else if (action === "rider") {
        s.rider = value;
        const now = tilt(s, question);
        say(now === 0 && s.object === "left" ? "good" : "info", `${lean(now)}${now === 0 && s.object === "left" ? "，横梁恢复平衡，可以读数" : ""}。`);
      }
      if (!s.object && s.rider === 0 && s.nut === 0) s.leveled = true;
      if (action === "weight" && s.object === "left" && tilt(s, question) === 0) say("good", "指针指在分度盘的中线处，横梁恢复平衡，可以读数。");
    },
    ready: (s, question) => s.object === "left" && tilt(s, question) === 0,
    mistake(s, question, read) {
      const near = (a, b) => Math.abs(a - b) < 1e-6;
      const sum = onPan(s), rider = grams(s.rider);
      if (s.rider && near(read, sum)) return "你只算了砝码，还要加上游码对应的质量。";
      if (sum && near(read, rider)) return "你只读了游码，还要加上右盘里砝码的总质量。";
      if (near(read, sum + grams(s.rider + RIDER))) return "你读的是游码右端。要读游码左端在标尺上对应的刻度。";
      if (near(read, sum - rider)) return "游码的质量要加上，不是减去。";
      const major = Math.floor(s.rider / 5), minor = s.rider % 5;
      const common = Reading.tickMistake(read - sum, { truth: rider, major, minor, per: 5, division: CELL, order: "从游码左边的数字往右数" });
      if (common) return common;
      return "和天平上的不符。先把右盘的砝码加起来，再加上游码左端对应的刻度。";
    },
    describe(s, question) {
      const sum = onPan(s), rider = grams(s.rider), used = WEIGHTS.filter((_, index) => s.weights[index]);
      return {
        value: `${question.truth} g`,
        solution: `${used.length ? `砝码共 ${used.join("+")}${used.length > 1 ? `=${sum}` : ""}g` : "没有用砝码"}，游码左端对应 ${rider}g，物体的质量为 ${question.truth}g。`,
        facts: [["砝码", `${sum} g`], ["标尺分度值", "0.2 g"]],
        detail: `${sum} g + ${rider} g = ${question.truth} g`
      };
    },
    after: "称完后用镊子把砝码放回盒里，游码移回零刻度线处。",
    stage(s, question) {
      const now = tilt(s, question), sign = Math.sign(now);
      const drop = sign * Math.min(13, 3 + Math.abs(now) * 0.5);           // 左盘下降的距离
      const needle = -sign * Math.min(24, 5 + Math.abs(now) * 1.6);         // 指针偏向重的一侧
      const thing = [
        `<rect class="rl-eraser" x="-34" y="-30" width="68" height="30" rx="4"/><rect class="rl-eraser-sleeve" x="-12" y="-30" width="30" height="30"/>`,
        `<rect class="rl-pencil" x="-62" y="-12" width="100" height="12"/><path class="rl-pencil-wood" d="M38 -12L62 -6L38 0Z"/>`,
        `<path class="rl-stone" d="M-40 0Q-48 -26 -20 -40Q12 -52 34 -30Q48 -14 38 0Z"/>`
      ][question.index - 1];
      let x = -62;
      const stack = WEIGHTS.map((weight, index) => {
        if (!s.weights[index]) return "";
        const w = weight >= 50 ? 26 : 20, h = weight === 100 ? 44 : weight === 50 ? 36 : weight === 20 ? 28 : weight === 10 ? 23 : 18;
        const shape = `<g transform="translate(${x} 0)"><rect class="rl-weight" y="${-h}" width="${w}" height="${h}" rx="2"/><rect class="rl-weight" x="${w / 2 - 4}" y="${-h - 7}" width="8" height="7" rx="3"/><text class="rl-weight-text" x="${w / 2}" y="${n2(-h / 2 + 4)}" text-anchor="middle">${weight}</text></g>`;
        x += w + 2;
        return shape;
      }).join("");
      const pan = `<path class="rl-pan" d="M-76 0H76L64 11H-64Z"/><path class="rl-beam" d="M0 11V40"/>`;
      const marks = Array.from({ length: 9 }, (_, index) => { const a = (index - 4) * 7 * Math.PI / 180; return `<path class="${index === 4 ? "rl-major" : "rl-minor"}" d="M${n2(280 + 96 * Math.sin(a))} ${n2(150 - 96 * Math.cos(a))}L${n2(280 + (index === 4 ? 80 : 86) * Math.sin(a))} ${n2(150 - (index === 4 ? 80 : 86) * Math.cos(a))}"/>`; }).join("");
      const rail = Array.from({ length: 26 }, (_, index) => `<path class="${index % 5 === 0 ? "rl-major" : "rl-minor"}" d="M${n2(RAIL.x + index * RAIL.cell)} 334v${index % 5 === 0 ? 24 : 14}"/>${index % 5 === 0 ? `<text class="rl-scale-text" x="${n2(RAIL.x + index * RAIL.cell)}" y="378" text-anchor="middle">${index / 5}</text>` : ""}`).join("");
      return `<svg class="rl-meter" viewBox="0 0 560 392" role="img" aria-label="托盘天平：左盘${s.object === "left" ? `放着${THINGS[question.index - 1].name}` : "是空的"}，右盘砝码共 ${onPan(s)} 克；标尺 0 到 5 克，每克 5 小格。${lean(now)}。游码的刻度需要自己读">
          <path class="rl-base" d="M120 246H440L456 268H104Z"/><path class="rl-base" d="M262 150H298L306 246H254Z"/>
          <path class="rl-dial" d="M222 52H338V118H222Z"/>${marks}
          ${part("beam", `<path class="rl-beam-bar" d="M66 158H494"/><rect class="rl-nut" x="52" y="149" width="12" height="18" rx="2"/><rect class="rl-nut" x="496" y="149" width="12" height="18" rx="2"/>`, "g", `class="rl-move" data-live-style style="transform-origin: 280px 158px; transform: rotate(${n2(-drop / 160 * 57.3)}deg)"`)}
          ${part("needle", `<path class="rl-pointer" d="M280 158V62"/>`, "g", `class="rl-move" data-live-style style="transform-origin: 280px 158px; transform: rotate(${n2(needle)}deg)"`)}<circle class="rl-hub" cx="280" cy="158" r="7"/>
          ${part("left", `${pan}${part("leftLoad", s.object === "left" ? thing : s.object === "right" ? stack : "", "g")}`, "g", `class="rl-move" data-live-style style="transform: translate(120px, ${n2(118 + drop)}px)"`)}
          ${part("right", `${pan}${part("rightLoad", s.object === "right" ? thing : s.object === "left" ? stack : "", "g")}`, "g", `class="rl-move" data-live-style style="transform: translate(440px, ${n2(118 - drop)}px)"`)}
          <text class="rl-caption" x="120" y="216" text-anchor="middle">左盘</text><text class="rl-caption" x="440" y="216" text-anchor="middle">右盘</text>
          <text class="rl-caption" x="42" y="294">标尺（放大）</text>
          <rect class="rl-rail" x="22" y="330" width="516" height="56" rx="6"/>${rail}<text class="rl-scale-text" x="${n2(RAIL.x + 25 * RAIL.cell + 22)}" y="378" text-anchor="middle">g</text>
          ${part("rider", `<path class="rl-rider" d="M0 332V308a4 4 0 0 1 4-4H${n2(RIDER * RAIL.cell - 4)}a4 4 0 0 1 4 4V332Z"/><path class="rl-rider-edge" d="M0 304V346"/>`, "g", `class="rl-slide-group rl-drag" data-reading-drag="rider" data-drag-step="${RAIL.cell}" data-live-style style="transform: translate(${n2(RAIL.x + s.rider * RAIL.cell)}px, 0)"`)}
        </svg>`;
    },
    panel(s) {
      const weighing = s.object === "left";
      return `${part("level", `<h4>1. 调平天平</h4><div class="rl-actions">${button("zero", "游码归零", { primary: s.rider !== 0 && !s.leveled, disabled: s.leveled || s.rider === 0 })}</div><div class="rl-row"><span>平衡螺母</span><div class="rl-choices">${choice("nut", "left", "向左调", false, s.leveled)}${choice("nut", "right", "向右调", false, s.leveled)}</div></div>`)}
        ${part("weigh", `<h4>2. 称量</h4>${row("object", "物体放在", [["left", "左盘"], ["right", "右盘"]], s.object, s.solved)}<div class="rl-choices rl-weights" role="group" aria-label="右盘的砝码">${WEIGHTS.map((weight, index) => choice("weight", String(index), `${weight}g`, s.weights[index], s.solved || !weighing)).join("")}</div>${slider("rider", "移动游码", { min: 0, max: 25, value: s.rider, disabled: s.solved || !weighing })}`)}`;
    },
    readStep: 3,
    intro: "先调平天平，再加减砝码、移游码，读出物体的质量。",
    how: "质量 = 砝码总质量 + 游码左端对应的质量", howDetail: "横梁恢复水平平衡以后再读数",
    teach: "天平的用法", hint: "提示：标尺上 1g 分成 5 小格，每小格 0.2g，读游码左端。",
    copy: model => ({
      steps: [
        ["放平调零", "天平放在水平桌面上，游码移到标尺左端的零刻度线处", "被测物体的质量不能超过天平的称量。"],
        ["调平横梁", "调平衡螺母，使指针指在分度盘的中线处", "指针偏左，说明左边重，螺母向右调。"],
        ["称量物体", "左盘放物体，右盘用镊子加减砝码，再移游码", "潮湿的物体和化学药品不能直接放到托盘中。"],
        ["读出质量", model.s.solved ? model.conclusion : model.formulaDetail, "砝码的总质量加上游码左端对应的质量。"]
      ],
      mentor: "称量过程中横梁不平衡，还能调<strong>平衡螺母</strong>吗？",
      hint: "小提示：称量时只能加减<strong>砝码</strong>或移<strong>游码</strong>。",
      challenge: "试试看：从<strong>大砝码</strong>开始试，几步就能找到平衡。"
    })
  };

  /* ================= 弹簧测力计 ================= */
  const TOP = 64, NEWTON = 60; // 放大图：零刻度线的纵坐标、每 1N 的高度
  const SPRING_CELL = 0.2;
  const PULLS = [
    { name: "提起文具袋", from: 7, to: 24, act: "用测力计提起文具袋", done: "文具袋静止挂在测力计下" },
    { name: "水平拖动文具袋", from: 2, to: 9, act: "沿水平方向匀速拖动", done: "正在水平匀速拖动文具袋" }
  ];
  const newtons = cells => Number((cells * SPRING_CELL).toFixed(1));
  const spring = {
    id: "springScaleReading", name: "弹簧测力计", menuTitle: "用弹簧测力计测量力", menuMeta: "认小格 · 调零 · 自己读拉力", title: "用弹簧测力计测量力", block: "力学",
    textbook: [{ book: "人教版 物理 八年级下册", chapter: "第七章 力", section: "第2节 弹力", pages: [8] }],
    keywords: /测力计/,
    require: [/测力计/, /测(?!力计)|练习|读数|读出|使用/],
    forbid: new RegExp(`${CONCEPT}|浮力|浸|水中|排开|摩擦|压力|木块|木板|质量|钩码|重力|重量|物重|滑轮|杠杆|斜面|机械效率|弹性限度|伸长|原长|劲度|相互作用|反作用|关系|规律|测(?!力计|.{0,12}文具袋|.{0,3}力)[^，。；：,.;:]{1,14}的.{0,3}力|\\d+\\s*(?:N|牛|kg|g)`),
    supported: /测(?!力计)|拉力|大小|示数|读数|读出|练习/,
    second: {
      label: "测量内容", desc: "课本要求测两次拉力", options: PULLS.map(item => item.name),
      of: source => /水平|拖动|拉动/.test(source) ? 2 : 1,
      phrase: index => index === 2 ? "沿水平方向拖动桌面上的文具袋" : "把文具袋挂在测力计下"
    },
    doing: "先检查指针，再读出拉力。",
    symbol: "F", units: { N: 1 },
    puzzle(number, index) {
      const random = Reading.series(`springScaleReading-${index}`, number);
      let cells = Reading.between(random, PULLS[index - 1].from, PULLS[index - 1].to);
      if (cells % 5 === 0) cells += cells > 20 ? -1 : 1;
      return { index, cells, truth: newtons(cells), offset: Reading.between(random, 1, 3) * (random() < 0.4 ? -1 : 1) };
    },
    initial: question => ({ known: "", offset: question.offset, loaded: false }),
    act(s, action, value, question) {
      if (s.solved) return;
      s.feedback = null;
      const pull = PULLS[question.index - 1];
      if (action === "known") {
        s.known = value;
        s.note = value === "0.2" ? { tone: "good", text: "测量范围 0～5N，每小格 0.2N。" } : { tone: "bad", text: "相邻两个数字相差 1N，数一数中间分成几小格，每小格是多少？" };
      } else if (action === "adjust") {
        s.offset += value === "up" ? -1 : 1;
        s.note = s.offset === 0 ? { tone: "good", text: "指针和零刻度线重合，可以测量。" } : { text: `指针还在零刻度线${s.offset > 0 ? "下方" : "上方"}。` };
      } else if (action === "load") {
        s.loaded = !s.loaded;
        s.note = !s.loaded ? null : s.offset ? { tone: "bad", text: "测量前指针没有指在零刻度线上，这样测出的力不准。先松开，再调零。" } : { tone: "good", text: `${pull.done}，指针稳定，可以读数。` };
      }
    },
    ready: s => s.loaded && s.offset === 0 && s.known === "0.2",
    mistake(s, { cells, truth }, read) {
      return Reading.tickMistake(read, { truth, major: Math.floor(cells / 5), minor: cells % 5, per: 5, division: SPRING_CELL, order: "从上面较小的数字往下数" })
        || "和指针的位置对不上。先看指针在哪两个数字之间，再从上往下数小格。";
    },
    describe: (s, { index, cells, truth }) => ({
      value: `${truth} N`,
      solution: `${cells >= 5 ? `指针过了 ${Math.floor(cells / 5)}N 又 ${cells % 5} 小格` : `指针过了零刻度线 ${cells} 小格`}，每小格 0.2N，${index === 2 ? "水平拖动文具袋的拉力" : "对文具袋的拉力"}为 ${truth}N。`,
      facts: [["测量范围", "0～5 N"], ["分度值", "0.2 N"]],
      detail: `${Math.floor(cells / 5)} N + ${cells % 5} × 0.2 N = ${truth} N`
    }),
    stage(s, question) {
      const at = clamp((s.loaded ? question.cells : 0) + s.offset, -3, 27);
      const scale = Array.from({ length: 26 }, (_, index) => {
        const y = n2(TOP + index * NEWTON / 5), main = index % 5 === 0;
        return `<path class="${main ? "rl-major" : "rl-minor"}" d="M122 ${y}H${main ? 92 : 104}M178 ${y}H${main ? 208 : 196}"/>${main ? `<text class="rl-scale-text" x="82" y="${n2(y + 7)}" text-anchor="end">${index / 5}</text><text class="rl-scale-text" x="218" y="${n2(y + 7)}">${index / 5}</text>` : ""}`;
      }).join("");
      const bag = (x, y) => `<rect class="rl-bag" x="${x}" y="${y}" width="104" height="58" rx="12"/><path class="rl-bag-line" d="M${x + 8} ${y + 16}H${x + 96}"/>`;
      const stretch = s.loaded ? 14 + question.cells * 1.2 : 8;
      const scene = question.index === 1
        ? `<path class="rl-hook" d="M424 34V60"/><rect class="rl-body" x="408" y="60" width="32" height="112" rx="8"/><path class="rl-hook" d="M424 172V${n2(186 + stretch)}q0 12 10 12"/>${s.loaded ? `<path class="rl-hook" d="M424 ${n2(196 + stretch)}V${n2(218 + stretch)}"/>${bag(372, n2(218 + stretch))}` : `${bag(372, 316)}<path class="rl-table" d="M330 374H540"/>`}`
        : `<path class="rl-table" d="M322 304H548"/>${bag(326, 246)}<path class="rl-hook" d="M430 275H${n2(438 + stretch * 0.4)}"/><rect class="rl-body" x="${n2(438 + stretch * 0.4)}" y="260" width="84" height="30" rx="8"/><path class="rl-hook" d="M${n2(522 + stretch * 0.4)} 275h12"/>${s.loaded ? `<path class="rl-arrow" d="M400 214H480M470 206L480 214L470 222"/><text class="rl-caption" x="440" y="198" text-anchor="middle">匀速</text>` : ""}`;
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="弹簧测力计刻度板，从上到下 0 到 5 牛，每牛 5 小格。示数需要自己读">
          <rect class="rl-case" x="36" y="6" width="228" height="388" rx="22"/><rect class="rl-face" x="50" y="20" width="200" height="360" rx="12"/>
          <rect class="rl-bore" x="136" y="50" width="28" height="322" rx="6"/>${scale}<text class="rl-scale-text" x="150" y="42" text-anchor="middle">N</text>
          ${part("mark", `<path class="rl-spring-mark" d="M126 0H174"/><rect class="rl-spring-rod" x="146" y="0" width="8" height="22"/>`, "g", `class="rl-move" data-live-style style="transform: translate(0, ${n2(TOP + at * NEWTON / 5)}px)"`)}
          ${part("scene", scene, "g")}
        </svg>`;
    },
    panel(s, question) {
      const pull = PULLS[question.index - 1];
      return `${part("know", `<h4>1. 认清刻度</h4>${row("known", "一小格", [["0.1", "0.1N"], ["0.2", "0.2N"], ["0.5", "0.5N"]], s.known, s.solved)}`)}
        ${part("adjust", `<h4>2. 检查零刻度线</h4>${row("adjust", "调指针", [["up", "向上"], ["down", "向下"]], "", s.loaded || s.solved || s.offset === 0)}`)}
        ${part("load", `<h4>3. 测量</h4><div class="rl-actions">${button("load", s.loaded ? "松开" : pull.act, { primary: !s.loaded, disabled: s.solved })}</div>`)}`;
    },
    readStep: 4,
    intro: "先认清小格、调好零刻度线，再测拉力。",
    how: "示数 = 大刻度 + 小格数 × 分度值", howDetail: "从上往下数：先看过了几牛，再数小格",
    teach: "测力计的用法", after: "", hint: "提示：1N 分成 5 小格，每小格 0.2N。",
    copy: model => ({
      steps: [
        ["认清刻度", "看清测量范围，认清每个小格表示多少牛", "加在测力计上的力不能超过它的最大测量值。"],
        ["检查指针", "指针不在零刻度线上时先调节，使它与零刻度线重合", "不调零，每次读数都会偏。"],
        ["测量拉力", "提起文具袋，或沿水平方向匀速拖动它", "等指针稳定后再读数。"],
        ["读出示数", model.s.solved ? model.conclusion : model.formulaDetail, "记录时写上单位。"]
      ],
      mentor: "指针一开始就在零刻度线<strong>下方</strong>，测出的力会偏大还是偏小？",
      hint: "小提示：想一想没挂东西时示数已经是<strong>多少</strong>。",
      challenge: "试试看：换成<strong>水平拖动</strong>，再测一次拉力。"
    })
  };

  kit.register({ [balance.id]: Reading.define(balance), [spring.id]: Reading.define(spring) });
  window.MasterLabMassForce = Object.freeze({ balance, spring, WEIGHTS, tilt });
})();
