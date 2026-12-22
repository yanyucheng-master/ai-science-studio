/* 用刻度尺测量长度、用秒表测量时间（2026-12-22，仪器读数练习）。
   教材依据：人教版八年级上册第一章第1节，13 页（刻度尺：对准零刻度线、紧靠并平行、视线正对、写单位）、15 页（秒表）。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const BOOK = { book: "人教版 物理 八年级上册", chapter: "第一章 机械运动", section: "第1节 长度和时间的测量" };
  const CONCEPT = "如图|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|规则|区别|不同|能否|是否|错误|误差|原因";
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

  /* ================= 刻度尺 ================= */
  const CM = 62, MM = CM / 10;    // 画面里 1 cm、1 mm 的宽度
  const LEFT = 78, EDGE = 132;    // 物体左端的横坐标、物体下沿的纵坐标
  const OBJECTS = [
    { name: "橡皮", from: 31, to: 58 },
    { name: "短铅笔", from: 43, to: 66 }
  ];
  const rulerShape = `<rect class="rl-ruler" x="-30" y="0" width="690" height="62" rx="3"/>${range(0, 100).map(mm => {
    const long = mm % 10 === 0 ? 27 : mm % 5 === 0 ? 20 : 13;
    return `<path class="${mm % 10 === 0 ? "rl-major" : "rl-minor"}" d="M${n2(mm * MM)} 0V${long}"/>${mm % 10 === 0 ? `<text class="rl-scale-text" x="${n2(mm * MM)}" y="47" text-anchor="middle">${mm / 10}</text>` : ""}`;
  }).join("")}<text class="rl-unit-text" x="${n2(CM / 2)}" y="46" text-anchor="middle">cm</text>`;
  const objectShape = (kind, width) => kind === 1
    ? `<rect class="rl-eraser" x="${LEFT}" y="${EDGE - 62}" width="${n2(width)}" height="62"/><rect class="rl-eraser-sleeve" x="${n2(LEFT + width * 0.3)}" y="${EDGE - 62}" width="${n2(width * 0.42)}" height="62"/>`
    : `<rect class="rl-pencil" x="${LEFT}" y="${EDGE - 30}" width="${n2(width - 48)}" height="30"/><path class="rl-pencil-line" d="M${LEFT} ${EDGE - 15}H${n2(LEFT + width - 48)}"/><path class="rl-pencil-wood" d="M${n2(LEFT + width - 48)} ${EDGE - 30}L${n2(LEFT + width)} ${EDGE}H${n2(LEFT + width - 48)}Z"/><path class="rl-pencil-lead" d="M${n2(LEFT + width - 14)} ${n2(EDGE - 8.75)}L${n2(LEFT + width)} ${EDGE}H${n2(LEFT + width - 14)}Z"/>`;
  const VIEWS = [["left", "从左边斜着看"], ["front", "正对刻度线看"], ["right", "从右边斜着看"]];

  const ruler = {
    id: "rulerReading", name: "刻度尺", menuTitle: "用刻度尺测量长度", menuMeta: "放正 · 对零 · 自己读长度", title: "用刻度尺测量长度", block: "力学",
    textbook: [{ ...BOOK, pages: [13] }],
    keywords: /刻度尺|直尺/,
    require: [/刻度尺|直尺/, /测|量|练习|读数|读出|使用/],
    forbid: new RegExp(`${CONCEPT}|速度|平均|小车|时间|周长|像|焦距|弹簧|伸长|细绳|硬币|地图|厚度|宽度|高度|直径|曲线|游标|温度|热胀|分度值为|cm|mm|(?:测|量)(?!.{0,8}(?:橡皮|铅笔|物体)|.{0,2}长度)[^，。；：,.;:]{1,12}的长`),
    supported: /测|量|长度|示数|读数|读出|练习/,
    second: {
      label: "测量对象", desc: "换一个物体再量一次", options: ["橡皮的长度", "短铅笔的长度"],
      of: source => /铅笔/.test(source) ? 2 : 1,
      phrase: choice => `被测物体是${OBJECTS[choice - 1].name}`
    },
    doing: "放好刻度尺，读出它的长度。",
    symbol: "长度", units: { cm: 1, mm: 0.1 },
    puzzle(number, choice) {
      const random = Reading.series(`rulerReading-${choice}`, number);
      let mm = Reading.between(random, OBJECTS[choice - 1].from, OBJECTS[choice - 1].to);
      if (mm % 10 === 0) mm += 1;
      return { choice, mm, truth: mm / 10, start: [-9, -7, -6, -4, 5, 7][Reading.between(random, 0, 5)] };
    },
    initial: question => ({ straight: false, shift: question.start, view: "" }),
    act(s, action, value) {
      if (s.solved) return;
      if (action === "straight") { s.straight = true; s.note = { tone: "good", text: "刻度尺有刻度的一边紧靠物体，并和被测的边平行。" }; }
      if (action === "shift") { s.shift = value; s.note = null; }
      if (action === "view") {
        s.view = value;
        s.note = value === "front" ? { tone: "good", text: "视线正对刻度线。" } : { tone: "bad", text: "斜着看，看到的刻度会偏到一边。视线要正对刻度线。" };
      }
      s.feedback = null;
    },
    // 没对准零刻度线也能量，但要减去起点；零刻度线在物体外面右侧时量不出来
    ready: s => s.straight && s.view === "front" && s.shift <= 0,
    mistake(s, { mm, truth }, read) {
      const near = (a, b) => Math.abs(a - b) < 1e-6;
      if (s.shift < 0 && near(read * 10, mm - s.shift)) return "你填的是物体右端对着的刻度。左端没有对准零刻度线：把零刻度线移过去对准，或者减去左端对着的刻度。";
      return Reading.tickMistake(read, { truth, major: Math.floor(mm / 10), minor: mm % 10, per: 10, division: 0.1 })
        || "和物体右端对着的刻度不符。先看左端有没有对准零刻度线，再看右端过了几厘米、又过了几小格。";
    },
    describe: (s, { mm, truth }) => ({
      value: `${truth} cm`,
      solution: s.shift === 0
        ? `左端对准零刻度线，右端过了 ${Math.floor(mm / 10)}cm 又 ${mm % 10} 小格，每小格 1mm，长度为 ${truth}cm。`
        : `左端对着 ${n2(-s.shift / 10)}cm，右端对着 ${n2((mm - s.shift) / 10)}cm，两个刻度相减，长度为 ${truth}cm。`,
      facts: [["分度值", "1 mm"], ["起点刻度", `${n2(-s.shift / 10)} cm`]],
      detail: s.shift === 0 ? `${Math.floor(mm / 10)} cm + ${mm % 10} × 1 mm = ${truth} cm` : `${n2((mm - s.shift) / 10)} cm − ${n2(-s.shift / 10)} cm = ${truth} cm`
    }),
    stage(s, { choice, mm }) {
      const end = LEFT + mm * MM;
      const style = `transform: translate(${n2(LEFT + s.shift * MM)}px, ${s.straight ? EDGE + 1 : EDGE + 16}px) rotate(${s.straight ? 0 : 5}deg)`;
      const eye = { left: end - 74, front: end, right: end + 60 }[s.view];
      const sight = eye === undefined ? "" : `<path class="rl-sight" d="M${n2(eye)} 34L${n2(end)} ${EDGE}"/><g transform="translate(${n2(eye)} 22)"><path class="rl-eye" d="M-20 0Q0 -17 20 0Q0 17 -20 0Z"/><circle class="rl-pupil" r="6"/></g>`;
      return `<svg class="rl-meter" viewBox="0 0 560 380" role="img" aria-label="${OBJECTS[choice - 1].name}和刻度尺，刻度尺 1 厘米分成 10 小格。长度需要自己读">
          <g id="rl-ruler-view">${part("object", objectShape(choice, mm * MM), "g")}
          ${part("ruler", rulerShape, "g", `class="rl-slide-group rl-drag" data-reading-drag="shift" data-drag-step="${MM}" data-live-style style="${style}"`)}</g>
          ${part("sight", sight, "g")}
          ${part("lens", s.straight ? `<text class="rl-caption" x="16" y="286">右端</text><text class="rl-caption" x="16" y="310">放大</text><svg x="76" y="212" width="408" height="162" viewBox="${n2(end - 78)} ${EDGE - 8} 156 61.94"><rect class="rl-lens-back" x="${n2(end - 90)}" y="100" width="180" height="100"/><use href="#rl-ruler-view"/></svg><rect class="rl-lens-frame" x="76" y="212" width="408" height="162" rx="12"/>` : "", "g")}
        </svg>`;
    },
    panel: s => `${part("place", `<h4>1. 放刻度尺</h4><div class="rl-actions">${button("straight", s.straight ? "已放正，紧靠物体" : "把刻度尺放正，紧靠物体", { primary: !s.straight, disabled: s.straight })}</div>${slider("shift", "左右移动", { min: -12, max: 12, value: s.shift, disabled: s.solved })}<p class="rl-help">也可以直接拖动图中的刻度尺，让零刻度线对准物体左端。</p>`)}
        ${part("view", `<h4>2. 选观察方向</h4><div class="rl-choices rl-wrap" role="group" aria-label="观察方向">${VIEWS.map(([value, text]) => Reading.ui.choice("view", value, text, s.view === value, s.solved)).join("")}</div>`)}`,
    readStep: 3,
    intro: "先放好刻度尺，再正对刻度线读出长度。",
    how: "长度 = 右端刻度 − 左端刻度", howDetail: "左端对准零刻度线时，右端的刻度就是长度",
    teach: "刻度尺的放法", after: "", hint: "提示：1cm 分成 10 小格，每小格是 1mm，也就是 0.1cm。",
    copy: model => ({
      steps: [
        ["认清刻度尺", "看零刻度线在哪里、分度值是多少", "使用任何测量工具，都要先了解测量范围和分度值。"],
        ["放正刻度尺", "有刻度的一边紧靠被测物体，和被测的边平行", "零刻度线对准物体的一端。"],
        ["读出刻度", model.formulaDetail, "视线要正对刻度线。"],
        ["记录结果", model.s.solved ? model.conclusion : "写上数值和单位", "没有单位的记录是没有意义的。"]
      ],
      mentor: "零刻度线没有对准物体一端，还能量出<strong>长度</strong>吗？",
      hint: "小提示：看物体<strong>两端</strong>各对着哪个刻度。",
      challenge: "试试看：故意让左端对着 <strong>1cm</strong>，再量一次。"
    })
  };

  /* ================= 秒表 ================= */
  const FACE = { x: 206, y: 214 };
  const onFace = (turn, radius, center = FACE) => ({ x: n2(center.x + radius * Math.sin(turn * 2 * Math.PI)), y: n2(center.y - radius * Math.cos(turn * 2 * Math.PI)) });
  const SMALL = { x: 206, y: 138 };
  const watchFace = (() => {
    const ticks = range(0, 299).map(index => {
      const a = onFace(index / 300, 190), b = onFace(index / 300, index % 10 === 0 ? 174 : index % 5 === 0 ? 179 : 183);
      return `<path class="${index % 10 === 0 ? "rl-watch-major" : "rl-watch-minor"}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`;
    }).join("");
    const seconds = range(1, 30).map(value => { const a = onFace(value / 30, 160), b = onFace(value / 30, 139); return `<text class="rl-watch-outer" x="${a.x}" y="${n2(a.y + 6)}" text-anchor="middle">${value}</text><text class="rl-watch-inner" x="${b.x}" y="${n2(b.y + 5)}" text-anchor="middle">${value + 30}</text>`; }).join("");
    const small = range(0, 29).map(index => { const a = onFace(index / 30, 46, SMALL), b = onFace(index / 30, index % 2 === 0 ? 38 : 42, SMALL); return `<path class="rl-watch-minor" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`; }).join("");
    const minutes = range(1, 15).map(value => { const a = onFace(value / 15, 30, SMALL); return `<text class="rl-watch-minute" x="${a.x}" y="${n2(a.y + 3.5)}" text-anchor="middle">${value}</text>`; }).join("");
    return `<rect class="rl-watch-key" x="190" y="0" width="32" height="18" rx="5"/><circle class="rl-case" cx="${FACE.x}" cy="${FACE.y}" r="203"/><circle class="rl-face" cx="${FACE.x}" cy="${FACE.y}" r="194"/>${ticks}${seconds}<circle class="rl-watch-small" cx="${SMALL.x}" cy="${SMALL.y}" r="48"/>${small}${minutes}`;
  })();
  const clock = () => globalThis.performance?.now?.() ?? Date.now();
  const tenths = seconds => Math.floor(seconds * 10 + 1e-6) / 10; // 机械秒表的指针 0.1s 跳一下
  const secondsOf = s => s.running ? tenths((clock() - s.startedAt) / 1000) : s.elapsed;
  const hand = (turn) => `transform: rotate(${n2(turn * 360)}deg)`;
  const handStyles = seconds => ({ second: hand(seconds / 30), minute: hand(seconds / 900) });
  const LIMIT = 15 * 60 - 0.1;

  const watch = {
    id: "stopwatchReading", name: "秒表", menuTitle: "用秒表测量时间", menuMeta: "读两圈刻度 · 测自己的脉搏", title: "用秒表测量时间", block: "力学",
    textbook: [{ ...BOOK, pages: [15] }],
    keywords: /秒表|停表/,
    require: [/秒表|停表/, /测|练习|读数|读出|使用/],
    forbid: new RegExp(`${CONCEPT}|速度|平均|小车|路程|刻度尺|熔化|沸腾|温度|百米|跑|单摆|周期|反应|(?:测|量)(?!.{0,8}(?:脉搏|心跳)|.{0,2}时间)[^，。；：,.;:]{1,14}的时间|\\d+\\s*(?:s|min|秒|分)`),
    supported: /测|时间|示数|读数|读出|练习/,
    second: {
      label: "练习内容", desc: "先练读表，再自己按表测量", options: ["读出秒表的示数", "测自己脉搏跳 10 次的时间"],
      of: source => /脉搏|心跳/.test(source) ? 2 : 1,
      phrase: choice => choice === 2 ? "自己按秒表，测脉搏跳动 10 次所用的时间" : "指针已经不动"
    },
    doing: "读出秒表的示数。",
    footnote: choice => choice === 2 ? "示数是你自己测出的时间" : undefined,
    symbol: "t", units: { min: 60, s: 1 }, compound: true,
    puzzle(number, choice) {
      if (choice === 2) return { choice, truth: null };
      const random = Reading.series("stopwatchReading", number);
      const minute = Reading.between(random, 1, 12);
      let tenth = Reading.between(random, 21, 579);
      if (tenth % 10 === 0) tenth += 3;
      if (Math.abs(tenth - 300) < 15) tenth += 40; // 小圈指针不停在半分钟刻度附近
      return { choice, truth: Number((minute * 60 + tenth / 10).toFixed(1)) };
    },
    initial: question => question.choice === 2 ? { running: false, elapsed: 0, startedAt: 0, big: "", small: "" } : { running: false, elapsed: question.truth, startedAt: 0, big: "", small: "" },
    act(s, action, value) {
      if (s.solved) return;
      if (action === "big" || action === "small") {
        s[action] = value;
        const right = action === "big" ? "30" : "0.5";
        s.note = value === right
          ? { tone: "good", text: action === "big" ? "大圈转一圈是 30s，每小格 0.1s。" : "小圈每小格 0.5min，正好是大圈转一圈的时间。" }
          : { tone: "bad", text: action === "big" ? "看大圈最外面的数字：转满一圈是多少秒？" : "看小圈：相邻两个数字相差 1min，中间还有一条短刻度线。" };
        s.feedback = null;
        return;
      }
      const at = typeof value === "number" ? value : clock();
      if (action === "start" && !s.running && s.elapsed === 0) { s.running = true; s.startedAt = at; s.feedback = null; s.note = { text: "正在计时。数自己的脉搏，数到第 10 次就停。" }; return { animate: true }; }
      if (action === "stop" && s.running) {
        s.running = false;
        s.elapsed = Math.min(LIMIT, Math.max(0.1, tenths((at - s.startedAt) / 1000)));
        s.note = s.elapsed < 3 ? { tone: "bad", text: "时间太短，不像是 10 次脉搏。按“复位”再测一次。" } : { tone: "good", text: "表停了。先看小圈，再看大圈，读出时间。" };
      }
      if (action === "reset" && !s.running) { s.elapsed = 0; s.feedback = null; s.note = { text: "指针回到零。" }; }
    },
    frame: s => { const now = secondsOf(s); return s.running && now < LIMIT ? handStyles(now) : null; },
    leave(s) { if (s.running) { s.running = false; s.elapsed = 0; s.note = null; } },
    truth: s => s.elapsed,
    ready: s => !s.running && s.elapsed >= 3 && s.big === "30" && s.small === "0.5",
    mistake(s, question, read) {
      const truth = s.elapsed;
      const gap = Math.abs(read - truth);
      const near = (a, b) => Math.abs(a - b) < 1e-6;
      if (near(gap, 30)) return "大圈外圈数字是 0～30，内圈是 31～60。看小圈指针有没有走过半分钟的短刻度，决定读外圈还是内圈。";
      if (near(gap % 60, 0) || near(gap % 60, 60)) return "秒读对了，分钟不对。看小圈指针走过了几分钟。";
      if (near(gap, 0.1)) return "只差一个小格。看放大图，从左边最近的长刻度起重新数。";
      if (gap < 1) return "整秒读对了，零点几秒不对。大圈每小格是 0.1s。";
      return "和指针的位置对不上。先看小圈走过几分钟、过没过半分钟，再看大圈的秒数。";
    },
    describe(s, question) {
      const minute = Math.floor(s.elapsed / 60 + 1e-9), second = Number((s.elapsed - minute * 60).toFixed(1));
      const value = minute ? `${minute} min ${second} s` : `${second} s`;
      const late = second > 30;
      return {
        value,
        solution: `小圈指针${minute ? `走过 ${minute}min，` : "还没到 1min，"}${late ? "已经过了半分钟，大圈读内圈数字" : "没过半分钟，大圈读外圈数字"}：${second}s。${minute ? `示数为 ${value.replace(/ (?=min|s)/g, "")}，合 ${s.elapsed}s。` : ""}${question.choice === 2 ? `平均每次脉搏约 ${n2(s.elapsed / 10)}s。` : ""}`,
        facts: [["大圈一圈", "30 s"], ["分度值", "0.1 s"]],
        detail: `${minute} min + ${second} s = ${s.elapsed} s`
      };
    },
    stage(s) {
      const now = secondsOf(s), styles = handStyles(now);
      const tip = onFace(now / 30, 168), near = onFace(now / 900, 26, SMALL);
      const face = `<g id="rl-watch-view">${watchFace}
          ${part("minute", `<path class="rl-watch-hand" d="M${SMALL.x} ${SMALL.y + 8}V${SMALL.y - 38}"/>`, "g", `class="rl-hand" data-live-style style="transform-origin: ${SMALL.x}px ${SMALL.y}px; ${styles.minute}"`)}<circle class="rl-hub" cx="${SMALL.x}" cy="${SMALL.y}" r="4"/>
          ${part("second", `<path class="rl-watch-hand" d="M${FACE.x} ${FACE.y + 30}V${FACE.y - 186}"/>`, "g", `class="rl-hand" data-live-style style="${styles.second}"`)}<circle class="rl-hub" cx="${FACE.x}" cy="${FACE.y}" r="8"/></g>`;
      const lens = (y, size, center) => `<svg x="420" y="${y}" width="136" height="170" viewBox="${n2(center.x - size / 2)} ${n2(center.y - size * 0.625)} ${size} ${size * 1.25}"><rect class="rl-lens-back" x="0" y="0" width="560" height="430"/><use href="#rl-watch-view"/></svg><rect class="rl-lens-frame" x="420" y="${y}" width="136" height="170" rx="12"/>`;
      return `<svg class="rl-meter" viewBox="0 0 560 424" role="img" aria-label="机械秒表：大圈外圈 0 到 30 秒、内圈 31 到 60 秒，小圈 0 到 15 分。示数需要自己读">
          ${face}
          ${part("lens", s.running ? "" : `<text class="rl-caption" x="488" y="24" text-anchor="middle">小圈放大</text><text class="rl-caption" x="488" y="240" text-anchor="middle">大圈放大</text>${lens(34, 76, near)}${lens(250, 52, tip)}`, "g")}
        </svg>`;
    },
    panel(s, question) {
      const know = part("know", `<h4>${question.choice === 2 ? 2 : 1}. 认清表盘</h4>${row("big", "大圈一圈", [["30", "30s"], ["60", "60s"]], s.big, s.solved)}${row("small", "小圈一格", [["0.5", "0.5min"], ["1", "1min"]], s.small, s.solved)}`);
      if (question.choice !== 2) return know;
      return `${part("run", `<h4>1. 测量</h4><p class="rl-help">一只手按住手腕找到脉搏，按“开始”后数 10 次再按“停止”。</p><div class="rl-actions">${button("start", "开始", { primary: !s.running && s.elapsed === 0, disabled: s.solved || s.running || s.elapsed > 0 })}${button("stop", "停止", { primary: s.running, disabled: !s.running })}${button("reset", "复位", { disabled: s.solved || s.running || s.elapsed === 0 })}</div>`)}${know}`;
    },
    readStep: choice => choice === 2 ? 3 : 2, // 自己测时间多一步
    intro: "先认清大圈和小圈，再读出秒表的示数。",
    how: "示数 = 小圈的分 + 大圈的秒", howDetail: "小圈指针过了半分钟，大圈就读 31～60 的数字",
    teach: "秒表的用法", after: "", hint: "提示：大圈转两圈才是 1min，小圈指针会告诉你是第几圈。",
    copy: model => ({
      steps: [
        ["认清表盘", "大圈一圈 30s，小圈一圈 15min", "先看清每一圈的测量范围和分度值。"],
        ["会按按钮", "按动按钮，看指针开始、停下和回零", "每次测量前指针都要回到零。"],
        ["读出时间", model.formulaDetail, "先读小圈的分，再读大圈的秒。"],
        ["记录结果", model.s.solved ? model.conclusion : "写上数值和单位", "多次测量求平均值可以减小误差。"]
      ],
      mentor: "大圈同一个位置有两个数字，该读<strong>哪一个</strong>？",
      hint: "小提示：看<strong>小圈指针</strong>有没有走过半分钟。",
      challenge: "试试看：换成<strong>测自己脉搏跳 10 次</strong>，再算每次多少秒。"
    })
  };

  kit.register({ [ruler.id]: Reading.define(ruler), [watch.id]: Reading.define(watch) });
  window.MasterLabLengthTime = Object.freeze({ ruler, watch });
})();
