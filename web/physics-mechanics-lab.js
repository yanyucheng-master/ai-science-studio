/* 初中力学学生实验（2026-12-21）：测量小车的平均速度、重力跟质量的关系、浮力的大小与哪些因素有关。
   教材依据：人教版八年级上册第一章第4节，八年级下册第七章第3节、第十章第1节。
   器材、步骤和要记录的量按教材；题目没给、由程序补上的数值都写明“模拟”。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  if (!kit) return;
  const { clamp, fmt, fmtInput, eq, about, mark, miss, fact, tokensOf, lastLabel, n2, diagram, dimension, caption, shell } = kit.helpers;
  const book = (chapter, section, pages, volume = "八年级下册") => [{ book: `人教版 物理 ${volume}`, edition: "2024 年审核通过", chapter, section, pages }];

  // 弹簧测力计：量程按示数取整，刻度分 10 格；返回图形和挂钩下端的 y
  function springScale(x, top, reading, max) {
    const track = 90;
    const y0 = top + 22;
    const pointer = y0 + track * clamp(reading / max, 0, 1);
    const ticks = Array.from({ length: 11 }, (_, index) => {
      const y = y0 + (track * index) / 10;
      return `<line class="dg-scale-tick" x1="${x - 4}" y1="${n2(y)}" x2="${x + (index % 5 ? 4 : 9)}" y2="${n2(y)}"/>${index % 5 ? "" : `<text class="dg-scale-num" x="${x + 40}" y="${n2(y + 5)}" text-anchor="end">${fmt((max * index) / 10)}</text>`}`;
    }).join("");
    return {
      bottom: top + 134,
      svg: `
        <rect class="dg-scale-case" x="${x - 34}" y="${top}" width="80" height="122" rx="8"/>
        <path class="dg-spring" d="M${x - 16} ${top + 6}${Array.from({ length: 8 }, (_, index) => `L${x - (index % 2 ? 22 : 10)} ${n2(top + 6 + ((pointer - top - 6) * (index + 0.5)) / 8)}`).join("")}L${x - 16} ${n2(pointer)}"/>
        ${ticks}
        <path class="dg-pointer" d="M${x - 26} ${n2(pointer)}H${x - 5}"/>
        <line class="dg-string" x1="${x + 6}" y1="${top + 122}" x2="${x + 6}" y2="${top + 134}"/>`
    };
  }

  // 坐标图：原点 (x, y)，横轴长 w、纵轴长 h；fx、fy 把数值换成坐标
  function axes(x, y, w, h, xMax, yMax, xName, yName, xStep, yStep) {
    const fx = value => x + (w * value) / xMax;
    const fy = value => y - (h * value) / yMax;
    const ticks = [];
    for (let value = xStep; value <= xMax + 1e-9; value += xStep) {
      ticks.push(`<line x1="${n2(fx(value))}" y1="${y}" x2="${n2(fx(value))}" y2="${y - 5}" stroke="#445a78" stroke-width="1.2"/><text class="dg-scale-num" x="${n2(fx(value))}" y="${y + 19}" text-anchor="middle">${fmt(value, 2)}</text>`);
    }
    for (let value = yStep; value <= yMax + 1e-9; value += yStep) {
      ticks.push(`<line x1="${x}" y1="${n2(fy(value))}" x2="${x + w}" y2="${n2(fy(value))}" stroke="#d5e0ee" stroke-width="1"/><text class="dg-scale-num" x="${x - 8}" y="${n2(fy(value) + 5)}" text-anchor="end">${fmt(value, 2)}</text>`);
    }
    return {
      fx, fy,
      svg: `${ticks.join("")}
        <line class="dg-ink-force" x1="${x}" y1="${y}" x2="${x + w + 20}" y2="${y}" marker-end="url(#dgArrowInk)"/>
        <line class="dg-ink-force" x1="${x}" y1="${y}" x2="${x}" y2="${y - h - 20}" marker-end="url(#dgArrowInk)"/>
        <text class="dg-scale-num" x="${x - 8}" y="${y + 17}" text-anchor="end">O</text>
        <text class="dg-dim-text" data-no-formula x="${x + w + 20}" y="${y - 10}" text-anchor="end">${xName}</text>
        <text class="dg-dim-text" data-no-formula x="${x + 12}" y="${y - h - 10}">${yName}</text>`
    };
  }

  /* ---------- 测量小车的平均速度（八年级上册 25–26 页） ---------- */
  const SPEED_NEED = "测平均速度需要小车通过的路程和所用时间，例如：小车从斜面顶端滑下，通过 90cm 的路程用时 3s，求平均速度。";
  const SPEED_LABEL = /全程|上半段|前半段|下半段|后半段|中部|中点|s1|s2|s3|t1|t2|t3/;
  const UPPER = /上半段|前半段|中部|中点|s2|t2/;
  const LOWER = /下半段|后半段|s3|t3/;

  function speedRuns(source, tokens) {
    const lengths = tokensOf(tokens, "length");
    const times = tokensOf(tokens, "time");
    if (lengths.length !== times.length || lengths.length < 1 || lengths.length > 2) return miss(SPEED_NEED);
    const label = token => lastLabel(source, token, SPEED_LABEL, 30);
    if ([...lengths, ...times].some(token => LOWER.test(label(token)))) return miss("题目给的是下半段的路程或时间，当前实验只能由全程和上半段的数据计算。");
    const upperLength = lengths.filter(token => UPPER.test(label(token)));
    const upperTime = times.filter(token => UPPER.test(label(token)));
    if (lengths.length === 1) {
      if (upperLength.length || upperTime.length) return miss("题目只给了上半段的数据，当前实验需要全程的路程和时间。");
      return { ok: true, p1: lengths[0].value * 100, p2: times[0].value };
    }
    if (upperLength.length !== 1 || upperTime.length !== 1) return miss("题目有两组数据时，要写清哪一组是全程、哪一组是上半段。");
    const full = { s: lengths.find(token => token !== upperLength[0]).value, t: times.find(token => token !== upperTime[0]).value };
    if (upperLength[0].value >= full.s || upperTime[0].value >= full.t) return miss("上半段的路程和时间应当小于全程，请核对数据。");
    return { ok: true, p1: full.s * 100, p2: full.t, fixed: { s2: upperLength[0].value * 100, t2: upperTime[0].value } };
  }

  function speedDiagram(model) {
    const top = { x: 70, y: 214 };
    const end = { x: 560, y: 316 };
    const angle = (Math.atan2(end.y - top.y, end.x - top.x) * 180) / Math.PI;
    const at = (u, lift = 0) => ({
      x: top.x + (end.x - top.x) * u + lift * Math.sin((angle * Math.PI) / 180),
      y: top.y + (end.y - top.y) * u - lift * Math.cos((angle * Math.PI) / 180)
    });
    const from = 0.12;
    const to = 0.95;
    const mid = from + (to - from) * (model.s2 / model.s1);
    const cart = (u, ghost) => {
      const p = at(u);
      return `<g${ghost ? "" : ' data-demo="cart"'} transform="translate(${n2(p.x)} ${n2(p.y)}) rotate(${n2(angle)})"${ghost ? ' opacity="0.35"' : ""}>
        <rect x="-50" y="-31" width="50" height="19" rx="4" fill="#4f86d9" stroke="#2a5296" stroke-width="1.6"/>
        <circle cx="-39" cy="-7" r="6.5" fill="#fff" stroke="#37475f" stroke-width="2.4"/><circle cx="-11" cy="-7" r="6.5" fill="#fff" stroke="#37475f" stroke-width="2.4"/></g>`;
    };
    const mark1 = (u, lift) => { const a = at(u); const b = at(u, lift); return `<line class="dg-extension" x1="${n2(a.x)}" y1="${n2(a.y)}" x2="${n2(b.x)}" y2="${n2(b.y)}"/>`; };
    const span = (a, b, lift, text) => {
      const p = at(a, lift); const q = at(b, lift); const m = at((a + b) / 2, lift + 9);
      return `${dimension(p.x, p.y, q.x, q.y, "", 0, 0)}<text class="dg-dim-text" x="${n2(m.x)}" y="${n2(m.y)}" text-anchor="middle" transform="rotate(${n2(angle)} ${n2(m.x)} ${n2(m.y)})">${text}</text>`;
    };
    const plate = at(to);
    const watch = (cx, cy, seconds, name, dashed) => {
      const turn = ((seconds % 60) / 60) * 2 * Math.PI;
      return `<circle cx="${cx}" cy="${cy}" r="37" fill="#fff" stroke="#37475f" stroke-width="2.6"${dashed ? ' stroke-dasharray="5 4"' : ""}/>
        <path d="M${cx - 7} ${cy - 45}H${cx + 7}V${cy - 37}H${cx - 7}Z" fill="#37475f"/>
        ${Array.from({ length: 12 }, (_, index) => { const a = (index * Math.PI) / 6; return `<line x1="${n2(cx + 31 * Math.sin(a))}" y1="${n2(cy - 31 * Math.cos(a))}" x2="${n2(cx + 35 * Math.sin(a))}" y2="${n2(cy - 35 * Math.cos(a))}" stroke="#7f93ad" stroke-width="1.4"/>`; }).join("")}
        <line data-demo="hand-${name}" x1="${cx}" y1="${cy}" x2="${n2(cx + 27 * Math.sin(turn))}" y2="${n2(cy - 27 * Math.cos(turn))}" stroke="#d9412f" stroke-width="2.4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="2.6" fill="#d9412f"/>
        <text class="dg-label" data-demo="time-${name}" x="${cx}" y="${cy + 62}" text-anchor="middle">${name} ${eq(seconds)} ${fmt(seconds, 2)} s</text>`;
    };
    const line = (y, name, v, note) => `<text class="dg-label" x="172" y="${y}" text-anchor="end">${name}</text><text class="dg-value-text" x="182" y="${y}">${eq(v)} ${fmt(v, 3)} m/s</text>${note ? `<text class="dg-note" x="330" y="${y}">${note}</text>` : ""}`;
    return diagram("dg-cart-speed", `小车从斜面顶端滑下，用刻度尺测路程、用秒表测时间；全程平均速度${about(model.v1) ? "约" : ""}${fmt(model.v1, 3)}米每秒`, `
      ${caption("v = s / t：刻度尺测路程，秒表测时间", 330, 30)}
      <path d="M70 224H112V346H70Z" fill="#d7b98a" stroke="#8a6a3a" stroke-width="1.6"/>
      <line x1="40" y1="346" x2="600" y2="346" stroke="#7f93ad" stroke-width="2.4"/>
      <path d="M${top.x - 8} ${top.y}L${end.x + 12} ${n2(end.y + 4)}l-2 10L${top.x - 10} ${top.y + 10}Z" fill="#e3c28c" stroke="#8a6a3a" stroke-width="1.6"/>
      ${cart(from, false)}${cart(mid, true)}
      <g transform="translate(${n2(plate.x)} ${n2(plate.y)}) rotate(${n2(angle)})"><rect x="0" y="-36" width="7" height="36" fill="#8b98a9" stroke="#56657a" stroke-width="1.2"/></g>
      ${mark1(from, 96)}${mark1(mid, 64)}${mark1(to, 96)}
      ${span(from, mid, 58, `s₂ = ${fmt(model.s2, 2)} cm`)}
      ${span(from, to, 90, `s₁ = ${fmt(model.s1, 2)} cm`)}
      <text class="dg-small" x="${n2(plate.x + 14)}" y="${n2(plate.y - 24)}">金属片</text>
      ${watch(688, 92, model.t1, "t₁", false)}
      ${watch(688, 232, model.t2, "t₂", !model.given)}
      ${line(384, "全程 v₁", model.v1, "")}
      ${line(414, "上半段 v₂", model.v2, model.given ? "" : "题目没给上半段时间，t₂ 按匀加速下滑模拟")}`, 760, 430);
  }

  // 小车从静止滑下，t 秒末走过的路程占全程的几分之几：按题目的两组数据（上半段、全程）定出越来越快的程度；
  // 只有全程数据时就是匀加速，指数为 2
  function rolled(model, time) {
    const power = Math.log(model.s2 / model.s1) / Math.log(model.t2 / model.t1);
    return Math.pow(clamp(time / model.t1, 0, 1), power);
  }
  const WATCHES = [["t₁", 688, 92], ["t₂", 688, 232]];
  const cartDemo = {
    label: "放开小车", again: "再放一次",
    total: model => model.t1,
    // 几秒的过程按实际快慢放映；太长或太短时才快放、慢放，并写明
    rate: model => model.t1 > 6 ? Math.ceil(model.t1 / 5) : model.t1 < 1 ? 0.5 : 1,
    note: model => model.t1 > 6 ? `快放 ${Math.ceil(model.t1 / 5)} 倍` : model.t1 < 1 ? "慢放 2 倍" : "按实际快慢",
    position: rolled,
    draw(svg, model, time) {
      const cart = svg.querySelector('[data-demo="cart"]'), u = 0.12 + 0.83 * rolled(model, time);
      cart.setAttribute("transform", `translate(${n2(70 + 490 * u)} ${n2(214 + 102 * u)}) ${cart.getAttribute("transform").match(/rotate.*/)[0]}`);
      WATCHES.forEach(([name, cx, cy], index) => {
        const end = index ? model.t2 : model.t1, shown = Math.min(time, end), turn = ((shown % 60) / 60) * 2 * Math.PI;
        const hand = svg.querySelector(`[data-demo="hand-${name}"]`), text = svg.querySelector(`[data-demo="time-${name}"]`);
        hand.setAttribute("x2", n2(cx + 27 * Math.sin(turn))); hand.setAttribute("y2", n2(cy - 27 * Math.cos(turn)));
        text.textContent = `${name} ${shown < end ? "=" : eq(end)} ${shown < end ? shown.toFixed(1) : fmt(end, 2)} s`;
      });
    }
  };

  const cartSpeed = {
    demo: cartDemo,
    id: "cartSpeed",
    subject: "物理",
    level: "junior",
    menuTitle: "测量小车的平均速度",
    menuMeta: "v = s / t · 刻度尺与秒表",
    stage: "初中核心",
    block: "力学",
    title: "测量小车的平均速度：路程与时间",
    textbook: book("第一章 机械运动", "第4节 速度的测量", [25, 26], "八年级上册"),
    defaults: [90, 3],
    keywords: /小车|平均速度/,
    params: [
      { label: "全程路程 s₁", desc: "移动金属片，改变小车通过的路程", unit: "cm", min: 20, max: 120, step: 1, value: 90 },
      { label: "全程时间 t₁", desc: "秒表测得的时间", unit: "s", min: 0.5, max: 10, step: 0.1, value: 3 }
    ],
    strict: {
      intent: {
        require: [/小车/, /平均速度/],
        forbid: [/刹车|加速度|匀速|往返|返回|停留|停车|休息|水平|上坡|冲上|纸带|打点|频闪|照片|传感器|汽车|火车|追|如图|表中|误差|偏大|偏小/]
      },
      sameConditions: true,
      preciseParams: true,
      caps: [[1, 500], [0.1, 60]],
      // 给了上半段数据时，全程必须比上半段长
      rangeFor: (index, fixed) => (Number.isFinite(fixed.s2) ? [[fixed.s2 + 0.1, 500], [fixed.t2 + 0.01, 60]] : [[1, 500], [0.1, 60]])[index],
      values: speedRuns,
      used: (s1, t1, fixed) => [
        { cls: "length", value: s1 / 100 }, { cls: "time", value: t1 },
        Number.isFinite(fixed.s2) && { cls: "length", value: fixed.s2 / 100 }, Number.isFinite(fixed.t2) && { cls: "time", value: fixed.t2 }
      ],
      asks: source => ({
        supported: /平均速度|v\s*[123]?$/,
        // 只有一组数据时，半段的速度只是模拟值，不能当答案
        unsupported: /s2|上半段[^。]*\d|前半段[^。]*\d/.test(source) ? /路程|时间|瞬时|多长|多久|关系/ : /上半段|前半段|下半段|后半段|路程(?:是|为)?多|时间(?:是|为)?多|瞬时|多长|多久/
      })
    },
    failMessage: SPEED_NEED,
    question: (s, t, fixed = {}) => Number.isFinite(fixed.s2)
      ? `小车从斜面顶端由静止滑下，通过全程的路程为 ${fmtInput(s)}cm，用时 ${fmtInput(t)}s；通过上半段的路程为 ${fmtInput(fixed.s2)}cm，用时 ${fmtInput(fixed.t2)}s。求小车全程和上半段的平均速度。`
      : `小车从斜面顶端由静止滑下，通过 ${fmtInput(s)}cm 的路程用时 ${fmtInput(t)}s，求小车在这段路程内的平均速度。`,
    given: (s, t, fixed = {}) => `全程 s₁ = ${fmtInput(s)}cm，t₁ = ${fmtInput(t)}s${Number.isFinite(fixed.s2) ? `；上半段 s₂ = ${fmtInput(fixed.s2)}cm，t₂ = ${fmtInput(fixed.t2)}s` : ""}`,
    model: (s, t, fixed = {}) => {
      const given = Number.isFinite(fixed.s2) && fixed.s2 < s && fixed.t2 < t;
      const s2 = given ? fixed.s2 : s / 2;
      // 从静止匀加速：通过一半路程的时间是全程的 1/√2
      const t2 = given ? fixed.t2 : t / Math.SQRT2;
      const v1 = s / 100 / t;
      const v2 = s2 / 100 / t2;
      const v3 = (s - s2) / 100 / (t - t2);
      const sim = given ? "" : "（模拟）";
      return {
        s1: s, t1: t, s2, t2, v1, v2, given,
        visual: "visual-cart-speed",
        metrics: [s, t, v1],
        metricUnit: "m/s",
        facts: [
          fact("平均速度 v₁", `${mark(v1)}${fmt(v1, 3)} m/s`),
          fact(`上半段 v₂${sim}`, `${mark(v2)}${fmt(v2, 3)} m/s`),
          fact(`下半段 v₃${sim}`, `${mark(v3)}${fmt(v3, 3)} m/s`)
        ],
        conclusion: `小车通过全程的平均速度${about(v1) ? "约为" : "为"} ${fmt(v1, 3)}m/s。${given
          ? `上半段${about(v2) ? "约为" : "为"} ${fmt(v2, 3)}m/s，下半段${about(v3) ? "约为" : "为"} ${fmt(v3, 3)}m/s。${v2 < v1 ? "小车越滑越快，所以上半段的平均速度比全程小。" : ""}`
          : `上半段的时间题目没有给，按匀加速下滑模拟，上半段的平均速度约为 ${fmt(v2, 3)}m/s，比全程小：小车越滑越快。`}`,
        formula: "v = s / t",
        formulaDetail: `v₁ = s₁ / t₁ = ${fmt(s / 100, 4)} m ÷ ${fmtInput(t)} s ${eq(v1)} ${fmt(v1, 3)} m/s${given ? `；v₂ = s₂ / t₂ = ${fmt(s2 / 100, 4)} m ÷ ${fmtInput(t2)} s ${eq(v2)} ${fmt(v2, 3)} m/s` : ""}`,
        readout: `v₁ ${eq(v1)} ${fmt(v1, 3)} m/s`,
        badge: "v = s / t"
      };
    },
    parameter: (param, index, fixed) => Number.isFinite(fixed.s2)
      ? { ...param, min: index === 0 ? Math.max(param.min, Math.ceil(fixed.s2) + 1) : Math.max(param.min, Math.ceil(fixed.t2 * 10 + 1) / 10) }
      : param,
    visual: model => shell(model, speedDiagram(model)),
    recognition: model => `平均速度｜${model.formulaDetail}`,
    copy: () => ({
      mentor: "测<strong>下半段</strong>的平均速度时，能不能让小车直接从斜面中部由静止释放？",
      hint: "小提示：把斜面放得平缓一些，小车运动的时间长，用秒表测时间的误差就小。",
      challenge: "试试看：路程不变，把时间改长一些，<strong>平均速度</strong>怎样变化？"
    })
  };

  /* ---------- 重力跟质量的关系（八年级下册 12–13 页） ---------- */
  const GRAVITY_NEED = "探究重力跟质量的关系需要物体的质量和 g 的取值，例如：质量为 0.2kg 的钩码，g 取 9.8N/kg，求它所受的重力。";
  const GRAVITY_INQUIRY = /探究|实验|关系/;

  function gravityDiagram(model) {
    const [m, , G] = model.metrics;
    const max = [1, 2.5, 5, 10, 20, 25].find(value => value >= G - 1e-9) ?? 25;
    const scale = springScale(112, 44, G, max);
    const hooks = Math.round(m / 0.05);
    const byHooks = Math.abs(m / 0.05 - hooks) < 1e-6 && hooks >= 1 && hooks <= 12;
    const load = byHooks
      ? Array.from({ length: hooks }, (_, index) => `<rect class="dg-weight" x="100" y="${scale.bottom + index * 15}" width="36" height="13" rx="3"/>`).join("")
      : `<rect class="dg-weight" x="86" y="${scale.bottom}" width="64" height="58" rx="5"/>`;
    const mMax = [0.6, 1, 2].find(value => value >= m - 1e-9) ?? 2;
    const plot = axes(330, 330, 370, 250, mMax, mMax * 10, "m/kg", "G/N", mMax / 6 > 0.15 ? mMax / 5 : 0.1, mMax * 2);
    const px = plot.fx(m);
    const py = plot.fy(G);
    const dots = Array.from({ length: 6 }, (_, index) => (mMax * (index + 1)) / 6).map(value =>
      `<circle cx="${n2(plot.fx(value))}" cy="${n2(plot.fy(value * model.g))}" r="4" fill="#fff" stroke="#2563c9" stroke-width="2"/>`).join("");
    return diagram("dg-gravity-mass", `弹簧测力计下挂质量 ${fmt(m, 3)} 千克的钩码，示数 ${fmt(G, 3)} 牛；重力与质量的关系图像是过原点的直线`, `
      ${caption("钩码静止时，测力计示数等于重力", 472, 32)}
      <path d="M40 40H190" stroke="#56657a" stroke-width="5" stroke-linecap="round"/>
      ${scale.svg}${load}
      <text class="dg-value-text" x="172" y="116">${fmt(G, 3)} N</text>
      <text class="dg-small" x="118" y="388" text-anchor="middle">${byHooks ? `${hooks} 个 50 g 钩码，` : ""}m = ${fmt(m, 3)} kg</text>
      ${plot.svg}
      <line x1="${plot.fx(0)}" y1="${plot.fy(0)}" x2="${n2(plot.fx(mMax))}" y2="${n2(plot.fy(mMax * model.g))}" stroke="#2563c9" stroke-width="2.4"/>
      ${dots}
      <path class="dg-extension" d="M${n2(px)} ${plot.fy(0)}V${n2(py)}H${plot.fx(0)}" fill="none"/>
      <circle cx="${n2(px)}" cy="${n2(py)}" r="6.5" fill="#d9412f"/>
      <text class="dg-note" x="710" y="388" text-anchor="end">图像过原点，是一条直线：G 与 m 成正比</text>`, 760, 400);
  }

  const gravityMass = {
    id: "gravityMass",
    subject: "物理",
    level: "junior",
    menuTitle: "重力跟质量的关系",
    menuMeta: "G = mg · 钩码与弹簧测力计",
    stage: "初中核心",
    block: "力学",
    title: "探究重力的大小跟质量的关系",
    textbook: book("第七章 力", "第3节 重力", [12, 13]),
    defaults: [0.2, 9.8],
    keywords: /重力|物重|钩码/,
    params: [
      { label: "质量 m", desc: "增减钩码（每个 50 g），改变质量", unit: "kg", min: 0.05, max: 0.6, step: 0.05, value: 0.2 },
      {
        label: "g 的取值", desc: "教材取 9.8 N/kg，粗略计算可取 10 N/kg", unit: "N/kg", min: 9.8, max: 10, step: 0.2, value: 9.8,
        control: "select", options: [{ value: 9.8, label: "9.8 N/kg" }, { value: 10, label: "10 N/kg（粗略计算）" }]
      }
    ],
    strict: {
      intent: {
        require: [/重力|物重/, /质量/],
        forbid: [/压强|压力|支持力|浮力|拉力|推力|摩擦|斜面|做功|机械能|势能|动能|密度|体积|滑轮|杠杆|滑块|木板|下落|落下|落地|抛|弹簧(?!测力计|秤)|伸长|平衡力|合力|静电|增加|减少|增大|减小|变为|月球|火星|太空|星球|如图|表中/, /(?<!重力)加速度/]
      },
      sameConditions: true,
      preciseParams: true,
      caps: [[0.01, 2], [9.8, 10]],
      values(source, tokens) {
        // 课本探究题不给数值：用 4 个钩码、g = 9.8N/kg 开始演示
        if (!tokens.length && GRAVITY_INQUIRY.test(source)) return { ok: true, p1: 0.2, p2: 9.8 };
        const masses = tokensOf(tokens, "mass");
        const g = window.MasterLabQuestionGuard.gravityOf(source).value;
        if (masses.length !== 1 || ![9.8, 10].includes(g)) return miss(GRAVITY_NEED);
        return { ok: true, p1: masses[0].value, p2: g };
      },
      used: (m, g) => [{ cls: "mass", value: m }, { cls: "g", value: g }],
      asks: { supported: /重力|物重|示数|关系|G/, unsupported: /质量(?:是|为)?多|方向|重心|施力/ }
    },
    failMessage: GRAVITY_NEED,
    question: (m, g) => `探究重力的大小跟质量的关系：把质量为 ${fmtInput(m)}kg 的钩码挂在弹簧测力计下，钩码静止，g 取 ${fmtInput(g)}N/kg，求钩码所受的重力。`,
    given: (m, g) => `质量 m = ${fmtInput(m)}kg，g 取 ${fmtInput(g)}N/kg`,
    model: (m, g) => {
      const G = m * g;
      return {
        g,
        visual: "visual-gravity-mass",
        metrics: [m, g, G],
        metricUnit: "N",
        facts: [fact("重力 G", `${mark(G)}${fmt(G, 3)} N`), fact("测力计示数", `${mark(G)}${fmt(G, 3)} N`), fact("重力与质量之比", `G / m = ${fmtInput(g)} N/kg`)],
        conclusion: `质量为 ${fmtInput(m)}kg 时，所受重力${about(G) ? "约为" : "为"} ${fmt(G, 3)}N。改变质量，重力与质量之比不变：物体所受的重力跟它的质量成正比。`,
        formula: "G = mg",
        formulaDetail: `G = mg = ${fmtInput(m)} kg × ${fmtInput(g)} N/kg ${eq(G)} ${fmt(G, 3)} N`,
        readout: `G ${eq(G)} ${fmt(G, 3)} N`,
        badge: "G = mg"
      };
    },
    visual: model => shell(model, gravityDiagram(model)),
    recognition: model => `重力跟质量的关系｜${model.formulaDetail}`,
    copy: () => ({
      mentor: "为什么要等钩码<strong>静止</strong>以后，才能把测力计的示数当作重力？",
      hint: "小提示：静止时，重力和测力计的拉力是一对<strong>平衡力</strong>，大小相等。",
      challenge: "试试看：把质量加倍，看<strong>重力</strong>是不是也加倍，再看比值 G / m 变不变。"
    })
  };

  /* ---------- 浮力的大小与哪些因素有关（八年级下册 66 页） ---------- */
  // 模拟器材：圆柱体高 10cm、底面积 20cm²、重 6N；液体密度取自教材密度表（盐水取 1.1×10³kg/m³）
  const CYLINDER = Object.freeze({ height: 10, area: 20, weight: 6 });
  const LIQUIDS = Object.freeze([
    Object.freeze({ name: "水", density: 1, fill: "rgba(96,165,224,.42)" }),
    Object.freeze({ name: "盐水", density: 1.1, fill: "rgba(62,132,196,.5)" }),
    Object.freeze({ name: "酒精", density: 0.8, fill: "rgba(170,196,226,.4)" })
  ]);
  const liquidOf = index => LIQUIDS[clamp(Math.round(Number(index) || 1), 1, LIQUIDS.length) - 1];
  const buoyantForce = (depth, liquid) => liquid.density * 1000 * 10 * Math.min(depth, CYLINDER.height) * CYLINDER.area * 1e-6;
  const BUOYANCY_NEED = "这个实验用高 10cm、底面积 20cm² 的圆柱体，浸入水、盐水或酒精，深度 0–15cm，例如：探究浮力的大小与哪些因素有关。";

  function buoyancyDiagram(model) {
    const [depth, , force] = model.metrics;
    const liquid = model.liquid;
    const surface = 252;
    const perCm = 9;
    const bottom = surface + depth * perCm;
    const blockTop = bottom - CYLINDER.height * perCm;
    const reading = CYLINDER.weight - force;
    const scale = springScale(160, 14, reading, 10);
    const plot = axes(420, 316, 285, 232, 15, 2.5, "深度 h/cm", `F<tspan dy="5" font-size="11">浮</tspan><tspan dy="-5">/N</tspan>`, 5, 0.5);
    const curve = item => `M${plot.fx(0)} ${plot.fy(0)}L${plot.fx(CYLINDER.height)} ${n2(plot.fy(buoyantForce(CYLINDER.height, item)))}H${plot.fx(15)}`;
    return diagram("dg-buoyancy-factors", `圆柱体下表面在${liquid.name}中的深度为 ${fmt(depth)} 厘米，浮力 ${fmt(force, 2)} 牛`, `
      ${caption("F浮 = G − F示：每次只改变一个量", 566, 34)}
      <path d="M96 10H236" stroke="#56657a" stroke-width="5" stroke-linecap="round"/>
      ${scale.svg}
      <text class="dg-value-text" x="216" y="84">F示 ${eq(reading)} ${fmt(reading, 2)} N</text>
      <line class="dg-string" x1="166" y1="${scale.bottom}" x2="166" y2="${n2(blockTop)}"/>
      <path d="M66 ${surface}H266V410H66Z" fill="${liquid.fill}"/>
      <rect x="134" y="${n2(blockTop)}" width="64" height="${CYLINDER.height * perCm}" rx="3" fill="#c9ced6" stroke="#56657a" stroke-width="1.8"/>
      ${bottom > surface ? `<path d="M134 ${n2(Math.max(surface, blockTop))}H198V${n2(bottom)}H134Z" fill="${liquid.fill}"/>` : ""}
      <path class="dg-glass" d="M62 176V414H270V176"/>
      <line x1="66" y1="${surface}" x2="266" y2="${surface}" stroke="#3f86c9" stroke-width="2"/>
      ${depth >= 2 ? dimension(236, surface, 236, bottom, "", 0, 0) : ""}
      <text class="dg-dim-text" x="280" y="${n2(Math.max(surface + 6, (surface + bottom) / 2 + 6))}">h = ${fmt(depth)} cm</text>
      <text class="dg-label" x="100" y="400" text-anchor="middle">${liquid.name}</text>
      ${plot.svg}
      ${LIQUIDS.filter(item => item !== liquid).map(item => `<path d="${curve(item)}" fill="none" stroke="#b9c7d9" stroke-width="2"/>`).join("")}
      <path d="${curve(liquid)}" fill="none" stroke="#2563c9" stroke-width="3"/>
      <line class="dg-extension" x1="${plot.fx(10)}" y1="${plot.fy(0)}" x2="${plot.fx(10)}" y2="${plot.fy(2.4)}"/>
      <text class="dg-note" x="${plot.fx(10) - 6}" y="${plot.fy(0.12)}" text-anchor="end">刚好浸没</text>
      <circle cx="${n2(plot.fx(depth))}" cy="${n2(plot.fy(force))}" r="6.5" fill="#d9412f"/>
      <text class="dg-label" x="420" y="374">浸在液体中的体积</text><text class="dg-value-text" x="598" y="374">${fmt(model.volume)} cm³</text>
      <text class="dg-label" x="420" y="404">${liquid.name}的密度</text><text class="dg-value-text" x="598" y="404">${fmt(liquid.density)} g/cm³</text>`, 760, 424);
  }

  const buoyancyFactors = {
    id: "buoyancyFactors",
    subject: "物理",
    level: "junior",
    menuTitle: "浮力大小的影响因素",
    menuMeta: "浸在液体中的体积 · 液体密度 · 深度",
    stage: "初中核心",
    block: "力学",
    title: "探究浮力的大小与哪些因素有关",
    textbook: book("第十章 浮力", "第1节 浮力", [66]),
    defaults: [5, 1],
    keywords: /浮力/,
    params: [
      { label: "深度 h", desc: "圆柱体下表面到液面的距离；超过 10 cm 时已经浸没", unit: "cm", min: 0, max: 15, step: 1, value: 5 },
      {
        label: "液体", desc: "换用不同的液体，改变液体密度", unit: "", min: 1, max: 3, step: 1, value: 1,
        valueText: value => liquidOf(value).name, control: "select", options: LIQUIDS.map((item, index) => ({ value: index + 1, label: `${item.name}（${item.density} g/cm³）` }))
      }
    ],
    strict: {
      intent: {
        require: [/浮力/, /探究|实验|影响|因素|关系|有关|怎样变化|如何变化/],
        forbid: [/阿基米德|排开|漂浮|悬浮|沉底|上浮|密度计|轮船|潜水艇|气球|形状|物体的?密度|物体的?质量|木块|乒乓球|压力差|产生的原因|重力|物重|重量|如图|表中/]
      },
      sameConditions: true,
      values(source, tokens) {
        // 课本探究题不给数值；只问“浸没以后再下沉”时从浸没状态开始
        if (!tokens.length) return { ok: true, p1: /浸没/.test(source) && /深度/.test(source) ? 12 : 5, p2: /盐水/.test(source) && !/水和盐水|换/.test(source) ? 2 : 1 };
        const lengths = tokensOf(tokens, "length").map(token => ({ ...token, cm: token.value * 100 }));
        const depth = lengths.filter(token => /深度/.test(lastLabel(source, token, /高|深度/, 10)));
        const height = lengths.filter(token => /高/.test(lastLabel(source, token, /高|深度/, 10)));
        const names = LIQUIDS.filter(item => new RegExp(item.name === "水" ? "(?<!盐)水中" : `${item.name}中`).test(source));
        if (depth.length !== 1 || height.length !== 1 || Math.abs(height[0].cm - CYLINDER.height) > 1e-9 || names.length !== 1) return miss(BUOYANCY_NEED);
        return { ok: true, p1: depth[0].cm, p2: LIQUIDS.indexOf(names[0]) + 1 };
      },
      used: depth => [{ cls: "length", value: depth / 100 }, { cls: "length", value: CYLINDER.height / 100 }, { cls: "area", value: CYLINDER.area * 1e-4 }, { cls: "g", value: 10 }],
      asks: { supported: /浮力|关系|因素|有关|影响|示数|变化/, unsupported: /压强|压力|密度(?:是|为)?多|质量/ }
    },
    failMessage: BUOYANCY_NEED,
    question: (depth, index) => `探究浮力的大小与哪些因素有关。把高 10cm、底面积 20cm² 的圆柱体挂在弹簧测力计下浸入${liquidOf(index).name}中，下表面所处的深度为 ${fmtInput(depth)}cm，g 取 10N/kg，观察浮力的大小。`,
    given: (depth, index) => `模拟器材：圆柱体高 10cm、底面积 20cm²、重 6N；浸入${liquidOf(index).name}中，深度 h = ${fmtInput(depth)}cm；g 取 10N/kg`,
    model: (depth, index) => {
      const liquid = liquidOf(index);
      const force = buoyantForce(depth, liquid);
      const volume = Math.min(depth, CYLINDER.height) * CYLINDER.area;
      const reading = CYLINDER.weight - force;
      const state = depth <= 0
        ? "圆柱体刚接触液面，还没有浸入，不受浮力。"
        : depth < CYLINDER.height
          ? "圆柱体还没有浸没：浸得越深，浸在液体中的体积越大，浮力越大。"
          : depth > CYLINDER.height
            ? "圆柱体已经浸没，浸在液体中的体积不再变化：继续增大深度，浮力不变。"
            : "圆柱体刚好浸没，浸在液体中的体积达到最大。";
      return {
        liquid, volume,
        visual: "visual-buoyancy-factors",
        metrics: [depth, liquid.name, force],
        metricUnit: "N",
        facts: [fact("浮力 F浮", `${mark(force)}${fmt(force, 2)} N`), fact("测力计示数", `${mark(reading)}${fmt(reading, 2)} N`), fact("浸在液体中的体积", `${fmt(volume)} cm³`)],
        conclusion: `${state}换用密度更大的液体，浮力更大。浮力的大小与物体浸在液体中的体积、液体的密度有关；浸没以后，与深度无关。`,
        formula: "F浮 = G − F示",
        formulaDetail: `F浮 = G − F示 = ${fmt(CYLINDER.weight)} N − ${fmt(reading, 2)} N ${eq(force)} ${fmt(force, 2)} N`,
        readout: `F浮 ${eq(force)} ${fmt(force, 2)} N`,
        badge: "称重法 · 控制变量法"
      };
    },
    visual: model => shell(model, buoyancyDiagram(model)),
    recognition: model => `浮力的影响因素｜${model.formulaDetail}`,
    copy: model => ({
      steps: [
        ["探究方法", "控制变量法：每次只改变一个量", "改变浸在液体中的体积时，液体不变；换液体时，让圆柱体都浸没。"],
        ["测量原理", "F浮 = G − F示", "先在空气中测出重力 G，再读出浸入液体后测力计的示数 F示。"],
        ["读数记录", model.formulaDetail, `圆柱体和重力是模拟器材；示数由 F浮 = ρ液 g V 算出，g 取 10N/kg。`],
        ["得出结论", "浸在液体中的体积越大、液体密度越大，浮力越大", "浸没以后继续增大深度，浮力不变。"]
      ],
      mentor: "探究浮力与液体密度的关系时，为什么要让圆柱体在每种液体里都<strong>浸没</strong>？",
      hint: "小提示：看右边的图像，过了<strong>刚好浸没</strong>这条虚线，浮力就不再增大。",
      challenge: "试试看：让圆柱体浸没，把<strong>水</strong>换成<strong>盐水</strong>，测力计的示数变大还是变小？"
    })
  };

  kit.register({ cartSpeed, gravityMass, buoyancyFactors });
})();
