/* 初中电学探究实验（2026-12-21）：串联、并联电路中电流和电压的规律。
   教材依据：人教版九年级全一册第十五章第5节（60–62 页）、第十六章第2节（72–74 页）。
   教材用规格不同的两只小灯泡，把电表依次接在不同位置；这里把几次测量的示数画在同一张电路图上。
   灯泡按定值电阻模拟，不出现新教材没有讲的“总电阻”。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  if (!kit) return;
  const { fmt, fmtInput, eq, about, mark, miss, fact, tokensOf, lastLabel, n2, diagram, dimension, caption, shell } = kit.helpers;
  const refs = [
    { book: "人教版 物理 九年级全一册", edition: "2024 年审核通过", chapter: "第十五章 电流和电路", section: "第5节 串、并联电路中电流的规律", pages: [60, 61, 62] },
    { book: "人教版 物理 九年级全一册", edition: "2024 年审核通过", chapter: "第十六章 电压 电阻", section: "第2节 串、并联电路中电压的规律", pages: [72, 73, 74] }
  ];

  const meter = (x, y, point, value, side = "below") => `<circle cx="${x}" cy="${y}" r="23" fill="#fff" stroke="#17365f" stroke-width="2.4"/><text class="dg-label" x="${x}" y="${y + 7}" text-anchor="middle">A</text>
    ${side === "below"
      ? `<text class="dg-value-text" x="${x}" y="${y + 50}" text-anchor="middle">${eq(value)} ${fmt(value, 3)} A</text><text class="dg-small" x="${x}" y="${y - 32}" text-anchor="middle">${point}</text>`
      : `<text class="dg-value-text" x="${x - 34}" y="${y + 7}" text-anchor="end">${eq(value)} ${fmt(value, 3)} A</text><text class="dg-small" x="${x + 34}" y="${y + 7}">${point}</text>`}`;
  // 灯泡亮度按实际功率示意
  const lamp = (x, y, name, power) => `<circle cx="${x}" cy="${y}" r="34" fill="rgba(255,196,60,${n2(Math.min(0.5, power * 0.9))})"/><circle cx="${x}" cy="${y}" r="21" fill="#fff" stroke="#17365f" stroke-width="2.4"/><path d="M${x - 15} ${y - 15}L${x + 15} ${y + 15}M${x + 15} ${y - 15}L${x - 15} ${y + 15}" stroke="#17365f" stroke-width="2.4"/><text class="dg-label" x="${x}" y="${y + 50}" text-anchor="middle">${name}</text>`;
  const cell = (x, y) => `<rect x="${x - 9}" y="${y - 22}" width="18" height="44" fill="#f3f8fe"/><line x1="${x - 8}" y1="${y - 20}" x2="${x - 8}" y2="${y + 20}" stroke="#17365f" stroke-width="2.6"/><line x1="${x + 8}" y1="${y - 10}" x2="${x + 8}" y2="${y + 10}" stroke="#17365f" stroke-width="5"/>`;
  const closedSwitch = (x, y) => `<rect x="${x - 24}" y="${y - 6}" width="48" height="12" fill="#f3f8fe"/><circle cx="${x - 24}" cy="${y}" r="4" fill="#fff" stroke="#17365f" stroke-width="2.2"/><circle cx="${x + 24}" cy="${y}" r="4" fill="#fff" stroke="#17365f" stroke-width="2.2"/><path d="M${x - 20} ${y}L${x + 20} ${y - 3}" stroke="#17365f" stroke-width="2.6"/><text class="dg-small" x="${x}" y="${y + 28}" text-anchor="middle">S</text>`;
  const volts = (x1, x2, y, text) => `<path class="dg-extension" d="M${x1} ${y}V${y + 16}M${x2} ${y}V${y + 16}" fill="none"/>${dimension(x1, y, x2, y, "", 0, 0)}<text class="dg-label dg-green" x="${(x1 + x2) / 2}" y="${y - 10}" text-anchor="middle">${text}</text>`;

  // 只接“探究规律”的题：不给数值，或写明两只小灯泡的电阻和电源电压；数值计算题仍由原来的串联、并联实验接
  const lawValues = (word, need) => (source, tokens) => {
    const focus = /电压/.test(source) && !/电流/.test(source) ? "voltage" : /电流/.test(source) && !/电压(?!为)/.test(source.replace(/电源电压/g, "")) ? "current" : "both";
    if (!tokens.length) return { ok: true, p1: 10, p2: 5, fixed: { u: 3, focus } };
    const ohms = tokensOf(tokens, "resistance");
    const u = tokensOf(tokens, "voltage");
    if (ohms.length !== 2 || u.length !== 1 || !/灯/.test(source)) return miss(need);
    const label = token => source.slice(token.index, token.index + 24).match(/L\s*([12])/)?.[1] || lastLabel(source, token, /L1|L2/, 12).slice(1);
    const first = ohms.find(token => label(token) === "1");
    const second = ohms.find(token => label(token) === "2");
    if (!first || !second || first === second) return miss(need);
    return { ok: true, p1: first.value, p2: second.value, fixed: { u: u[0].value, focus } };
  };
  const lawStrict = (word, other, need) => ({
    intent: {
      require: [new RegExp(word), /电流|电压/, /探究|实验|规律|关系|比较/],
      forbid: [new RegExp(other), /为什么|原因|故障|短路|断路|滑动变阻器|滑片|功率|电能|电热|发光|亮度|更亮|熄灭|三只|三个灯|量程|如图|表中|误差|内阻|电动势|电池组|电池串联|串联电池|之比|步骤|器材/]
    },
    sameConditions: true,
    preciseParams: true,
    caps: [[1, 100], [1, 100]],
    fixedDefaults: { u: 3, focus: "both" },
    checkFixed: fixed => fixed.u < 1 || fixed.u > 12 ? `识别到电源电压为 ${fmtInput(fixed.u)}V，超出当前演示范围（1–12V）。` : "",
    values: lawValues(word, need),
    used: (r1, r2, fixed) => [{ cls: "resistance", value: r1 }, { cls: "resistance", value: r2 }, { cls: "voltage", value: fixed.u }],
    asks: { supported: /电流|电压|关系|规律/, unsupported: /电阻|功率/ }
  });
  const FOCUS = { current: "各处的电流", voltage: "用电器两端的电压与电源两端电压的关系", both: "各处的电流、用电器两端的电压与电源两端电压的关系" };
  const lampParams = [
    { label: "灯泡 L₁ 电阻", desc: "换用不同规格的小灯泡", unit: "Ω", min: 2, max: 20, step: 1, value: 10 },
    { label: "灯泡 L₂ 电阻", desc: "换用不同规格的小灯泡", unit: "Ω", min: 2, max: 20, step: 1, value: 5 }
  ];
  // 题目开头要跟着所问内容变：写死“电流、电压”会让只问电流的题在拖动滑块后变成两个都问，分享链接就恢复不了
  const TOPIC = { current: "电流", voltage: "电压", both: "电流、电压" };
  const lawQuestion = word => (r1, r2, fixed = {}) => `探究${word}电路中${TOPIC[fixed.focus || "both"]}的规律：把 ${fmtInput(r1)}Ω 的小灯泡 L1 和 ${fmtInput(r2)}Ω 的小灯泡 L2 ${word}接在 ${fmtInput(fixed.u ?? 3)}V 电源上，比较${FOCUS[fixed.focus || "both"]}。`;
  const lawGiven = word => (r1, r2, fixed = {}) => `小灯泡 L₁ ${fmtInput(r1)}Ω、L₂ ${fmtInput(r2)}Ω ${word}，电源电压 U = ${fmtInput(fixed.u ?? 3)}V（灯泡按定值电阻模拟）`;
  const amp = value => `${mark(value)}${fmt(value, 3)} A`;
  const volt = value => `${mark(value)}${fmt(value, 2)} V`;

  /* ---------- 串联 ---------- */
  const SERIES_NEED = "探究串联电路规律时可以不给数值，例如：探究串联电路中各处电流的关系。要给数值就写清两只小灯泡 L1、L2 的电阻和电源电压。";
  function seriesDiagram(model) {
    const { current, v1, v2, u } = model;
    return diagram("dg-series-laws", `两只小灯泡串联：A、B、C 三处电流都是 ${fmt(current, 3)} 安；L1 两端 ${fmt(v1, 2)} 伏，L2 两端 ${fmt(v2, 2)} 伏，电源两端 ${fmt(u, 2)} 伏`, `
      <path d="M90 166H670V328H90Z" fill="none" stroke="#17365f" stroke-width="2.6"/>
      ${caption("串联：电流处处相等；U = U₁ + U₂", 380, 34)}
      ${volts(238, 338, 100, `U₁ ${eq(v1)} ${fmt(v1, 2)} V`)}${volts(478, 578, 100, `U₂ ${eq(v2)} ${fmt(v2, 2)} V`)}
      ${meter(168, 166, "A 处", current)}${lamp(288, 166, "L₁", current * v1)}${meter(408, 166, "B 处", current)}${lamp(528, 166, "L₂", current * v2)}
      ${meter(670, 246, "C 处", current, "side")}
      ${closedSwitch(210, 328)}${cell(380, 328)}
      <text class="dg-label dg-green" x="380" y="378" text-anchor="middle">电源两端 U = ${fmt(u, 2)} V</text>
      <text class="dg-note" x="748" y="410" text-anchor="end">教材中电流表依次接在 A、B、C 三处，这里把三次示数画在一起</text>`, 760, 420);
  }

  const seriesLaws = {
    id: "seriesLaws",
    subject: "物理",
    level: "junior",
    menuTitle: "串联电路的电流与电压",
    menuMeta: "电流处处相等 · U = U₁ + U₂",
    stage: "初中核心",
    block: "电学",
    title: "探究串联电路中电流、电压的规律",
    textbook: refs,
    defaults: [10, 5],
    keywords: /串联/,
    params: lampParams.map(param => ({ ...param })),
    strict: lawStrict("串联", "并联", SERIES_NEED),
    failMessage: SERIES_NEED,
    question: lawQuestion("串联"),
    given: lawGiven("串联"),
    model: (r1, r2, fixed = {}) => {
      const u = fixed.u ?? 3;
      const current = u / (r1 + r2);
      const v1 = current * r1;
      const v2 = current * r2;
      return {
        current, v1, v2, u,
        visual: "visual-series-laws",
        metrics: [r1, r2, current],
        metricUnit: "A",
        facts: [fact("A、B、C 各处电流", amp(current)), fact("L₁ 两端电压 U₁", volt(v1)), fact("L₂ 两端电压 U₂", volt(v2))],
        conclusion: `A、B、C 三处的电流都是${about(current) ? "约" : ""} ${fmt(current, 3)}A，串联电路中电流处处相等；U₁ ${eq(v1)} ${fmt(v1, 2)}V、U₂ ${eq(v2)} ${fmt(v2, 2)}V，加起来等于电源两端电压 ${fmt(u, 2)}V。`,
        formula: "I_A = I_B = I_C；U = U₁ + U₂",
        formulaDetail: `U₁ + U₂ ${eq(v1) === "=" && eq(v2) === "=" ? "=" : "≈"} ${fmt(v1, 2)} V + ${fmt(v2, 2)} V = ${fmt(u, 2)} V`,
        readout: `I ${eq(current)} ${fmt(current, 3)} A`,
        badge: "串联电路的规律"
      };
    },
    visual: model => shell(model, seriesDiagram(model)),
    recognition: model => `串联电路的规律｜I ${eq(model.current)} ${fmt(model.current, 3)} A｜${model.formulaDetail}`,
    copy: model => ({
      steps: [
        ["设计电路", "两只规格不同的小灯泡串联", "把电流表依次接在 A、B、C 三处；把电压表依次接在 L₁、L₂ 和电源两端。"],
        ["记录电流", `三处示数都是 ${amp(model.current)}`, "串联电路只有一条电流路径。"],
        ["记录电压", model.formulaDetail, "灯泡按定值电阻模拟，示数由欧姆定律算出。"],
        ["得出结论", "电流处处相等；电源电压等于各灯泡两端电压之和", "换用不同规格的灯泡再测几次，结论不变，才有普遍性。"]
      ],
      mentor: "为什么两只小灯泡要选<strong>规格不同</strong>的？",
      hint: "小提示：如果两只灯泡完全相同，U₁ 和 U₂ 总相等，容易得出<strong>错误</strong>的规律。",
      challenge: "试试看：把 L₁ 换成电阻更大的灯泡，看 <strong>U₁ 与 U₂ 之和</strong>变不变。"
    })
  };

  /* ---------- 并联 ---------- */
  const PARALLEL_NEED = "探究并联电路规律时可以不给数值，例如：探究并联电路中干路电流与各支路电流的关系。要给数值就写清两只小灯泡 L1、L2 的电阻和电源电压。";
  function parallelDiagram(model) {
    const { i1, i2, current, u } = model;
    return diagram("dg-parallel-laws", `两只小灯泡并联：支路电流 ${fmt(i1, 3)} 安和 ${fmt(i2, 3)} 安，干路电流 ${fmt(current, 3)} 安；各支路两端电压都等于电源电压 ${fmt(u, 2)} 伏`, `
      <path d="M96 88H664V316H96ZM96 206H664" fill="none" stroke="#17365f" stroke-width="2.6"/>
      <circle cx="96" cy="206" r="5" fill="#17365f"/><circle cx="664" cy="206" r="5" fill="#17365f"/>
      ${caption("并联：I = I_A + I_B；U₁ = U₂ = U", 330, 30)}
      ${closedSwitch(210, 88)}${cell(380, 88)}
      <text class="dg-label dg-green" x="380" y="142" text-anchor="middle">电源两端 U = ${fmt(u, 2)} V</text>
      ${meter(560, 88, "干路 C", current)}
      ${meter(200, 206, "支路 A", i1)}${lamp(400, 206, "L₁", i1 * u)}<text class="dg-label dg-green" x="448" y="194">U₁ = ${fmt(u, 2)} V</text>
      ${meter(200, 316, "支路 B", i2)}${lamp(400, 316, "L₂", i2 * u)}<text class="dg-label dg-green" x="448" y="304">U₂ = ${fmt(u, 2)} V</text>
      <text class="dg-note" x="748" y="410" text-anchor="end">教材中电表依次接在不同位置，这里把几次示数画在一起</text>`, 760, 420);
  }

  const parallelLaws = {
    id: "parallelLaws",
    subject: "物理",
    level: "junior",
    menuTitle: "并联电路的电流与电压",
    menuMeta: "干路电流等于支路电流之和 · U₁ = U₂ = U",
    stage: "初中核心",
    block: "电学",
    title: "探究并联电路中电流、电压的规律",
    textbook: refs,
    defaults: [10, 5],
    keywords: /并联/,
    params: lampParams.map(param => ({ ...param })),
    strict: lawStrict("并联", "串联", PARALLEL_NEED),
    failMessage: PARALLEL_NEED,
    question: lawQuestion("并联"),
    given: lawGiven("并联"),
    model: (r1, r2, fixed = {}) => {
      const u = fixed.u ?? 3;
      const i1 = u / r1;
      const i2 = u / r2;
      const current = i1 + i2;
      const exact = eq(i1) === "=" && eq(i2) === "=";
      return {
        i1, i2, current, u,
        visual: "visual-parallel-laws",
        metrics: [r1, r2, current],
        metricUnit: "A",
        facts: [fact("干路电流 I", amp(current)), fact("支路电流", `I_A ${eq(i1)} ${fmt(i1, 3)} A；I_B ${eq(i2)} ${fmt(i2, 3)} A`), fact("各支路两端电压", `U₁ = U₂ = ${fmt(u, 2)} V`)],
        conclusion: `支路电流 I_A ${eq(i1)} ${fmt(i1, 3)}A、I_B ${eq(i2)} ${fmt(i2, 3)}A，干路电流 I ${eq(current)} ${fmt(current, 3)}A，等于各支路电流之和；两只灯泡两端的电压都等于电源两端电压 ${fmt(u, 2)}V。`,
        formula: "I = I_A + I_B；U₁ = U₂ = U",
        formulaDetail: `I = I_A + I_B ${exact ? "=" : "≈"} ${fmt(i1, 3)} A + ${fmt(i2, 3)} A ${eq(current)} ${fmt(current, 3)} A`,
        readout: `I ${eq(current)} ${fmt(current, 3)} A`,
        badge: "并联电路的规律"
      };
    },
    visual: model => shell(model, parallelDiagram(model)),
    recognition: model => `并联电路的规律｜${model.formulaDetail}`,
    copy: model => ({
      steps: [
        ["设计电路", "两只规格不同的小灯泡并联", "把电流表依次接在两条支路和干路；把电压表依次接在 L₁、L₂ 和电源两端。"],
        ["记录电流", model.formulaDetail, "灯泡按定值电阻模拟，示数由欧姆定律算出。"],
        ["记录电压", `U₁ = U₂ = U = ${fmt(model.u, 2)} V`, "三次测量的示数相等。"],
        ["得出结论", "干路电流等于各支路电流之和；各支路两端电压等于电源两端电压", "换用不同规格的灯泡再测几次，结论不变，才有普遍性。"]
      ],
      mentor: "如果两只灯泡规格<strong>完全相同</strong>，只测一次，可能得出什么不恰当的结论？",
      hint: "小提示：比较干路 C 的示数和两条支路示数之<strong>和</strong>。",
      challenge: "试试看：只换掉 L₁，看 <strong>L₂ 所在支路</strong>的电流变不变。"
    })
  };

  kit.register({ seriesLaws, parallelLaws });
})();
