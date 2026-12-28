/* 初中“质量与密度”学生实验（2026-12-21）：质量与体积的关系、测量固体的密度、测量盐水的密度。
   教材依据：人教版八年级上册第六章第2节（144–147 页）、第3节（149–150 页）。物质密度取自第 146 页密度表。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  if (!kit) return;
  const { clamp, fmt, fmtInput, eq, about, mark, miss, fact, tokensOf, leadOf, lastLabel, n2, diagram, dimension, caption, shell } = kit.helpers;
  const book = (section, pages) => [{ book: "人教版 物理 八年级上册", edition: "2024 年审核通过", chapter: "第六章 质量与密度", section, pages }];

  // 量筒：底边在 base，最大测量值 max（mL），液面在 level；stone 为真时底部放一个石块
  function cylinder(x, base, height, max, level, stone = false) {
    const y = value => base - (height * value) / max;
    const ticks = Array.from({ length: 11 }, (_, index) => {
      const at = y((max * index) / 10);
      return `<line x1="${x + 26 - (index % 2 ? 10 : 16)}" y1="${n2(at)}" x2="${x + 26}" y2="${n2(at)}" stroke="#4f6482" stroke-width="1.3"/>${index % 2 ? "" : `<text class="dg-scale-num" x="${x + 34}" y="${n2(index ? at + 5 : at)}">${fmt((max * index) / 10)}</text>`}`;
    }).join("");
    return `<rect x="${x - 26}" y="${n2(y(level))}" width="52" height="${n2(base - y(level))}" fill="rgba(96,165,224,.42)"/>
      ${stone ? `<path d="M${x - 17} ${base - 2}l-3 -13 10 -11 16 1 10 11 -4 12Z" fill="#a79a86" stroke="#6d6250" stroke-width="1.6"/><line class="dg-string" x1="${x - 2}" y1="${base - 26}" x2="${x - 2}" y2="${base - height - 34}"/>` : ""}
      <path class="dg-glass" d="M${x - 26} ${base - height - 16}V${base}H${x + 26}V${base - height - 16}"/>
      <path d="M${x - 34} ${base + 9}H${x + 34}" stroke="#6f8fb4" stroke-width="6" stroke-linecap="round"/>
      <line x1="${x - 26}" y1="${n2(y(level))}" x2="${x + 26}" y2="${n2(y(level))}" stroke="#2563c9" stroke-width="2.4"/>${ticks}`;
  }

  // 托盘天平：物体放左盘，砝码放右盘，横梁水平；left 为左盘上物体的图形（以盘面中点为原点）
  function balance(cx, base, left, text) {
    const beam = base - 66;
    return `<path d="M${cx - 66} ${base}H${cx + 66}V${base - 12}H${cx - 66}Z" fill="#9fb1c8" stroke="#5d7290" stroke-width="1.6"/>
      <path d="M${cx - 5} ${base - 12}V${beam}H${cx + 5}V${base - 12}Z" fill="#c3cedc" stroke="#5d7290" stroke-width="1.4"/>
      <line x1="${cx - 70}" y1="${beam}" x2="${cx + 70}" y2="${beam}" stroke="#37475f" stroke-width="4" stroke-linecap="round"/>
      <line x1="${cx}" y1="${beam}" x2="${cx}" y2="${beam + 40}" stroke="#d9412f" stroke-width="2"/>
      ${[-1, 1].map(side => `<line x1="${cx + side * 64}" y1="${beam}" x2="${cx + side * 64}" y2="${beam - 14}" stroke="#37475f" stroke-width="2.4"/><path d="M${cx + side * 64 - 42} ${beam - 14}H${cx + side * 64 + 42}L${cx + side * 64 + 34} ${beam - 8}H${cx + side * 64 - 34}Z" fill="#dfe7f1" stroke="#37475f" stroke-width="1.6"/>`).join("")}
      <g transform="translate(${cx - 64} ${beam - 14})">${left}</g>
      <g transform="translate(${cx + 64} ${beam - 14})"><path d="M-24 0V-20H-10V0ZM-5 0V-28H12V0ZM17 0V-13H27V0Z" fill="#c9a24e" stroke="#7d5d1f" stroke-width="1.4"/></g>
      <text class="dg-value-text" x="${cx}" y="${base + 26}" text-anchor="middle">${text}</text>`;
  }
  const STONE = `<path d="M-22 0l-4 -17 13 -15 21 2 14 14 -5 16Z" fill="#a79a86" stroke="#6d6250" stroke-width="1.6"/>`;
  // 烧杯：level 为液面高度占杯高的比例
  const beaker = level => `<path d="M-24 ${n2(-44 * level)}H24V-2H-24Z" fill="rgba(96,165,224,.5)"/><path class="dg-glass" d="M-26 -50V-1H26V-50"/>`;
  const densityText = rho => `${mark(rho)}${fmt(rho, 2)} g/cm³`;
  const siText = rho => `${mark(rho)}${fmt(rho, 2)}×10³ kg/m³`;
  // 含 m / V 的一行会排成竖分式，要多留一点高度
  const table = (x, y, w, lines) => {
    let at = 0;
    const rows = lines.map(line => {
      const tall = / \/ /.test(line.text);
      at += tall ? 38 : 30;
      const baseline = at - (tall ? 6 : 0);
      if (tall) at += 6;
      return `<text x="12" y="${baseline}"${line.strong ? ' class="dg-value-text"' : ""}>${line.text}</text>`;
    });
    return `<g class="dg-table" transform="translate(${x} ${y})"><rect width="${w}" height="${at + 14}" rx="10"/>${rows.join("")}</g>`;
  };

  /* ---------- 质量与体积的关系（144–145 页） ---------- */
  const SOLIDS = Object.freeze([
    Object.freeze({ name: "铝块", rho: 2.7, fill: "#c9d0d9", edge: "#6d7886", top: 300 }),
    Object.freeze({ name: "铁块", rho: 7.9, fill: "#8d97a4", edge: "#4b5563", top: 800 }),
    Object.freeze({ name: "干松木块", rho: 0.5, fill: "#dcb877", edge: "#8a6a3a", top: 60 })
  ]);
  const solidOf = index => SOLIDS[clamp(Math.round(Number(index) || 1), 1, SOLIDS.length) - 1];
  const RATIO_NEED = "这个实验用铝块、铁块或干松木块，体积 10–100cm³，例如：探究质量与体积的关系，取体积为 60cm³ 的铝块，求它的质量。";

  function ratioDiagram(model) {
    const [volume, , mass] = model.metrics;
    const solid = model.solid;
    const x0 = 356; const y0 = 336; const w = 340; const h = 252;
    const fx = value => x0 + (w * value) / 100;
    const fy = value => y0 - (h * value) / solid.top;
    const side = 20 + 34 * Math.cbrt(volume / 100);
    const cube = `<path d="M${n2(-side / 2)} 0V${n2(-side)}l${n2(side * 0.28)} ${n2(-side * 0.24)}h${n2(side)}V${n2(-side * 0.24)}l${n2(-side * 0.28)} ${n2(side * 0.24)}Z" fill="${solid.fill}" stroke="${solid.edge}" stroke-width="1.6" stroke-linejoin="round"/><path d="M${n2(-side / 2)} ${n2(-side)}h${n2(side)}V0m0 ${n2(-side)}l${n2(side * 0.28)} ${n2(-side * 0.24)}" fill="none" stroke="${solid.edge}" stroke-width="1.6"/>`;
    const grid = [20, 40, 60, 80, 100].map(value => `<line x1="${fx(value)}" y1="${y0}" x2="${fx(value)}" y2="${y0 - 5}" stroke="#445a78" stroke-width="1.2"/><text class="dg-scale-num" x="${fx(value)}" y="${y0 + 19}" text-anchor="middle">${value}</text>`).join("")
      + [1, 2, 3, 4].map(step => `<line x1="${x0}" y1="${fy((solid.top * step) / 4)}" x2="${x0 + w}" y2="${fy((solid.top * step) / 4)}" stroke="#d5e0ee" stroke-width="1"/><text class="dg-scale-num" x="${x0 - 8}" y="${fy((solid.top * step) / 4) + 5}" text-anchor="end">${fmt((solid.top * step) / 4)}</text>`).join("");
    const dots = [20, 40, 60, 80, 100].map(value => `<circle cx="${fx(value)}" cy="${n2(fy(solid.rho * value))}" r="4" fill="#fff" stroke="#2563c9" stroke-width="2"/>`).join("");
    return diagram("dg-mass-volume", `${solid.name}体积 ${fmt(volume)} 立方厘米，质量 ${fmt(mass, 1)} 克；质量与体积的关系图像是过原点的直线`, `
      ${caption("同种物质：质量与体积成正比", 520, 32)}
      ${balance(150, 246, cube, `m ${eq(mass)} ${fmt(mass, 1)} g`)}
      <text class="dg-label" x="150" y="50" text-anchor="middle">${solid.name}</text><text class="dg-small" x="150" y="76" text-anchor="middle">V = ${fmt(volume)} cm³</text>
      <g class="dg-table" transform="translate(22 294)"><rect width="258" height="98" rx="10"/>
        <text x="12" y="28">质量与体积之比 / (g/cm³)</text>
        ${SOLIDS.map((item, index) => `<text x="${14 + index * 78}" y="56"${item === solid ? ' class="dg-value-text"' : ""}>${item.name.replace("干松木块", "松木")}</text><text x="${14 + index * 78}" y="84"${item === solid ? ' class="dg-value-text"' : ""}>${item.rho}</text>`).join("")}</g>
      ${grid}
      <line class="dg-ink-force" x1="${x0}" y1="${y0}" x2="${x0 + w + 22}" y2="${y0}" marker-end="url(#dgArrowInk)"/>
      <line class="dg-ink-force" x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 - h - 18}" marker-end="url(#dgArrowInk)"/>
      <text class="dg-dim-text" data-no-formula x="${x0 + w + 22}" y="${y0 - 10}" text-anchor="end">V/cm³</text><text class="dg-dim-text" data-no-formula x="${x0 + 12}" y="${y0 - h - 8}">m/g</text>
      <line x1="${x0}" y1="${y0}" x2="${fx(100)}" y2="${n2(fy(solid.rho * 100))}" stroke="#2563c9" stroke-width="2.4"/>${dots}
      <path class="dg-extension" d="M${n2(fx(volume))} ${y0}V${n2(fy(mass))}H${x0}" fill="none"/>
      <circle cx="${n2(fx(volume))}" cy="${n2(fy(mass))}" r="6.5" fill="#d9412f"/>
      <text class="dg-note" x="${x0 + w + 22}" y="386" text-anchor="end">图像过原点，是一条直线</text>`, 760, 400);
  }

  const massVolume = {
    id: "massVolume",
    subject: "物理",
    level: "junior",
    menuTitle: "质量与体积之比",
    menuMeta: "m–V 图像 · 同种物质的比值不变",
    stage: "初中核心",
    block: "力学",
    title: "质量与体积之比：m / V",
    textbook: book("第2节 密度", [144, 145, 146]),
    defaults: [40, 1],
    keywords: /质量.{0,6}体积|体积.{0,6}质量/,
    params: [
      { label: "体积 V", desc: "换用大小不同的物体", unit: "cm³", min: 10, max: 100, step: 10, value: 40 },
      { label: "物质", desc: "换用不同物质的物体", unit: "", min: 1, max: 3, step: 1, value: 1, valueText: value => solidOf(value).name, control: "select", options: SOLIDS.map((item, index) => ({ value: index + 1, label: item.name })) }
    ],
    strict: {
      intent: { require: [/质量/, /体积/, /探究|实验|关系/], forbid: [/浮力|压强|气体|溶|液体|水|空心|混合|反应|量筒|如图|表中|化学|生成/] },
      sameConditions: true,
      values(source, tokens) {
        const named = SOLIDS.filter(item => source.includes(item.name.replace("块", "").replace("干", "")));
        if (!tokens.length) return miss(RATIO_NEED); // 不给数值的“探究……”由 physics-inquiry-labs.js 动手做
        const volumes = tokensOf(tokens, "volume");
        if (volumes.length !== 1 || named.length !== 1) return miss(RATIO_NEED);
        return { ok: true, p1: volumes[0].value, p2: SOLIDS.indexOf(named[0]) + 1 };
      },
      used: volume => [{ cls: "volume", value: volume }],
      asks: { supported: /质量|比值|之比|关系|正比/, unsupported: /体积(?:是|为)?多|重力|密度(?:是|为)?多/ }
    },
    failMessage: RATIO_NEED,
    question: (volume, index) => `探究同种物质的质量与体积的关系：取体积为 ${fmtInput(volume)}cm³ 的${solidOf(index).name}，求它的质量以及质量与体积之比。`,
    given: (volume, index) => `${solidOf(index).name}，体积 V = ${fmtInput(volume)}cm³；ρ = ${solidOf(index).rho}×10³kg/m³（教材密度表）`,
    model: (volume, index) => {
      const solid = solidOf(index);
      const mass = solid.rho * volume;
      return {
        solid,
        visual: "visual-mass-volume",
        metrics: [volume, solid.name, mass],
        metricUnit: "g",
        facts: [fact("质量 m", `${mark(mass)}${fmt(mass, 1)} g`), fact("质量与体积之比", `m / V = ${solid.rho} g/cm³`), fact("规律", "同种物质，比值不变")],
        conclusion: `${solid.name}的体积为 ${fmt(volume)}cm³ 时，质量${about(mass) ? "约为" : "为"} ${fmt(mass, 1)}g。改变体积，质量与体积之比始终是 ${solid.rho}g/cm³：同种物质的质量与体积成正比；换一种物质，比值一般不同。`,
        formula: "m / V = 定值（同种物质）",
        formulaDetail: `m / V = ${fmt(mass, 1)} g ÷ ${fmt(volume)} cm³ = ${solid.rho} g/cm³`,
        readout: `m ${eq(mass)} ${fmt(mass, 1)} g`,
        badge: "m–V 图像"
      };
    },
    visual: model => shell(model, ratioDiagram(model)),
    recognition: model => `质量与体积的关系｜${model.formulaDetail}`,
    copy: model => ({
      steps: [
        ["实验思路", "取大小不同的同种物质的物体", "用天平测质量，再设法得到体积。"],
        ["记录数据", model.formulaDetail, "质量由教材密度表的数据算出，是模拟读数。"],
        ["画图像", "以体积 V 为横坐标、质量 m 为纵坐标描点", "看这些点是否大致在一条过原点的直线上。"],
        ["得出结论", "同种物质的质量与体积成正比", "质量与体积之比叫作这种物质的密度。"]
      ],
      mentor: "为什么要取<strong>几个大小不同</strong>的同种物体来测，只测一个行不行？",
      hint: "小提示：看图像上的点是不是在同一条<strong>过原点的直线</strong>上。",
      challenge: "试试看：体积不变，把铝块换成<strong>铁块</strong>，质量与体积之比变不变？"
    })
  };

  /* ---------- 测量固体的密度（150 页） ---------- */
  const SOLID_NEED = "测固体的密度需要质量和体积，例如：小石块的质量为 52g，量筒中原有 60mL 水，放入小石块后水面升到 80mL，求小石块的密度。";
  const CYLINDERS = [50, 100, 250, 500, 1000, 2500, 5000];

  function solidDiagram(model) {
    const { v1, volume, mass, rho, max } = model;
    return diagram("dg-solid-density", `天平测得质量 ${fmt(mass, 2)} 克；量筒水面从 ${fmt(v1, 1)} 升到 ${fmt(v1 + volume, 1)} 毫升，体积 ${fmt(volume, 2)} 立方厘米`, `
      ${caption("天平测质量，量筒测体积：V = V₂ − V₁", 380, 30)}
      ${balance(128, 270, STONE, `m = ${fmt(mass, 2)} g`)}
      ${cylinder(300, 330, 220, max, v1)}
      ${cylinder(456, 330, 220, max, v1 + volume, true)}
      <path d="M368 214H410" stroke="#445a78" stroke-width="2.4" marker-end="url(#dgArrowInk)"/>
      <text class="dg-dim-text" x="306" y="370" text-anchor="middle">V₁ = ${fmt(v1, 1)} mL</text>
      <text class="dg-dim-text" x="462" y="370" text-anchor="middle">V₂ = ${fmt(v1 + volume, 1)} mL</text>
      <text class="dg-small" x="300" y="398" text-anchor="middle">放入前${model.direct ? "（示意）" : ""}</text><text class="dg-small" x="462" y="398" text-anchor="middle">浸没后${model.direct ? "（示意）" : ""}</text>
      ${table(548, 116, 200, [{ text: `m = ${fmt(mass, 2)} g` }, { text: "V = V₂ − V₁" }, { text: `  = ${fmt(volume, 2)} cm³` }, { text: "ρ = m / V" }, { text: `${eq(rho)} ${fmt(rho, 2)} g/cm³`, strong: true }])}`, 760, 412);
  }

  const solidDensity = {
    id: "solidDensity",
    subject: "物理",
    level: "junior",
    menuTitle: "测量固体的密度",
    menuMeta: "ρ = m / V · 天平与量筒",
    stage: "初中核心",
    block: "力学",
    title: "测量小石块的密度：天平与量筒",
    textbook: book("第3节 测量液体和固体的密度", [149, 150]),
    defaults: [52, 20],
    keywords: /密度/,
    params: [
      { label: "质量 m", desc: "天平平衡时测得的质量", unit: "g", min: 10, max: 200, step: 1, value: 52 },
      { label: "体积 V", desc: "量筒中水面升高对应的体积", unit: "cm³", min: 5, max: 40, step: 1, value: 20 }
    ],
    strict: {
      intent: {
        require: [/密度/, /石|块|固体|物体|球|柱|正方体|长方体|零件|螺母|金属|矿/],
        forbid: [/盐水|牛奶|酒精|煤油|食用油|植物油|酱油|溶液|蜡|木|冰|泡沫|塑料|空心|漂浮|悬浮|浮力|测力计|压强|溢水|溢出|吸水|剩余|烧杯|合金|混合|气体|变为|增加|减少|切|截|磨|如图|表中|偏大|偏小|误差|半径|边长|棱长|粉|颗粒|米粒|大米|沙/]
      },
      sameConditions: true,
      preciseParams: true,
      caps: [[0.1, 10000], [0.1, 2000]],
      fixedDefaults: { v1: 60, direct: false },
      values(source, tokens) {
        const masses = tokensOf(tokens, "mass");
        const volumes = tokensOf(tokens, "volume");
        if (masses.length !== 1 || volumes.length < 1 || volumes.length > 2) return miss(SOLID_NEED);
        const m = masses[0].value * 1000;
        if (volumes.length === 1) {
          // 直接给出物体的体积；“水面升到 80mL”只有一个读数时求不出体积
          if (/量筒|水面|液面|升高到|升到|上升到/.test(source)) return miss("用量筒测体积要有放入前、浸没后两个读数。");
          return { ok: true, p1: m, p2: volumes[0].value, fixed: { v1: 0, direct: true } };
        }
        if (!/量筒|水面|液面/.test(source)) return miss(SOLID_NEED);
        const [low, high] = volumes.map(token => token.value).sort((a, b) => a - b);
        // “升高了 20mL”给的是体积差，不是读数
        if (volumes.some(token => /(?:升高|上升|增加|增大)了?\s*$/.test(leadOf(source, token, 6))) || !(low > 0 && high > low)) return miss(SOLID_NEED);
        return { ok: true, p1: m, p2: high - low, fixed: { v1: low, direct: false } };
      },
      used: (m, volume, fixed) => fixed.direct
        ? [{ cls: "mass", value: m / 1000 }, { cls: "volume", value: volume }]
        : [{ cls: "mass", value: m / 1000 }, { cls: "volume", value: fixed.v1 }, { cls: "volume", value: fixed.v1 + volume }],
      asks: { supported: /密度|体积|ρ/, unsupported: /质量(?:是|为)?多|重力|什么物质|哪种|什么金属|什么材料|是不是|是否|能否/ }
    },
    failMessage: SOLID_NEED,
    question: (m, volume, fixed = {}) => fixed.direct
      ? `一个物体的质量为 ${fmtInput(m)}g，体积为 ${fmtInput(volume)}cm³，求它的密度。`
      : `用天平测得小石块的质量为 ${fmtInput(m)}g，量筒中原有 ${fmtInput(fixed.v1 ?? 60)}mL 水，放入小石块浸没后水面升到 ${fmtInput((fixed.v1 ?? 60) + volume)}mL，求小石块的密度。`,
    given: (m, volume, fixed = {}) => fixed.direct
      ? `质量 m = ${fmtInput(m)}g，体积 V = ${fmtInput(volume)}cm³`
      : `质量 m = ${fmtInput(m)}g；放入前 V₁ = ${fmtInput(fixed.v1 ?? 60)}mL，浸没后 V₂ = ${fmtInput((fixed.v1 ?? 60) + volume)}mL`,
    model: (m, volume, fixed = {}) => {
      const rho = m / volume;
      const direct = Boolean(fixed.direct);
      // 题目直接给体积时，量筒读数只作示意：选能装下的量筒，原有水量取最大测量值的一半以内
      const max = direct
        ? CYLINDERS.find(value => value >= volume * 2) ?? 5000
        : CYLINDERS.find(value => value >= Math.max(100, (fixed.v1 ?? 60) + volume)) ?? 5000;
      const v1 = direct ? max * 0.4 : fixed.v1 ?? 60;
      return {
        v1, volume, mass: m, rho, max, direct,
        visual: "visual-solid-density",
        metrics: [m, volume, rho],
        metricUnit: "g/cm³",
        facts: [fact("密度 ρ", densityText(rho)), fact("换算单位", siText(rho)), fact("体积 V", `${fmt(volume, 2)} cm³`)],
        conclusion: `${direct ? "" : `体积 V = V₂ − V₁ = ${fmt(volume, 2)}cm³，`}密度${about(rho) ? "约为" : "为"} ${fmt(rho, 2)}g/cm³，即${about(rho) ? "约" : ""} ${fmt(rho, 2)}×10³kg/m³。`,
        formula: "ρ = m / V",
        formulaDetail: `ρ = m / V = ${fmtInput(m)} g ÷ ${fmt(volume, 2)} cm³ ${eq(rho)} ${fmt(rho, 2)} g/cm³`,
        readout: `ρ ${eq(rho)} ${fmt(rho, 2)} g/cm³`,
        badge: "ρ = m / V"
      };
    },
    visual: model => shell(model, solidDiagram(model)),
    recognition: model => `测量固体的密度｜${model.formulaDetail}`,
    copy: () => ({
      mentor: "测质量和测体积，哪一步应该<strong>先</strong>做？如果先测体积，对结果有什么影响？",
      hint: "小提示：先用天平测质量，再放入量筒。石块沾了水再称，质量会<strong>偏大</strong>。",
      challenge: "试试看：质量不变，体积变大，<strong>密度</strong>怎样变化？"
    })
  };

  /* ---------- 测量盐水的密度（149 页） ---------- */
  const BRINE_NEED = "测盐水的密度需要三个量：杯和盐水的总质量、杯和剩余盐水的质量、量筒中盐水的体积，例如：总质量 150g，剩余 95g，倒出的体积 50cm³。";

  function brineDiagram(model) {
    const { m1, m2, volume, mass, rho, max, odd } = model;
    const rest = 0.86 * clamp(m2 / m1, 0.12, 1);
    return diagram("dg-brine-density", `杯和盐水 ${fmt(m1, 2)} 克，倒入量筒 ${fmt(volume, 2)} 立方厘米，杯和剩余盐水 ${fmt(m2, 2)} 克`, `
      ${caption("倒入量筒的盐水：m = m₁ − m₂", 380, 30)}
      ${balance(112, 250, beaker(0.86), `m₁ = ${fmt(m1, 2)} g`)}
      <text class="dg-small" x="112" y="78" text-anchor="middle">① 杯和盐水</text>
      <path d="M196 200H232" stroke="#445a78" stroke-width="2.4" marker-end="url(#dgArrowInk)"/>
      ${cylinder(278, 300, 190, max, volume)}
      <text class="dg-small" x="278" y="78" text-anchor="middle">② 倒入量筒</text>
      <text class="dg-dim-text" x="286" y="338" text-anchor="middle">V = ${fmt(volume, 2)} cm³</text>
      <path d="M342 200H374" stroke="#445a78" stroke-width="2.4" marker-end="url(#dgArrowInk)"/>
      ${balance(484, 250, beaker(rest), `m₂ = ${fmt(m2, 2)} g`)}
      <text class="dg-small" x="484" y="78" text-anchor="middle">③ 杯和剩余盐水</text>
      ${table(604, 116, 150, [{ text: "m = m₁ − m₂" }, { text: `  = ${fmt(mass, 2)} g` }, { text: "ρ = m / V" }, { text: `${eq(rho)} ${fmt(rho, 2)} g/cm³`, strong: true }])}
      ${odd ? `<text class="dg-note dg-warn" x="380" y="380" text-anchor="middle">食盐水的密度一般在 1.0–1.2 g/cm³ 之间，这组数据不符合实际，请核对读数</text>` : `<text class="dg-note" x="380" y="380" text-anchor="middle">先称总质量，再倒出一部分，最后称剩余：杯壁沾的盐水不影响结果</text>`}`, 760, 396);
  }

  const brineDensity = {
    id: "brineDensity",
    subject: "物理",
    level: "junior",
    menuTitle: "测量盐水的密度",
    menuMeta: "ρ = (m₁ − m₂) / V · 天平与量筒",
    stage: "初中核心",
    block: "力学",
    title: "测量盐水的密度：剩余法",
    textbook: book("第3节 测量液体和固体的密度", [149]),
    defaults: [95, 50],
    keywords: /盐水/,
    params: [
      { label: "剩余质量 m₂", desc: "杯和剩余盐水的质量", unit: "g", min: 60, max: 145, step: 1, value: 95 },
      { label: "体积 V", desc: "倒入量筒的盐水体积", unit: "cm³", min: 5, max: 100, step: 1, value: 50 }
    ],
    strict: {
      intent: { require: [/盐水/, /密度/, /剩余|剩下|余下/], forbid: [/浮力|漂浮|悬浮|种子|选种|鸡蛋|加水|加盐|蒸发|浓度|配制|如图|表中|偏大|偏小|误差|空烧杯|空杯|第二次/] },
      sameConditions: true,
      preciseParams: true,
      caps: [[1, 2000], [1, 1000]],
      fixedDefaults: { m1: 150 },
      rangeFor: (index, fixed) => index === 0 ? [1, fixed.m1 - 0.1] : [1, 1000],
      values(source, tokens) {
        const masses = tokensOf(tokens, "mass");
        const volumes = tokensOf(tokens, "volume");
        if (masses.length !== 2 || volumes.length !== 1) return miss(BRINE_NEED);
        const label = token => lastLabel(source, token, /剩余|剩下|余下|总质量|盐水/, 18);
        const rest = masses.filter(token => /剩|余/.test(label(token)) || /剩余|剩下|余下/.test(leadOf(source, token, 12)));
        if (rest.length !== 1) return miss("要写清哪个是杯和盐水的总质量，哪个是杯和剩余盐水的质量。");
        const total = masses.find(token => token !== rest[0]);
        if (!(total.value > rest[0].value)) return miss("杯和剩余盐水的质量应当小于总质量，请核对数据。");
        return { ok: true, p1: rest[0].value * 1000, p2: volumes[0].value, fixed: { m1: total.value * 1000 } };
      },
      used: (m2, volume, fixed) => [{ cls: "mass", value: m2 / 1000 }, { cls: "mass", value: fixed.m1 / 1000 }, { cls: "volume", value: volume }],
      asks: { supported: /密度|ρ|量筒中盐水的质量|倒出|倒入/, unsupported: /体积(?:是|为)?多|含盐|步骤|顺序/ }
    },
    failMessage: BRINE_NEED,
    question: (m2, volume, fixed = {}) => `测量盐水的密度：杯和盐水的总质量为 ${fmtInput(fixed.m1 ?? 150)}g，把一部分盐水倒入量筒，体积为 ${fmtInput(volume)}cm³，杯和剩余盐水的质量为 ${fmtInput(m2)}g，求盐水的密度。`,
    given: (m2, volume, fixed = {}) => `杯和盐水 m₁ = ${fmtInput(fixed.m1 ?? 150)}g；杯和剩余盐水 m₂ = ${fmtInput(m2)}g；量筒中盐水 V = ${fmtInput(volume)}cm³`,
    model: (m2, volume, fixed = {}) => {
      const m1 = fixed.m1 ?? 150;
      const mass = m1 - m2;
      const rho = mass / volume;
      const odd = rho < 1 || rho > 1.2;
      return {
        m1, m2, volume, mass, rho, odd,
        max: CYLINDERS.find(value => value >= Math.max(100, volume)) ?? 5000,
        visual: "visual-brine-density",
        metrics: [m2, volume, rho],
        metricUnit: "g/cm³",
        facts: [fact("盐水的密度 ρ", densityText(rho)), fact("量筒中盐水的质量", `m = ${fmt(mass, 2)} g`), fact("换算单位", siText(rho))],
        conclusion: `量筒中盐水的质量 m = m₁ − m₂ = ${fmt(mass, 2)}g，密度${about(rho) ? "约为" : "为"} ${fmt(rho, 2)}g/cm³，即${about(rho) ? "约" : ""} ${fmt(rho, 2)}×10³kg/m³。${odd ? "食盐水的密度一般在 1.0–1.2g/cm³ 之间，这组数据不符合实际，请核对读数。" : ""}`,
        formula: "ρ = (m₁ − m₂) / V",
        formulaDetail: `ρ = (m₁ − m₂) / V = (${fmtInput(m1)} g − ${fmtInput(m2)} g) ÷ ${fmtInput(volume)} cm³ ${eq(rho)} ${fmt(rho, 2)} g/cm³`,
        readout: `ρ ${eq(rho)} ${fmt(rho, 2)} g/cm³`,
        badge: "剩余法"
      };
    },
    parameter: (param, index, fixed) => index === 0 ? { ...param, max: Math.min(Math.max(param.max, param.value), Math.ceil(fixed.m1) - 1), min: Math.min(param.min, param.value) } : param,
    visual: model => shell(model, brineDiagram(model)),
    recognition: model => `测量盐水的密度｜${model.formulaDetail}`,
    copy: () => ({
      mentor: "如果先称<strong>空烧杯</strong>，再把量筒里的盐水倒回烧杯称总质量，测出的密度会偏大还是偏小？",
      hint: "小提示：想一想量筒壁上会不会<strong>沾着</strong>一些盐水没有倒出来。",
      challenge: "试试看：调整剩余质量，让算出的密度落在 <strong>1.0–1.2 g/cm³</strong> 之间。"
    })
  };

  kit.register({ massVolume, solidDensity, brineDensity });
})();
