/* 用游标卡尺测量长度、用螺旋测微器测量直径（2027-01-01，高中仪器读数练习）。
   教材依据：人教版必修第三册第十一章第3节实验 1，62～65 页。游标卡尺：外测量爪测外径、内测量爪测内径，先读主尺，再看游标尺上哪条刻度线和主尺对齐，不估读；
   螺旋测微器：快靠近物体时停止使用旋钮 D，改用微调旋钮 D′，听到“喀喀”声停止；先读固定刻度（注意半毫米刻度线有没有露出），再读可动刻度，要估读。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
  const round = (value, places) => Number(value.toFixed(places));
  const BOOK = { book: "人教版 物理 必修第三册", chapter: "第十一章 电路及其应用", section: "3 实验：导体电阻率的测量" };
  const SENIOR = { level: "senior", stageName: "高中必修3", edition: "2019 版", block: "电学" };
  const CONCEPT = "如图|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|规则|区别|不同|能否|是否|错误|误差|原因|原理|说法|下列|某|电阻率|电阻丝的电阻|零误差";

  /* ================= 游标卡尺 ================= */
  const KINDS = [{ lines: 10, step: 0.1, zoom: 52 }, { lines: 20, step: 0.05, zoom: 70 }, { lines: 50, step: 0.02, zoom: 110 }]; // zoom：放大镜里 1 mm 的宽度
  const THINGS = [
    { name: "小钢球", what: "直径", jaw: "outer", from: 12, to: 24 },
    { name: "小圆管", what: "外径", jaw: "outer", from: 18, to: 40 },
    { name: "小圆管", what: "内径", jaw: "inner", from: 14, to: 34 },
    { name: "槽", what: "宽度", jaw: "inner", from: 11, to: 30 }
  ];
  const JAWS = [["outer", "外测量爪"], ["inner", "内测量爪"]];
  const OPEN = 46, SHUT = 4; // 一开始两爪的间距：测外径时张开，测内径时合拢（mm）
  const BODY = { x: 52, mm: 4.9 };
  // 量爪碰到物体就不能再动；没碰到时是滑杆的位置
  const gapOf = (s, { thing, truth }) => s.jaw !== thing.jaw ? s.slide : thing.jaw === "outer" ? Math.max(s.slide, truth) : Math.min(s.slide, truth);
  const touching = (s, question) => s.jaw === question.thing.jaw && Math.abs(gapOf(s, question) - question.truth) < 1e-9;

  const caliper = {
    ...SENIOR, id: "caliperReading", name: "游标卡尺", menuTitle: "用游标卡尺测量长度", menuMeta: "选量爪 · 找对齐的刻度线 · 自己读数", title: "用游标卡尺测量长度",
    textbook: [{ ...BOOK, pages: [62, 63, 64] }],
    keywords: /游标卡尺|卡尺/,
    require: [/卡尺/, /测|量|练习|读数|读出|使用/],
    forbid: new RegExp(`${CONCEPT}|金属丝|深度|\\d+(?:\\.\\d+)?\\s*(?:cm|mm)`),
    supported: /测|量|长度|直径|外径|内径|宽度|示数|读数|读出|练习|使用/,
    second: {
      label: "游标尺", desc: "分度越多，测量的精确程度越高", options: ["10 分度", "20 分度", "50 分度"],
      of: source => /50\s*分度|五十分度/.test(source) ? 3 : /20\s*分度|二十分度/.test(source) ? 2 : 1,
      phrase: choice => `用 ${KINDS[choice - 1].lines} 分度的游标卡尺`
    },
    doing: "选对测量爪，读出被测的长度。",
    symbol: "长度", units: { mm: 1, cm: 10 },
    puzzle(number, choice) {
      const random = Reading.series(`caliperReading-${choice}`, number), kind = KINDS[choice - 1], thing = THINGS[Reading.between(random, 0, 3)];
      const main = Reading.between(random, thing.from, thing.to), line = Reading.between(random, 1, kind.lines - 1);
      return { choice, kind, thing, main, line, truth: round(main + line * kind.step, 2) };
    },
    initial: () => ({ jaw: "", slide: 0, lock: false, lens: 0 }),
    act(s, action, value, question) {
      if (s.solved && action !== "lens") return;
      const { thing } = question;
      if (action === "jaw" && !s.lock) {
        s.jaw = value; s.slide = value === "outer" ? OPEN : SHUT;
        s.note = value === thing.jaw ? { tone: "good", text: value === "outer" ? "外测量爪在物体外侧夹住它。移动游标尺，使两爪并拢到刚好夹住。" : "内测量爪伸进物体里面。移动游标尺，使两爪张开到刚好抵住。" }
          : { tone: "bad", text: value === "outer" ? `测${thing.what}要把量爪伸进里面，用内测量爪。` : `测${thing.what}要从外侧夹住，用外测量爪。` };
      }
      if (action === "slide" && s.jaw && !s.lock) {
        s.slide = value;
        s.note = touching(s, question) ? { tone: "good", text: "量爪已经接触物体，不能再移动了。拧紧紧固螺钉，再读数。" } : null;
      }
      if (action === "lock") {
        if (!touching(s, question)) { s.note = { tone: "bad", text: s.jaw === thing.jaw ? "量爪还没有接触物体，继续移动游标尺。" : "先选对测量爪。" }; return; }
        s.lock = true; s.slide = question.truth; s.lens = 0;
        s.note = { text: "先看游标尺的零刻度线左边，主尺过了多少毫米；再移动放大镜，找游标尺上哪一条刻度线和主尺的刻度线对齐。" };
      }
      if (action === "lens" && s.lock) { s.lens = value; if (!s.solved) s.note = null; }
      s.feedback = s.solved ? s.feedback : null;
    },
    ready: s => s.lock,
    mistake(s, { main, line, kind, truth }, read) {
      const near = (a, b) => Math.abs(a - b) < 1e-6;
      if (near(read, main)) return "主尺读对了，还要加上游标尺的读数。";
      if (near(read, line * kind.step)) return "这是游标尺的读数，还要加上主尺的读数。";
      if (near(read, main + line) || near(read, round(main + line / 10, 2)) && kind.lines !== 10 || near(read, round(main + line / 100, 2))) return `对齐的是第几条刻度线没有错，但每条代表的长度不对。${kind.lines} 分度的游标尺，每条刻度线代表 ${kind.step} mm。`;
      if (near(read, truth + 1) || near(read, truth - 1)) return "主尺读数差了 1 mm。看游标尺的零刻度线，而不是游标尺的边缘，它左边最近的主尺刻度线是多少毫米？";
      if (Math.abs(read - truth) < kind.step - 1e-9) return "游标卡尺不用估读，结果应当是每条刻度线所代表长度的整数倍。";
      if (near(Math.abs(read - truth), kind.step)) return "只差一条刻度线。移动放大镜，比较相邻两条，哪一条对得最齐？";
      if (near(read, truth * 10) || near(read, truth / 10)) return "单位弄错了：主尺上标的数字单位是 cm，最小一格是 1 mm。";
      return "和刻度对不上。先读主尺：游标尺零刻度线左边的整毫米数；再读游标尺：第几条刻度线和主尺对齐。";
    },
    describe: (s, { main, line, kind, truth, thing }) => ({
      value: `${truth.toFixed(kind.lines === 10 ? 1 : 2)} mm`,
      solution: `游标尺零刻度线左边，主尺过了 ${main} mm；游标尺的第 ${line} 条刻度线和主尺对齐，读数是 ${line} × ${kind.step} mm = ${n2(line * kind.step)} mm。${thing.name}的${thing.what}是 ${truth.toFixed(kind.lines === 10 ? 1 : 2)} mm。`,
      facts: [["主尺读数", `${main} mm`], ["游标尺读数", `${n2(line * kind.step)} mm`]],
      detail: `${main} mm + ${line} × ${kind.step} mm = ${truth.toFixed(kind.lines === 10 ? 1 : 2)} mm`
    }),
    stage(s, question, choice) {
      const { kind, thing, truth } = question, gap = s.jaw ? gapOf(s, question) : thing.jaw === "outer" ? OPEN : SHUT, unit = 1 - kind.step; // unit：游标尺一格的长度
      const at = mm => n2(BODY.x + mm * BODY.mm), width = n2(truth * BODY.mm), left = BODY.x;
      // 被测物体：外测量爪在下面夹住，内测量爪在上面伸进去
      const object = thing.name === "小钢球" ? `<circle class="rl-iron" cx="${n2(left + width / 2)}" cy="${n2(132 + width / 2)}" r="${n2(width / 2)}"/>`
        : thing.what === "外径" ? `<rect class="rl-alu" x="${left}" y="138" width="${width}" height="42"/><path class="rl-guide" d="M${left} 150H${n2(left + width)}M${left} 168H${n2(left + width)}"/>`
          : `<path class="rl-alu" d="M${left - 26} 6H${left}V34H${n2(left + width)}V6H${n2(left + width + 26)}V${thing.what === "内径" ? 34 : 46}H${left - 26}Z" transform="translate(0 2)"/>`;
      const ticks = (from, to, draw) => range(Math.ceil(from), Math.floor(to)).map(draw).join("");
      const mainTick = (x, mm, y, long) => `<path class="rl-tick${mm % 10 ? "-fine" : ""}" d="M${n2(x)} ${y}v${-(mm % 10 === 0 ? long : mm % 5 === 0 ? long * 0.75 : long * 0.5)}"/>`;
      const overview = `<rect class="rl-case" x="16" y="58" width="530" height="30" rx="3"/>${ticks(0, 98, mm => mainTick(at(mm), mm, 88, 16) + (mm % 10 ? "" : `<text class="rl-vernier-text" x="${at(mm)}" y="70" text-anchor="middle">${mm / 10}</text>`))}
        <path class="rl-metal-fill" d="M${left} 88V150L${left - 12} 132V88Z"/><path class="rl-metal-fill" d="M${left} 58V12L${left + 8} 28V58Z"/>`;
      const moving = `<path class="rl-metal-fill" d="M0 88V150L12 132V88Z"/><path class="rl-metal-fill" d="M0 58V12L-8 28V58Z"/><rect class="rl-vernier" x="0" y="88" width="${n2(Math.max(70, (kind.lines * unit + 4) * BODY.mm))}" height="22" rx="2"/>${range(0, kind.lines).filter(line => kind.lines < 50 || line % 5 === 0).map(line => `<path class="rl-tick-fine" d="M${n2(line * unit * BODY.mm)} 88v${line % 5 ? 6 : 10}"/>`).join("")}<circle class="rl-hub" cx="34" cy="52" r="6"/>`;
      // 零刻度线附近：看主尺整毫米数。这里 1 mm 画成 15
      const zero = s.lock ? `${ticks(truth - 19, truth + 19, mm => mainTick(280 + (mm - truth) * 15, mm, 236, 26) + (mm % 10 || mm < 0 ? "" : `<text class="rl-unit-text" x="${n2(280 + (mm - truth) * 15)}" y="206" text-anchor="middle">${mm / 10}</text>`))}<path class="rl-axis" d="M14 236H546"/>${range(0, kind.lines).filter(line => line * unit < 18.5 && (kind.lines < 50 || line % 5 === 0)).map(line => `<path class="${line ? "rl-tick-fine" : "rl-spring-mark"}" d="M${n2(280 + line * unit * 15)} 236v${line % 5 ? 10 : 16}"/>`).join("")}<text class="rl-vernier-text" x="280" y="266" text-anchor="middle">0</text>` : "";
      const center = truth + s.lens * unit, zoom = kind.zoom, half = 268 / zoom;
      const lens = s.lock ? `${ticks(center - half, center + half, mm => `<path class="rl-major" d="M${n2(280 + (mm - center) * zoom)} 344v-${mm % 10 === 0 ? 40 : mm % 5 === 0 ? 32 : 24}"/>`)}<path class="rl-axis" d="M14 344H546"/>${range(0, kind.lines).filter(line => Math.abs(line - s.lens) * unit <= half - 0.1).map(line => `<path class="rl-vernier-line" d="M${n2(280 + (line - s.lens) * unit * zoom)} 344v24"/>${line === s.lens || line % 5 === 0 ? `<text class="rl-unit-text" x="${n2(280 + (line - s.lens) * unit * zoom)}" y="388" text-anchor="middle">${line}</text>` : ""}`).join("")}` : "";
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="${kind.lines} 分度的游标卡尺，被测的是${thing.name}的${thing.what}。${s.lock ? `量爪已经接触物体，放大镜对准游标尺第 ${s.lens} 条刻度线，示数需要自己读` : "还没有读数"}">
          ${part("object", object, "g")}${overview}<text class="rl-vernier-text" x="538" y="70" text-anchor="end">cm</text>
          ${part("vernier", part("slideBody", moving, "g"), "g", `class="rl-tip-move" data-live-style style="transform: translate(${at(gap)}px, 0)"`)}
          ${part("thing", `<text class="rl-caption" x="546" y="150" text-anchor="end">测${thing.name}的${thing.what}</text>`, "g")}
          <clipPath id="caliperZero"><rect x="14" y="186" width="532" height="88" rx="10"/></clipPath><clipPath id="caliperLens"><rect x="14" y="294" width="532" height="100" rx="10"/></clipPath>
          <rect class="rl-lens-back" x="14" y="186" width="532" height="88" rx="10"/><g clip-path="url(#caliperZero)">${part("zero", zero || '<text class="rl-caption" x="280" y="238" text-anchor="middle">夹好物体后，这里放大零刻度线附近</text>', "g")}</g><rect class="rl-lens-frame" x="14" y="186" width="532" height="88" rx="10"/>
          <rect class="rl-lens-back" x="14" y="294" width="532" height="100" rx="10"/><g clip-path="url(#caliperLens)">${part("lensView", lens || '<text class="rl-caption" x="280" y="350" text-anchor="middle">放大镜：找对齐的刻度线</text>', "g")}</g><rect class="rl-lens-frame" x="14" y="294" width="532" height="100" rx="10"/>
          <text class="rl-vernier-text" x="16" y="180">零刻度线附近：主尺的数字单位是 cm</text><text class="rl-vernier-text" x="16" y="289">放大镜：上面是主尺，下面红色的是游标尺</text>
        </svg>`;
    },
    panel(s, { thing, kind }) {
      const outer = s.jaw === "outer";
      return `${part("jaw", `<h4>1. 选测量爪</h4><p class="rl-help">被测的是${thing.name}的${thing.what}。</p>${row("jaw", "使用", JAWS, s.jaw, s.lock)}`)}
        ${part("slide", `<h4>2. 夹好，拧紧螺钉</h4>${slider("slide", "移动游标", { min: 0, max: OPEN + 4, step: 1, value: Math.round(s.jaw ? s.slide : thing.jaw === "outer" ? OPEN : SHUT), disabled: !s.jaw || s.lock })}<p class="rl-help">${s.jaw ? outer ? "往左移，两爪并拢。" : "往右移，两爪张开。" : "选好测量爪以后再移动。"}</p><div class="rl-actions">${button("lock", s.lock ? "螺钉已拧紧" : "拧紧紧固螺钉", { primary: Boolean(s.jaw) && !s.lock, disabled: !s.jaw || s.lock })}</div>`)}
        ${part("lens", s.lock ? `<h4>3. 找对齐的刻度线</h4>${slider("lens", "放大镜", { min: 0, max: kind.lines, value: s.lens })}` : '<h4 class="rl-later">3. 找对齐的刻度线</h4><p class="rl-help">拧紧螺钉以后再看。</p>')}
        ${part("step", s.lock ? `<p class="rl-help">放大镜对准游标尺的第 ${s.lens} 条刻度线。</p>` : "")}`;
    },
    readStep: 4,
    intro: "先选对测量爪，夹好物体，再读主尺和游标尺。",
    how: "长度 = 主尺读数 + 游标尺读数", howDetail: "主尺读整毫米数，游标尺看第几条刻度线和主尺对齐",
    teach: "量爪的选择", after: "", hint: "提示：每条游标刻度线代表的长度，10 分度是 0.1 mm，20 分度是 0.05 mm，50 分度是 0.02 mm。",
    copy: model => ({
      steps: [
        ["选测量爪", "测外径、厚度用外测量爪，测内径、槽宽用内测量爪", "量爪并拢时，游标尺和主尺的零刻度线应当对齐。"],
        ["夹好物体", "移动游标尺，使量爪刚好接触物体，拧紧紧固螺钉", "不要用力过大。"],
        ["读主尺", "看游标尺零刻度线左边，主尺过了多少毫米", "看的是零刻度线，不是游标尺的边缘。"],
        ["读游标尺", model.s.solved ? model.conclusion : "找到和主尺刻度线对齐的那一条，乘以每条代表的长度", "游标卡尺不估读。"]
      ],
      mentor: "10 分度的游标尺，一格是 0.9 mm。为什么能读出 <strong>0.1 mm</strong>？",
      hint: "小提示：主尺一格和游标尺一格<strong>相差</strong>多少？",
      challenge: "试试看：换成 <strong>50 分度</strong>，再读一次，结果能精确到多少？"
    })
  };

  /* ================= 螺旋测微器 ================= */
  const ITEMS = [{ name: "金属丝", what: "直径", from: 0, to: 2 }, { name: "小圆柱", what: "直径", from: 3, to: 9 }];
  const AWAY = 1.2, CLOSE = 0.15; // 一开始离物体 1.2 mm；旋钮 D 转到只差 0.15 mm
  const SLEEVE = { x: 120, mm: 30 }, TURN = 13; // 固定刻度 1 mm 画成 30；可动刻度一格画成 13
  const spanOf = (s, { truth }) => truth + { far: AWAY, near: CLOSE, done: 0 }[s.stage];
  const micrometer = {
    ...SENIOR, id: "micrometerReading", name: "螺旋测微器", menuTitle: "用螺旋测微器测量直径", menuMeta: "先粗调再微调 · 看半毫米线 · 估读", title: "用螺旋测微器测量直径",
    textbook: [{ ...BOOK, pages: [62, 64, 65] }],
    keywords: /螺旋测微器|千分尺/,
    require: [/螺旋测微器|千分尺/, /测|量|练习|读数|读出|使用/],
    forbid: new RegExp(`${CONCEPT}|厚度|头发|纸|\\d+(?:\\.\\d+)?\\s*(?:cm|mm)`),
    supported: /测|量|直径|示数|读数|读出|练习|使用/,
    second: {
      label: "测量对象", desc: "粗细不同，练习看固定刻度", options: ["金属丝的直径", "小圆柱的直径"],
      of: source => /圆柱/.test(source) ? 2 : 1,
      phrase: choice => `被测的是${ITEMS[choice - 1].name}`
    },
    doing: "夹好以后，读出它的直径。",
    symbol: "直径", units: { mm: 1, cm: 10 },
    puzzle(number, choice) {
      const random = Reading.series(`micrometerReading-${choice}`, number), item = ITEMS[choice - 1];
      let whole = Reading.between(random, item.from, item.to);
      const half = random() < 0.5;
      if (!whole && !half) whole = 1;
      const cells = Reading.between(random, 6, 42), tenth = Reading.between(random, 0, 9); // 可动刻度：格数和估读的一位。离 0 和 50 远一些，半毫米刻度线有没有露出才看得清
      return { choice, whole, half, cells, tenth, truth: round(whole + (half ? 0.5 : 0) + (cells + tenth / 10) * 0.01, 3) };
    },
    initial: () => ({ zero: false, stage: "far" }),
    slack: () => 0.002, // 估读允许差十分之二格
    act(s, action) {
      if (s.solved) return;
      if (action === "zero") { s.zero = true; s.note = { tone: "good", text: "测微螺杆 F 和测砧 A 接触时，可动刻度的左边缘和固定刻度的零刻度线对正，可以使用。" }; return; }
      if (action === "coarse") {
        if (s.stage === "far") { s.stage = "near"; s.note = { text: "F 快靠近物体了。停止使用旋钮 D，改用微调旋钮 D′。" }; } else s.note = { tone: "bad", text: "F 已经很靠近物体。再用旋钮 D，会压得太紧，使读数不准，还可能损坏螺纹。改用微调旋钮 D′。" };
        return;
      }
      if (action === "fine") {
        if (s.stage === "far") { s.note = { tone: "bad", text: "离物体还远，用微调旋钮太慢。先用旋钮 D。" }; return; }
        s.stage = "done"; s.note = { tone: "good", text: "听到“喀喀”声，停止转动，可以读数了。" };
      }
    },
    ready: s => s.zero && s.stage === "done",
    mistake(s, { whole, half, cells, tenth, truth }, read) {
      const near = (a, b) => Math.abs(a - b) <= 0.0021, turn = (cells + tenth / 10) * 0.01;
      if (near(read, truth - 0.5) && half) return "固定刻度上的半毫米刻度线已经露出来了，要再加 0.5 mm。";
      if (near(read, truth + 0.5) && !half) return "固定刻度上的半毫米刻度线还没有露出来，不能加 0.5 mm。";
      if (near(read, turn)) return "这是可动刻度的读数，还要加上固定刻度的读数。";
      if (near(read, truth - turn)) return "这是固定刻度的读数，还要加上可动刻度的读数。";
      if (near(read, truth - turn + turn * 10) || near(read, truth - turn + turn / 10)) return "可动刻度每一格代表 0.01 mm。";
      if (Math.abs(read - truth) < 0.0101) return "要估读到一格的十分之几。看固定刻度的横线落在两条刻度线之间的什么位置。";
      if (near(read, truth * 10) || near(read, truth / 10)) return "单位弄错了：固定刻度上的数字单位是 mm。";
      return "和刻度对不上。先读固定刻度，看半毫米刻度线有没有露出；再读可动刻度，用格数乘 0.01 mm。";
    },
    describe: (s, { whole, half, cells, tenth, truth, choice }) => {
      const base = whole + (half ? 0.5 : 0);
      return {
        value: `${truth.toFixed(3)} mm`,
        solution: `固定刻度上${half ? `过了 ${whole} mm，而且半毫米刻度线已经露出，读数是 ${base} mm` : `过了 ${whole} mm，半毫米刻度线没有露出，读数是 ${base} mm`}；可动刻度读 ${cells}.${tenth} 格，是 ${(cells + tenth / 10).toFixed(1)} × 0.01 mm = ${((cells + tenth / 10) * 0.01).toFixed(3)} mm。${ITEMS[choice - 1].name}的直径是 ${truth.toFixed(3)} mm。最后一位是估读的，相差一点也算对。`,
        facts: [["固定刻度", `${base} mm`], ["可动刻度", `${((cells + tenth / 10) * 0.01).toFixed(3)} mm`]],
        detail: `${base} mm + ${(cells + tenth / 10).toFixed(1)} × 0.01 mm = ${truth.toFixed(3)} mm`
      };
    },
    stage(s, question) {
      const { truth, choice } = question, open = spanOf(s, question), edge = n2(SLEEVE.x + open * SLEEVE.mm), wide = Math.max(5, truth * 7), gap = n2(wide + (open - truth) * 22);
      // 可动刻度：横线对着的数；刻度向上增大
      const read = open / 0.01 % 50, near = Math.floor(read), AXIS = 290;
      const thimble = range(near - 9, near + 10).map(line => { const y = n2(AXIS - (line - read) * TURN), shown = (line % 50 + 50) % 50; return Math.abs(y - AXIS) > 92 ? "" : `<path class="rl-tick" d="M0 ${y}h${shown % 5 ? 16 : 26}"/>${shown % 5 ? "" : `<text class="rl-scale-text" x="34" y="${n2(y + 7)}">${shown}</text>`}`; }).join("");
      const sleeve = range(0, 10).map(mm => `<path class="rl-tick" d="M${SLEEVE.x + mm * SLEEVE.mm} ${AXIS}v${mm % 5 ? 14 : 22}"/>${mm % 5 ? "" : `<text class="rl-scale-text" x="${SLEEVE.x + mm * SLEEVE.mm}" y="${AXIS + 44}" text-anchor="middle">${mm}</text>`}<path class="rl-tick" d="M${SLEEVE.x + (mm + 0.5) * SLEEVE.mm} ${AXIS}v-14"/>`).join("");
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="螺旋测微器夹着${ITEMS[choice - 1].name}，下面放大画出固定刻度和可动刻度。${s.stage === "done" ? "已经夹好，示数需要自己读" : "还没有夹好"}">
          <path class="rl-frame" d="M70 64V52H92V64Q92 148 176 148Q246 148 246 78V52H270V86Q270 172 176 172Q70 172 70 64Z"/><text class="rl-caption" x="176" y="140" text-anchor="middle">尺架</text>
          <rect class="rl-metal-fill" x="92" y="52" width="22" height="16"/><text class="rl-caption" x="88" y="40" text-anchor="middle">测砧 A</text>
          ${part("item", choice === 1 ? `<circle class="rl-coil-box" cx="${n2(114 + wide / 2)}" cy="60" r="${n2(wide / 2)}"/>` : `<rect class="rl-alu" x="114" y="${n2(60 - Math.min(30, wide / 2))}" width="${n2(wide)}" height="${n2(Math.min(60, wide))}" rx="${n2(Math.min(30, wide / 2))}"/>`, "g")}
          ${part("screw", `<rect class="rl-metal-fill" x="0" y="53" width="150" height="14"/>`, "g", `class="rl-tip-move" data-live-style style="transform: translate(${n2(114 + gap)}px, 0)"`)}
          <rect class="rl-metal-fill" x="246" y="46" width="130" height="28"/>
          ${part("knob", `<rect class="rl-thimble" x="150" y="42" width="92" height="36" rx="3"/><rect class="rl-body" x="242" y="47" width="28" height="26" rx="3"/><text class="rl-caption" x="194" y="34" text-anchor="middle">旋钮 D</text><text class="rl-caption" x="258" y="34">D′</text>`, "g", `class="rl-tip-move" data-live-style style="transform: translate(${n2(114 + gap)}px, 0)"`)}
          <clipPath id="micrometerView"><rect x="14" y="196" width="532" height="190" rx="12"/></clipPath><rect class="rl-lens-back" x="14" y="196" width="532" height="190" rx="12"/>
          <g clip-path="url(#micrometerView)"><rect class="rl-sleeve-metal" x="0" y="220" width="560" height="140"/><path class="rl-axis" d="M60 ${AXIS}H560"/>${sleeve}
            ${part("thimble", part("thimbleScale", `<path class="rl-thimble-face" d="M0 210L74 196V386L0 372Z"/><rect class="rl-thimble-face" x="74" y="190" width="520" height="200"/>${thimble}`, "g"), "g", `class="rl-tip-move" data-live-style style="transform: translate(${edge}px, 0)"`)}</g>
          <rect class="rl-lens-frame" x="14" y="196" width="532" height="190" rx="12"/><text class="rl-vernier-text" x="26" y="216">固定刻度 mm</text>
        </svg>`;
    },
    panel: s => `${part("zero", `<h4>1. 检查零点</h4><div class="rl-actions">${button("zero", s.zero ? "零点已检查" : "使 F 和 A 接触，看零刻度线", { primary: !s.zero, disabled: s.zero })}</div>`)}
        ${part("turn", s.zero ? `<h4>2. 夹住物体</h4><div class="rl-actions">${button("coarse", "转动旋钮 D", { primary: s.stage === "far", disabled: s.stage === "done" })}${button("fine", "转动微调旋钮 D′", { primary: s.stage === "near", disabled: s.stage === "done" })}</div>` : '<h4 class="rl-later">2. 夹住物体</h4><p class="rl-help">检查零点以后再夹。</p>')}`,
    readStep: 3,
    intro: "先检查零点，夹好物体，再读固定刻度和可动刻度。",
    how: "直径 = 固定刻度读数 + 可动刻度读数", howDetail: "可动刻度每转一格是 0.01 mm，要估读到下一位",
    teach: "旋钮的使用", after: "", hint: "提示：固定刻度横线下方是整毫米刻度线，上方是半毫米刻度线。",
    copy: model => ({
      steps: [
        ["检查零点", "使测微螺杆 F 和测砧 A 接触，看可动刻度的左边缘是否对正零刻度线", "没有对正时，读数要修正。"],
        ["夹住物体", "先用旋钮 D，快靠近时改用微调旋钮 D′，听到“喀喀”声停止", "一直用旋钮 D 会压得太紧。"],
        ["读固定刻度", "看整毫米刻度线和半毫米刻度线露出多少", "半毫米刻度线露出来了，就加 0.5 mm。"],
        ["读可动刻度", model.s.solved ? model.conclusion : "看固定刻度的横线对着第几格，估读到十分之几格，再乘 0.01 mm", "结果用毫米作单位，要写到小数点后第三位。"]
      ],
      mentor: "可动刻度转一周，测微螺杆前进 0.5 mm。为什么一格是 <strong>0.01 mm</strong>？",
      hint: "小提示：一周分成了 <strong>50</strong> 个等分刻度。",
      challenge: "试试看：换成<strong>小圆柱</strong>，先看清半毫米刻度线有没有露出。"
    })
  };

  kit.register({ [caliper.id]: Reading.define(caliper), [micrometer.id]: Reading.define(micrometer) });
  window.MasterLabPrecision = Object.freeze({ caliper, micrometer, KINDS });
})();
