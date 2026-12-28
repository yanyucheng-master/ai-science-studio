/* 初中“探究……”题的动手版（2026-12-28）：重力跟质量的关系、质量与体积的关系、浮力的大小与哪些因素有关、光的反射定律。
   题目只写“探究……”、没有给数据时用这里的实验：先操作、记录，看够了再得出结论。
   题目给了数据的计算题仍由 physics-mechanics-lab.js、physics-density.js、physics-reflection.js 直接算出结果。
   教材依据：人教版八年级下册第七章第3节 12、13 页，第十章第1节 66 页；八年级上册第六章第2节 144～146 页，第四章第2节 93～95 页。
   数据是模拟的，画面里写明；浮力实验的圆柱体和液体密度与 physics-mechanics-lab.js 相同。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  const Graph = window.MasterLabGraph;
  if (!kit || !Explore || !Graph) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const range = count => Array.from({ length: count }, (_, index) => index);
  const round = (value, places) => Number(value.toFixed(places));
  const book = (volume, chapter, section, pages) => [{ book: `人教版 物理 八年级${volume}`, chapter, section, pages }];
  const indexIn = (list, source) => Math.max(0, list.findIndex(word => source.includes(word)));
  // 只接“探究……”本身；问原因、给图表、要判断说法的题不在这里
  const NOT_A_LAB = "如图|表中|某|下列|说法|为什么|哪一|哪个|哪种|能否|是否|错误|正确|原因|判断|步骤|器材|误差|偏大|偏小|求|计算|已知";
  const forbid = extra => new RegExp(`${NOT_A_LAB}|${extra}|\\d`);
  // 坐标轴的整齐刻度：约分成 4～6 格
  function stepFor(top) {
    const size = 10 ** Math.floor(Math.log10(top / 4));
    return [1, 2, 5, 10].map(value => value * size).find(value => top / value <= 5) || 10 * size;
  }
  const fitPlot = (s, points, x, y, label) => {
    const slope = Graph.slopeOf(s.turn, x.max, y.max), fit = Graph.fit(points, slope);
    return { slope, fit, svg: Graph.paper({ x, y, points, slope, label }) };
  };
  // 弹簧测力计：顶端在 top，量程 max（N），每大格 max/5
  function scaleArt(x, top, height, max, reading) {
    const from = top + 30, track = height - 50, y = value => n2(from + track * value / max);
    const ticks = range(26).map(index => `<path class="${index % 5 ? "rl-tick-fine" : "rl-tick"}" d="M${x - 8} ${y(max * index / 25)}h${index % 5 ? 11 : 18}"/>${index % 5 ? "" : `<text class="rl-unit-text" x="${x + 16}" y="${n2(y(max * index / 25) + 6)}">${n2(max * index / 25)}</text>`}`).join("");
    return `<rect class="rl-body" x="${x - 46}" y="${top}" width="92" height="${height}" rx="10"/><text class="rl-unit-text" x="${x - 30}" y="${top + 24}" text-anchor="middle">N</text>${ticks}
      ${part("pointer", '<path class="rl-spring-mark" d="M-36 0H-6"/>', "g", `class="rl-tip-move" data-live-style style="transform: translate(${x}px, ${y(reading)}px)"`)}`;
  }

  /* ================= 重力跟质量的关系 ================= */
  const HOOKS = [0.05, 0.1], TOPS = [5, 10], G = 9.8, MOST = 6, NEED = 5;
  const weigh = (p1, count) => round(count * HOOKS[p1 - 1] * G, 2);
  const gravityLab = {
    id: "gravityMassLab", menuTitle: "探究重力跟质量的关系", menuMeta: "挂钩码 · 读测力计 · 画 G–m 图像", title: "探究重力的大小跟质量的关系", block: "力学",
    textbook: book("下册", "第七章 力", "第3节 重力", [12, 13]),
    keywords: /重力|物重/,
    require: [/重力|物重/, /质量/, /关系/, /探究|实验|研究/],
    forbid: forbid("压强|压力|支持力|浮力|拉力|推力|摩擦|斜面|做功|势能|动能|密度|体积|滑轮|杠杆|下落|落下|抛|伸长|合力|月球|火星|太空|加速度"),
    supported: /重力|物重|质量|体积|关系/,
    params: [
      { label: "每个钩码", desc: "换一种钩码再做一次", options: HOOKS.map(mass => `${mass * 1000} g`) },
      { label: "弹簧测力计", desc: "先看清测量范围，不能超过", options: TOPS.map(top => `0～${top} N`) }
    ],
    example: "用哪一种钩码，例如“探究重力的大小跟质量的关系，用较重的钩码”",
    of: source => [/较重的钩码/.test(source) ? 2 : 1, /量程较大/.test(source) ? 2 : 1],
    ask: (p1, p2) => `探究重力的大小跟质量的关系，用较${p1 === 1 ? "轻" : "重"}的钩码和量程较${p2 === 1 ? "小" : "大"}的弹簧测力计`,
    setup: (p1, p2) => ({ unit: HOOKS[p1 - 1], top: TOPS[p2 - 1] }),
    noteAt: { ratio: "note-ratio" },
    initial: () => ({ count: 1, rows: [], turn: Graph.TURN.start, ratio: false }),
    act(c, action, value) {
      const { s, p1, setup } = c;
      if (action === "count") { s.count = Math.min(MOST, Math.max(1, s.count + (value === "more" ? 1 : -1))); s.note = null; return; }
      if (action === "record") {
        const force = weigh(p1, s.count);
        if (force > setup.top) { s.note = { tone: "bad", text: `示数超过了 ${setup.top} N，会损坏测力计。取下钩码，或者换一题选量程大的。` }; return; }
        if (s.rows.some(item => item.count === s.count)) { s.note = { text: "这一组已经记过了，增减钩码再记。" }; return; }
        s.rows = [...s.rows, { count: s.count, mass: round(s.count * setup.unit, 2), force }].sort((a, b) => a.count - b.count);
        s.note = { tone: "good", text: `钩码静止时，测力计的示数等于钩码受到的重力：${force.toFixed(2)} N。` };
        return;
      }
      if (action === "turn" && !s.ratio) { s.turn = value; return; }
      if (action === "ratio" && !s.ratio && gravityPlot(c)?.fit.ok) {
        const result = Explore.checkCalc(value, { truth: G, gap: 0.25, mistakes(read, near) {
          if (near(1 / G)) return "除反了：是 G 除以 m。";
          if (near(G / 1000)) return "质量的单位要用千克。";
          return "在表里任取一组，用重力除以质量。";
        } });
        s.ratio = result.ok;
        s.note = result.ok ? { tone: "good", text: "每一组的 G/m 都约是 9.8 N/kg，这个比值用 g 表示。" } : { tone: "bad", text: result.message };
      }
    },
    waiting(c) {
      const { s } = c, need = Math.min(NEED, Math.floor(c.setup.top / G / c.setup.unit));
      if (s.rows.length < need) return `改变钩码的个数，至少记 ${need} 组（已有 ${s.rows.length} 组）。`;
      if (!gravityPlot(c).fit.ok) return "转动直线，使数据点均匀地分布在它的两侧。";
      return s.ratio ? "" : "再算出 G/m。";
    },
    questionTitle: "4. 得出结论",
    questions: () => [
      { key: "line", label: "G–m 图线是", wrap: true, options: [["origin", "过原点的直线"], ["high", "不过原点的直线"], ["curve", "曲线"]], answer: "origin", hint: "看画好的直线从哪里出发。" },
      { key: "law", label: "重力的大小跟质量", wrap: true, options: [["direct", "成正比"], ["inverse", "成反比"], ["none", "没有关系"]], answer: "direct", hint: "质量加倍时，重力变成原来的几倍？" }
    ],
    stage({ s, p1, setup }) {
      const force = weigh(p1, s.count), over = force > setup.top, shown = Math.min(force, setup.top);
      return `<svg class="rl-meter" viewBox="0 0 560 390" role="img" aria-label="弹簧测力计下挂着 ${s.count} 个 ${setup.unit * 1000} 克的钩码，${over ? "超过了测量范围" : `示数 ${force.toFixed(2)} 牛`}">
          <path class="rl-stand-rod" d="M60 10V374M24 378H300M60 14H190"/>
          ${scaleArt(190, 18, 214, setup.top, shown)}<path class="rl-hook" d="M190 232V250"/>
          ${part("hooks", range(s.count).map(index => `<rect class="rl-weight" x="168" y="${250 + index * 20}" width="44" height="17" rx="4"/>`).join(""), "g")}
          ${part("text", `<text class="rl-scale-text" x="330" y="120">${over ? "超过测量范围" : `示数 ${force.toFixed(2)} N`}</text><text class="rl-caption" x="330" y="160">${s.count} 个钩码，共 ${n2(s.count * setup.unit)} kg</text>`, "g")}
          <text class="rl-caption" x="546" y="24" text-anchor="end">模拟数据</text>
        </svg>`;
    },
    panel(c) {
      const { s, setup } = c, plot = gravityPlot(c), done = plot?.fit.ok;
      return `${part("hang", `<h4>1. 挂钩码，读示数</h4>${Explore.counter("count", "钩码", `${s.count} 个（${n2(s.count * setup.unit * 1000)} g）`, { less: s.count > 1 && !s.solved, more: s.count < MOST && !s.solved })}<div class="rl-actions rl-submit">${button("record", "记录这一组", { primary: !plot, disabled: s.solved })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["钩码", "质量<br>m/kg", "重力<br>G/N"], s.rows.map(item => [item.count, item.mass.toFixed(2), item.force.toFixed(2)])))}
        ${part("graph", Explore.step("2. 画出图像", Boolean(plot), plot ? `${plot.svg}<p class="rl-help">${plot.fit.text}</p>` : "", "记够数据以后再画。"))}
        ${part("turn", plot ? slider("turn", "转动直线", { min: Graph.TURN.min, max: Graph.TURN.max, value: s.turn, disabled: s.ratio }) : "")}
        ${part("ratio", Explore.step("3. 算出 G/m", Boolean(done), s.ratio ? "" : `<p class="rl-help">在表里任取一组，用重力除以质量，保留一位小数。</p>${Explore.calcForm("ratio", { label: "G/m", unit: "N/kg" })}`, "画好直线以后再算。"))}
        ${Explore.noteBox(s, "note-ratio")}`;
    },
    solution: () => "G–m 图线是过原点的直线，物体所受的重力跟它的质量成正比，比值约是 9.8 N/kg，即 G = mg。",
    law: "G = mg", facts: ({ s }) => [["重力与质量之比", "约 9.8 N/kg"], ["测量组数", `${s.rows.length} 组`]],
    intro: "先在测力计下逐个增加钩码，记下几组质量和重力。",
    how: "钩码静止时，示数等于重力", howDetail: "要等钩码静止以后再读数",
    readout: "重力跟质量成正比",
    context: ({ s }) => `学生在做“探究重力的大小跟质量的关系”，数据是模拟的，已记 ${s.rows.length} 组。`,
    copy: model => ({
      steps: [
        ["挂钩码", "在弹簧测力计下逐个增加钩码，等钩码静止后读数", "示数不能超过测力计的测量范围。"],
        ["画图像", "以质量为横轴、重力为纵轴，描点画线", "看图线是不是过原点。"],
        ["算比值", "用每组的重力除以质量", "比较各组的比值。"],
        ["得出结论", model.s.solved ? model.conclusion : "由图线和比值说出重力跟质量的关系", "只测一组不能得出规律。"]
      ],
      mentor: "为什么要等钩码<strong>静止</strong>以后，才能把示数当作重力？",
      hint: "小提示：静止时，重力和测力计的拉力是一对<strong>平衡力</strong>。",
      challenge: "试试看：换<strong>另一种钩码</strong>再做，图线的倾斜程度变不变？"
    })
  };
  function gravityPlot({ s, setup }) {
    if (s.rows.length < Math.min(NEED, Math.floor(setup.top / G / setup.unit))) return null;
    const x = { name: "m/kg", step: setup.unit * 2, max: Graph.roomFor(s.rows.map(item => item.mass), setup.unit * 2), places: 1 }, tall = Math.max(...s.rows.map(item => item.force)), step = stepFor(tall);
    return fitPlot(s, s.rows.map(item => [item.mass, item.force]), x, { name: "G/N", step, max: Graph.roomFor([tall], step), places: step < 1 ? 1 : 0 }, `重力随质量变化的图像，有 ${s.rows.length} 个点`);
  }

  /* ================= 质量与体积的关系 ================= */
  const SOLIDS = [{ name: "铝块", key: "铝", rho: 2.7, cls: "rl-alu" }, { name: "铁块", key: "铁", rho: 7.9, cls: "rl-iron" }, { name: "松木块", key: "松木", rho: 0.5, cls: "rl-wood" }];
  const SIZES = [[10, 20, 30, 40, 50], [20, 40, 60, 80, 100]], WEIGH_TIME = 1.6;
  const massOf = (kind, volume) => round(SOLIDS[kind].rho * volume, 1);
  // 右盘的砝码按质量从大到小取，不够 5 g 的部分用游码；宽、高只是示意
  const WEIGHTS = [[500, 24, 40], [200, 20, 34], [200, 20, 34], [100, 16, 28], [50, 13, 23], [20, 10, 18], [20, 10, 18], [10, 8, 14], [5, 7, 11]];
  function weightsFor(mass) {
    let rest = mass;
    const used = WEIGHTS.filter(([value]) => rest >= value && (rest -= value, true)), wide = used.reduce((sum, [, width]) => sum + width + 3, -3);
    let x = -wide / 2;
    return used.map(([, width, height]) => { const left = x; x += width + 3; return `<path class="rl-weight" d="M${n2(left)} -26v${-height}h${width}v${height}Z"/>`; }).join("");
  }
  const massLab = {
    id: "massVolumeLab", menuTitle: "探究质量与体积的关系", menuMeta: "称质量 · 画 m–V 图像 · 换物质再比", title: "探究同种物质的质量与体积的关系", block: "力学",
    textbook: book("上册", "第六章 质量与密度", "第2节 密度", [144, 145, 146]),
    keywords: /质量.{0,8}体积|体积.{0,8}质量/,
    require: [/质量/, /体积/, /关系/, /探究|实验|研究/],
    forbid: forbid("浮力|压强|气体|溶|液体|水|空心|混合|反应|量筒|化学|生成|重力"),
    supported: /重力|物重|质量|体积|关系/,
    params: [
      { label: "先测的物质", desc: "先测几块同种物质的", options: SOLIDS.map(item => item.name) },
      { label: "物块的大小", desc: "五块，体积依次增大", options: SIZES.map(list => `${list[0]}～${list[4]} cm³`) }
    ],
    example: "先测哪种物质，例如“探究铁块的质量与体积的关系”",
    of: source => [indexIn(SOLIDS.map(item => item.key), source) + 1, /较大的一组/.test(source) ? 2 : 1],
    ask: (p1, p2) => `探究同种物质的质量与体积的关系，先测${SOLIDS[p1 - 1].name}，用较${p2 === 1 ? "小" : "大"}的一组物块`,
    setup: (p1, p2) => ({ first: p1 - 1, sizes: SIZES[p2 - 1] }),
    initial: ({ p1 }) => ({ kind: p1 - 1, size: 0, on: false, moving: false, rows: [], turn: Graph.TURN.start }),
    act(c, action, value) {
      const { s, setup } = c;
      if (s.moving && action !== "level") return { keep: true };
      if (action === "kind") { s.kind = Number(value); s.on = false; s.note = null; return; }
      if (action === "size") { s.size = Number(value); s.on = false; s.note = null; return; }
      if (action === "weigh" && !s.on) { s.on = true; s.moving = true; s.note = null; return { later: "level", delay: WEIGH_TIME * 1000 + 100, motion: true }; }
      if (action === "level" && s.moving) {
        const volume = setup.sizes[s.size], mass = massOf(s.kind, volume);
        s.moving = false;
        if (!s.rows.some(item => item.kind === s.kind && item.volume === volume)) s.rows = [...s.rows, { kind: s.kind, volume, mass }].sort((a, b) => (a.kind === setup.first ? -1 : a.kind) - (b.kind === setup.first ? -1 : b.kind) || a.volume - b.volume);
        s.note = { tone: "good", text: `横梁平衡，${volume} cm³ 的${SOLIDS[s.kind].name}质量是 ${mass} g。` };
        return;
      }
      if (action === "turn") s.turn = value;
    },
    leave(s) { if (s.moving) { s.moving = false; s.on = false; } },
    frame({ s }, elapsed) {
      if (!s.moving) return null;
      const time = elapsed / 1000, fade = Math.max(0, 1 - time / WEIGH_TIME);
      return beamAt(-7 * Math.exp(-1.6 * time) * Math.cos(8 * time) * Math.min(1, fade * 4)); // 放上物块先向左沉，加好砝码后摆动几次停在水平位置
    },
    waiting(c) {
      const { s, setup } = c, first = SOLIDS[setup.first].name, own = s.rows.filter(item => item.kind === setup.first), others = s.rows.filter(item => item.kind !== setup.first);
      if (own.length < 4) return `先称${first}，至少 4 块（已有 ${own.length} 块）。`;
      if (!massPlot(c).fit.ok) return "转动直线，使数据点均匀地分布在它的两侧。";
      return others.length >= 2 ? "" : `换一种物质，再称 2 块和${first}比较（已有 ${others.length} 块）。`;
    },
    questionTitle: "3. 得出结论",
    questions: () => [
      { key: "law", label: "同种物质，质量跟体积", wrap: true, options: [["direct", "成正比"], ["inverse", "成反比"], ["none", "没有关系"]], answer: "direct", hint: "看图线是不是过原点的直线。" },
      { key: "same", label: "同种物质的 m/V", wrap: true, options: [["same", "相同"], ["grow", "体积越大越大"]], answer: "same", hint: "看表里同一种物质那几行的最后一列。" },
      { key: "other", label: "不同物质的 m/V", wrap: true, options: [["diff", "一般不同"], ["same", "都相同"]], answer: "diff", hint: "比较两种物质的最后一列。" }
    ],
    stage({ s, setup }) {
      const solid = SOLIDS[s.kind], volume = setup.sizes[s.size], side = n2(24 * Math.cbrt(volume / 10)), mass = massOf(s.kind, volume);
      const block = `<rect class="${solid.cls}" x="${n2(-side / 2)}" y="${-side}" width="${side}" height="${side}" rx="3"/>`;
      const place = beamAt(0), live = name => `data-live-style style="${place[name]}"`;
      return `<svg class="rl-meter" viewBox="0 0 560 330" role="img" aria-label="托盘天平，${s.on ? `左盘放着 ${volume} 立方厘米的${solid.name}，右盘放着砝码${s.moving ? "" : `，质量 ${mass} 克`}` : `${volume} 立方厘米的${solid.name}放在桌上`}">
          <path class="rl-table" d="M20 312H540"/><path class="rl-base" d="M190 308V292H370V308Z"/><path class="rl-base" d="M272 292V170H288V292Z"/>
          ${part("beam", '<path class="rl-beam-bar" d="M-150 0H150"/><path class="rl-arrow" d="M0 0V62"/>', "g", live("beam"))}<circle class="rl-hub" cx="280" cy="170" r="6"/>
          <path class="rl-minor" d="M262 236v8M271 238v10M280 239v14M289 238v10M298 236v8"/>
          ${part("left", `<path class="rl-hook" d="M0 0V-18"/><path class="rl-pan" d="M-62 -26H62L50 -18H-50Z"/>${part("load", s.on ? `<g transform="translate(0 -26)">${block}</g>` : "", "g")}`, "g", live("left"))}
          ${part("right", `<path class="rl-hook" d="M0 0V-18"/><path class="rl-pan" d="M-62 -26H62L50 -18H-50Z"/>${part("weights", s.on ? weightsFor(mass) : "", "g")}`, "g", live("right"))}
          ${part("bench", s.on ? "" : `<g transform="translate(90 309)">${block}</g>`, "g")}
          ${part("text", `<text class="rl-caption" x="14" y="28">${solid.name}，V = ${volume} cm³</text>${s.on && !s.moving ? `<text class="rl-scale-text" x="280" y="84" text-anchor="middle">m = ${mass} g</text>` : ""}`, "g")}
          <text class="rl-caption" x="546" y="28" text-anchor="end">模拟数据</text>
        </svg>`;
    },
    panel(c) {
      const { s, setup } = c, plot = massPlot(c), off = s.solved || s.moving;
      return `${part("pick", `<h4>1. 选物块，称质量</h4>${row("kind", "物质", SOLIDS.map((item, index) => [String(index), item.name]), String(s.kind), off)}${row("size", "体积", setup.sizes.map((size, index) => [String(index), String(size)]), String(s.size), off)}<div class="rl-actions rl-submit">${button("weigh", s.moving ? "等横梁平衡…" : s.on ? "已称好" : "放上天平称", { primary: !s.on, disabled: s.on || off })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["物质", "体积<br>V/cm³", "质量<br>m/g", "m/V<br>/(g·cm⁻³)"], s.rows.map(item => [SOLIDS[item.kind].name, item.volume, item.mass, n2(item.mass / item.volume)])))}
        ${part("graph", Explore.step(`2. 画出${SOLIDS[setup.first].name}的 m–V 图像`, Boolean(plot), plot ? `${plot.svg}<p class="rl-help">${plot.fit.text}</p>` : "", `称够 4 块${SOLIDS[setup.first].name}以后再画。`))}
        ${part("turn", plot ? slider("turn", "转动直线", { min: Graph.TURN.min, max: Graph.TURN.max, value: s.turn, disabled: s.solved }) : "")}`;
    },
    solution: ({ setup }) => `同种物质的质量跟体积成正比，比值 m/V 相同，${SOLIDS[setup.first].name}是 ${SOLIDS[setup.first].rho} g/cm³；不同物质的比值一般不同。这个比值就是物质的密度。`,
    law: "同种物质，m/V 相同", facts: ({ setup }) => [[`${SOLIDS[setup.first].name}的 m/V`, `${SOLIDS[setup.first].rho} g/cm³`]],
    intro: "先称几块同种物质、大小不同的物块，再换一种物质比较。",
    how: "比较每一组的 m/V", howDetail: "先保持物质相同，只改变体积；再换物质",
    readout: "同种物质，质量跟体积成正比",
    context: ({ s, setup }) => `学生在做“探究同种物质的质量与体积的关系”，先测${SOLIDS[setup.first].name}，数据是模拟的，已称 ${s.rows.length} 块。`,
    copy: model => ({
      steps: [
        ["选物块", "先用同种物质、体积不同的几块", "物质相同，才能看出质量只跟体积的关系。"],
        ["称质量", "物块放左盘，砝码放右盘，横梁平衡后读数", "体积已经写明，由边长算出。"],
        ["画图像", "以体积为横轴、质量为纵轴，描点画线", "再换一种物质，比较 m/V。"],
        ["得出结论", model.s.solved ? model.conclusion : "由图线和比值说出质量跟体积的关系", "同种物质和不同物质要分开说。"]
      ],
      mentor: "为什么不能只称<strong>一块</strong>铝就说出规律？",
      hint: "小提示：看表里最后一列，<strong>同种物质</strong>的几行有什么特点？",
      challenge: "试试看：先测<strong>松木块</strong>，图线比铝块更陡还是更平？"
    })
  };
  function beamAt(angle) {
    const drop = n2(150 * Math.sin(angle * Math.PI / 180));
    return { beam: `transform: translate(280px, 170px) rotate(${n2(angle)}deg)`, left: `transform: translate(130px, ${170 - drop}px)`, right: `transform: translate(430px, ${170 + drop}px)` };
  }
  function massPlot({ s, setup }) {
    const own = s.rows.filter(item => item.kind === setup.first);
    if (own.length < 4) return null;
    const tall = Math.max(...own.map(item => item.mass)), step = stepFor(tall), wide = setup.sizes[0];
    return fitPlot(s, own.map(item => [item.volume, item.mass]), { name: "V/cm³", step: wide, max: wide * 6, places: 0 }, { name: "m/g", step, max: Graph.roomFor([tall], step), places: step < 1 ? 1 : 0 }, `${SOLIDS[setup.first].name}的质量随体积变化的图像，有 ${own.length} 个点`);
  }

  /* ================= 浮力的大小与哪些因素有关 ================= */
  const LIQUIDS = [{ name: "水", density: 1, fill: "rgba(96,165,224,.42)" }, { name: "盐水", density: 1.1, fill: "rgba(62,132,196,.5)" }, { name: "酒精", density: 0.8, fill: "rgba(170,196,226,.45)" }];
  const COLUMNS = [{ area: 20, weight: 6 }, { area: 30, weight: 8 }], TALL = 10, DEEP = 14, CM = 8, FLOOR = 256; // 圆柱体高 10 cm；画面上 1 cm = 8
  const sunk = (area, depth) => Math.min(depth, TALL) * area; // 浸在液体中的体积，cm³
  const buoyancy = (area, liquid, depth) => LIQUIDS[liquid].density * 10 * sunk(area, depth) / 1000; // g 取 10 N/kg
  const buoyancyLab = {
    id: "buoyancyLab", menuTitle: "探究浮力的影响因素", menuMeta: "改变深度 · 换液体 · 称重法", title: "探究浮力的大小与哪些因素有关", block: "力学",
    textbook: book("下册", "第十章 浮力", "第1节 浮力", [66]),
    keywords: /浮力/,
    require: [/浮力/, /探究|实验|研究/, /因素|关系|有关/],
    forbid: forbid("阿基米德|排开|漂浮|悬浮|沉底|上浮|浸没|密度计|轮船|潜水艇|气球|形状|物体的?密度|物体的?质量|木块|乒乓球|压力差|重力|物重|重量"),
    supported: /浮力|因素|关系|有关/,
    params: [
      { label: "先用的液体", desc: "后面还要换一种比较", options: LIQUIDS.map(item => item.name) },
      { label: "圆柱体", desc: "高都是 10 cm，粗细不同", options: COLUMNS.map(item => `底面积 ${item.area} cm²`) }
    ],
    example: "先用哪种液体，例如“探究浮力的大小与哪些因素有关，先用盐水”",
    of: source => [/先用盐水/.test(source) ? 2 : /先用酒精/.test(source) ? 3 : 1, /较粗的圆柱体/.test(source) ? 2 : 1],
    ask: (p1, p2) => `探究浮力的大小与哪些因素有关，先用${LIQUIDS[p1 - 1].name}，挂较${p2 === 1 ? "细" : "粗"}的圆柱体`,
    setup: (p1, p2) => ({ ...COLUMNS[p2 - 1] }),
    initial: ({ p1 }) => ({ liquid: p1 - 1, depth: 0, air: false, rows: [] }),
    act({ s, setup }, action, value) {
      if (action === "depth") { s.depth = value; s.note = null; return; }
      if (action === "liquid") { s.liquid = Number(value); s.depth = 0; s.note = { text: "换了液体，圆柱体擦干后重新浸入。" }; return; }
      if (action !== "record") return;
      if (!s.air) {
        if (s.depth) { s.note = { tone: "bad", text: "先在空气中测出圆柱体的重力 G。把烧杯降到最低，让圆柱体离开液体。" }; return; }
        s.air = true; s.note = { tone: "good", text: `圆柱体的重力 G = ${setup.weight} N。升高烧杯，让它浸入液体。` };
        return;
      }
      if (!s.depth) { s.note = { text: "圆柱体还没有浸入液体。升高烧杯再记。" }; return; }
      if (s.rows.some(item => item.liquid === s.liquid && item.depth === s.depth)) { s.note = { text: "这一组已经记过了，改变深度或换液体再记。" }; return; }
      const force = buoyancy(setup.area, s.liquid, s.depth), shown = round(setup.weight - force, 2);
      s.rows = [...s.rows, { liquid: s.liquid, depth: s.depth, volume: sunk(setup.area, s.depth), shown, force: round(force, 2) }];
      s.note = { tone: "good", text: `示数 ${shown.toFixed(2)} N，浮力 F浮 = G − F示 = ${force.toFixed(2)} N。${s.depth === TALL ? "圆柱体刚好浸没。" : ""}` };
    },
    waiting({ s }) {
      if (!s.air) return "先测出圆柱体在空气中的重力。";
      const pairs = test => LIQUIDS.some((_, liquid) => s.rows.filter(item => item.liquid === liquid && test(item.depth)).length >= 2);
      const rest = [];
      if (!pairs(depth => depth < TALL)) rest.push("同种液体，没有浸没时的两个深度");
      if (!pairs(depth => depth >= TALL)) rest.push("同种液体，浸没以后的两个深度");
      if (new Set(s.rows.filter(item => item.depth >= TALL).map(item => item.liquid)).size < 2) rest.push("在另一种液体中也浸没一次");
      return rest.length ? `还要记：${rest.join("；")}。` : "";
    },
    questionTitle: "3. 得出结论",
    questions: () => [
      { key: "volume", label: "液体相同，浸在液体中的体积越大，浮力", wrap: true, options: [["big", "越大"], ["small", "越小"], ["same", "不变"]], answer: "big", hint: "比较同种液体、没有浸没的两行。" },
      { key: "density", label: "都浸没时，液体的密度越大，浮力", wrap: true, options: [["big", "越大"], ["small", "越小"], ["same", "不变"]], answer: "big", hint: "盐水的密度比水大，水的密度比酒精大。比较都浸没的两行。" },
      { key: "depth", label: "浸没以后，深度增大，浮力", wrap: true, options: [["big", "变大"], ["small", "变小"], ["same", "不变"]], answer: "same", hint: "比较同种液体、浸没以后的两行。" }
    ],
    stage({ s, setup }) {
      const liquid = LIQUIDS[s.liquid], half = setup.area === 20 ? 32 : 40, shown = round(setup.weight - buoyancy(setup.area, s.liquid, s.depth), 2), surface = FLOOR - s.depth * CM, lift = n2(-s.depth * CM);
      const move = `data-live-style style="transform: translate(0, ${lift}px)"`;
      return `<svg class="rl-meter" viewBox="0 0 560 420" role="img" aria-label="圆柱体挂在弹簧测力计下，下表面在${liquid.name}中的深度是 ${s.depth} 厘米，示数 ${shown.toFixed(2)} 牛">
          <path class="rl-stand-rod" d="M40 6V404M16 408H330M40 8H170"/>
          ${scaleArt(170, 10, 118, 10, shown)}
          <path class="rl-hook" d="M170 128V176"/>
          <rect class="rl-iron" x="${170 - half}" y="176" width="${half * 2}" height="80" rx="3"/>${range(4).map(index => `<path class="rl-tick-fine" d="M${170 - half} ${192 + index * 16}h12"/>`).join("")}
          ${part("cup", part("fluid", `<path d="M74 ${FLOOR}H266V388H74Z" style="fill: ${liquid.fill}"/><path class="rl-water-line" d="M74 ${FLOOR}H266"/><text class="rl-caption" x="92" y="378">${liquid.name}</text>`, "g") + '<path class="rl-beaker" d="M70 244V390H270V244"/><path class="rl-base" d="M80 394H260V402H80Z"/>', "g", move)}
          ${part("lens", s.depth ? `<path class="rl-arrow" d="M288 ${surface + 4}V${FLOOR - 4}m-6 -8l6 8l6 -8M282 ${surface + 12}l6 -8l6 8"/><path class="rl-guide" d="M268 ${surface}H298M${170 + half} ${FLOOR}H298"/><text class="rl-scale-text" x="304" y="${n2((surface + FLOOR) / 2 + 7)}">h = ${s.depth} cm</text>` : "", "g")}
          ${part("text", `<text class="rl-scale-text" x="330" y="56">F示 = ${shown.toFixed(2)} N</text>${s.air ? `<text class="rl-caption" x="330" y="90">G = ${setup.weight} N</text>` : ""}<text class="rl-caption" x="330" y="340">圆柱体高 10 cm</text><text class="rl-caption" x="330" y="368">底面积 ${setup.area} cm²</text>`, "g")}
          <text class="rl-caption" x="546" y="24" text-anchor="end">模拟数据</text>
        </svg>`;
    },
    panel({ s }) {
      return `${part("air", `<h4>1. 测出重力 G</h4>${s.air ? "" : '<p class="rl-help">圆柱体还没有浸入液体时，记下测力计的示数。</p>'}`)}
        ${part("dip", !s.air ? '<h4 class="rl-later">2. 浸入液体，记录示数</h4>' : `<h4>2. 浸入液体，记录示数</h4><p class="rl-help">每次只改变一个量：先改变深度，再换液体。</p>${row("liquid", "液体", LIQUIDS.map((item, index) => [String(index), item.name]), String(s.liquid), s.solved)}`)}
        ${part("depth", s.air ? slider("depth", "升高烧杯", { min: 0, max: DEEP, value: s.depth, disabled: s.solved }) : "")}
        ${part("save", `<div class="rl-actions rl-submit">${button("record", s.air ? "记录这一组" : "记下重力 G", { primary: true, disabled: s.solved })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["液体", "深度<br>h/cm", "浸入体积<br>V/cm³", "示数<br>/N", "浮力<br>/N"], s.rows.map(item => [LIQUIDS[item.liquid].name, item.depth, item.volume, item.shown.toFixed(2), item.force.toFixed(2)])))}`;
    },
    solution: () => "浮力的大小跟物体浸在液体中的体积有关，跟液体的密度有关：浸入的体积越大、液体的密度越大，浮力越大。浸没以后，浮力跟深度无关。",
    law: "F浮 = G − F示", facts: ({ s }) => [["记录组数", `${s.rows.length} 组`]],
    intro: "先测出圆柱体的重力，再改变深度、换液体，记下几组示数。",
    how: "F浮 = G − F示", howDetail: "控制变量：一次只改变一个量，g 取 10 N/kg",
    readout: "跟浸入体积、液体密度有关",
    context: ({ s }) => `学生在做“探究浮力的大小与哪些因素有关”，数据是模拟的，已记 ${s.rows.length} 组。`,
    copy: model => ({
      steps: [
        ["测重力", "圆柱体挂在测力计下，在空气中读出 G", "这是称重法的第一步。"],
        ["改变深度", "升高烧杯，记下浸没前、浸没后不同深度的示数", "液体要保持不变。"],
        ["换液体", "换一种液体，让圆柱体也浸没一次", "浸在液体中的体积要相同。"],
        ["得出结论", model.s.solved ? model.conclusion : "比较各行，说出浮力跟哪些量有关", "每次比较的两行只能有一个量不同。"]
      ],
      mentor: "比较不同液体时，为什么要让圆柱体都<strong>浸没</strong>？",
      hint: "小提示：深度从 11 cm 变到 14 cm，<strong>浸在液体中的体积</strong>变了吗？",
      challenge: "试试看：换<strong>粗一些</strong>的圆柱体，同样深度的浮力怎样变？"
    })
  };

  /* ================= 光的反射定律 ================= */
  const ANGLES = [30, 45, 60], O = { x: 280, y: 306 }, SIDES = ["左侧", "右侧"];
  const ray = (angle, radius, side) => ({ x: n2(O.x + side * radius * Math.sin(angle * Math.PI / 180)), y: n2(O.y - radius * Math.cos(angle * Math.PI / 180)) });
  const reflectionLab = {
    id: "reflectionLab", menuTitle: "动手探究反射定律", menuMeta: "改变入射角 · 量反射角 · 折纸板", title: "探究光的反射定律", block: "光学",
    textbook: book("上册", "第四章 光现象", "第2节 光的反射", [93, 94, 95]),
    keywords: /反射/,
    require: [/光/, /反射(?:的)?(?:定律|规律)|反射角.{0,8}入射角|入射角.{0,8}反射角/, /探究|实验|研究|验证/],
    forbid: forbid("折|透镜|玻璃(?!板)|射向空气|漫反射|水面|水中|转过|转动|旋转|增大|减小|变大|变小|两块|潜望镜|作图|画出|声|电磁|速度|太阳|条件反射|神经"),
    supported: /反射|定律|规律|关系/,
    params: [
      { label: "光从哪边射入", desc: "换一边再做一次", options: SIDES },
      { label: "第一次的入射角", desc: "先调到这个角度", options: ANGLES.map(angle => `${angle}°`) }
    ],
    example: "光从哪边射入，例如“探究光的反射定律，让光从右侧射入”",
    of: source => [/右侧射入/.test(source) ? 2 : 1, /较大的入射角/.test(source) ? 3 : /中等的入射角/.test(source) ? 2 : 1],
    ask: (p1, p2) => `探究光的反射定律，让光从${SIDES[p1 - 1]}射入，先用较${["小", "", "大"][p2 - 1]}的入射角`.replace("较的", "中等的"),
    setup: (p1, p2) => ({ side: p1 === 1 ? -1 : 1, first: ANGLES[p2 - 1] }),
    initial: () => ({ angle: 10, asking: false, taught: false, fold: false, folded: false, rows: [] }),
    act({ s, setup }, action, value) {
      const save = () => { s.rows = [...s.rows, { angle: s.angle, back: s.angle }]; s.asking = false; };
      if (action === "angle") { s.angle = value; s.asking = false; s.note = null; return; }
      if (action === "fold") {
        s.fold = value === "yes"; s.asking = false;
        if (s.fold) s.folded = true;
        s.note = s.fold ? { text: "右半纸板折到后面去了。看看纸板上还有没有反射光。".replace("右半", setup.side < 0 ? "右半" : "左半") } : null;
        return;
      }
      if (action === "record") {
        if (s.fold) { s.note = { tone: "bad", text: "纸板折过去了，看不到反射光，量不出反射角。先把纸板展平。" }; return; }
        if (!s.rows.length && s.angle !== setup.first) { s.note = { tone: "bad", text: `第一次先把入射角调到 ${setup.first}°。` }; return; }
        if (s.rows.some(item => item.angle === s.angle)) { s.note = { text: "这个角度已经记过了，换一个入射角。" }; return; }
        if (!s.taught) { s.asking = true; s.note = null; return; }
        save(); s.note = { tone: "good", text: `入射角 ${s.angle}°，反射角 ${s.angle}°，已记入表中。` };
        return;
      }
      if (action === "back" && s.asking) {
        const result = Explore.checkCalc(value, { truth: s.angle, gap: 1, mistakes(read, near) {
          if (near(90 - s.angle)) return "这是反射光线和镜面的夹角。反射角要从法线 ON 量起。";
          if (near(2 * s.angle)) return "这是两条光线的夹角。反射角是反射光线和法线 ON 的夹角。";
          return "从中间的 0 数到蓝色光线，每小格 5°。";
        } });
        if (!result.ok) { s.note = { tone: "bad", text: result.message }; return; }
        s.taught = true; save();
        s.note = { tone: "good", text: "读对了。后面几次由程序照同样的方法读出。" };
      }
    },
    noteAt: { back: "note-back" },
    waiting({ s }) {
      if (s.rows.length < 3) return `改变入射角，至少量 3 次（已有 ${s.rows.length} 次）。`;
      return s.folded ? "" : "再把纸板向后折，看还能不能看到反射光。";
    },
    questionTitle: "3. 得出结论",
    questions: () => [
      { key: "size", label: "反射角和入射角的大小", wrap: true, options: [["same", "相等"], ["big", "反射角大"], ["small", "反射角小"]], answer: "same", hint: "比较表里每一行的两个角。" },
      { key: "side", label: "反射光线和入射光线", wrap: true, options: [["two", "在法线两侧"], ["one", "在法线同侧"]], answer: "two", hint: "看两条光线各在 ON 的哪一边。" },
      { key: "plane", label: "纸板折过去看不到反射光，说明三条线", wrap: true, options: [["in", "在同一平面内"], ["out", "不在同一平面内"]], answer: "in", hint: "纸板展平时能看到，折过去就看不到。反射光在哪个平面里？" }
    ],
    stage({ s, setup: { side } }) {
      const ticks = way => range(18).map(index => index * 5 + (way > 0 ? 5 : 0)).filter(angle => angle <= 85).map(angle => { const a = ray(angle, 196, way), b = ray(angle, angle % 10 ? 204 : 210, way), t = ray(angle, 226, way); return `<path class="${angle % 10 ? "rl-tick-fine" : "rl-tick"}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>${angle % 30 || !angle && way > 0 ? "" : `<text class="rl-unit-text" x="${t.x}" y="${n2(t.y + 6)}" text-anchor="middle">${angle}</text>`}`; }).join("");
      const line = (way, cls, inward) => { const far = ray(s.angle, 190, way), mid = ray(s.angle, 104, way), turn = way * s.angle + (inward ? 180 : 0); return `<path class="${cls}" d="M${far.x} ${far.y}L${O.x} ${O.y}"/><path class="${cls}" d="M-8 9L0 -4L8 9" transform="translate(${mid.x} ${mid.y}) rotate(${n2(turn)})"/>`; };
      const half = way => way < 0 ? "M40 62H280V306H40Z" : "M280 62H520V306H280Z", bent = way => way < 0 ? "M280 62V306L168 276V96Z" : "M280 62V306L392 276V96Z";
      return `<svg class="rl-meter" viewBox="0 0 560 360" role="img" aria-label="平面镜上竖直立着纸板，光从${side < 0 ? "左" : "右"}侧射到 O 点，入射角 ${s.angle} 度。${s.fold ? "另一半纸板折到后面，看不到反射光" : "纸板上能看到反射光"}">
          <path class="rl-sheet" d="${half(side)}"/>${part("board", `<path class="${s.fold ? "rl-sheet-back" : "rl-sheet"}" d="${s.fold ? bent(-side) : half(-side)}"/>`, "g")}
          ${ticks(side)}${part("ticks", s.fold ? "" : ticks(-side), "g")}
          <path class="rl-mirror" d="M30 310H530"/><path class="rl-mirror-back" d="M30 316H530"/>
          <path class="rl-guide" d="M280 306V44"/><text class="rl-caption" x="290" y="54">N</text><text class="rl-caption" x="280" y="344" text-anchor="middle">O</text><text class="rl-caption" x="34" y="344">平面镜</text>
          ${part("rays", `${line(side, "rl-ray-in", true)}${s.fold ? "" : line(-side, "rl-ray-out", false)}`, "g")}
        </svg>`;
    },
    panel({ s, setup }) {
      return `${part("angle-head", `<h4>1. 改变入射角，量出反射角</h4><p class="rl-help">ON 是法线，两个角都从 ON 量起，每小格 5°。${s.rows.length ? "" : `第一次把入射角调到 ${setup.first}°。`}</p>`)}
        ${part("angle", slider("angle", `入射角 ${s.angle}°`, { min: 10, max: 80, step: 5, value: s.angle, disabled: s.solved }))}
        ${part("save", s.asking ? `<p class="rl-help">数一数刻度，反射角是多少？</p>${Explore.calcForm("back", { label: "r", unit: "°" })}` : `<div class="rl-actions rl-submit">${button("record", "量出反射角", { primary: s.rows.length < 3, disabled: s.solved })}</div>`)}
        ${Explore.noteBox(s, "note-back")}
        ${part("record", Explore.table(["次数", "入射角", "反射角"], s.rows.map((item, index) => [index + 1, `${item.angle}°`, `${item.back}°`])))}
        ${part("fold", Explore.step("2. 把纸板向后折", s.rows.length >= 3, row("fold", "纸板", [["no", "展平"], ["yes", "向后折"]], s.fold ? "yes" : "no", s.solved), "量够 3 次以后再折。"))}
        ${Explore.noteBox(s)}`;
    },
    solution: () => "在反射现象中，反射光线、入射光线和法线都在同一平面内；反射光线、入射光线分别位于法线两侧；反射角等于入射角。",
    law: "反射角等于入射角", facts: ({ s }) => [["测量次数", `${s.rows.length} 次`]],
    intro: "先改变入射角，量出几次反射角，再把纸板向后折。",
    how: "两个角都从法线量起", howDetail: "ON 垂直于镜面，是法线",
    readout: "三线共面，两线分居，两角相等",
    context: ({ s }) => `学生在做“探究光的反射定律”，已量 ${s.rows.length} 次${s.folded ? "，折过纸板" : ""}。`,
    copy: model => ({
      steps: [
        ["装好器材", "平面镜放平，纸板竖直立在镜面上", "纸板上的 ON 垂直于镜面。"],
        ["量角度", "改变入射角，分别量出反射角", "角是光线和法线的夹角，不是和镜面的夹角。"],
        ["折纸板", "把另一半纸板向后折，看反射光", "折之前和折之后对比。"],
        ["得出结论", model.s.solved ? model.conclusion : "从大小、位置、平面三方面说", "多量几次，规律才可靠。"]
      ],
      mentor: "为什么要把光<strong>贴着纸板</strong>射向镜面？",
      hint: "小提示：先认清<strong>法线</strong>，再量角。",
      challenge: "试试看：让光从<strong>另一侧</strong>沿原来反射光的方向射入，它会从哪里射出？"
    })
  };

  // 只有带数据的题才由原来的计算模板接；这里按“探究……”整句接题
  const labs = { gravity: gravityLab, mass: massLab, buoyancy: buoyancyLab, reflection: reflectionLab };
  kit.register(Object.fromEntries(Object.values(labs).map(lab => [lab.id, Explore.define(lab)])));
  window.MasterLabInquiry = Object.freeze({ ...labs, gravityPlot, massPlot, buoyancyOf: buoyancy });
})();
