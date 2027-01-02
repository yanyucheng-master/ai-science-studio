/* 练习使用多用电表（2027-01-01，高中仪器读数练习）。
   教材依据：人教版必修第三册第十一章第5节 72、73 页：使用前调整指针定位螺丝；测电压时并联，红表笔接触点的电势比黑表笔高；
   测电流时断开开关、卸开导线，把表串联进电路，电流从红表笔流入；测电阻前两支表笔直接接触，调欧姆调零旋钮，换倍率后要重新调零，
   指针应落在刻度盘的中间区域，电阻值为读数乘倍率；不用时选择开关旋到 OFF。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { n2 } = kit.helpers;
  const { part, button, row } = Reading.ui;
  const range = count => Array.from({ length: count }, (_, index) => index);
  const MIDDLE = 15;  // ×1 挡的中值电阻
  const SWEEP = 48;   // 指针从 -48° 转到 +48°
  const PIVOT = 286;  // 指针转轴的纵坐标
  const CELLS = 50;   // 电压、电流刻度共 50 小格
  // 选择开关的位置。type：v 直流电压（V）、i 直流电流（mA）、r 电阻倍率；scale：看哪一组数字
  const DIAL = [
    { id: "off", text: "OFF" },
    { id: "v2.5", type: "v", max: 2.5, scale: 250, text: "2.5 V" }, { id: "v10", type: "v", max: 10, scale: 10, text: "10 V" }, { id: "v50", type: "v", max: 50, scale: 50, text: "50 V" }, { id: "v250", type: "v", max: 250, scale: 250, text: "250 V" },
    { id: "i5", type: "i", max: 5, scale: 50, text: "5 mA" }, { id: "i50", type: "i", max: 50, scale: 50, text: "50 mA" }, { id: "i500", type: "i", max: 500, scale: 50, text: "500 mA" },
    { id: "r1", type: "r", times: 1, text: "×1" }, { id: "r10", type: "r", times: 10, text: "×10" }, { id: "r100", type: "r", times: 100, text: "×100" }, { id: "r1000", type: "r", times: 1000, text: "×1k" }
  ];
  const positionOf = id => DIAL.find(item => item.id === id);
  const TYPES = { v: "直流电压挡", i: "直流电流挡", r: "欧姆挡" };
  const TASKS = [
    { type: "v", name: "小灯泡两端的电压", symbol: "U", units: { V: 1, mV: 0.001 } },
    { type: "i", name: "通过小灯泡的电流", symbol: "I", units: { mA: 1, A: 1000 } },
    { type: "r", name: "定值电阻的阻值", symbol: "R", units: { "Ω": 1, "kΩ": 1000 } }
  ];
  const ohmShare = (ohm, times) => MIDDLE / (MIDDLE + ohm / times); // 指针偏转占满刻度的比例

  // 现在这样接，指针停在哪里：{ code, share, text }。code 为 ok 才能读数
  function state(s, { choice, truth, fits }) {
    const task = TASKS[choice - 1], position = positionOf(s.dial);
    if (s.probes !== "on") return { code: "idle", share: 0 };
    if (position.type !== task.type) return { code: "type", share: 0, text: position.id === "off" ? "选择开关还在 OFF，表没有接通。" : `要测的是${task.name}，选择开关要旋到${TYPES[task.type]}。` };
    if (choice === 3) {
      const share = ohmShare(truth, position.times), shift = s.ohmZero === s.dial ? 0 : 0.06;
      if (shift) return { code: "zero", share: Math.min(1.05, share + shift * share), text: "换了倍率，还没有重新欧姆调零，这样的读数不准。" };
      const scale = truth / position.times;
      if (position.id !== fits) return { code: "middle", share, text: scale > 50 ? "指针偏转太小，靠近左端，刻度很密，读不准。换用更大的倍率。" : "指针偏转太大，靠近右端，读不准。换用更小的倍率。" };
      return { code: "ok", share };
    }
    if (choice === 2 && s.link !== "series") return { code: "link", share: 1.06, text: "电流挡的内阻很小，并联在灯泡两端会使电流过大，可能烧坏多用电表。要断开电路，把它串联进去。" };
    if (choice === 1 && s.link !== "parallel") return { code: "link", share: 0.02, text: "电压挡的内阻很大，串联在电路中，灯泡几乎不亮，测的也不是灯泡两端的电压。要把表笔并联在灯泡两端。" };
    const share = truth / position.max;
    if (s.red !== "high") return { code: "reversed", share: -0.06, text: choice === 1 ? "指针反向偏转。红表笔要接触电势较高的一端。" : "指针反向偏转。电流要从红表笔流入多用电表。" };
    if (share > 1) return { code: "over", share: 1.06, text: "指针超过了最大刻度，量程选小了，容易损坏多用电表。换用大一些的量程。" };
    if (position.id !== fits) return { code: "coarse", share, text: "没有超过量程，但指针偏转太小，读不准。换用小一些、又大于估计值的量程。" };
    return { code: "ok", share };
  }

  const polar = (deg, radius) => ({ x: n2(280 + radius * Math.sin(deg * Math.PI / 180)), y: n2(PIVOT - radius * Math.cos(deg * Math.PI / 180)) });
  const angle = share => -SWEEP + 2 * SWEEP * share;
  const face = (() => {
    const arc = radius => { const a = polar(-SWEEP, radius), b = polar(SWEEP, radius); return `<path class="rl-arc" d="M${a.x} ${a.y}A${radius} ${radius} 0 0 1 ${b.x} ${b.y}"/>`; };
    const tick = (share, from, to, name) => { const a = polar(angle(share), from), b = polar(angle(share), to); return `<path class="${name}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`; };
    const word = (share, radius, text, name) => { const p = polar(angle(share), radius); return `<text class="${name}" x="${p.x}" y="${n2(p.y + 5)}" text-anchor="middle">${text}</text>`; };
    // 电阻刻度：越往左越密。每一段内的小格大小
    const bands = [[0, 10, 1], [10, 20, 1], [20, 30, 2], [30, 50, 5], [50, 100, 10], [100, 200, 50]];
    const marks = bands.flatMap(([from, to, step]) => range(Math.round((to - from) / step)).map(index => from + index * step)).concat([200, 500]);
    const named = [0, 5, 10, 15, 20, 30, 50, 100], long = [...named, 40, 200, 500];
    const ohms = marks.map(value => tick(ohmShare(value, 1), 228, long.includes(value) ? 242 : value % 5 === 0 ? 238 : 234, "rl-ohm-tick")).join("") + named.map(value => word(ohmShare(value, 1), 254, value, "rl-ohm-text")).join("") + word(0, 254, "∞", "rl-ohm-text");
    const even = range(CELLS + 1).map(index => tick(index / CELLS, 208, index % 10 === 0 ? 190 : index % 5 === 0 ? 195 : 199, index % 10 === 0 ? "rl-tick" : "rl-tick-fine")).join("");
    const rows = [[250, 177], [50, 159], [10, 141]].map(([max, radius]) => range(6).map(index => word(index / 5, radius, max / 5 * index, "rl-dial-text")).join("")).join("");
    return `<rect class="rl-case" x="24" y="2" width="512" height="306" rx="18"/><path class="rl-face" d="M42 300V28a14 14 0 0 1 14-14H504a14 14 0 0 1 14 14V300Z"/>${arc(228)}${arc(208)}${ohms}${even}${rows}
      <text class="rl-ohm-text" x="488" y="122">Ω</text><text class="rl-dial-text" x="466" y="166">V mA</text><text class="rl-letter" x="280" y="224" text-anchor="middle">A–V–Ω</text>`;
  })();

  const lab = {
    level: "senior", stageName: "高中必修3", edition: "2019 版", block: "电学",
    id: "multimeterReading", name: "多用电表", menuTitle: "练习使用多用电表", menuMeta: "选挡位 · 接表笔 · 欧姆调零 · 读数", title: "练习使用多用电表",
    textbook: [{ book: "人教版 物理 必修第三册", chapter: "第十一章 电路及其应用", section: "5 实验：练习使用多用电表", pages: [72, 73] }],
    keywords: /多用电表|万用表|多用表/,
    require: [/多用电表|万用表|多用表/, /练习|使用|测|读数|读出/],
    forbid: /如图|多少|指在|指着|[×xX*]\s*1|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|区别|能否|是否|错误|正确|误差|原因|原理|说法|下列|某|故障|检测|断路|短路|二极管|光敏|热敏|人体|数字式|内阻|改装|表头|满偏|黑箱|交流|交变|\d+(?:\.\d+)?\s*(?:Ω|欧|kΩ|V|伏|A|mA|安)/,
    supported: /测|使用|练习|示数|读数|读出|电压|电流|电阻|阻值/,
    second: {
      label: "测什么", desc: "三种测量，接法和挡位都不同", options: TASKS.map(task => task.name),
      of: source => /电阻|阻值|欧姆/.test(source) ? 3 : /电流/.test(source) ? 2 : 1,
      phrase: choice => `用多用电表测量${TASKS[choice - 1].name}`
    },
    doing: "选对挡位，接好表笔，读出示数。",
    variants: TASKS.map(({ symbol, units }) => ({ symbol, units })),
    puzzle(number, choice) {
      const random = Reading.series(`multimeterReading-${choice}`, number), cells = Reading.between(random, 17, 46);
      if (choice === 3) {
        const position = [positionOf("r1"), positionOf("r10"), positionOf("r100"), positionOf("r1000")][Reading.between(random, 0, 3)];
        // 读数落在刻度盘中间：6～30，正好在刻度线上
        let scale = Reading.between(random, 6, 30);
        if (scale > 20 && scale % 2) scale += 1;
        if (scale % 5 === 0) scale -= 1;
        if (scale > 20 && scale % 2) scale -= 1;
        return { choice, fits: position.id, scale, truth: scale * position.times };
      }
      const fits = choice === 1 ? (random() < 0.5 ? "v2.5" : "v10") : random() < 0.4 ? "i50" : "i500", odd = cells % 10 === 0 ? cells + 1 : cells, { max } = positionOf(fits);
      return { choice, fits, cells: odd, truth: Number((odd * max / CELLS).toFixed(3)), about: choice === 1 ? (fits === "v2.5" ? "不超过 2.5 V" : "不超过 9 V") : fits === "i50" ? "不超过 50 mA" : "不超过 0.5 A" };
    },
    initial: (question, number, choice) => ({ screw: false, dial: "off", link: choice === 3 ? "none" : "", red: choice === 3 ? "none" : "", probes: "off", ohmZero: "" }),
    slack: ({ choice, fits, scale }) => choice === 3 ? positionOf(fits).times * (scale > 20 ? 1 : 0.5) : positionOf(fits).max / CELLS * 0.5,
    act(s, action, value, question) {
      if (s.solved) return;
      const { choice } = question;
      const lift = () => { s.probes = "off"; };
      if (action === "screw") { s.screw = true; s.note = { tone: "good", text: "指针指到了左端的零刻度。" }; return; }
      if (action === "dial") {
        const moved = s.probes === "on";
        lift(); s.dial = value;
        s.note = moved ? { text: "换挡位前要先移开表笔，已经移开。" } : null;
        return;
      }
      if (action === "link" || action === "red") { lift(); s[action] = value; s.note = null; return; }
      if (action === "short") { // 两支表笔直接接触，欧姆调零
        if (positionOf(s.dial).type !== "r") { s.note = { tone: "bad", text: "先把选择开关旋到欧姆挡，选好倍率，再调零。" }; return; }
        lift(); s.ohmZero = s.dial;
        s.note = { tone: "good", text: `两支表笔直接接触，调节欧姆调零旋钮，指针指到了右端的“0”。现在是 ${positionOf(s.dial).text} 挡。` };
        return;
      }
      if (action === "probe") {
        if (s.probes === "on") { lift(); s.note = null; return; }
        if (!s.screw) { s.note = { tone: "bad", text: "使用前，先调整指针定位螺丝，使指针指到零刻度。" }; return; }
        if (!s.link || !s.red) { s.note = { tone: "bad", text: "先选好表笔接在哪里。" }; return; }
        s.probes = "on";
        const now = state(s, question);
        s.note = now.code === "ok" ? { tone: "good", text: choice === 3 ? "指针落在刻度盘的中间区域，可以读数。" : "指针偏转合适，可以读数。" } : { tone: "bad", text: now.text };
        if (["over", "link", "reversed"].includes(now.code)) return { later: "release", delay: 1300 };
      }
      if (action === "release") lift();
    },
    leave(s) { if (s.probes === "on" && !s.solved) s.probes = "off"; },
    ready: (s, question) => state(s, question).code === "ok",
    mistake(s, question, read) {
      const { choice, truth, scale, cells, fits } = question, near = (a, b) => Math.abs(a - b) <= Math.abs(b) * 0.02 + 1e-9, position = positionOf(fits);
      if (choice === 3) {
        if (position.times > 1 && near(read, scale)) return "这是指针指的数，还要乘以倍率。";
        if ([10, 100, 1000, 0.1, 0.01, 0.001].some(factor => near(read, truth * factor))) return `倍率乘错了，现在是 ${position.text} 挡。`;
        return "和指针的位置对不上。电阻看最上面的刻度，右端是 0，越往左越大，而且刻度不均匀。";
      }
      if (near(read, MIDDLE * (CELLS / cells - 1))) return "你读的是最上面的电阻刻度。测电压、电流要看下面均匀的刻度。";
      if ([250, 50, 10].some(max => max !== position.max && near(read, cells * max / CELLS))) return `数字看错了一组。现在的量程是 ${position.text}，满刻度就代表 ${position.text}。`;
      if ([10, 100, 1000, 0.1, 0.01, 0.001].some(factor => near(read, truth * factor))) return "数字对，小数点的位置或单位不对。";
      if (Math.abs(read - truth) <= position.max / CELLS * 1.01) return "只差一小格左右，正对表盘再数一遍小格。";
      return `和指针的位置对不上。满刻度代表 ${position.text}，共 50 小格，先算出每小格是多少。`;
    },
    describe(s, { choice, truth, fits, cells, scale }) {
      const position = positionOf(fits), task = TASKS[choice - 1];
      if (choice === 3) return {
        value: truth >= 1000 ? `${n2(truth / 1000)} kΩ` : `${truth} Ω`,
        solution: `指针在最上面的电阻刻度上指着 ${scale}，倍率是 ${position.text}，电阻值 = ${scale} × ${position.times} Ω = ${truth} Ω。测完把选择开关旋到 OFF。`,
        facts: [["倍率", position.text], ["指针读数", String(scale)]], detail: `${scale} × ${position.times} Ω = ${truth} Ω`
      };
      const unit = choice === 1 ? "V" : "mA";
      return {
        value: `${truth} ${unit}`,
        solution: `量程是 ${position.text}，共 50 小格，每小格 ${n2(position.max / CELLS * 100) / 100} ${unit}；指针过了 ${cells} 小格，${task.name}是 ${truth} ${unit}。测完把选择开关旋到 OFF。`,
        facts: [["量程", position.text], ["每小格", `${n2(position.max / CELLS * 100) / 100} ${unit}`]], detail: `${cells} × ${n2(position.max / CELLS * 100) / 100} ${unit} = ${truth} ${unit}`
      };
    },
    stage(s, question) {
      const now = state(s, question), { choice } = question, on = s.probes === "on", share = on ? now.share : s.screw ? 0 : 0.035;
      const lit = choice !== 3 && !(choice === 2 && s.link === "series" && !on) && !(on && now.code === "link");
      const red = s.red === "high";
      // 电源正极在左：电流从左往右通过灯泡，左端电势高
      const leads = choice === 3 ? `<path class="rl-strand ${on ? "" : "rl-strand-open"}" d="M214 386V${on ? 352 : 372}H236"/><path class="rl-strand ${on ? "" : "rl-strand-open"}" d="M346 386V${on ? 352 : 372}H324"/>`
        : !s.link || !s.red ? "" : s.link === "parallel" ? `<path class="rl-lead ${red ? "rl-lead-in" : "rl-lead-out"}" d="M206 386V${on ? 334 : 356}"/><path class="rl-lead ${red ? "rl-lead-out" : "rl-lead-in"}" d="M354 386V${on ? 334 : 356}"/>`
          : `<path class="rl-lead ${red ? "rl-lead-in" : "rl-lead-out"}" d="M390 386V${on ? 334 : 356}"/><path class="rl-lead ${red ? "rl-lead-out" : "rl-lead-in"}" d="M456 386V${on ? 334 : 356}"/>`;
      const circuit = choice === 3
        ? `<rect class="rl-alu" x="236" y="338" width="88" height="28" rx="8"/><text class="rl-unit-text" x="280" y="358" text-anchor="middle">R</text>`
        : `<path class="rl-wire" d="M60 388V330H${s.link === "series" ? "390M456 330H500" : "500"}V388"/><path class="rl-gap" d="M52 352H68V370H52Z"/><path class="rl-symbol-line" d="M44 354H76"/><path class="rl-battery" d="M52 368H68"/><text class="rl-symbol-text" x="30" y="352">＋</text>
          ${lit ? '<circle class="rl-glow" cx="280" cy="330" r="30"/>' : ""}<circle class="rl-symbol" cx="280" cy="330" r="17"/><path class="rl-symbol-line" d="M268 318L292 342M292 318L268 342"/><path class="rl-arrow" d="M120 318h34m-9 -6l9 6l-9 6"/>${s.link === "series" ? '<circle class="rl-node" cx="390" cy="330" r="4"/><circle class="rl-node" cx="456" cy="330" r="4"/>' : ""}`;
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="多用电表表盘：最上面是电阻刻度，右端为 0；下面是 50 小格的电压、电流刻度，数字有 0 到 250、0 到 50、0 到 10 三组。选择开关在 ${positionOf(s.dial).text}。示数需要自己读">
          ${face}${part("pointer", '<path class="rl-pointer" d="M280 286V54"/>', "g", `class="rl-pointer-group rl-pointer-multi" data-live-style style="transform: rotate(${n2(angle(share))}deg)"`)}<circle class="rl-hub" cx="280" cy="286" r="10"/>
          ${part("knob", `<text class="rl-unit-text" x="52" y="290">选择开关：${positionOf(s.dial).text}</text>`, "g")}
          <g transform="translate(0 14)">${part("circuit", circuit, "g")}${part("leads", leads, "g")}</g>
        </svg>`;
    },
    panel(s, question) {
      const { choice, about } = question, pick = (type, label) => row("dial", label, DIAL.filter(item => item.type === type).map(item => [item.id, item.text]), s.dial, s.solved).replace('class="rl-row"', 'class="rl-row rl-row-wrap"');
      const place = choice === 3 ? "" : `${row("link", "多用电表", [["parallel", "并联在灯泡两端"], ["series", "断开电路，串联"]], s.link, s.solved).replace('class="rl-row"', 'class="rl-row rl-row-wrap"')}${row("red", "红表笔接", choice === 1 ? [["high", "电势高的一端"], ["low", "电势低的一端"]] : [["high", "电流流入的一端"], ["low", "电流流出的一端"]], s.red, s.solved).replace('class="rl-row"', 'class="rl-row rl-row-wrap"')}`;
      return `${part("screw", `<h4>1. 使用前调零</h4><div class="rl-actions">${button("screw", s.screw ? "指针已指到零刻度" : "调整指针定位螺丝", { primary: !s.screw, disabled: s.screw })}</div>`)}
        ${part("dial", `<h4>2. 选挡位</h4><p class="rl-help">要测的是${TASKS[choice - 1].name}，${choice === 3 ? "不知道大约多大，可以先用中等倍率试测。" : `估计${about}。`}</p>${pick("v", "直流电压")}${pick("i", "直流电流")}${pick("r", "欧姆挡倍率")}`)}
        ${part("touch", choice === 3 ? `<h4>3. 欧姆调零，再测量</h4><div class="rl-actions">${button("short", s.ohmZero && s.ohmZero === s.dial ? "已调零" : "表笔接触，欧姆调零", { disabled: s.solved || Boolean(s.ohmZero && s.ohmZero === s.dial) })}${button("probe", s.probes === "on" ? "移开表笔" : "测量电阻 R", { primary: s.probes !== "on", disabled: s.solved })}</div>` : `<h4>3. 接表笔，测量</h4>${place}<div class="rl-actions rl-submit">${button("probe", s.probes === "on" ? "移开表笔" : "接通测量", { primary: s.probes !== "on", disabled: s.solved })}</div>`)}`;
    },
    readStep: 4,
    intro: "先调零，再选挡位、接表笔，自己读出示数。",
    how: "选对挡位，再看对应的刻度", howDetail: "电压、电流看均匀的刻度，电阻看最上面的刻度",
    teach: "挡位的选择和表笔的接法", after: "", hint: "提示：电压、电流刻度共 50 小格；电阻值是指针读数乘以倍率。",
    copy: model => ({
      steps: [
        ["使用前调零", "调整指针定位螺丝，使指针指到左端的零刻度", "这一步和欧姆调零不是一回事。"],
        ["选挡位", "选择开关旋到与被测物理量对应的位置，再选合适的量程或倍率", "电压、电流的量程要大于估计值；测电阻时，指针要落在中间区域。"],
        ["接表笔", model.p2 === 3 ? "先把两支表笔直接接触，调欧姆调零旋钮，再测电阻" : model.p2 === 2 ? "断开电路，把多用电表串联进去，电流从红表笔流入" : "把两支表笔并联在灯泡两端，红表笔接触电势较高的一端", model.p2 === 3 ? "换用不同倍率后，要重新调零。" : "接反了，指针会反向偏转。"],
        ["读数", model.s.solved ? model.conclusion : "先看选择开关的位置，再看对应的刻度", "用完把选择开关旋到 OFF。"]
      ],
      mentor: "测电阻时，为什么要让指针落在<strong>中间区域</strong>？",
      hint: "小提示：看最上面的刻度，<strong>左端</strong>的刻度线排得怎么样？",
      challenge: model.p2 === 3 ? "试试看：故意<strong>不重新调零</strong>就换倍率，会怎样？" : "试试看：换成测<strong>电阻</strong>，步骤有什么不同？"
    })
  };
  kit.register({ [lab.id]: Reading.define(lab) });
  window.MasterLabMultimeter = Object.freeze({ lab, state, ohmShare, angle, face, DIAL, MIDDLE });
})();
