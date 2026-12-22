/* 用温度计测量水的温度（2026-12-22，仪器读数练习）。
   教材依据：人教版八年级上册第三章第1节，60、61 页：先看清测量范围和分度值；玻璃泡全部浸入液体、不碰容器底和壁；
   等示数稳定后再读；读数时玻璃泡留在液体中，视线与液面相平。冷冻室取自 61 页“想想做做”。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { n2 } = kit.helpers;
  const { part, row, choice } = Reading.ui;
  const ROOM = 20;
  const SPAN = 30;             // 放大图显示的度数
  const TOP = 22, UNIT = 11.4; // 放大图里每 1℃ 的高度
  const PLACES = [
    { name: "冷水", from: 6, to: 18 },
    { name: "温水", from: 32, to: 48 },
    { name: "热水", from: 63, to: 88 },
    { name: "冰箱冷冻室", from: -24, to: -7, cold: true }
  ];
  // 四种放法，字母由题号打乱；x、y 是玻璃泡的位置，tilt 是倾斜角度
  const PUTS = {
    good: { x: 150, y: 296, tilt: 0 },
    bottom: { x: 150, y: 349, tilt: 0, text: "玻璃泡碰到了容器底，测的不是水的温度。" },
    wall: { x: 224, y: 300, tilt: 12, text: "玻璃泡碰到了容器壁，测的不是水的温度。" },
    shallow: { x: 150, y: 186, tilt: 0, text: "玻璃泡没有全部浸入水中。" }
  };
  const LETTERS = ["甲", "乙", "丙", "丁"];
  const VIEWS = [["out", "取出来看"], ["above", "从上往下看"], ["level", "与液面相平"], ["below", "从下往上看"]];
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  const lab = {
    id: "thermometerReading", name: "温度计", menuTitle: "用温度计测量温度", menuMeta: "放温度计 · 等稳定 · 自己读示数", title: "用温度计测量温度", block: "热学",
    textbook: [{ book: "人教版 物理 八年级上册", chapter: "第三章 物态变化", section: "第1节 温度", pages: [60, 61] }],
    keywords: /温度计/,
    require: [/温度计/, /测|练习|读数|读出|使用/],
    forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|规则|区别|不同|能否|是否|错误|原因|原理|体温|气温|自制|熔化|凝固|沸腾|沸点|熔点|比热|热量|吸收|放出|加热|混合|热平衡|规律|关系|图像|测(?!.{0,8}(?:水|冰箱|冷冻)|.{0,2}温度)[^，。；：,.;:]{1,12}的温度|\d+\s*(?:℃|°C|度)/,
    supported: /测|温度|示数|读数|读出|练习/,
    second: {
      label: "测量对象", desc: "冷冻室的示数在零下", options: PLACES.map(item => item.name),
      of: source => /冷冻|零下|冰箱/.test(source) ? 4 : /热水/.test(source) ? 3 : /温水/.test(source) ? 2 : 1,
      phrase: index => `测${PLACES[index - 1].name}的温度`
    },
    doing: "放好温度计，读出示数。",
    symbol: "t", units: { "℃": 1 }, signed: index => index === 4,
    puzzle(number, index) {
      const random = Reading.series(`thermometerReading-${index}`, number);
      const place = PLACES[index - 1];
      let truth = Reading.between(random, place.from, place.to);
      if (truth % 10 === 0) truth += truth < 0 ? 2 : 3;
      const kinds = Object.keys(PUTS);
      for (let i = kinds.length - 1; i > 0; i--) { const j = Reading.between(random, 0, i); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
      return { index, place, truth, kinds, low: Math.floor(truth / 10) * 10 - 10 };
    },
    initial: question => ({ known: "", put: question.place.cold ? "cold" : "", steady: false, view: "" }),
    act(s, action, value, question) {
      if (s.solved) return;
      if (action === "known") {
        s.known = value;
        s.note = value === "1" ? { tone: "good", text: "这支温度计能测 －30℃～110℃，每小格 1℃。" } : { tone: "bad", text: "看放大图：相邻两个数字相差 10℃，中间分成 10 小格，每小格是多少？" };
      }
      if (action === "put") {
        s.put = value; s.steady = false; s.view = ""; s.feedback = null;
        const kind = question.place.cold ? "good" : question.kinds[Number(value)];
        if (kind !== "good") { s.note = { tone: "bad", text: PUTS[kind].text }; return; }
        s.note = { text: "示数还在变化，等它稳定。" };
        return { later: "steady", delay: 2700 };
      }
      if (action === "steady") {
        s.steady = true;
        s.note = { tone: "good", text: "示数稳定了，可以读数。" };
      }
      if (action === "view") {
        s.view = value; s.feedback = null;
        s.note = {
          out: { tone: "bad", text: `温度计离开${question.place.cold ? "冷冻室" : "水"}，示数会变。读数时玻璃泡要留在${question.place.cold ? "里面" : "水中"}。` },
          above: { tone: "bad", text: "从上往下看，读出的示数会偏大。视线要与温度计中的液面相平。" },
          below: { tone: "bad", text: "从下往上看，读出的示数会偏小。视线要与温度计中的液面相平。" },
          level: { tone: "good", text: "视线与液面相平。" }
        }[value];
      }
    },
    ready: s => s.known === "1" && s.steady && s.view === "level",
    mistake(s, { truth }, read) {
      const near = (a, b) => Math.abs(a - b) < 1e-6;
      if (truth < 0 && near(read, -truth)) return "液面在 0℃ 以下，示数前面要写负号。";
      const major = Math.floor(truth / 10) * 10, minor = truth - major;
      if (truth < 0 && near(read, major - minor)) return "数小格的方向反了。零下的温度，越往下越低：从上面的数字往下数。";
      return Reading.tickMistake(read, { truth, major, minor, per: 10, division: 1, order: "从液面下方的数字往上数" })
        || "和液面的位置对不上。先看液面在哪两个数字之间，再数小格。";
    },
    describe(s, { truth, place }) {
      const major = Math.floor(truth / 10) * 10;
      return {
        value: `${truth} ℃`,
        solution: truth < 0
          ? `液面在 ${major}℃ 和 ${major + 10}℃ 之间，从 ${major + 10}℃ 往下数 ${major + 10 - truth} 小格，${place.name}的温度为 ${truth}℃，读作零下 ${-truth} 摄氏度。`
          : `液面在 ${major}℃ 和 ${major + 10}℃ 之间，从 ${major}℃ 往上数 ${truth - major} 小格，${place.name}的温度为 ${truth}℃。`,
        facts: [["测量范围", "－30～110 ℃"], ["分度值", "1 ℃"]],
        detail: truth < 0 ? `${major + 10} ℃ − ${major + 10 - truth} × 1 ℃ = ${truth} ℃` : `${major} ℃ + ${truth - major} × 1 ℃ = ${truth} ℃`
      };
    },
    stage(s, question) {
      const { place, kinds, low, truth } = question;
      const kind = place.cold ? "good" : s.put === "" ? "" : kinds[Number(s.put)];
      const placed = kind === "good" && (!place.cold || s.put !== "cold");
      const now = placed || s.steady ? truth : ROOM;
      const bottom = TOP + SPAN * UNIT;
      const share = clamp((now - low) / SPAN, 0, 1);
      const level = bottom - (truth - low) * UNIT;
      const scale = Array.from({ length: SPAN + 1 }, (_, index) => {
        const y = n2(bottom - index * UNIT);
        const main = index % 10 === 0;
        return `<path class="${main ? "rl-major" : "rl-minor"}" d="M446 ${y}H${main ? 478 : index % 5 === 0 ? 470 : 463}"/>${main ? `<text class="rl-scale-text" x="486" y="${n2(y + 7)}">${low + index}</text>` : ""}`;
      }).join("");
      const eye = { above: level - 62, level, below: level + 62 }[s.view];
      const eyeY = eye === undefined ? 0 : clamp(eye, 14, 392);
      const put = PUTS[kind] || { x: 290, y: 262, tilt: 0 };
      const small = `<g transform="translate(${put.x} ${put.y}) rotate(${put.tilt})"><rect class="rl-tube" x="-7" y="-182" width="14" height="182" rx="7"/><path class="rl-column" d="M0 0V${n2(-24 - clamp(now + 30, 0, 140) * 1.05)}"/><circle class="rl-bulb" r="10"/></g>`;
      const box = place.cold
        ? `<rect class="rl-freezer" x="46" y="92" width="224" height="272" rx="14"/><path class="rl-freezer-shelf" d="M58 322H258"/><text class="rl-caption" x="158" y="350" text-anchor="middle">冷冻室</text>`
        : `<path class="rl-water" d="M64 186H238V352a8 8 0 0 1-8 8H72a8 8 0 0 1-8-8Z"/><path class="rl-beaker" d="M54 128H64V352a10 10 0 0 0 10 10H228a10 10 0 0 0 10-10V128H248"/><path class="rl-water-line" d="M64 186H238"/>${place.name === "冷水" ? "" : `<path class="rl-steam" d="M110 112q-8-12 0-24t0-24M150 112q-8-12 0-24t0-24M190 112q-8-12 0-24t0-24"/>`}<text class="rl-caption" x="151" y="392" text-anchor="middle">${place.name}</text>`;
      return `<svg class="rl-meter" viewBox="0 0 560 404" role="img" aria-label="${place.name}和温度计，右边是液面附近的放大图，每 10 摄氏度分成 10 小格。示数需要自己读">
          ${part("scene", `${box}${place.cold ? `<g transform="translate(-4 14)">${`<g transform="translate(150 296)"><rect class="rl-tube" x="-7" y="-166" width="14" height="166" rx="7"/><path class="rl-column" d="M0 0V${n2(-24 - clamp(now + 30, 0, 140) * 0.9)}"/><circle class="rl-bulb" r="10"/></g>`}</g>` : small}`, "g")}
          <text class="rl-caption" x="336" y="24" text-anchor="middle">液面附近放大</text>
          <rect class="rl-tube" x="398" y="6" width="50" height="392" rx="16"/>
          <rect class="rl-bore" x="413" y="${TOP}" width="20" height="${n2(SPAN * UNIT)}"/>
          ${part("column", `<rect class="rl-red" x="413" y="${TOP}" width="20" height="${n2(SPAN * UNIT)}"/>`, "g", `class="rl-rise" data-live-style style="transform-origin: 423px ${n2(bottom)}px; transform: scaleY(${n2(share * 1000) / 1000}); transition-duration: ${placed ? "2.4s" : "0s"}"`)}
          ${part("scale", `${scale}<text class="rl-scale-text" x="530" y="22">℃</text>`, "g")}
          ${part("eye", eye === undefined ? "" : `<path class="rl-sight" d="M348 ${n2(eyeY)}L414 ${n2(level)}"/><g transform="translate(326 ${n2(eyeY)})"><path class="rl-eye" d="M-20 0Q0 -17 20 0Q0 17 -20 0Z"/><circle class="rl-pupil" cx="6" r="6"/></g>`, "g")}
        </svg>`;
    },
    panel(s, question) {
      const { place } = question;
      const know = part("know", `<h4>1. 认清温度计</h4>${row("known", "一小格", [["0.1", "0.1℃"], ["1", "1℃"], ["10", "10℃"]], s.known, s.solved)}`);
      const put = place.cold
        ? `<div class="rl-actions">${choice("put", "0", s.put === "cold" ? "放进冷冻室" : "已放进冷冻室", s.put === "0", s.put === "0")}</div>`
        : `<div class="rl-choices" role="group" aria-label="温度计的放法">${LETTERS.map((letter, index) => choice("put", String(index), letter, s.put === String(index), s.solved)).join("")}</div><p class="rl-help">逐个点开看图，选出放法正确的一个。</p>`;
      const view = `<h4>3. 选读数方法</h4><div class="rl-choices rl-wrap" role="group" aria-label="读数方法">${VIEWS.map(([value, text]) => choice("view", value, text, s.view === value, s.solved || !s.steady)).join("")}</div>`;
      return `${know}${part("put", `<h4>2. 放温度计</h4>${put}`)}${part("view", view)}`;
    },
    readStep: 4,
    intro: "先放好温度计，等示数稳定，再读出温度。",
    how: "示数 = 大刻度 + 小格数 × 分度值", howDetail: "先看液面在哪两个数字之间，再数小格",
    teach: "温度计的用法", after: "", hint: "提示：相邻两个数字相差 10℃，中间有 10 小格。",
    copy: model => ({
      steps: [
        ["认清温度计", "看清测量范围和分度值", "温度过高或过低，要换一支范围合适的温度计。"],
        ["放好温度计", "玻璃泡全部浸入被测的液体，不碰容器底和容器壁", "浸入后稍微等一会儿，待示数稳定。"],
        ["读出示数", model.formulaDetail, "玻璃泡继续留在液体中，视线与温度计中的液面相平。"],
        ["记录结果", model.s.solved ? model.conclusion : "写上数值和单位", "零下的温度要写负号。"]
      ],
      mentor: "温度计刚放进水里就读数，结果会<strong>偏大还是偏小</strong>？",
      hint: "小提示：想一想放进去之前温度计的<strong>示数</strong>是多少。",
      challenge: "试试看：换成<strong>冰箱冷冻室</strong>，读一个零下的温度。"
    })
  };

  kit.register({ [lab.id]: Reading.define(lab) });
  window.MasterLabThermometer = Object.freeze({ lab, PUTS, PLACES });
})();
