/* 高中选择性必修第二册传感器的三组实验（2027-01-02）：观察光敏电阻和热敏电阻的特性；门窗防盗报警装置；光控开关。
   教材依据：第五章第2节 97～99 页（用多用电表欧姆挡测光敏电阻在室内自然光下、手掌遮光时、阳光直射时的电阻，和普通电阻比较；
   用手和冷水改变热敏电阻的温度；金属热电阻的电阻随温度升高而增大）；
   第3节 103、104 页实验 1（干簧管、继电器的触点 a、b、c、LED、限流电阻、蜂鸣器；先检查干簧管，再接电路，再靠近、离开磁体）；
   104～106 页实验 2（R₁ 与光敏电阻串联分压，三极管作电子开关；LED 或由继电器控制的小灯泡；调节 R₁ 设定对光亮度的反应）。
   元件的数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  const Multi = window.MasterLabMultimeter;
  if (!kit || !Explore || !Multi) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const round = (value, places) => Number(value.toFixed(places));
  const wide = html => html.replace('class="rl-row"', 'class="rl-row rl-row-wrap"');
  const SOURCE = "人教版 物理 选择性必修第二册";
  const EXAM = "如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|误差|原因|判断|求|计算|已知";

  /* ================= 观察光敏电阻和热敏电阻的特性 ================= */
  // 各种情况下的电阻（Ω）：第一组是传感器元件甲、乙，第二组是用来比较的元件
  const KINDS = [
    { name: "光敏电阻", other: "普通电阻", cause: "光照", where: [["dark", "用手掌遮光"], ["room", "室内自然光"], ["sun", "阳光直射"]], ohm: [{ dark: 18000, room: 2200, sun: 240 }, { dark: 27000, room: 1400, sun: 160 }], plain: { dark: 1200, room: 1200, sun: 1200 } },
    { name: "热敏电阻", other: "金属热电阻", cause: "温度", where: [["cold", "放进冷水（5 ℃）"], ["room", "室温（20 ℃）"], ["hand", "用手捏住（33 ℃）"]], ohm: [{ cold: 3000, room: 1600, hand: 1000 }, { cold: 2600, room: 1400, hand: 850 }], plain: { cold: 102, room: 108, hand: 113 } }
  ];
  const TIMES = [10, 100, 1000];
  const ohmOf = (p1, p2, item, place) => item === "plain" ? KINDS[p1 - 1].plain[place] : KINDS[p1 - 1].ohm[p2 - 1][place];
  const fitsDial = (ohm, times) => ohm / times >= 6 && ohm / times <= 32; // 指针在刻度盘的中间区域
  const ohmText = ohm => ohm >= 1000 ? `${round(ohm / 1000, 2)} kΩ` : `${ohm} Ω`;
  const resistorLab = {
    id: "sensorResistor", level: "senior", stageName: "选择性必修2", menuTitle: "观察光敏电阻和热敏电阻的特性", menuMeta: "改变光照和温度 · 用多用电表测电阻", block: "电学",
    textbook: [{ book: SOURCE, chapter: "第五章 传感器", section: "2 常见传感器的工作原理及应用", pages: [97, 98, 99] }],
    keywords: /光敏电阻|热敏电阻/,
    require: [/光敏电阻|热敏电阻/, /观察|探究|实验|研究|测/, /特性|阻值|电阻.{0,10}(?:随|与|和|跟)|关系/],
    forbid: new RegExp(`${EXAM}|光控|路灯|报警|恒温|电路中|串联|并联|分压|三极管|继电器|电源|电压|电流|图像|图线|\\d+(?:\\.\\d+)?\\s*(?:Ω|欧|kΩ|V|A|℃|lx)`),
    supported: /特性|阻值|关系|光照|温度/,
    params: [
      { label: "观察哪种元件", desc: "都用多用电表的欧姆挡测量", options: KINDS.map(item => item.name) },
      { label: "元件", desc: "同一种元件，型号不同", options: ["元件甲", "元件乙"] }
    ],
    example: "哪一种元件，例如“观察热敏电阻的特性，用元件乙”",
    of: source => [/热敏/.test(source) && !/光敏/.test(source) ? 2 : 1, /元件\s*乙/.test(source) ? 2 : 1],
    ask: (p1, p2) => `观察${KINDS[p1 - 1].name}的特性：把元件${"甲乙"[p2 - 1]}接到多用电表两端，改变它的${KINDS[p1 - 1].cause}，测出阻值，再换成${KINDS[p1 - 1].other}比较`,
    setup: p1 => ({ kind: KINDS[p1 - 1] }),
    noteAt: { place: "note", times: "note", item: "note", read: "note", first: "note-calc" },
    initial: () => ({ place: "room", times: 0, item: "sensor", rows: [], first: false, pending: false }),
    act(c, action, value) {
      const { s, p1, p2, setup: { kind } } = c;
      if (s.pending && action !== "first") { s.note = { text: "先算出这一次的电阻。" }; return; }
      if (action === "place") { s.place = value; s.note = s.times ? { text: `${kind.where.find(([key]) => key === value)[1]}，看指针怎样动。` } : null; return; }
      if (action === "times") { s.times = Number(value); s.note = { text: `选择 ×${value === "1000" ? "1k" : value} 挡，两支表笔直接接触，重新欧姆调零，再接上元件。` }; return; }
      if (action === "item") {
        if (value === "plain" && kind.where.some(([key]) => !s.rows.some(item => item.key === `sensor-${key}`))) { s.note = { text: `先把${kind.name}的三种情况测完，再换${kind.other}。` }; return; }
        s.item = value; s.note = { text: value === "plain" ? `换上${kind.other}，照样改变${kind.cause}。` : `换回${kind.name}。` }; return;
      }
      if (action === "read") {
        if (!s.times) { s.note = { tone: "bad", text: "先选欧姆挡的倍率，并欧姆调零。" }; return; }
        const ohm = ohmOf(p1, p2, s.item, s.place), key = `${s.item}-${s.place}`;
        if (!fitsDial(ohm, s.times)) { s.note = { tone: "bad", text: ohm / s.times > 32 ? "指针偏转太小，靠近左端，刻度太密，读不准。换用更大的倍率。" : "指针偏转太大，靠近右端，读不准。换用更小的倍率。" }; return; }
        if (s.rows.some(item => item.key === key)) { s.note = { text: "这种情况已经测过了。" }; return; }
        if (!s.first) { s.pending = true; s.note = { tone: "good", text: "指针在刻度盘的中间区域，可以读数。" }; return; }
        s.rows = [...s.rows, { key, item: s.item, place: s.place, ohm }];
        s.note = { tone: "good", text: `${s.item === "plain" ? kind.other : kind.name}，${kind.where.find(([name]) => name === s.place)[1]}：${ohmText(ohm)}，已记入表中。` };
        return;
      }
      if (action === "first" && s.pending) {
        const ohm = ohmOf(p1, p2, s.item, s.place), result = Explore.checkCalc(value, { truth: ohm, gap: s.times * 0.55, mistakes(read, near) {
          if (Math.abs(read - ohm / s.times) < 0.55) return "这是指针指的数，还要乘以倍率。";
          if ([10, 100, 0.1, 0.01].some(scale => near(ohm * scale))) return `倍率乘错了，现在是 ×${s.times === 1000 ? "1k" : s.times} 挡。`;
          return "看最上面的电阻刻度，右端是 0，越往左越大，再乘以倍率。";
        } });
        if (!result.ok) { s.note = { tone: "bad", text: result.message }; return; }
        s.first = true; s.pending = false; s.rows = [{ key: `${s.item}-${s.place}`, item: s.item, place: s.place, ohm }];
        s.note = { tone: "good", text: `电阻 = ${round(ohm / s.times, 1)} × ${s.times} Ω = ${ohmText(ohm)}。后面几次由程序照同样的方法读数。` };
      }
    },
    waiting({ s, setup: { kind } }) {
      if (!s.first) return "先选倍率，测出一次电阻。";
      const left = kind.where.filter(([key]) => !s.rows.some(item => item.key === `sensor-${key}`));
      if (left.length) return `还要测：${left.map(([, text]) => text).join("；")}。`;
      return s.rows.filter(item => item.item === "plain").length >= 2 ? "" : `再换成${kind.other}，至少测两种情况。`;
    },
    questionTitle: "4. 得出结论",
    questions: ({ p1 }) => p1 === 1 ? [
      { key: "law", label: "光照越强，光敏电阻的阻值", wrap: true, options: [["small", "越小"], ["big", "越大"], ["same", "不变"]], answer: "small", hint: "比较表中遮光、自然光、阳光直射三行。" },
      { key: "plain", label: "光照改变时，普通电阻的阻值", wrap: true, options: [["same", "几乎不变"], ["small", "也明显变小"]], answer: "same", hint: "看表中普通电阻的几行。" },
      { key: "why", label: "光敏电阻的阻值会变，是因为光照增强时", wrap: true, options: [["more", "半导体中的载流子增多，导电性变好"], ["hot", "电阻丝变粗了"]], answer: "more", hint: "硫化镉是一种半导体材料。" },
      { key: "turn", label: "光敏电阻能把", wrap: true, options: [["light", "光照强弱转换为电阻这个电学量"], ["power", "光能全部转换为电能"]], answer: "light", hint: "传感器把非电学量转换为电学量。" }
    ] : [
      { key: "law", label: "温度升高时，这种热敏电阻的阻值", wrap: true, options: [["small", "变小"], ["big", "变大"], ["same", "不变"]], answer: "small", hint: "比较表中冷水、室温、用手捏住三行。" },
      { key: "metal", label: "温度升高时，金属热电阻的阻值", wrap: true, options: [["big", "略微变大"], ["small", "变小"]], answer: "big", hint: "看表中金属热电阻的几行。" },
      { key: "keen", label: "温度变化相同，阻值变化更明显的是", wrap: true, options: [["semi", "热敏电阻"], ["metal", "金属热电阻"]], answer: "semi", hint: "算一算，从冷水到用手捏住，各变为原来的几分之几。" },
      { key: "turn", label: "热敏电阻和金属热电阻都能把", wrap: true, options: [["warm", "温度转换为电阻这个电学量"], ["heat", "内能全部转换为电能"]], answer: "warm", hint: "传感器把非电学量转换为电学量。" }
    ],
    stage(c) {
      const { s, p1, p2, setup: { kind } } = c, ohm = ohmOf(p1, p2, s.item, s.place), share = s.times ? Multi.ohmShare(ohm, s.times) : 0, plain = s.item === "plain", text = kind.where.find(([key]) => key === s.place)[1];
      const body = plain ? '<rect class="rl-alu" x="248" y="336" width="64" height="24" rx="8"/><path class="rl-strand" d="M262 336v24M274 336v24M298 336v24"/>'
        : p1 === 1 ? '<circle class="rl-sensor" cx="280" cy="348" r="23"/><path class="rl-sensor-line" d="M264 340h26v8h-20v8h26"/>' : '<circle class="rl-sensor is-heat" cx="280" cy="348" r="17"/>';
      const scene = { dark: '<path class="rl-hand-shape" d="M232 318q48 -26 96 0l10 16q-58 -24 -116 0Z"/>', room: p1 === 1 ? '<g class="rl-rays"><path d="M236 314l12 12M280 306v12M324 314l-12 12"/></g>' : "", sun: '<circle class="rl-sun" cx="190" cy="330" r="15"/><g class="rl-rays is-strong"><path d="M212 330l30 8M210 340l30 12M214 320l30 4"/></g>', cold: '<path class="rl-water" d="M232 340H328V376H232Z"/><path class="rl-beaker" d="M228 322V380H332V322"/>', hand: '<path class="rl-hand-shape" d="M226 352q20 -26 44 -14l8 20q-22 22 -52 6ZM334 352q-20 -26 -44 -14l-8 20q22 22 52 6Z"/>' }[s.place];
      const behind = s.place === "cold";
      return `<svg class="rl-meter" viewBox="0 0 560 424" role="img" aria-label="多用电表的欧姆挡${s.times ? ` ×${s.times}` : "还没有选倍率"}，接着${plain ? kind.other : `${kind.name}${"甲乙"[p2 - 1]}`}，${text}。示数要自己读">
        ${Multi.face}${part("pointer", '<path class="rl-pointer" d="M280 286V54"/>', "g", `class="rl-pointer-group rl-pointer-multi" data-live-style style="transform: rotate(${n2(Multi.angle(share))}deg)"`)}<circle class="rl-hub" cx="280" cy="286" r="10"/>
        ${part("knob", `<text class="rl-unit-text" x="52" y="290" data-no-formula>欧姆挡：${s.times ? `×${s.times === 1000 ? "1k" : s.times}` : "未选"}</text>`, "g")}<text class="rl-caption" x="508" y="290" text-anchor="end">模拟数据</text>
        <path class="rl-lead rl-lead-in" d="M120 308V348H250"/><path class="rl-lead rl-lead-out" d="M440 308V348H310"/>
        ${part("sample", `${behind ? scene : ""}${body}${behind ? "" : scene}`, "g")}${part("sampleName", `<text class="rl-caption" x="280" y="408" text-anchor="middle">${plain ? kind.other : `${kind.name}${"甲乙"[p2 - 1]}`}，${text}</text>`, "g")}
      </svg>`;
    },
    panel(c) {
      const { s, p1, setup: { kind } } = c, busy = s.pending, sensors = s.rows.filter(item => item.item === "sensor").length;
      return `${part("set", `<h4>1. 改变${kind.cause}</h4>${wide(row("place", p1 === 1 ? "光敏电阻" : "元件", kind.where, s.place, busy))}`)}
        ${part("meter", `<h4>2. 选倍率，测电阻</h4>${row("times", "倍率", TIMES.map(times => [String(times), `×${times === 1000 ? "1k" : times}`]), String(s.times || ""), busy)}<div class="rl-actions rl-submit">${button("read", s.first ? "记录阻值" : "读数", { primary: !busy && s.rows.length < 5, disabled: busy || s.solved })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("firstBox", s.pending ? `<p class="rl-help">看最上面的电阻刻度，再乘以倍率。</p>${Explore.calcForm("first", { label: "R", unit: "Ω" })}` : "")}
        ${Explore.noteBox(s, "note-calc")}
        ${part("record", `<h4>3. 换成${kind.other}比较</h4>${row("item", "接上", [["sensor", kind.name], ["plain", kind.other]], s.item, busy || !sensors)}${Explore.table(["元件", "情况", "阻值"], s.rows.map(item => [item.item === "plain" ? kind.other : kind.name, kind.where.find(([key]) => key === item.place)[1], ohmText(item.ohm)]), "测出的阻值会列在这里。")}`)}`;
    },
    solution: ({ p1, p2 }) => { const list = KINDS[p1 - 1].ohm[p2 - 1]; return p1 === 1 ? `光照越强，光敏电阻的阻值越小：遮光时约 ${ohmText(list.dark)}，阳光直射时只有约 ${ohmText(list.sun)}。普通电阻的阻值几乎不随光照改变。光照增强时，半导体中的载流子增多，导电性变好。光敏电阻把光照强弱转换为电阻这个电学量。` : `温度升高时，这种热敏电阻的阻值明显变小，从冷水中的约 ${ohmText(list.cold)} 降到用手捏住时的约 ${ohmText(list.hand)}；金属热电阻的阻值只略微变大。热敏电阻更灵敏，金属热电阻的化学稳定性好、测温范围大。它们都把温度转换为电阻这个电学量。`; },
    law: "非电学量 → 电阻",
    facts: ({ s, p1 }) => [["元件", KINDS[p1 - 1].name], ["测了", `${s.rows.length} 次`]],
    intro: "把元件接到多用电表两端，改变外界条件，看阻值怎样变化。",
    how: "电阻值 = 指针读数 × 倍率", howDetail: "指针要落在刻度盘的中间区域；换倍率后要重新欧姆调零",
    readout: "和比较用的元件对照",
    context: ({ s, setup: { kind } }) => `学生在做“观察${kind.name}的特性”，用多用电表欧姆挡测量，数据是模拟的，已测 ${s.rows.length} 次：${s.rows.map(item => `${item.item === "plain" ? kind.other : kind.name}${kind.where.find(([key]) => key === item.place)[1]} ${ohmText(item.ohm)}`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["接元件", "多用电表选欧姆挡，选好倍率并调零，把元件接到两支表笔之间", "测量时手不要同时接触两支表笔的金属部分。"],
        [`改变${KINDS[model.p1 - 1].cause}`, model.p1 === 1 ? "分别在遮光、自然光和阳光直射时测量" : "分别在冷水中、室温下和用手捏住时测量", "阻值变化很大时，要换倍率。"],
        ["对比", `换成${KINDS[model.p1 - 1].other}，重做一遍`, "对比才能说明变化来自元件的特性。"],
        ["得出结论", model.s.solved ? model.conclusion : "比较两种元件的阻值变化", "传感器把不容易测量的量转换成容易测量的电学量。"]
      ],
      mentor: model.p1 === 1 ? "怎样用光敏电阻让路灯<strong>自动亮灭</strong>？" : "怎样用热敏电阻判断油箱里的<strong>油位</strong>？",
      hint: model.p1 === 1 ? "小提示：天黑时光敏电阻的阻值<strong>变大</strong>，电路中的电压会随着改变。" : "小提示：热敏电阻露出液面后，散热变差，<strong>温度升高</strong>。",
      challenge: model.p1 === 1 ? "试试看：换成<strong>热敏电阻</strong>，改变温度再测。" : "试试看：换成<strong>光敏电阻</strong>，改变光照再测。"
    })
  };

  /* ================= 门窗防盗报警装置 ================= */
  const REEDS = [{ name: "常开型", on: true }, { name: "常闭型", on: false }]; // on：靠近磁体时接通
  const MAGNETS = [{ name: "普通小磁体", reach: 2 }, { name: "强磁体", reach: 4 }], WIDE = 8; // 能使干簧管动作的距离、门开到最大（cm）
  const reedClosed = (p1, p2, gap) => (gap <= MAGNETS[p2 - 1].reach) === REEDS[p1 - 1].on;
  // 现在的工作情况：干簧管、继电器、指示灯、蜂鸣器
  const alarmNow = ({ s, p1, p2 }, gap = s.gap) => {
    const reed = reedClosed(p1, p2, gap), relay = s.power && reed, at = relay ? "a" : "b";
    return { reed, relay, at, led: s.power && s.led === at && s.pole === "plus", horn: s.power && s.horn === at };
  };
  const rightWire = p1 => REEDS[p1 - 1].on ? { led: "a", horn: "b" } : { led: "b", horn: "a" };
  const sayDoor = now => `指示灯${now.led ? "亮" : "不亮"}，蜂鸣器${now.horn ? "响" : "不响"}`;
  const doorLab = {
    id: "doorAlarm", level: "senior", stageName: "选择性必修2", menuTitle: "制作门窗防盗报警装置", menuMeta: "干簧管 · 继电器 · 接线并调试", block: "电学", badge: "制作与调试",
    textbook: [{ book: SOURCE, chapter: "第五章 传感器", section: "3 利用传感器制作简单的自动控制装置", pages: [103, 104] }],
    keywords: /防盗报警|干簧管/,
    require: [/防盗报警|干簧管/, /制作|实验|设计|连接|组装|探究|利用传感器/, /门|窗|报警/],
    forbid: new RegExp(`${EXAM}|火灾|烟雾|水位|红外|温度|\\d+(?:\\.\\d+)?\\s*(?:Ω|V|A|cm)`),
    supported: /报警|装置|干簧管|制作/,
    params: [
      { label: "干簧管", desc: "常开型靠近磁体时接通，常闭型相反", options: REEDS.map(item => item.name) },
      { label: "磁体 M", desc: "磁性强，能在更远处起作用", options: MAGNETS.map(item => item.name) }
    ],
    example: "干簧管的类型，例如“制作门窗防盗报警装置，用常闭型干簧管”",
    of: source => [/常闭型/.test(source) ? 2 : 1, /强磁体/.test(source) ? 2 : 1],
    ask: (p1, p2) => `利用传感器制作门窗防盗报警装置：用${REEDS[p1 - 1].name}干簧管和${MAGNETS[p2 - 1].name}，连接继电器、发光二极管和蜂鸣器，使门窗紧闭时指示灯亮，门窗打开时蜂鸣器报警`,
    setup: (p1, p2) => ({ reed: REEDS[p1 - 1], magnet: MAGNETS[p2 - 1] }),
    noteAt: { check: "note", reedAt: "note-wire", led: "note-wire", horn: "note-wire", pole: "note-wire", guard: "note-wire", power: "note-wire", gap: "note-door", log: "note-door" },
    initial: () => ({ near: false, far: false, test: "", reedAt: "", led: "", horn: "", pole: "", guard: "", power: false, gap: 0, rows: [], shut: false, opened: false }),
    act(c, action, value) {
      const { s, p1, setup: { reed, magnet } } = c, wires = ["reedAt", "led", "horn", "pole", "guard"];
      if (action === "check") {
        s.test = value; s[value] = true;
        const on = (value === "near") === reed.on;
        s.note = { tone: "good", text: `磁体${value === "near" ? "靠近" : "离开"}时，两个簧片${on ? "接触，电路接通" : "分开，电路断开"}。${s.near && s.far ? `动作正常，是${reed.name}。` : ""}` };
        return;
      }
      if (!(s.near && s.far)) return;
      if (wires.includes(action)) {
        if (s.power) { s.note = { tone: "bad", text: "先断开开关 S，再改接线。" }; return; }
        s[action] = value; s.rows = []; s.shut = false; s.opened = false; s.note = null; return;
      }
      if (action === "power") {
        if (s.power) { s.power = false; s.note = { text: "开关 S 已断开，可以改接线。" }; return; }
        if (wires.some(key => !s[key])) { s.note = { tone: "bad", text: "还有元件没有接好。" }; return; }
        if (s.reedAt === "horn") { s.note = { tone: "bad", text: "干簧管能通过的电流很小，这样接继电器也没有受到控制。干簧管是传感器，要接在继电器线圈 K 的回路里，由继电器去接通指示灯和蜂鸣器。" }; return; }
        if (s.guard === "no") { s.note = { tone: "bad", text: "没有限流电阻，通过发光二极管的电流过大，会把它烧坏。要串联一个电阻 R。" }; return; }
        s.power = true; s.gap = 0;
        const now = alarmNow(c);
        s.note = { text: `开关 S 闭合，门关着：${sayDoor(now)}。拖动滑杆，把门打开看看。` };
        return;
      }
      if (action === "gap" && s.power) { s.gap = value; s.note = null; return; }
      if (action === "log" && s.power) {
        const now = alarmNow(c), shut = s.gap <= 0.5, opened = s.gap > magnet.reach;
        if (!shut && !opened) { s.note = { text: "门只开了一条缝，干簧管还没有动作。关紧或者再开大一些，再记录。" }; return; }
        const good = shut ? now.led && !now.horn : !now.led && now.horn;
        s.rows = [...s.rows.filter(item => item.shut !== shut), { shut, ...now }];
        s[shut ? "shut" : "opened"] = good;
        s.note = good ? { tone: "good", text: `门${shut ? "紧闭" : "打开"}时${sayDoor(now)}，符合要求。` }
          : { tone: "bad", text: `门${shut ? "紧闭" : "打开"}时${sayDoor(now)}，不符合要求。${s.led === s.horn ? "指示灯和蜂鸣器接在同一个触点上，总是同时工作。" : s.led !== rightWire(p1).led ? "这时动触点 c 接在哪个触点上？两个触点接反了。" : s.pole !== "plus" ? "发光二极管有单向导电性，正极要接电源的正极。" : ""}断开 S，检查接线。` };
      }
    },
    waiting({ s }) {
      if (!(s.near && s.far)) return "先用磁体检查干簧管能不能正常动作。";
      if (!s.power && !(s.shut && s.opened)) return "先接好电路，闭合开关 S。";
      return s.shut && s.opened ? "" : `还要记录：${[!s.shut && "门紧闭时", !s.opened && "门打开时"].filter(Boolean).join("、")}符合要求的情况。`;
    },
    questionTitle: "4. 总结工作原理",
    questions: ({ p1 }) => [
      { key: "sense", label: "这个装置里，干簧管的作用是", wrap: true, options: [["door", "感知磁体是否靠近，也就是门有没有关好"], ["loud", "使蜂鸣器的声音更响"]], answer: "door", hint: "哪个元件把“门与门框的位置”变成了电路的通断？" },
      { key: "relay", label: "继电器相当于", wrap: true, options: [["switch", "一个自动的双向开关"], ["cell", "一个备用电源"]], answer: "switch", hint: "线圈通电、断电时，动触点 c 分别接在哪里？" },
      { key: "open", label: "门打开时，干簧管和继电器线圈", wrap: true, options: [["off", "干簧管断开，线圈断电"], ["on", "干簧管接通，线圈通电"]], answer: p1 === 1 ? "off" : "on", hint: `这次用的是${REEDS[p1 - 1].name}干簧管，磁体离开后它是什么状态？` }
    ],
    stage(c) {
      const { s, p2, setup: { reed } } = c, now = alarmNow(c), testing = !(s.near && s.far), shownGap = testing ? (s.test === "near" ? 0 : WIDE) : s.gap, contact = testing ? s.test ? (s.test === "near") === reed.on : !reed.on : now.reed;
      const A = 398, B = 478, same = s.led && s.led === s.horn, baseOf = at => at === "a" ? A : B, ledX = s.led ? baseOf(s.led) - (same ? 26 : 0) : null, hornX = s.horn ? baseOf(s.horn) + (same ? 26 : 0) : null;
      const led = ledX === null ? "" : `<path class="rl-wire" d="M${baseOf(s.led)} 186V196H${ledX}V214M${ledX} 238V262M${ledX} 300V338"/><g transform="translate(${ledX} 226)${s.pole === "minus" ? " rotate(180)" : ""}">${now.led ? '<circle class="rl-glow is-green" r="25"/>' : ""}<path class="${now.led ? "rl-diode is-lit" : "rl-diode"}" d="M-12 -11H12L0 9Z"/><path class="rl-symbol-line" d="M-12 10H12"/></g>${s.guard === "no" ? `<path class="rl-wire" d="M${ledX} 262V300"/>` : `<rect class="rl-symbol" x="${ledX - 8}" y="262" width="16" height="38"/>`}<text class="rl-caption" x="${s.led === "a" ? ledX + 15 : ledX - 15}" y="${now.led ? 258 : 232}" text-anchor="${s.led === "a" ? "start" : "end"}">LED</text>`;
      const horn = hornX === null ? "" : `<path class="rl-wire" d="M${baseOf(s.horn)} 186V196H${hornX}V250M${hornX} 286V338"/><path class="${now.horn ? "rl-horn is-on" : "rl-horn"}" d="M${hornX - 17} 286V268a17 17 0 0 1 34 0V286Z"/>${now.horn ? `<path class="rl-sound" d="M${hornX + 24} 256q8 12 0 24M${hornX + 32} 250q13 18 0 36"/>` : ""}<text class="rl-caption" x="${hornX + 8}" y="312">H</text>`;
      return `<svg class="rl-meter" viewBox="0 0 560 384" role="img" aria-label="左边是门框里的${reed.name}干簧管和门上的磁体，门${shownGap <= 0.5 ? "关着" : `开了 ${shownGap} 厘米`}，干簧管${contact ? "接通" : "断开"}。右边是报警电路，开关 S ${s.power ? "闭合" : "断开"}，继电器动触点 c 接 ${now.at}${s.power ? `，${sayDoor(now)}` : ""}">
        <text class="rl-caption" x="14" y="24">门框</text><rect class="rl-wood" x="14" y="36" width="206" height="62" rx="4"/><rect class="rl-reed-glass" x="38" y="54" width="92" height="26" rx="13"/><path class="rl-metal rl-metal-thin" d="M28 67H44M124 67H140"/>
        ${part("reedBlades", `<path class="rl-reed" d="M44 ${contact ? 67 : 71}H92M124 ${contact ? 67 : 63}H76"/>`, "g")}<text class="rl-caption" x="150" y="73">SA</text>
        ${part("door", `<rect class="rl-door" x="14" y="112" width="206" height="108" rx="4"/><rect class="rl-north" x="56" y="120" width="28" height="18"/><rect class="rl-south" x="84" y="120" width="28" height="18"/><text class="rl-caption" x="120" y="135">M</text><text class="rl-caption" x="116" y="192" text-anchor="middle">门</text>`, "g", `data-live-style style="transform: translate(0, ${n2(shownGap * 13)}px)"`)}
        ${part("gapText", `<text class="rl-unit-text" x="116" y="356" text-anchor="middle">${testing ? `磁体${s.test === "near" ? "靠近" : "离开"}干簧管` : shownGap <= 0.5 ? "门紧闭" : `门开了 ${shownGap} cm`}</text>`, "g")}
        <path class="rl-wire" d="M252 178V60H300M336 60H512M252 214V338H512"/><path class="rl-symbol-line" d="M240 178H264"/><path class="rl-battery" d="M245 190H259"/><path class="rl-symbol-line" d="M240 202H264"/><path class="rl-battery" d="M245 214H259"/><text class="rl-caption" x="234" y="182" text-anchor="end">＋</text>
        <circle class="rl-node" cx="300" cy="60" r="4"/><circle class="rl-node" cx="336" cy="60" r="4"/>${part("switchArm", `<path class="rl-symbol-line" d="M300 60L${s.power ? "336 60" : "330 42"}"/>`, "g")}<text class="rl-caption" x="318" y="34" text-anchor="middle">S</text>
        ${part("coilBranch", s.reedAt ? `<path class="rl-wire" d="M338 60V92M338 130V168M338 224V338"/><circle class="rl-meter-dot" cx="338" cy="96" r="4"/><circle class="rl-meter-dot" cx="338" cy="126" r="4"/><path class="rl-symbol-line" d="M338 126L${now.reed ? "338 98" : "326 102"}"/><text class="rl-caption" x="322" y="118" text-anchor="end">SA</text>` : '<path class="rl-wire" d="M338 224V338"/>', "g")}
        ${part("coilBox", `<rect class="${now.relay ? "rl-relay is-on" : "rl-relay"}" x="316" y="168" width="44" height="56" rx="3"/><text class="rl-unit-text" x="338" y="202" text-anchor="middle">K</text>`, "g")}
        <path class="rl-wire" d="M438 60V128"/><circle class="rl-meter-dot" cx="438" cy="132" r="5"/><circle class="rl-meter-dot" cx="${A}" cy="180" r="5"/><circle class="rl-meter-dot" cx="${B}" cy="180" r="5"/><text class="rl-caption" x="450" y="130">c</text><text class="rl-caption" x="${A - 12}" y="176" text-anchor="end">a</text><text class="rl-caption" x="${B + 12}" y="176">b</text>
        ${part("arm", `<path class="rl-lever rl-relay-arm" d="M438 132L${now.at === "a" ? A + 4 : B - 4} 176"/>`, "g")}${part("loads", led + horn, "g")}
        <text class="rl-caption" x="546" y="368" text-anchor="end">模拟装置，${MAGNETS[p2 - 1].name}</text>
      </svg>`;
    },
    panel(c) {
      const { s, setup: { reed } } = c, ready = s.near && s.far, off = s.power || s.solved;
      return `${part("checkBox", `<h4>1. 检查干簧管</h4>${ready ? `<p class="rl-help">${reed.name}：靠近磁体时${reed.on ? "接通" : "断开"}，离开后${reed.on ? "断开" : "接通"}。</p>` : `<p class="rl-help">连接电路前，用磁体直接靠近、离开干簧管，看簧片能不能正常动作。</p><div class="rl-actions rl-weights">${Reading.ui.choice("check", "near", "磁体靠近", s.near)}${Reading.ui.choice("check", "far", "磁体离开", s.far)}</div>`}`)}
        ${Explore.noteBox(s)}
        ${part("wireBox", Explore.step("2. 连接电路", ready, `<p class="rl-help">继电器线圈 K 通电时，动触点 c 与 a 接通；断电时，c 与 b 接通。</p>${wide(row("reedAt", "干簧管 SA 接在", [["coil", "线圈 K 的回路"], ["horn", "蜂鸣器的回路"]], s.reedAt, off))}${row("led", "LED 接", [["a", "触点 a"], ["b", "触点 b"]], s.led, off)}${row("horn", "蜂鸣器接", [["a", "触点 a"], ["b", "触点 b"]], s.horn, off)}${wide(row("pole", "LED 的正极接", [["plus", "电源正极一侧"], ["minus", "电源负极一侧"]], s.pole, off))}${row("guard", "限流电阻", [["yes", "串联 R"], ["no", "不接"]], s.guard, off)}<div class="rl-actions rl-submit">${button("power", s.power ? "断开开关 S" : "检查后闭合 S", { primary: !s.power && !(s.shut && s.opened), disabled: s.solved })}</div>`, "两种情况都看过以后再接。"))}
        ${Explore.noteBox(s, "note-wire")}
        ${part("doorBox", Explore.step("3. 开门、关门，观察现象", s.power || s.rows.length, "", "闭合开关以后再看。"))}
        ${part("gapSlide", s.power ? slider("gap", "把门打开", { min: 0, max: WIDE, step: 0.5, value: s.gap, disabled: s.solved }) : "")}
        ${part("logBox", s.power && !s.solved ? `<div class="rl-actions">${button("log", "记录现象", { primary: !(s.shut && s.opened) })}</div>` : "")}
        ${Explore.noteBox(s, "note-door")}
        ${part("record", s.rows.length ? Explore.table(["门", "干簧管", "线圈 K", "c 接", "LED", "蜂鸣器"], s.rows.map(item => [item.shut ? "紧闭" : "打开", item.reed ? "接通" : "断开", item.relay ? "通电" : "断电", item.at, item.led ? "亮" : "不亮", item.horn ? "响" : "不响"])) : "")}`;
    },
    solution: ({ p1, p2 }) => `门紧闭时，磁体靠近干簧管，${p1 === 1 ? "干簧管接通，继电器线圈通电，c 与 a 接通，指示灯亮" : "常闭型干簧管断开，继电器线圈断电，c 与 b 接通，指示灯亮"}；门打开时，磁体离开，${p1 === 1 ? "干簧管断开，线圈断电，c 与 b 接通，蜂鸣器报警" : "干簧管接通，线圈通电，c 与 a 接通，蜂鸣器报警"}。干簧管是传感器，继电器相当于自动的双向开关，R 保护发光二极管。${p2 === 2 ? "磁体磁性强，门要开得大一些才报警。" : ""}`,
    law: "磁场 → 通断 → 报警",
    facts: ({ p1, p2 }) => [["干簧管", REEDS[p1 - 1].name], ["门开多大报警", `超过 ${MAGNETS[p2 - 1].reach} cm`]],
    intro: "先检查干簧管，再连接电路，调试到门窗打开时才报警。",
    how: "传感器 → 控制电路 → 执行装置", howDetail: "干簧管感知磁场，继电器切换触点",
    readout: "门关好时灯亮，门打开时报警",
    context: ({ s, p1, p2 }) => `学生在制作“门窗防盗报警装置”，用${REEDS[p1 - 1].name}干簧管、${MAGNETS[p2 - 1].name}。继电器线圈通电时 c 接 a，断电时 c 接 b。${s.led ? `LED 接触点 ${s.led}` : "LED 还没有接"}，${s.horn ? `蜂鸣器接触点 ${s.horn}` : "蜂鸣器还没有接"}，开关${s.power ? "闭合" : "断开"}；已记录 ${s.rows.length} 种情况。`,
    copy: model => ({
      steps: [
        ["检查干簧管", "用磁体靠近、离开干簧管，观察簧片的动作", "先确认元件正常，再接电路。"],
        ["连接电路", "干簧管接在继电器线圈的回路里，指示灯和蜂鸣器分别接两个触点", "发光二极管有正负极，还要串联限流电阻。"],
        ["调试", "闭合开关，把门关紧和打开，看指示灯和蜂鸣器", "不符合要求时，先断开开关再改接线。"],
        ["总结原理", model.s.solved ? model.conclusion : "说出门的位置怎样一步步变成报警声", "把传感器、控制电路、执行装置分开来说。"]
      ],
      mentor: "小偷把<strong>电源线剪断</strong>，这个装置还能报警吗？",
      hint: "小提示：指示灯平时亮着，说明系统在<strong>正常工作</strong>。",
      challenge: model.p1 === 1 ? "试试看：换成<strong>常闭型</strong>干簧管，接线要怎样改？" : "试试看：换成<strong>常开型</strong>干簧管，接线要怎样改？"
    })
  };

  /* ================= 光控开关 ================= */
  const LOADS = ["发光二极管", "继电器控制的小灯泡"], AIMS = [600, 250]; // 照度降到多少时亮，lx
  const SUPPLY = 6, TURN_ON = 0.7, DAY = 1000, LEAN = 0.7; // 电源 V；三极管导通时基极电压 V；光敏电阻的特性：1000 lx 时 2 kΩ
  const lux = step => 10 * 10 ** (step / 100 * 3);
  const photo = light => 2 * (DAY / light) ** LEAN; // kΩ
  const baseVolts = (r1, rg, place) => SUPPLY * (place === "high" ? r1 : rg) / (r1 + rg);
  const lightAt = r1 => DAY * (2 / (r1 * TURN_ON / (SUPPLY - TURN_ON))) ** (1 / LEAN); // 刚好亮灯时的照度
  const luxText = value => value >= 1000 ? `${Math.round(value / 100) * 100}` : value >= 100 ? `${Math.round(value / 10) * 10}` : `${Math.round(value)}`;
  const lampNow = ({ s }) => s.power && baseVolts(s.r1, photo(lux(s.light)), s.place) >= TURN_ON;
  const near = (value, aim) => Math.abs(value / aim - 1) <= 0.15;
  const bestRow = (s, aim) => s.rows.filter(item => near(item.at, aim)).sort((a, b) => Math.abs(a.at - aim) - Math.abs(b.at - aim))[0];
  const START_R = 38;
  const lightLab = {
    id: "lightSwitch", level: "senior", stageName: "选择性必修2", menuTitle: "制作光控开关", menuMeta: "光敏电阻 · 三极管 · 调节 R₁", block: "电学", badge: "制作与调试",
    textbook: [{ book: SOURCE, chapter: "第五章 传感器", section: "3 利用传感器制作简单的自动控制装置", pages: [104, 105, 106] }],
    keywords: /光控/,
    require: [/光控/, /制作|实验|设计|连接|组装|探究|利用传感器/, /开关|路灯|电路/],
    forbid: new RegExp(`${EXAM}|声控|楼道|太阳能|时间|\\d+(?:\\.\\d+)?\\s*(?:Ω|kΩ|V|A|lx|W)`),
    supported: /光控|开关|路灯|制作/,
    params: [
      { label: "用什么模仿路灯", desc: "课本的两种电路", options: LOADS },
      { label: "什么时候亮", desc: "用 R₁ 设定，照度单位是 lx", options: ["傍晚就亮", "天更暗才亮"] }
    ],
    example: "用什么模仿路灯和什么时候亮，例如“制作光控开关，用继电器控制小灯泡，天更暗才亮”",
    of: source => [/继电器|小灯泡/.test(source) ? 2 : 1, /更暗/.test(source) ? 2 : 1],
    ask: (p1, p2) => `利用传感器制作光控开关：用光敏电阻和三极管控制${LOADS[p1 - 1]}，模仿路灯，调节可调电阻，使它${["傍晚就亮", "天更暗才亮"][p2 - 1]}`,
    setup: (p1, p2) => ({ aim: AIMS[p2 - 1] }),
    noteAt: { place: "note", guard: "note", power: "note", base: "note-calc", light: "note-run", r1: "note-run" },
    initial: () => ({ place: "", guard: "", power: false, base: false, light: 70, r1: START_R, rows: [], tested: false }),
    act(c, action, value) {
      const { s, p1, setup: { aim } } = c;
      if ((action === "place" || action === "guard") && !s.base) {
        if (s.power) { s.note = { tone: "bad", text: "先断开电源，再改接线。" }; return; }
        s[action] = value; s.note = null; return;
      }
      if (action === "power") {
        if (s.power) { s.power = false; s.note = { text: "电源已断开，可以改接线。" }; return; }
        if (!s.place || !s.guard) { s.note = { tone: "bad", text: "还有元件没有接好。" }; return; }
        if (s.guard === "no") { s.note = { tone: "bad", text: p1 === 1 ? "没有限流电阻 R₂，通过发光二极管的电流过大，会把它烧坏。" : "继电器释放衔铁时，线圈中的自感电动势会损坏三极管。要在线圈两端反向并联二极管 D，给自感电流提供通路。" }; return; }
        s.power = true;
        if (s.place === "high") { s.light = 70; s.note = { tone: "bad", text: "白天光照强，灯却亮着；遮住光反而熄灭，和路灯的要求相反。断开电源，把光敏电阻和 R₁ 的位置对调。" }; return; }
        s.note = { tone: "good", text: "白天的光照下，灯不亮。先看看这时基极的电压有多大。" };
        return;
      }
      if (action === "base" && s.power && s.place === "low" && !s.base) {
        const truth = baseVolts(START_R, 2, "low"), result = Explore.checkCalc(value, { truth, gap: 0.011, mistakes(read, near0) {
          if (near0(SUPPLY - truth)) return "这是 R₁ 两端的电压。基极与负极之间接的是光敏电阻。";
          if (near0(SUPPLY * 2 / START_R)) return "串联电路的总电阻是两个电阻之和，不是 R₁。";
          if (near0(truth * 1000)) return "单位是 V。";
          return `串联分压：电压按电阻的比例分配，光敏电阻是 2 kΩ，R₁ 是 ${START_R} kΩ，总电压 ${SUPPLY} V。`;
        } });
        s.base = result.ok;
        s.note = result.ok ? { tone: "good", text: `U ≈ ${truth.toFixed(2)} V，没有达到约 ${TURN_ON} V，三极管不导通，灯不亮。再把光慢慢调暗。` } : { tone: "bad", text: result.message };
        return;
      }
      if (!s.base) return;
      if (action === "r1") { s.r1 = value; s.note = { text: `R₁ 调到 ${value} kΩ。再改变光照，看什么时候亮。` }; return; }
      if (action === "light") {
        const before = lampNow(c);
        s.light = value;
        const after = lampNow(c), at = lightAt(s.r1);
        if (before === after) { s.note = null; return; }
        if (!s.rows.some(item => item.r1 === s.r1)) s.rows = [...s.rows, { r1: s.r1, at }].sort((a, b) => a.r1 - b.r1);
        s.note = { tone: near(at, aim) ? "good" : "info", text: `照度${after ? "降到" : "升到"}约 ${luxText(at)} lx 时，灯${after ? "亮了" : "熄灭了"}。${near(at, aim) ? "符合要求。" : at > aim ? "亮得太早了。" : "亮得太晚了。"}` };
      }
    },
    waiting({ s, setup: { aim } }) {
      if (!s.power) return "先接好电路，接通电源。";
      if (!s.base) return s.place === "high" ? "先把接线改正确。" : "先算出白天基极的电压。";
      if (s.rows.length < 2) return `至少试两个 R₁，看各在什么照度时亮（已有 ${s.rows.length} 个）。`;
      return s.rows.some(item => near(item.at, aim)) ? "" : `再调节 R₁，使灯在照度约 ${aim} lx 时亮。`;
    },
    questionTitle: "4. 总结工作原理",
    questions: ({ p1 }) => [
      { key: "dark", label: "天变暗时，光敏电阻的阻值和基极电压", wrap: true, options: [["up", "阻值变大，基极电压升高"], ["down", "阻值变小，基极电压降低"]], answer: "up", hint: "光敏电阻接在基极与负极之间，和 R₁ 串联分压。" },
      { key: "set", label: "把 R₁ 调大，路灯会在", wrap: true, options: [["late", "天更暗时才亮"], ["early", "天还较亮时就亮"]], answer: "late", hint: "比较表中两个 R₁ 对应的照度。" },
      { key: "tube", label: "三极管在这里的作用是", wrap: true, options: [["switch", "作电子开关，由小电流控制较大的电流"], ["store", "储存电能，供晚上使用"]], answer: "switch", hint: "光敏电阻的工作电流很微弱，能直接点亮灯吗？" },
      ...(p1 === 2 ? [{ key: "diode", label: "并联在继电器线圈两端的二极管 D 的作用是", wrap: true, options: [["path", "给断电时的自感电流提供通路，保护三极管"], ["lamp", "代替小灯泡发光"]], answer: "path", hint: "线圈中的电流突然减小时，会产生什么？" }] : [])
    ],
    stage(c) {
      const { s, p1 } = c, on = lampNow(c), level = lux(s.light), rg = photo(level), volts = s.power ? baseVolts(s.r1, rg, s.place) : 0, sky = s.light / 100, mix = (a, b) => Math.round(a + (b - a) * sky);
      const RG = 'R<tspan dy="5" font-size="11">G</tspan>', upper = s.place === "high" ? RG : "R₁", box = (x, y, text, sensor) => `<rect class="rl-symbol" x="${x - 11}" y="${y}" width="22" height="52"/>${sensor ? `<circle class="rl-sensor-ring" cx="${x}" cy="${y + 26}" r="34"/><path class="rl-ray-in rl-thin-ray" d="M${x - 56} ${y - 4}l20 14m-9 1l9 -1l-4 -8M${x - 60} ${y + 14}l20 14m-9 1l9 -1l-4 -8"/>` : `<path class="rl-symbol-line" d="M${x - 24} ${y + 44}L${x + 22} ${y + 8}m-10 1l10 -1l-4 9"/>`}<text class="rl-unit-text" x="${x + (sensor ? 40 : 28)}" y="${y + 36}" data-no-formula>${text}</text>`;
      const load = p1 === 1 ? `<path class="rl-wire" d="M392 56V72M392 116V132M392 156V176"/>${s.guard === "no" ? '<path class="rl-wire" d="M392 72V116"/>' : '<rect class="rl-symbol" x="382" y="72" width="20" height="44"/><text class="rl-unit-text" x="410" y="100">R₂</text>'}${on ? '<circle class="rl-glow" cx="392" cy="143" r="25"/>' : ""}<path class="${on ? "rl-diode is-red is-lit" : "rl-diode is-red"}" d="M380 133H404L392 153Z"/><path class="rl-symbol-line" d="M380 154H404"/><text class="rl-caption" x="420" y="150">LED</text>`
        : `<path class="rl-wire" d="M392 56V86M392 138V176"/><rect class="${on ? "rl-relay is-on" : "rl-relay"}" x="374" y="86" width="36" height="52" rx="3"/><text class="rl-unit-text" x="392" y="118" text-anchor="middle">K</text>${s.guard === "yes" ? '<path class="rl-wire" d="M392 74H350V102M350 124V150H392"/><path class="rl-diode" d="M340 123H360L350 105Z"/><path class="rl-symbol-line" d="M340 104H360"/><text class="rl-caption" x="334" y="120" text-anchor="end">D</text>' : ""}
          <path class="rl-wire" d="M392 56H478V86M478 124V168M478 212V318H392"/><circle class="rl-node" cx="478" cy="86" r="4"/><circle class="rl-node" cx="478" cy="124" r="4"/><path class="rl-symbol-line" d="M478 124L${on ? "478 88" : "464 92"}"/><text class="rl-caption" x="490" y="110">S</text>${on ? '<circle class="rl-glow" cx="478" cy="190" r="36"/>' : ""}<circle class="rl-symbol" cx="478" cy="190" r="22"/><path class="rl-symbol-line" d="M463 175L493 205M493 175L463 205"/><text class="rl-caption" x="520" y="196">L</text>`;
      return `<svg class="rl-meter" viewBox="0 0 560 372" role="img" aria-label="光控开关电路。照度约 ${luxText(level)} 勒克斯，R₁ 是 ${s.r1} 千欧${s.power ? `，基极电压约 ${volts.toFixed(2)} 伏，灯${on ? "亮" : "不亮"}` : "，电源没有接通"}">
        ${part("sky", `<rect x="10" y="34" width="120" height="296" rx="10" fill="rgb(${mix(28, 196)}, ${mix(38, 226)}, ${mix(72, 252)})"/>${s.light > 45 ? `<circle class="rl-sun" cx="${n2(48 + s.light * 0.3)}" cy="${n2(170 - s.light)}" r="15"/>` : '<path class="rl-moon" d="M88 66a18 18 0 1 0 10 32a22 22 0 0 1 -10 -32Z"/>'}<path class="rl-lamp-post" d="M44 330V188H82V200"/>${on ? '<path class="rl-lamp-light" d="M70 206L44 330H122L94 206Z"/>' : ""}<path class="${on ? "rl-lamp-head is-on" : "rl-lamp-head"}" d="M68 206a14 12 0 0 1 28 0Z"/>`, "g")}<text class="rl-caption" x="14" y="24">模拟数据</text>
        ${part("luxText", `<text class="rl-unit-text" x="70" y="354" text-anchor="middle">照度约 ${luxText(level)} lx</text>`, "g")}
        <path class="rl-wire" d="M206 56H392M206 318H392"/><circle class="rl-meter-dot" cx="200" cy="56" r="6"/><circle class="rl-meter-dot" cx="200" cy="318" r="6"/>${part("supply", `<text class="rl-unit-text" x="186" y="46" text-anchor="middle">${s.power ? "＋6 V" : "未接通"}</text>`, "g")}<text class="rl-unit-text" x="196" y="346" text-anchor="middle">0 V</text>
        <path class="rl-wire" d="M262 56V86M262 138V228M262 280V318M262 196H366"/><circle class="rl-node" cx="262" cy="196" r="4.500"/>
        ${part("divider", s.place ? box(262, 86, upper, s.place === "high") + box(262, 228, s.place === "high" ? "R₁" : RG, s.place === "low") : '<rect class="rl-symbol" x="251" y="86" width="22" height="52"/><rect class="rl-symbol" x="251" y="228" width="22" height="52"/><text class="rl-unit-text" x="290" y="118">？</text><text class="rl-unit-text" x="290" y="260">？</text>', "g")}
        <circle class="rl-tube-ring" cx="382" cy="196" r="28"/><path class="rl-battery" d="M368 180V212"/><path class="rl-symbol-line" d="M368 190L392 176M368 202L392 216m-11 -1l11 1l-5 -9"/><path class="rl-wire" d="M392 216V318"/><text class="rl-caption" x="338" y="188">b</text><text class="rl-caption" x="404" y="172">c</text><text class="rl-caption" x="404" y="234">e</text><text class="rl-caption" x="416" y="202">VT</text>
        ${part("load", load, "g")}${part("baseText", s.base ? `<text class="rl-force-text" x="300" y="306">U = ${volts.toFixed(2)} V</text>` : "", "g")}
      </svg>`;
    },
    panel(c) {
      const { s, p1, p2, setup: { aim } } = c, off = s.power || s.base;
      return `${part("wireBox", `<h4>1. 连接电路</h4>${s.base ? "" : `${wide(row("place", "光敏电阻接在", [["low", "基极与电源负极之间"], ["high", "电源正极与基极之间"]], s.place, off))}${wide(p1 === 1 ? row("guard", "限流电阻 R₂", [["yes", "和 LED 串联"], ["no", "不接"]], s.guard, off) : row("guard", "二极管 D", [["yes", "反向并联在线圈两端"], ["no", "不接"]], s.guard, off))}<div class="rl-actions rl-submit">${button("power", s.power ? "断开电源" : "检查后接通电源", { primary: !s.power || s.place === "high" })}</div>`}`)}
        ${Explore.noteBox(s)}
        ${part("baseBox", Explore.step("2. 看白天基极的电压", s.power && s.place === "low", s.base ? "" : `<p class="rl-help" data-no-formula>可调电阻 R₁ = ${START_R} kΩ，这时光敏电阻的阻值是 2 kΩ，电源电压 ${SUPPLY} V。基极电流很小，可以忽略。算出基极与负极之间的电压，保留两位小数。</p>${Explore.calcForm("base", { label: "U", unit: "V" })}`, "接对电路以后再算。"))}
        ${Explore.noteBox(s, "note-calc")}
        ${part("runBox", Explore.step("3. 调光照，调 R₁", s.base, `<p class="rl-help">要求：${["傍晚", "天更暗时"][p2 - 1]}，照度降到约 ${aim} lx 时亮。</p>`, "算出电压以后再调。"))}
        ${part("lightSlide", s.base ? slider("light", "光照", { min: 20, max: 100, value: s.light, disabled: s.solved }) : "")}
        ${part("r1Slide", s.base ? slider("r1", "R₁", { min: 5, max: 51, value: s.r1, disabled: s.solved }) : "")}
        ${part("r1Text", s.base ? `<p class="rl-help rl-tip">R₁ = ${s.r1} kΩ，照度约 ${luxText(lux(s.light))} lx。</p>` : "")}
        ${Explore.noteBox(s, "note-run")}
        ${part("record", s.rows.length ? Explore.table(["R₁/kΩ", "亮灯时的照度/lx"], s.rows.map(item => [item.r1, `约 ${luxText(item.at)}`])) : "")}`;
    },
    solution: ({ s, p1, setup: { aim } }) => { const best = bestRow(s, aim); return `天变暗时，光敏电阻的阻值变大，基极电压升高，达到约 ${TURN_ON} V 时三极管导通，${p1 === 1 ? "发光二极管发光" : "继电器吸合，小灯泡发光"}；天亮时相反。R₁ 越大，天越暗才亮，这次 R₁ 约为 ${best ? best.r1 : "—"} kΩ。光敏电阻是传感器，三极管作电子开关${p1 === 2 ? "，二极管 D 给继电器断电时的自感电流提供通路，保护三极管" : ""}。`; },
    law: "光照 → 电阻 → 电压 → 通断",
    facts: ({ s, setup: { aim } }) => [["R₁", `约 ${bestRow(s, aim)?.r1 ?? "—"} kΩ`], ["亮灯时的照度", `约 ${aim} lx`]],
    intro: "先接好电路，再改变光照、调节 R₁，使灯在合适的时候自动亮。",
    how: "光敏电阻与 R₁ 串联分压", howDetail: `基极电压达到约 ${TURN_ON} V 时，三极管导通`,
    readout: "天暗时亮，天亮时灭",
    context: ({ s, p1, setup: { aim } }) => `学生在制作“光控开关”，用${LOADS[p1 - 1]}模仿路灯，要求照度降到约 ${aim} lx 时亮，数据是模拟的。光敏电阻${s.place === "low" ? "接在基极与负极之间" : s.place === "high" ? "接在正极与基极之间（接反了）" : "还没有接"}；${s.rows.length ? `已试：${s.rows.map(item => `R1=${item.r1}kΩ 时约 ${luxText(item.at)} lx 亮`).join("；")}` : "还没有调节"}。`,
    copy: model => ({
      steps: [
        ["连接电路", model.p1 === 1 ? "R₁ 与光敏电阻串联，中间接三极管的基极；发光二极管串联限流电阻，接集电极" : "R₁ 与光敏电阻串联，中间接三极管的基极；继电器线圈接集电极，触点控制小灯泡", "三极管的 e、b、c 三个极不能接错。"],
        ["白天不亮", "在较强的光照下，基极电压低，三极管不导通", "电压由两个电阻的比例决定。"],
        ["调节 R₁", "慢慢减弱光照，看灯在什么照度时亮，再调节 R₁", "一次只调一个。"],
        ["总结原理", model.s.solved ? model.conclusion : "说出光照的变化怎样一步步变成灯的亮灭", "把传感器、控制电路、执行装置分开来说。"]
      ],
      mentor: "灯自己发出的光照到<strong>光敏电阻</strong>上，会出现什么问题？",
      hint: "小提示：灯一亮，照度就变大，电路又会让灯<strong>熄灭</strong>。",
      challenge: model.p2 === 1 ? "试试看：换成<strong>天更暗才亮</strong>，R₁ 要调大还是调小？" : "试试看：换成<strong>傍晚就亮</strong>，R₁ 要调大还是调小？"
    })
  };

  kit.register({ [resistorLab.id]: Explore.define(resistorLab), [doorLab.id]: Explore.define(doorLab), [lightLab.id]: Explore.define(lightLab) });
  window.MasterLabSensor = Object.freeze({ resistor: resistorLab, door: doorLab, light: lightLab, KINDS, TIMES, ohmOf, fitsDial, alarmNow, reedClosed, rightWire, MAGNETS, lux, photo, baseVolts, lightAt, lampNow, AIMS, TURN_ON, START_R });
})();
