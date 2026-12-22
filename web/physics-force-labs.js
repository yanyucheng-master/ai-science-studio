/* 两个研究力的高中实验（2026-12-22）：探究弹簧弹力与形变量的关系；探究两个互成角度的力的合成规律。
   教材依据：人教版必修第一册第三章第1节 60、61 页（弹簧自由下垂时下端的位置，悬挂钩码，弹力等于钩码的重力，F–x 图像，F = kx，弹性限度），
   第4节 73 页（两个测力计把小圆环拉到 O 点，再用一个测力计拉到同一点，作力的图示，平行四边形定则）。数据是模拟的，画面里写明。 */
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
  const SOURCE = "人教版 物理 必修第一册", CHAPTER = "第三章 相互作用——力";

  /* ================= 弹簧弹力与形变量的关系 ================= */
  const SPRINGS = [{ name: "甲", k: 40, long: 8, limit: 6.5 }, { name: "乙", k: 60, long: 9.2, limit: 7.5 }, { name: "丙", k: 80, long: 10.4, limit: 9 }];
  const GRAMS = [50, 100], MOST = 8, NEED = 6; // NEED：连同没挂钩码的一次
  const lengthAt = (p1, p2, count, spoiled = false) => {
    const { k, long, limit } = SPRINGS[p1 - 1], force = count * GRAMS[p2 - 1] / 100, shake = count ? (Reading.series(`springForce-${p1}-${p2}`, count)() - 0.5) * 0.08 : 0;
    return round(long + (spoiled ? 1.3 : 0) + force / k * 100 + Math.max(0, force - limit) * 4 + shake, 2);
  };
  const springLab = {
    id: "springForce", level: "senior", stageName: "高中必修1", menuTitle: "探究弹簧弹力与形变量的关系", menuMeta: "挂钩码 · 记长度 · 画 F–x 图像", block: "力学",
    textbook: [{ book: SOURCE, chapter: CHAPTER, section: "1 重力与弹力", pages: [60, 61] }],
    keywords: /弹簧(?!测力计)|胡克定律/,
    require: [/弹簧|胡克定律/, /弹力|拉力|胡克|劲度系数/, /形变|伸长|胡克|劲度系数/, /探究|实验|研究|验证|测量|测定/],
    forbid: /如图|某|下列|说法|不过原点|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|原因|判断|求|计算|已知|测力计|压缩|串联|并联|弹性势能|橡皮|小球|物块|滑块|原长为|\d+(?:\.\d+)?\s*(?:N|牛|cm|厘米|mm|m\b)/,
    supported: /关系|图像|规律|定律|劲度系数/,
    params: [
      { label: "弹簧", desc: "三根弹簧，软硬和原长不同", options: SPRINGS.map(item => `弹簧${item.name}`) },
      { label: "每个钩码", desc: "g 取 10 N/kg", options: GRAMS.map(grams => `${grams} g`) }
    ],
    example: "弹簧和钩码，例如“探究弹簧弹力与形变量的关系，用弹簧乙，每个钩码 100g”",
    tokens: ["mass", "g"], used: (p1, p2) => [{ cls: "mass", value: GRAMS[p2 - 1] / 1000 }, { cls: "g", value: 10 }],
    of(source) {
      const mass = source.match(/(\d+)\s*(?:g|克)/);
      return [Math.max(1, SPRINGS.findIndex(item => source.includes(`弹簧${item.name}`)) + 1), mass ? GRAMS.indexOf(Number(mass[1])) + 1 : 1];
    },
    ask: (p1, p2) => `探究弹簧弹力与形变量的关系：用弹簧${SPRINGS[p1 - 1].name}，在它的下端逐个悬挂 ${GRAMS[p2 - 1]}g 的钩码，记录弹簧的长度，作出 F–x 图像`,
    setup: (p1, p2) => ({ ...SPRINGS[p1 - 1], grams: GRAMS[p2 - 1], unit: GRAMS[p2 - 1] / 100 }),
    noteAt: { stiff: "note-stiff" },
    initial: () => ({ count: 0, moving: false, spoiled: false, rows: [], axis: "", turn: Graph.TURN.start, k: false }),
    act(c, action, value) {
      const { s, p1, p2, setup } = c;
      if (action === "count" && !s.moving) {
        s.count = Math.min(MOST, Math.max(0, s.count + (value === "more" ? 1 : -1)));
        s.moving = true; s.note = null;
        return { later: "settle", delay: 800 };
      }
      if (action === "settle") {
        s.moving = false;
        if (s.count * setup.unit > setup.limit) { s.spoiled = true; s.note = { tone: "bad", text: "钩码太重，超过了弹簧的弹性限度，取下钩码后弹簧也不能恢复原长。换一根同样的弹簧，少挂几个。" }; }
        return;
      }
      if (action === "swap" && s.spoiled) { Object.assign(s, { spoiled: false, count: 0, moving: false }); s.note = { text: "换了一根同样的弹簧。已经记下的数据还可以用。" }; return; }
      if (action === "record" && !s.moving && !s.spoiled) {
        if (!s.rows.length && s.count) { s.note = { tone: "bad", text: "先取下全部钩码，记下弹簧自由下垂时的长度，才能算出伸长了多少。" }; return; }
        if (s.rows.some(item => item.count === s.count)) { s.note = { text: "这一组已经记过了，增加或减少钩码再记。" }; return; }
        const long = lengthAt(p1, p2, s.count);
        s.rows = [...s.rows, { count: s.count, force: round(s.count * setup.unit, 1), long, x: round(long - setup.long, 2) }].sort((a, b) => a.count - b.count);
        s.note = { tone: "good", text: s.count ? `挂 ${s.count} 个钩码：弹力等于钩码的重力 ${(s.count * setup.unit).toFixed(1)} N，弹簧长 ${long.toFixed(2)} cm。` : `弹簧自由下垂时长 ${long.toFixed(2)} cm，这是原长 l₀。` };
        return;
      }
      if (action === "axis" && s.rows.length >= NEED && !s.k) { s.axis = value; s.note = null; return; }
      if (action === "turn" && !s.k) { s.turn = value; return; }
      if (action === "stiff" && !s.k && plot(c).fit?.ok) {
        const truth = Graph.bestSlope(s.rows.map(item => [item.x / 100, item.force])), heavy = s.rows[s.rows.length - 1];
        const result = Explore.checkCalc(value, { truth, gap: truth * 0.045, mistakes(read, near) {
          if (near(truth / 100)) return "伸长量要换成米：1 cm = 0.01 m。";
          if (near(100 / truth) || near(1 / truth)) return "斜率是 F 除以 x，你可能除反了。";
          if (near(heavy.force / heavy.long * 100)) return "x 是伸长量，不是弹簧的总长度。";
          return "在直线上取一个离原点远的点，读出 F 和 x，x 换成米，再用 F 除以 x。";
        } });
        s.k = result.ok;
        s.note = result.ok ? { tone: "good", text: `k ≈ ${Math.round(truth)} N/m，它表示弹簧每伸长 1 m 所需的力。` } : { tone: "bad", text: result.message };
      }
    },
    leave(s) { s.moving = false; },
    waiting(c) {
      const { s } = c;
      if (!s.rows.length) return "先记下弹簧自由下垂时的长度。";
      if (s.rows.length < NEED) return `再挂上钩码，至少记 ${NEED} 组（已有 ${s.rows.length} 组）。`;
      if (s.axis !== "x") return s.axis ? "图线不过原点：没挂钩码时，弹簧已经有长度 l₀。横轴换成伸长量 x 再看。" : "先选横轴，画出图像。";
      if (!plot(c).fit.ok) return "转动直线，使数据点均匀地分布在它的两侧。";
      return s.k ? "" : "再由图线的斜率算出 k。";
    },
    questionTitle: "4. 得出结论",
    questions: () => [
      { key: "law", label: "弹性限度内，弹力 F 的大小", wrap: true, options: [["x", "跟伸长量 x 成正比"], ["l", "跟总长度 l 成正比"], ["inverse", "跟伸长量 x 成反比"]], answer: "x", hint: "哪一幅图的图线是过原点的直线？" },
      { key: "stiff", label: "图线越陡，表示弹簧", wrap: true, options: [["hard", "越硬，k 越大"], ["soft", "越软，k 越小"]], answer: "hard", hint: "图线越陡，伸长同样的长度需要的力越大。" }
    ],
    stage(c) {
      const { s, p1, p2, setup } = c, long = lengthAt(p1, p2, s.count, s.spoiled), TOP = 34, CM = 10.6, ZOOM = 96;
      const bottom = value => n2(TOP + value * CM), end = bottom(long);
      const height = end - TOP - 12, turns = 11;
      // 弹簧按原长画好，再在竖直方向拉伸
      const coil = `M150 0V6${range(turns).map(index => { const y = 6 + index * 84 / turns, step = 84 / turns; return `C176 ${n2(y)} 176 ${n2(y + step * .5)} 150 ${n2(y + step * .5)}S124 ${n2(y + step)} 150 ${n2(y + step)}`; }).join("")}V100`;
      const ticks = range(59).map(index => `<path class="${index % 2 ? "rl-tick-fine" : "rl-tick"}" d="M204 ${bottom(index / 2)}h${index % 2 ? 12 : 20}"/>${index % 10 ? "" : `<text class="rl-unit-text" x="230" y="${n2(bottom(index / 2) + 6)}">${index / 2}</text>`}`).join("");
      const zoom = range(291).filter(index => index >= 60).map(index => `<path class="${index % 10 ? "rl-minor" : "rl-major"}" d="M438 ${n2(index / 10 * ZOOM)}h${index % 10 === 0 ? 40 : index % 5 === 0 ? 30 : 20}"/>${index % 10 ? "" : `<text class="rl-scale-text" x="486" y="${n2(index / 10 * ZOOM + 7)}">${index / 10}</text>`}`).join("");
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="弹簧${setup.name}竖直挂在铁架台上，旁边立着刻度尺。下面挂着 ${s.count} 个钩码，弹簧下端在 ${long} 厘米处${s.spoiled ? "，已超过弹性限度" : ""}">
          <path class="rl-stand-rod" d="M56 24V384M22 386H270M56 34H204"/><path class="rl-metal rl-metal-thin" d="M150 24V34"/>
          <rect class="rl-ruler" x="202" y="${TOP - 8}" width="60" height="${n2(29 * CM + 16)}"/>${ticks}<text class="rl-caption" x="264" y="22" text-anchor="end">cm</text>
          ${part("spring", `<path class="rl-coil-line" d="${coil}"/>`, "g", `class="rl-stretch" data-live-style style="transform: translateY(${TOP}px) scaleY(${n2(height) / 100})"`)}
          ${part("load", `<path class="rl-hook" d="M150 -12V-2"/><path class="rl-spring-mark" d="M150 0H200"/><path class="rl-hook" d="M150 0v10"/>${part("hooks", range(s.count).map(index => `<rect class="rl-weight" x="${116 + index % 3 * 23}" y="${10 + Math.floor(index / 3) * 17}" width="21" height="15" rx="3"/>`).join(""), "g")}`, "g", `class="rl-stretch" data-live-style style="transform: translate(0, ${end}px)"`)}
          <text class="rl-caption" x="546" y="24" text-anchor="end">模拟数据</text>
          <clipPath id="springLens"><rect x="332" y="56" width="214" height="270" rx="14"/></clipPath>
          ${part("guide", `<path class="rl-guide" d="M262 ${end}L332 191"/>`, "g")}
          <g clip-path="url(#springLens)"><rect class="rl-lens-back" x="332" y="56" width="214" height="270"/><rect class="rl-ruler" x="436" y="40" width="120" height="300"/>
            ${part("zoom", zoom, "g", `class="rl-stretch" data-live-style style="transform: translate(0, ${n2(191 - long * ZOOM)}px)"`)}
            <path class="rl-hook" d="M372 56V191"/><path class="rl-spring-mark" d="M372 191H436"/></g>
          <rect class="rl-lens-frame" x="332" y="56" width="214" height="270" rx="14"/><text class="rl-caption" x="439" y="350" text-anchor="middle">弹簧下端（放大）</text>
        </svg>`;
    },
    panel(c) {
      const { s, setup } = c, enough = s.rows.length >= NEED, plots = enough && s.axis ? plot(c) : null, showX = s.axis === "x";
      return `${part("hang", `<h4>1. 挂钩码，记长度</h4><p class="rl-help">刻度尺的零刻度线对齐弹簧上端。先记不挂钩码时的长度，再逐个增加钩码，等弹簧静止后记录。</p>${Explore.counter("count", "钩码", `${s.count} 个（${(s.count * setup.unit).toFixed(1)} N）`, { less: s.count > 0 && !s.spoiled && !s.solved, more: s.count < MOST && !s.spoiled && !s.solved })}
          <div class="rl-actions rl-submit">${s.spoiled ? button("swap", "换一根同样的弹簧", { primary: true }) : button("record", s.moving ? "等弹簧静止…" : "记录这一组", { primary: !enough, disabled: s.moving || s.solved })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["钩码", "弹力<br>F/N", "长度<br>l/cm", ...(showX ? ["伸长量<br>x/cm"] : [])], s.rows.map(item => [item.count, item.force.toFixed(1), item.long.toFixed(2), ...(showX ? [item.x.toFixed(2)] : [])]), "记下的数据会列在这里。"))}
        ${part("graph", !enough ? `<h4>2. 画出图像</h4><p class="rl-help">记够 ${NEED} 组以后再画。</p>` : `<h4>2. 画出图像</h4>${row("axis", "横轴取", [["l", "总长度 l"], ["x", "伸长量 x"]], s.axis, s.k)}${plots ? `${plots.svg}<p class="rl-help">${plots.text}</p>` : ""}`)}
        ${part("turn", showX ? slider("turn", "转动直线", { min: Graph.TURN.min, max: Graph.TURN.max, value: s.turn, disabled: s.k }) : "")}
        ${part("stiff", s.k ? "<h4>3. 由斜率算出 k</h4>" : !(showX && plots.fit.ok) ? '<h4>3. 由斜率算出 k</h4><p class="rl-help">画好过原点的直线以后再算。</p>' : `<h4>3. 由斜率算出 k</h4><p class="rl-help">在直线上取一点，k = F/x，x 的单位用米。保留整数即可。</p>${Explore.calcForm("stiff", { label: "k", unit: "N/m" })}`)}
        ${Explore.noteBox(s, "note-stiff")}`;
    },
    solution: ({ s }) => `在弹性限度内，弹簧弹力的大小跟伸长量成正比，F = kx。这根弹簧的劲度系数 k ≈ ${Math.round(Graph.bestSlope(s.rows.map(item => [item.x / 100, item.force])))} N/m。k 越大，图线越陡，弹簧越硬。`,
    law: "F = kx",
    facts: ({ s, setup }) => [["劲度系数 k", `约 ${Math.round(Graph.bestSlope(s.rows.map(item => [item.x / 100, item.force])))} N/m`], ["原长 l₀", `${setup.long.toFixed(2)} cm`]],
    intro: "先记下弹簧的原长，再逐个增加钩码，记录弹簧的长度。",
    how: "弹力等于钩码的重力", howDetail: "伸长量 x = l − l₀，g 取 10 N/kg",
    readout: "看图线是不是过原点的直线",
    context: ({ s, setup }) => `学生在做“探究弹簧弹力与形变量的关系”，用弹簧${setup.name}，每个钩码 ${setup.grams} g，数据是模拟的，已记录 ${s.rows.length} 组：${s.rows.map(item => `F=${item.force}N、l=${item.long}cm`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["量原长", "弹簧竖直悬挂，自由下垂时记下它的长度", "要在挂好以后量，不要平放在桌上量。"],
        ["挂钩码", "逐个增加钩码，静止后记下弹簧的长度", "弹簧的弹力等于钩码的重力。不要超过弹性限度。"],
        ["画图像", "以 F 为纵轴，在坐标纸上描点，画出图线", "使数据点均匀分布在直线两侧。"],
        ["得出结论", model.s.solved ? model.conclusion : "看哪一种横轴画出的是过原点的直线", "图线的斜率有什么意义？"]
      ],
      mentor: "如果横轴用弹簧的<strong>总长度 l</strong>，图线和横轴的交点表示什么？",
      hint: "小提示：交点处弹力 F = 0，这时弹簧<strong>没有伸长</strong>。",
      challenge: "试试看：换成<strong>更硬</strong>的弹簧丙，图线会变陡还是变平？"
    })
  };
  function plot({ s, setup }) {
    const total = s.axis === "l", points = s.rows.map(item => [(total ? item.long : item.x) / 100, item.force]), most = Math.max(...points.map(([value]) => value));
    const size = most > 0.16 ? 0.05 : most > 0.06 ? 0.02 : 0.01;
    const x = { name: total ? "l/m" : "x/m", step: size, max: Graph.roomFor([most], size), places: 2 }, y = { name: "F/N", step: setup.unit === 1 ? 2 : 1, max: Graph.roomFor(points.map(([, value]) => value), setup.unit === 1 ? 2 : 1), places: 0 };
    const slope = total ? null : Graph.slopeOf(s.turn, x.max, y.max), fit = total ? null : Graph.fit(points.filter(([value]) => value > 0), slope);
    return { points, slope, fit, svg: Graph.paper({ x, y, points, slope, curve: total, label: `弹力随${total ? "总长度" : "伸长量"}变化的图像，有 ${points.length} 个点` }), text: total ? "各点也在一条直线上，但它不过原点。" : fit.text };
  }

  /* ================= 两个互成角度的力的合成规律 ================= */
  const ANGLES = [60, 90, 120], BANDS = [{ name: "甲", full: 3.6 }, { name: "乙", full: 4.4 }]; // full：小圆环拉到最远处时橡皮条的拉力
  const LIMIT = 5, rad = degree => degree * Math.PI / 180;
  const bandForce = (p2, stretch) => BANDS[p2 - 1].full * stretch / 100;
  // 两个拉力和橡皮条方向的夹角是 a、b，合力沿橡皮条方向，大小为 total
  const share = (total, a, b) => [total * Math.sin(rad(b)) / Math.sin(rad(a + b)), total * Math.sin(rad(a)) / Math.sin(rad(a + b))];
  // 测力计的示数带一点误差（不超过 1%），由方向固定算出：画面上看到的和记下来的是同一个数
  const gauge = (force, ...key) => round(force * (1 + (Reading.series(`forceComposition-${key.join("-")}`, 1)() - 0.5) * 0.02), 2);
  const readings = (p2, { mode, a, b, pull }) => { const total = bandForce(p2, pull); return mode === "one" ? [gauge(total, p2, "single")] : share(total, a, b).map((force, index) => gauge(force, p2, a, b, index)); };
  const diagonal = ({ a, b, f1, f2 }) => { const x = f2 * Math.sin(rad(b)) - f1 * Math.sin(rad(a)), y = f1 * Math.cos(rad(a)) + f2 * Math.cos(rad(b)); return { x, y, size: Math.hypot(x, y) }; };
  const forceLab = {
    id: "forceComposition", level: "senior", stageName: "高中必修1", menuTitle: "探究两个互成角度的力的合成规律", menuMeta: "拉到同一点 · 作图 · 比较", block: "力学",
    textbook: [{ book: SOURCE, chapter: CHAPTER, section: "4 力的合成和分解", pages: [73, 74] }],
    keywords: /力的合成|平行四边形定则|合力的方法/,
    require: [/力的合成|平行四边形定则|合力/, /探究|实验|研究|验证/, /互成角度|共点力|平行四边形定则|合成规律|合成的规律|合成法则|求合力的方法/],
    forbid: /如图|某|下列|说法|不过原点|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|原因|判断|求(?!合力的方法)|计算|已知|同一直线|三个力|正交|斜面|钩码|力的分解|速度的合成|运动的合成|位移|\d+(?:\.\d+)?\s*(?:N|牛|cm|厘米)/,
    supported: /规律|关系|定则|合成|合力/,
    params: [
      { label: "第一次的夹角", desc: "两个测力计拉力方向之间的夹角", options: ANGLES.map(angle => `${angle}°`) },
      { label: "橡皮条", desc: "两根橡皮条，松紧不同", options: BANDS.map(item => `橡皮条${item.name}`) }
    ],
    example: "第一次的夹角，例如“探究两个互成角度的力的合成规律，两个拉力的夹角为 90°”",
    tokens: ["angle"], used: p1 => [{ cls: "angle", value: ANGLES[p1 - 1] }],
    of(source) {
      const angle = source.match(/(\d+(?:\.\d+)?)\s*(?:°|度)/);
      return [angle ? ANGLES.indexOf(Number(angle[1])) + 1 : 1, /橡皮条乙/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `探究两个互成角度的力的合成规律：用两个弹簧测力计把橡皮条${BANDS[p2 - 1].name}上的小圆环拉到 O 点，两个拉力的夹角为 ${ANGLES[p1 - 1]}°，再用一个弹簧测力计把它拉到同一点，作出力的图示`,
    setup: p1 => ({ angle: ANGLES[p1 - 1] }),
    noteAt: { size: "note-size" },
    initial: () => ({ mode: "two", a: 25, b: 50, pull: 0, point: null, rows: [], single: null, drawn: false, measured: false, show: 0 }),
    act(c, action, value) {
      const { s, p2, setup } = c;
      if (s.solved && action !== "show") return;
      if (action === "a" || action === "b" || action === "pull") { s[action] = value; s.note = null; return; }
      if (action === "mode" && value !== s.mode) {
        if (value === "one" && s.point === null) { s.note = { tone: "bad", text: "先用两个测力计拉，把 O 点的位置记下来。" }; return; }
        s.mode = value; s.pull = 0;
        s.note = { text: value === "one" ? "撤去两个测力计，小圆环回到 E 点。改用一个测力计，把它拉到同一个 O 点。" : "再用两个测力计拉。换一个夹角，仍把小圆环拉到 O 点。" };
        return;
      }
      if (action === "record") {
        const sum = s.a + s.b, offPoint = s.point !== null && Math.abs(s.pull - s.point) > 1;
        if (offPoint) { s.note = { tone: "bad", text: `小圆环${s.pull < s.point ? "还没有拉到" : "拉过了"} O 点。橡皮条的形变不同，两次的效果就不同，不能比较。` }; return; }
        if (s.mode === "one") {
          [s.single] = readings(p2, s);
          s.note = { tone: "good", text: `一个力 F = ${s.single.toFixed(2)} N，沿橡皮条的方向。它和刚才两个力的作用效果相同，就是它们的合力。` };
          return;
        }
        if (!s.rows.length && s.pull < 50) { s.note = { tone: "bad", text: "拉力太小，读数的误差影响大。把小圆环再拉远一些。" }; return; }
        const [f1, f2] = readings(p2, s);
        if (Math.max(f1, f2) > LIMIT) { s.note = { tone: "bad", text: `拉力超过了测力计的最大刻度 ${LIMIT} N。减小夹角，或者把小圆环拉近一些。` }; return; }
        if (!s.rows.length && sum !== setup.angle) { s.note = { tone: "bad", text: `现在两个拉力的夹角是 ${sum}°，第一次要调到 ${setup.angle}°。` }; return; }
        if (s.rows.length && !s.measured) { s.note = { tone: "bad", text: "先完成第一次的作图，再换夹角。" }; return; }
        if (s.rows.length && Math.abs(sum - setup.angle) < 20) { s.note = { tone: "bad", text: `和第一次的夹角 ${setup.angle}° 太接近，至少相差 20° 再做一次。` }; return; }
        const item = { a: s.a, b: s.b, f1, f2 };
        if (!s.rows.length) { s.point = s.pull; s.rows = [item]; s.note = { tone: "good", text: "在纸上记下 O 点的位置、两个拉力的大小和方向。接着改用一个测力计。" }; }
        else { s.rows = [s.rows[0], item]; s.show = 1; s.note = { tone: "good", text: "换了夹角，再作一次平行四边形，看对角线和 F 是不是仍然重合。" }; }
        return;
      }
      if (action === "draw" && s.single !== null) { s.drawn = true; s.note = null; return; }
      if (action === "show" && s.rows.length > 1) { s.show = Number(value); return; }
      if (action === "size" && s.drawn && !s.measured) {
        const { size } = diagonal(s.rows[0]), { f1, f2 } = s.rows[0];
        const result = Explore.checkCalc(value, { truth: size, gap: 0.12, mistakes(read, near) {
          if (near(f1 + f2)) return "这是两个力的大小相加。要量平行四边形的对角线，两个力的方向不同，不能直接相加。";
          if (near(Math.abs(f1 - f2))) return "这是两个力的大小相减。要量平行四边形的对角线。";
          return "沿绿色的对角线数刻度：长刻度之间是 1 N，每一小格是 0.1 N。";
        } });
        s.measured = result.ok;
        s.note = result.ok ? { tone: "good", text: `对角线表示的力 F′ ≈ ${size.toFixed(2)} N，一个测力计的拉力 F = ${s.single.toFixed(2)} N，在误差范围内相等，方向也相同。换一个夹角再做一次。` } : { tone: "bad", text: result.message };
      }
    },
    waiting({ s }) {
      if (!s.rows.length) return "先用两个测力计把小圆环拉到一个位置，记下 O 点。";
      if (s.single === null) return "再用一个测力计把小圆环拉到同一个 O 点。";
      if (!s.measured) return s.drawn ? "量出平行四边形的对角线，和 F 比较。" : "先作出平行四边形。";
      return s.rows.length < 2 ? "一次还不能说明规律。换一个夹角，再用两个测力计拉到 O 点。" : "";
    },
    questionTitle: "3. 得出结论",
    questions: () => [
      { key: "rule", label: "以两个力为邻边作平行四边形，合力是", wrap: true, options: [["diagonal", "两邻边之间的对角线"], ["other", "另一条对角线"], ["sum", "两条邻边长度的和"]], answer: "diagonal", hint: "看图上哪一条线和 F 几乎重合。" },
      { key: "point", label: "两次拉小圆环，都要", wrap: true, options: [["same", "拉到同一点 O"], ["force", "用同样大的力"]], answer: "same", hint: "橡皮条的形变相同，力的作用效果才相同。" },
      { key: "sum", label: "F 和 F₁ + F₂ 的大小比较", wrap: true, options: [["less", "F 小于 F₁ + F₂"], ["equal", "F 等于 F₁ + F₂"]], answer: "less", hint: "把表里的 F₁、F₂ 相加，再和 F 比较。" }
    ],
    stage(c) {
      const { s, p2 } = c, y = value => n2(292 - value * 1.02), ring = y(s.pull), shown = readings(p2, s);
      const forces = s.mode === "two" ? shown.map((force, index) => ({ force, turn: index ? s.b : -s.a, name: index ? "F₂" : "F₁" })) : [{ force: shown[0], turn: 0, name: "F" }];
      const scaleOf = ({ force, turn }) => `<g transform="rotate(${turn})"><path class="rl-string" d="M0 -8V-44"/><path class="rl-hook" d="M0 -44v-8"/><rect class="rl-body" x="-13" y="-146" width="26" height="94" rx="6"/>${range(11).map(index => `<path class="rl-tick" d="M-9 ${n2(-62 - index * 7.4)}h${index % 2 ? 6 : 10}"/>`).join("")}<path class="rl-spring-mark" d="M-11 ${n2(-136 + Math.min(1.04, force / LIMIT) * 74)}H11"/><circle class="rl-hook" cx="0" cy="-154" r="7"/></g>`;
      const tag = ({ force, turn, name }) => { const far = 184, left = turn < -8, right = turn > 8; return `<text class="rl-force-text" x="${n2(280 + Math.sin(rad(turn)) * far + (left ? -4 : right ? 4 : 26))}" y="${n2(Math.max(34, ring - Math.cos(rad(turn)) * far + (left || right ? 0 : 40)))}" text-anchor="${left ? "end" : "start"}">${name} = ${force > LIMIT ? "超出" : `${force.toFixed(2)} N`}</text>`; };
      const mark = s.point === null ? "" : `<path class="rl-sight" d="M190 ${y(s.point)}H370"/><text class="rl-force-text" x="376" y="${n2(y(s.point) + 6)}">O</text>`;
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="橡皮条下端固定在 G 点，上端连着小圆环。${s.mode === "two" ? `两个弹簧测力计分别向左偏 ${s.a} 度、向右偏 ${s.b} 度拉小圆环` : "一个弹簧测力计沿橡皮条方向拉小圆环"}${s.point === null ? "" : `，小圆环${Math.abs(s.pull - s.point) <= 1 ? "在" : "不在"} O 点`}">
          <rect class="rl-sheet" x="10" y="8" width="540" height="384" rx="8"/>
          <path class="rl-table" d="M220 382H340"/><text class="rl-unit-text" x="296" y="372">G</text><path class="rl-guide" d="M200 292H360"/><text class="rl-unit-text" x="184" y="298">E</text>
          <text class="rl-caption" x="540" y="384" text-anchor="end">模拟数据</text>
          ${part("point", mark, "g")}
          ${part("band", `<path class="rl-band" d="M280 380V${n2(Number(ring) + 8)}"/>`, "g")}
          ${part("pulls", `<g transform="translate(280 ${ring})">${forces.map(scaleOf).join("")}</g><circle class="rl-ring-now" cx="280" cy="${ring}" r="8"/>${s.pull > 4 ? forces.map(tag).join("") : ""}`, "g")}
        </svg>`;
    },
    panel(c) {
      const { s, setup } = c, two = s.mode === "two", item = s.rows[s.show], locked = s.solved;
      const rows = s.rows.map((entry, index) => [index + 1, `${entry.a + entry.b}°`, entry.f1.toFixed(2), entry.f2.toFixed(2), s.measured ? diagonal(entry).size.toFixed(2) : "", s.single === null ? "" : s.single.toFixed(2)]);
      return `${part("mode", `<h4>1. 把小圆环拉到 O 点</h4>${row("mode", "测力计", [["two", "用两个"], ["one", "用一个"]], s.mode, locked)}${two ? `<p class="rl-help rl-tip">两个拉力的夹角现在是 ${s.a + s.b}°${s.rows.length ? "" : `，第一次要调到 ${setup.angle}°`}。</p>` : ""}`)}
        ${part("angles", two ? `${slider("a", "F₁ 向左偏", { min: 15, max: 75, step: 5, value: s.a, disabled: locked })}${slider("b", "F₂ 向右偏", { min: 15, max: 75, step: 5, value: s.b, disabled: locked })}` : "")}
        ${part("pull", slider("pull", "拉动圆环", { min: 0, max: 100, value: s.pull, disabled: locked }))}
        ${part("save", `<div class="rl-actions">${button("record", two ? (s.rows.length ? "记录这一次" : "记下 O 点和两个力") : "记录这个力 F", { primary: !s.rows.length || (!two && s.single === null) || (s.measured && s.rows.length < 2), disabled: locked || s.pull < 5 })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", rows.length ? Explore.table(["次数", "夹角", "F₁/N", "F₂/N", "对角线<br>F′/N", "一个力<br>F/N"], rows) : "")}
        ${part("graph", s.single === null ? '<h4>2. 作力的图示</h4><p class="rl-help">两种拉法都记下来以后再作图。</p>' : `<h4>2. 作力的图示</h4>${s.rows.length > 1 ? row("show", "看哪一次", [["0", "第 1 次"], ["1", "第 2 次"]], String(s.show)) : ""}${figure(item, s)}<div class="rl-actions">${button("draw", s.drawn ? "已作出平行四边形" : "以 F₁、F₂ 为邻边作平行四边形", { primary: !s.drawn, disabled: s.drawn })}</div>`)}
        ${part("size", s.drawn && !s.measured ? `<p class="rl-help">沿绿色的对角线数刻度，读出它表示的力。</p>${Explore.calcForm("size", { label: "F′", unit: "N" })}` : "")}
        ${Explore.noteBox(s, "note-size")}`;
    },
    solution: ({ s }) => `两个力合成时，以表示这两个力的有向线段为邻边作平行四边形，这两个邻边之间的对角线就代表合力的大小和方向。两次的对角线分别是 ${s.rows.map(item => `${diagonal(item).size.toFixed(2)} N`).join("、")}，都和一个力 F = ${s.single.toFixed(2)} N 在误差范围内相等。`,
    law: "平行四边形定则",
    facts: ({ s }) => [["合力 F", `${s.single.toFixed(2)} N`], ["做了几次", `${s.rows.length} 次`]],
    intro: "先用两个测力计把小圆环拉到 O 点，再用一个测力计拉到同一点。",
    how: "用一个力代替两个力，效果相同", howDetail: "橡皮条的形变相同，力的作用效果就相同",
    readout: "每次都要拉到同一点 O",
    context: ({ s }) => `学生在做“探究两个互成角度的力的合成规律”，数据是模拟的，已记录 ${s.rows.length} 次：${s.rows.map(item => `夹角${item.a + item.b}°、F₁=${item.f1}N、F₂=${item.f2}N`).join("；") || "还没有"}${s.single === null ? "" : `；一个力 F=${s.single}N`}。`,
    copy: model => ({
      steps: [
        ["用两个力", "用两个测力计把小圆环拉到 O 点，记下 O 点、两个力的大小和方向", "测力计和纸面平行，读数时视线正对刻度。"],
        ["用一个力", "撤去两个力，用一个测力计把小圆环拉到同一个 O 点", "橡皮条的形变相同，说明作用效果相同。"],
        ["作图", "选定标度，画出 F₁、F₂ 和 F 的图示，再作平行四边形", "量出对角线的长度，按标度换算成力。"],
        ["得出结论", model.s.solved ? model.conclusion : "比较对角线和 F 的大小、方向，换夹角再做一次", "多次实验才能说明规律。"]
      ],
      mentor: "为什么两次都要把小圆环拉到<strong>同一点</strong>？",
      hint: "小提示：合力和分力是<strong>效果相同</strong>，怎样看出效果相同？",
      challenge: "试试看：合力不变，两个力<strong>左右对称</strong>，夹角越大，每个力怎样变？"
    })
  };
  // 力的图示：O 在下方，标度随力的大小调整；对角线上每小格 0.1 N
  function figure(item, s) {
    const { a, b, f1, f2 } = item, { x, y, size } = diagonal(item), left = f1 * Math.sin(rad(a)), right = f2 * Math.sin(rad(b));
    const scale = Math.min(62, 150 / Math.max(left, right), 218 / Math.max(y, s.single)), ox = 180, oy = 250;
    const at = (fx, fy) => [n2(ox + fx * scale), n2(oy - fy * scale)];
    const arrow = (fx, fy, kind, name, dx) => { const [tx, ty] = at(fx, fy), turn = Math.atan2(ty - oy, tx - ox), head = side => `${n2(tx - 11 * Math.cos(turn + side))} ${n2(ty - 11 * Math.sin(turn + side))}`; return `<path class="${kind}" d="M${ox} ${oy}L${tx} ${ty}M${head(0.42)}L${tx} ${ty}L${head(-0.42)}"/>${name ? `<text class="rl-force-text" x="${n2(tx + dx)}" y="${n2(ty + (dx ? 4 : -8))}" text-anchor="${dx < 0 ? "end" : dx > 0 ? "start" : "middle"}">${name}</text>` : ""}`; };
    const [p, q] = [at(-left, f1 * Math.cos(rad(a))), at(right, f2 * Math.cos(rad(b)))], [tx, ty] = at(x, y);
    const tilt = Math.atan2(x, y), ticks = range(Math.floor(size * 10 + 1e-6) + 1).slice(1).map(index => { const [cx, cy] = at(index / 10 * Math.sin(tilt), index / 10 * Math.cos(tilt)), half = index % 10 === 0 ? 11 : index % 5 === 0 ? 8 : 4; return `<path class="rl-diagonal-tick" d="M${cx} ${cy}h${half}"/>${index % 10 ? "" : `<text class="rl-axis-text rl-diagonal-text" x="${n2(Number(cx) + 14)}" y="${n2(Number(cy) + 5)}">${index / 10}</text>`}`; }).join("");
    return `<svg class="rl-paper" viewBox="0 0 360 270" role="img" aria-label="力的图示：F₁ 为 ${f1} 牛，向左偏 ${a} 度；F₂ 为 ${f2} 牛，向右偏 ${b} 度；一个力 F 为 ${s.single} 牛${s.drawn ? "；已作出平行四边形和对角线" : ""}">
      <rect class="rl-sheet" x="4" y="4" width="352" height="262" rx="6"/><path class="rl-axis" d="M16 ${250}h${n2(scale)}M16 245v10M${n2(16 + scale)} 245v10"/><text class="rl-axis-text" x="${n2(16 + scale / 2)}" y="238" text-anchor="middle">1 N</text>
      ${s.drawn ? `<path class="rl-parallel" d="M${p.join(" ")}L${tx} ${ty}L${q.join(" ")}"/>` : ""}
      ${arrow(-left, f1 * Math.cos(rad(a)), "rl-force-blue", "F₁", -8)}${arrow(right, f2 * Math.cos(rad(b)), "rl-force-blue", "F₂", 8)}
      ${arrow(0, s.single, "rl-force", s.drawn ? "" : "F", 0)}${s.drawn ? `${arrow(x, y, "rl-force-green", "", 0)}${ticks}<text class="rl-force-text" x="${n2(tx - 8)}" y="${n2(Math.min(ty, oy - s.single * scale) - 8)}" text-anchor="middle">F、F′</text>` : ""}
      <circle class="rl-node" cx="${ox}" cy="${oy}" r="3.5"/><text class="rl-axis-text" x="${ox + 8}" y="${oy + 14}">O</text></svg>`;
  }

  kit.register({ [springLab.id]: Explore.define(springLab), [forceLab.id]: Explore.define(forceLab) });
  window.MasterLabForces = Object.freeze({ spring: springLab, force: forceLab, lengthAt, share, diagonal, bandForce, springPlot: plot });
})();
