/* 研究磁体周围磁场的方向、探究导体在磁场中运动时产生感应电流的条件（2026-12-22）。
   教材依据：人教版九年级全一册第二十章第1节 148、149 页（小磁针 N 极指向为磁场方向；换小磁针指向不变；铁屑；磁感线从 N 极出发回到 S 极）；
   第6节 167、168 页（导线静止、沿不同方向运动；闭合电路的一部分导体做切割磁感线运动时产生电流）。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  if (!kit || !Explore) return;
  const { n2 } = kit.helpers;
  const { part, button, row } = Reading.ui;
  const ASK = "如图|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|原因|判断|手摇|发电机原理|电动机|螺线管|电磁铁|地磁|地球|指南针|安培|通电|线圈|匝";

  /* ================= 磁场方向 =================
     磁体外部的磁场按两个磁极算：N 极向外、S 极向里，随距离平方减弱 */
  const SHAPES = {
    bar: {
      name: "条形磁体", poles: [{ x: 368, y: 200 }, { x: 192, y: 200 }],
      spots: [[110, 200], [170, 96], [390, 96], [170, 304], [390, 304], [62, 92], [498, 92], [62, 308], [498, 308], [280, 320]],
      // P 在磁体正上方，Q 在右端外侧的轴线上
      hidden: [{ key: "P", x: 280, y: 84 }, { key: "Q", x: 462, y: 200 }],
      inside: (x, y) => x > 172 && x < 388 && y > 172 && y < 228
    },
    horseshoe: {
      name: "蹄形磁体", poles: [{ x: 326, y: 132 }, { x: 326, y: 268 }],
      spots: [[250, 200], [416, 200], [404, 108], [404, 292], [492, 128], [492, 272], [240, 52], [240, 348], [500, 40], [500, 360]],
      // P 在两极之间，Q 在上面磁极的正上方
      hidden: [{ key: "P", x: 330, y: 200 }, { key: "Q", x: 330, y: 52 }],
      inside: (x, y) => (x > 92 && x < 344 && ((y > 106 && y < 158) || (y > 242 && y < 294))) || (x > 92 && x < 146 && y > 106 && y < 294)
    }
  };
  const ARROWS = { right: "→", left: "←", up: "↑", down: "↓" };
  function field(shape, flip, x, y) {
    const [a, b] = shape.poles, north = flip ? b : a, south = flip ? a : b;
    const pull = (pole, sign) => { const dx = x - pole.x, dy = y - pole.y, r = Math.max(6, Math.hypot(dx, dy)); return [sign * dx / r ** 3, sign * dy / r ** 3]; };
    const n = pull(north, 1), s = pull(south, -1);
    return { x: n[0] + s[0], y: n[1] + s[1] };
  }
  const angleAt = (shape, flip, x, y) => { const b = field(shape, flip, x, y); return Math.atan2(b.y, b.x) * 180 / Math.PI; };
  const heading = angle => { const turn = ((Math.round(angle / 90) % 4) + 4) % 4; return ["right", "down", "left", "up"][turn]; };

  // 磁感线：从 N 极周围均匀出发，沿磁场方向一步步走到 S 极或画面外
  function lines(shape, flip) {
    const north = shape.poles[flip ? 1 : 0], south = shape.poles[flip ? 0 : 1], result = [];
    const outside = (x, y) => x < -60 || x > 620 || y < -60 || y > 460;
    // way = 1 从 N 极顺着磁场走；way = -1 从 S 极逆着走，补上从画面外回到 S 极的几条
    const trace = (from, to, start, way) => {
      let x = from.x + 14 * Math.cos(start), y = from.y + 14 * Math.sin(start);
      const path = [[x, y]];
      for (let step = 0; step < 420; step++) {
        const b = field(shape, flip, x, y), size = Math.hypot(b.x, b.y) || 1;
        x += way * b.x / size * 5; y += way * b.y / size * 5;
        path.push([x, y]);
        if (outside(x, y)) return { path, left: true };
        if (Math.hypot(x - to.x, y - to.y) < 14) break;
      }
      return { path, left: false };
    };
    for (let k = 0; k < 14; k++) {
      const start = (k + 0.5) / 14 * 2 * Math.PI;
      result.push(trace(north, south, start, 1).path);
      const back = trace(south, north, start, -1);
      if (back.left) result.push(back.path.reverse());
    }
    return result;
  }
  const linePath = path => `M${path.filter((_, index) => index % 4 === 0 || index === path.length - 1).map(([x, y]) => `${n2(x)} ${n2(y)}`).join("L")}`;
  const cache = new Map();
  function drawings(kind, flip) {
    const key = `${kind}${flip}`;
    if (!cache.has(key)) {
      const shape = SHAPES[kind], random = Reading.series("filings", kind === "bar" ? 1 : 2);
      const all = lines(shape, flip);
      let filings = "";
      for (let gx = 14; gx < 560; gx += 15) for (let gy = 12; gy < 400; gy += 15) {
        const x = gx + (random() - 0.5) * 11, y = gy + (random() - 0.5) * 11;
        if (shape.inside(x, y)) continue;
        const angle = angleAt(shape, flip, x, y) * Math.PI / 180, b = field(shape, flip, x, y), strong = Math.hypot(b.x, b.y) * 1e4;
        const half = Math.min(6.5, 2.6 + strong * 2.2);
        filings += `M${n2(x - half * Math.cos(angle))} ${n2(y - half * Math.sin(angle))}L${n2(x + half * Math.cos(angle))} ${n2(y + half * Math.sin(angle))}`;
      }
      const arrows = all.map(path => {
        const visible = path.filter(([x, y]) => x > 14 && x < 546 && y > 14 && y < 386 && !shape.inside(x, y));
        if (visible.length < 12) return "";
        const [x, y] = visible[Math.floor(visible.length * 0.5)];
        return `<path class="rl-flow" d="M-8 -7L8 0L-8 7Z" transform="translate(${n2(x)} ${n2(y)}) rotate(${n2(angleAt(shape, flip, x, y))})"/>`;
      }).join("");
      cache.set(key, { filings: `<path class="rl-filings" d="${filings}"/>`, lines: `<path class="rl-field-line" d="${all.map(linePath).join("")}"/>`, arrows });
    }
    return cache.get(key);
  }

  function magnet(kind, flip) {
    const first = flip ? "S" : "N", second = flip ? "N" : "S";
    const tone = name => name === "N" ? "rl-north" : "rl-south";
    if (kind === "bar") return `<rect class="${tone(second)}" x="174" y="176" width="106" height="48"/><rect class="${tone(first)}" x="280" y="176" width="106" height="48"/><text class="rl-pole-text" x="198" y="210" text-anchor="middle">${second}</text><text class="rl-pole-text" x="362" y="210" text-anchor="middle">${first}</text>`;
    return `<path class="rl-yoke" d="M250 110H150a54 54 0 0 0 -54 54V236a54 54 0 0 0 54 54H250V246H160a18 18 0 0 1 -18 -18V172a18 18 0 0 1 18 -18H250Z"/><rect class="${tone(first)}" x="250" y="110" width="92" height="44"/><rect class="${tone(second)}" x="250" y="246" width="92" height="44"/><text class="rl-pole-text" x="312" y="142" text-anchor="middle">${first}</text><text class="rl-pole-text" x="312" y="278" text-anchor="middle">${second}</text>`;
  }
  // 小磁针先摆几下再停住；换一枚时从另一个方向摆过来，停下的指向不变
  function compass(x, y, angle, round, attributes = "") {
    const from = angle + (round % 2 ? -150 : 130);
    return `<g transform="translate(${x} ${y})"${attributes}><circle class="rl-hit" r="30"/><circle class="rl-compass" r="${round % 2 ? 19 : 22}"/><g class="rl-needle-swing" style="--from: ${n2(from)}deg; --to: ${n2(angle)}deg"><path class="rl-needle-n" d="M0 -5L${round % 2 ? 15 : 18} 0L0 5Z"/><path class="rl-needle-s" d="M0 -5L${round % 2 ? -15 : -18} 0L0 5Z"/></g><circle class="rl-hub" r="2"/></g>`;
  }

  const NEEDED = 6;
  const direction = {
    id: "magneticField", menuTitle: "研究磁体周围磁场的方向", menuMeta: "放小磁针 · 撒铁屑 · 画磁感线", block: "电磁学",
    textbook: [{ book: "人教版 物理 九年级全一册", chapter: "第二十章 电与磁", section: "第1节 磁现象 磁场", pages: [148, 149] }],
    keywords: /磁体|磁铁|磁场/,
    require: [/条形磁(?:体|铁)|蹄形磁(?:体|铁)|磁体周围|磁铁周围/, /磁场|小磁针|铁屑|磁感线/, /研究|探究|观察|画出|实验|放/],
    forbid: new RegExp(`${ASK}|感应|切割|导线|导体|电流|吸引|排斥|测力计`),
    supported: /磁场|方向|分布|小磁针|铁屑|磁感线/,
    params: [
      { label: "磁体", desc: "两种磁体各做一次", options: ["条形磁体", "蹄形磁体"] },
      { label: "磁极", desc: "对调两极，看指向怎样变", options: ["N 极在右端（或上端）", "N 极在左端（或下端）"] }
    ],
    example: "磁体的形状，例如“研究蹄形磁体周围磁场的方向”",
    of: source => [/蹄形/.test(source) && !/条形/.test(source) ? 2 : 1, /N\s*极在(?:左|下)|对调/.test(source) ? 2 : 1],
    ask: (p1, p2) => `研究${direction.params[0].options[p1 - 1]}周围磁场的方向：N 极在${p1 === 1 ? (p2 === 1 ? "右端" : "左端") : (p2 === 1 ? "上端" : "下端")}，在磁体周围放小磁针，观察 N 极的指向，画出磁感线`,
    setup: (p1, p2) => ({ kind: p1 === 1 ? "bar" : "horseshoe", shape: SHAPES[p1 === 1 ? "bar" : "horseshoe"], flip: p2 === 2 }),
    initial: () => ({ put: {}, swapped: false, filings: false, lines: false }),
    act({ s }, action, value) {
      if (action === "spot") {
        const round = s.put[value];
        s.put = { ...s.put, [value]: (round ?? -1) + 1 };
        if (round !== undefined) { s.swapped = true; s.note = { tone: "good", text: "换了一枚小磁针，静止后 N 极的指向不变。" }; }
        else s.note = { text: "小磁针静止时，红色的 N 极所指的方向就是这一点磁场的方向。" };
      } else if (action === "filings") { s.filings = !s.filings; s.note = s.filings ? { text: "铁屑被磁化，变成一枚枚“小磁针”，沿磁场方向有规则地排列。" } : null; s.dust = true; }
      else if (action === "lines") { s.lines = !s.lines; s.drawn = true; s.note = s.lines ? { text: "顺着铁屑和小磁针的方向，用曲线把磁场画出来，就是磁感线。" } : null; }
    },
    waiting({ s }) {
      const count = Object.keys(s.put).length;
      if (count < NEEDED) return `先在磁体周围放小磁针，至少放 ${NEEDED} 处，已放 ${count} 处。`;
      if (!s.swapped) return "再点一个放好的小磁针，换一枚看看指向变不变。";
      return !s.dust || !s.drawn ? "再撒铁屑、画磁感线，看磁场的分布。" : "";
    },
    questionTitle: "3. 得出结论",
    questions({ setup: { shape, flip } }) {
      const arrows = Object.entries(ARROWS);
      const at = ({ x, y }) => heading(angleAt(shape, flip, x, y));
      return [
        { key: "line", label: "磁体外部磁感线", wrap: true, options: [["ns", "从 N 极出发，回到 S 极"], ["sn", "从 S 极出发，回到 N 极"]], answer: "ns", hint: "看紧挨着 N 极的小磁针：它的 N 极是背着磁体，还是朝着磁体？" },
        ...shape.hidden.map(spot => ({ key: spot.key, label: `${spot.key} 点方向`, options: arrows, answer: at(spot), hint: `${spot.key} 点的方向不对。先看它两边的小磁针，再顺着经过 ${spot.key} 点的磁感线，从 N 极走向 S 极。` }))
      ];
    },
    stage({ s, setup: { kind, shape, flip } }) {
      const art = drawings(kind, flip);
      const spots = shape.spots.map(([x, y], index) => part(`spot-${index}`, s.put[index] === undefined
        ? `<g class="rl-spot" data-reading-action="spot" data-value="${index}" role="button" tabindex="0" aria-label="在第 ${index + 1} 处放小磁针" transform="translate(${x} ${y})"><circle class="rl-hit" r="30"/><circle class="rl-spot-ring" r="13"/><path class="rl-spot-plus" d="M-6 0H6M0 -6V6"/></g>`
        : compass(x, y, angleAt(shape, flip, x, y), s.put[index], ` class="rl-spot" data-reading-action="spot" data-value="${index}" role="button" tabindex="0" aria-label="第 ${index + 1} 处的小磁针，再点一次换一枚"`), "g")).join("");
      const hidden = part("hidden", shape.hidden.map(spot => s.solved
        ? compass(spot.x, spot.y, angleAt(shape, flip, spot.x, spot.y), 0)
        : `<circle class="rl-quiz-dot" cx="${spot.x}" cy="${spot.y}" r="6"/><text class="rl-scale-text rl-quiz-text" x="${spot.x + 12}" y="${spot.y - 8}">${spot.key}</text>`).join(""), "g");
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="group" aria-label="${shape.name}和它周围放小磁针的位置，小磁针红色一端是 N 极">
          ${part("filings", s.filings ? art.filings : "", "g")}${part("lines", s.lines ? `${art.lines}${s.solved ? art.arrows : ""}` : "", "g")}
          ${magnet(kind, flip)}${spots}${hidden}
        </svg>`;
    },
    panel({ s }) {
      const count = Object.keys(s.put).length;
      return `${part("place", `<h4>1. 放小磁针</h4><p class="rl-help">点图中的 ⊕ 放一枚小磁针，看静止时 N 极（红色）指向哪里。再点一次可以换一枚。</p>`)}
        ${Explore.noteBox(s)}
        ${part("draw", `<h4>2. 看磁场的分布</h4><div class="rl-actions">${button("filings", s.filings ? "收起铁屑" : "撒铁屑", { primary: count >= NEEDED && !s.dust })}${button("lines", s.lines ? "收起磁感线" : "画磁感线", { primary: Boolean(s.dust) && !s.drawn })}</div>`)}`;
    },
    solution: ({ setup: { shape, flip } }) => `小磁针静止时 N 极所指的方向，就是该点磁场的方向。磁体外部的磁感线都从 N 极出发，回到 S 极，${shape.hidden.map(spot => `${spot.key} 点的磁场方向是 ${ARROWS[heading(angleAt(shape, flip, spot.x, spot.y))]}`).join("，")}。`,
    law: "磁体外部：N 极 → S 极",
    intro: "先在磁体周围放小磁针，看 N 极的指向有没有规律。",
    how: "小磁针 N 极的指向 = 该点磁场的方向", howDetail: "放得越多、越小，越能看清磁场的分布",
    readout: "磁感线从 N 极出发，回到 S 极",
    context: ({ s, setup: { shape } }) => `学生在做“研究磁体周围磁场的方向”，用的是${shape.name}，已放 ${Object.keys(s.put).length} 枚小磁针。`,
    copy: model => ({
      steps: [
        ["放小磁针", "在磁体周围不同位置放小磁针，等它静止", "小磁针静止时 N 极所指的方向，规定为该点磁场的方向。"],
        ["换小磁针", "同一位置换一枚小磁针，看指向变不变", "指向由磁场决定，与用哪一枚小磁针无关。"],
        ["撒铁屑", "铁屑被磁化后像许多小磁针，有规则地排列", "轻轻敲打玻璃板，铁屑更容易排好。"],
        ["画磁感线", model.s.solved ? model.conclusion : "顺着小磁针和铁屑画出带箭头的曲线", "磁感线是用来描述磁场的，并不是真实存在的线。"]
      ],
      mentor: "看不见的磁场，为什么可以用<strong>小磁针</strong>来认识？",
      hint: "小提示：把小磁针拿到磁体附近，它会<strong>偏转</strong>。",
      challenge: "试试看：<strong>对调两个磁极</strong>，各点小磁针的指向怎样变？"
    })
  };

  /* ================= 感应电流 =================
     画面里磁极一上一下，磁感线竖直；导线沿斜线伸向纸里。只有左右方向的运动切割磁感线 */
  const MOVES = {
    still: { text: "静止不动", cut: 0 },
    vertical: { text: "上下运动", cut: 0, note: "沿着磁感线运动，没有切割磁感线。" },
    along: { text: "顺着导线移动", cut: 0, note: "导线沿自己的方向滑动，没有切割磁感线。" },
    side: { text: "左右运动", cut: 1, note: "导线左右运动，切割磁感线。" },
    slant: { text: "斜着运动", cut: 0.7, note: "斜着运动，也切割了磁感线。" }
  };
  const NEED = [["closed", "still"], ["closed", "vertical"], ["closed", "along"], ["closed", "side"], ["open", "side"]];
  const induction = {
    id: "inductionCurrent", menuTitle: "探究产生感应电流的条件", menuMeta: "让导线动起来 · 看电流表", title: "探究导体在磁场中运动时产生感应电流的条件", block: "电磁学",
    textbook: [{ book: "人教版 物理 九年级全一册", chapter: "第二十章 电与磁", section: "第6节 磁生电", pages: [167, 168] }],
    keywords: /感应电流|电磁感应|磁生电/,
    require: [/感应电流|电磁感应|磁生电/, /探究|实验|条件|研究|观察/],
    forbid: new RegExp(`${ASK}|磁通量|右手|楞次|电流(?:的)?方向|方向的因素|电动势|金属棒|导轨|\\d+\\s*(?:T|V|A|m|Ω)`),
    supported: /感应电流|电磁感应|磁生电|条件|产生/,
    params: [
      { label: "磁极", desc: "对调两极，看指针偏转方向", options: ["N 极在上", "S 极在上"] },
      { label: "磁体", desc: "换强磁体，看指针偏转大小", options: ["普通磁体", "强磁体"] }
    ],
    example: "条件，例如“探究产生感应电流的条件，用强磁体”",
    of: source => [/S\s*极在上/.test(source) ? 2 : 1, /强磁(?:体|铁)|磁性(?:更|较)强/.test(source) ? 2 : 1],
    ask: (p1, p2) => `探究导体在磁场中运动时产生感应电流的条件：蹄形磁体 ${induction.params[0].options[p1 - 1]}，用${induction.params[1].options[p2 - 1]}，让导线静止、沿不同方向运动，看电流表的指针`,
    setup: (p1, p2) => ({ sign: p1 === 1 ? 1 : -1, strength: p2 === 1 ? 24 : 38 }),
    initial: () => ({ circuit: "open", side: 0, up: 0, depth: 0, moving: "", swing: 0, rows: [] }),
    act({ s, setup: { sign, strength } }, action, value) {
      if (action === "circuit") { s.circuit = value; s.note = value === "closed" ? { text: "电路闭合。" } : { text: "电路断开。" }; s.moving = ""; s.swing = 0; return; }
      if (action === "rest") { s.moving = ""; s.swing = 0; return; }
      if (action !== "move" || !MOVES[value]) return;
      const move = MOVES[value], flipped = current => current > 0 ? -1 : 1;
      let toward = 1;
      if (value === "side" || value === "slant") { toward = flipped(s.side); s.side = toward; }
      if (value === "vertical" || value === "slant") s.up = value === "slant" ? toward : flipped(s.up);
      if (value === "along") s.depth = flipped(s.depth);
      const works = move.cut > 0 && s.circuit === "closed";
      s.moving = value;
      s.swing = works ? toward * sign * strength * move.cut : 0;
      const seen = works ? "指针偏转" : "指针不动";
      s.note = { tone: works ? "good" : "info", text: `${move.note || "导线静止在磁场中。"}${works ? `指针向${s.swing > 0 ? "右" : "左"}偏转，电路中有电流。` : s.circuit === "open" && move.cut ? "但电路没有闭合，指针不动。" : "指针不动，没有电流。"}` };
      const key = `${s.circuit}-${value}`;
      if (!s.rows.some(item => item.key === key)) s.rows = [...s.rows, { key, cells: [s.circuit === "closed" ? "闭合" : "断开", move.text, seen] }];
      return { later: "rest", delay: 950 };
    },
    leave(s) { s.moving = ""; s.swing = 0; },
    waiting({ s }) {
      const left = NEED.filter(([circuit, move]) => !s.rows.some(item => item.key === `${circuit}-${move}`));
      return left.length ? `还要试：${left.map(([circuit, move]) => `电路${circuit === "closed" ? "闭合" : "断开"}时${MOVES[move].text}`).join("；")}。` : "";
    },
    questionTitle: "3. 总结产生电流的条件",
    questions: () => [
      { key: "circuit", label: "电路要", options: [["closed", "闭合"], ["any", "断开也行"]], answer: "closed", hint: "看记录：电路断开时左右运动，指针动了吗？" },
      { key: "move", label: "导线要", wrap: true, options: [["still", "静止在磁场中"], ["along", "沿磁感线运动"], ["cut", "切割磁感线运动"]], answer: "cut", hint: "磁感线是竖直的。看记录：上下运动和左右运动，哪一种指针偏转？" }
    ],
    stage({ s, p1 }) {
      const top = p1 === 1 ? "N" : "S", low = p1 === 1 ? "S" : "N", tone = name => name === "N" ? "rl-north" : "rl-south";
      const dx = s.side * 62 + s.depth * 16, dy = -s.up * 22 - s.depth * 12;
      const dots = [140, 178, 216, 254, 292].map(x => `<path class="rl-field-line" d="M${x} 134V262"/><path class="rl-flow rl-flow-soft" d="M-7 -6L7 0L-7 6Z" transform="translate(${x} 160) rotate(${p1 === 1 ? 90 : -90})"/>`).join("");
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="蹄形磁体上面是 ${top} 极、下面是 ${low} 极，导线放在两极之间，两端接电流表，开关${s.circuit === "closed" ? "闭合" : "断开"}">
          <path class="rl-yoke" d="M206 66H96a56 56 0 0 0 -56 56V274a56 56 0 0 0 56 56H206V262H112a14 14 0 0 1 -14 -14V148a14 14 0 0 1 14 -14H206Z"/>
          <rect class="${tone(top)}" x="118" y="66" width="200" height="68"/><rect class="${tone(low)}" x="118" y="262" width="200" height="68"/>
          <text class="rl-pole-text" x="218" y="110" text-anchor="middle">${top}</text><text class="rl-pole-text" x="218" y="306" text-anchor="middle">${low}</text>
          ${dots}
          ${part("rod", `<path class="rl-rod-lead" d="M250 176H462M190 222V236H462"/><path class="rl-rod" d="M190 222L250 176"/><text class="rl-caption" x="172" y="240">a</text><text class="rl-caption" x="248" y="168">b</text>`, "g", `class="rl-glide" data-live-style style="transform: translate(${n2(dx)}px, ${n2(dy)}px)"`)}
          <rect class="rl-case" x="392" y="120" width="156" height="172" rx="16"/><path class="rl-face" d="M404 230V146a12 12 0 0 1 12 -12H524a12 12 0 0 1 12 12V230Z"/>
          ${[-40, -30, -20, -10, 0, 10, 20, 30, 40].map(deg => { const a = deg * Math.PI / 180, r = deg % 20 === 0 ? 60 : 66; return `<path class="${deg === 0 ? "rl-major" : "rl-minor"}" d="M${n2(470 + r * Math.sin(a))} ${n2(222 - r * Math.cos(a))}L${n2(470 + 74 * Math.sin(a))} ${n2(222 - 74 * Math.cos(a))}"/>`; }).join("")}
          ${part("needle", '<path class="rl-pointer" d="M470 222V156"/>', "g", `class="rl-kick" data-live-style style="transform-origin: 470px 222px; transform: rotate(${n2(s.swing)}deg)"`)}<circle class="rl-hub" cx="470" cy="222" r="6"/>
          <text class="rl-caption" x="470" y="252" text-anchor="middle">电流表</text>
          <g transform="translate(470 272)"><circle class="rl-node" cx="-18" r="4"/><circle class="rl-node" cx="18" r="4"/>${part("switch", '<path class="rl-lever" d="M-18 0H16"/>', "g", `class="rl-lever-group rl-lever-small" data-live-style style="transform: rotate(${s.circuit === "closed" ? 0 : -26}deg)"`)}</g>
          <text class="rl-caption" x="470" y="318" text-anchor="middle">开关${part("switchText", s.circuit === "closed" ? "闭合" : "断开", "tspan")}</text>
        </svg>`;
    },
    panel({ s }) {
      const busy = Boolean(s.moving);
      return `${part("circuit", `<h4>1. 选电路状态</h4>${row("circuit", "电路", [["closed", "闭合"], ["open", "断开"]], s.circuit, busy)}`)}
        ${part("moves", `<h4>2. 让导线 ab 动起来</h4><div class="rl-choices rl-wrap" role="group" aria-label="导线的运动">${Object.entries(MOVES).map(([value, move]) => Reading.ui.choice("move", value, move.text, s.moving === value, busy)).join("")}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["电路", "导线", "电流表"], s.rows.map(item => item.cells), "每试一种，这里记下一行。"))}`;
    },
    solution: ({ p1, p2 }) => `闭合电路的一部分导体在磁场中做切割磁感线运动时，导体中就产生感应电流；导体静止或沿磁感线运动、电路没有闭合时，都没有电流。${p1 === 2 ? "对调磁极后，指针偏转的方向反过来。" : ""}${p2 === 2 ? "换用强磁体，指针偏转得更多。" : ""}`,
    law: "闭合电路 + 切割磁感线",
    intro: "先让导线静止、再沿不同方向运动，看电流表的指针什么时候偏转。",
    how: "看指针：偏转就有电流，不动就没有电流", howDetail: "一次只改变一个条件：电路是否闭合，导线怎样运动",
    readout: "闭合电路，切割磁感线",
    context: ({ s }) => `学生在做“探究导体在磁场中运动时产生感应电流的条件”，已试 ${s.rows.length} 种情况：${s.rows.map(item => item.cells.join("、")).join("；") || "还没有开始"}。`,
    copy: model => ({
      steps: [
        ["连接电路", "把导线两端接到电流表上，组成闭合电路", "磁场由蹄形磁体提供，两极之间的磁感线从 N 极指向 S 极。"],
        ["让导线静止", "导线静止在磁场中，看指针动不动", "换用更强的磁体，再看一次。"],
        ["让导线运动", "上下、左右、顺着导线、斜着各试一次", "把磁感线想象成一根根线，把导线想象成一把刀。"],
        ["总结条件", model.s.solved ? model.conclusion : "比较指针偏转和不偏转的几种情况", "别忘了电路断开时也试一次。"]
      ],
      mentor: "导线不动，让<strong>磁体左右运动</strong>，会产生电流吗？",
      hint: "小提示：关键是导线和磁感线之间有没有<strong>切割</strong>。",
      challenge: "试试看：<strong>对调磁极</strong>，指针偏转的方向变不变？"
    })
  };

  kit.register({ [direction.id]: Explore.define(direction), [induction.id]: Explore.define(induction) });
  window.MasterLabMagnetism = Object.freeze({ direction, induction, SHAPES, field, angleAt, heading });
})();
