/* 连接串联电路和并联电路（2026-12-22）。
   教材依据：人教版九年级全一册第十五章第3节 51 页：按电路图连接；先确认连接无误再闭合开关；
   串联时把开关改接到不同位置，并联时依次断开干路、支路开关，看各开关控制哪盏灯；标出电流方向。
   第二种并联电路取自 52 页“练习与应用”第 2 题：两个开关分别控制两盏灯。
   操作：点一个接线柱再点另一个，连上一根导线。作答记录、局部更新和按钮沿用 reading-lab.js。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { n2, miss, fact } = kit.helpers;
  const { part, button, row, note, feedback, footer } = Reading.ui;
  const LAMPS = ["L1", "L2"];
  const isLamp = name => name[0] === "L";
  const isSwitch = name => name[0] === "S";

  /* ================= 电路计算 =================
     接线柱写成“元件.端”：电源是 E.+、E.-，其余左端 a、右端 b */
  const endsOf = name => name === "E" ? ["E.+", "E.-"] : [`${name}.a`, `${name}.b`];
  const terminalsOf = parts => parts.flatMap(endsOf);
  const sameWire = (wire, a, b) => (wire[0] === a && wire[1] === b) || (wire[0] === b && wire[1] === a);

  // 用导线（和闭合的开关）连在一起的接线柱算同一点
  function points(parts, wires, closed = {}) {
    const root = Object.fromEntries(terminalsOf(parts).map(name => [name, name]));
    const find = name => { while (root[name] !== name) name = root[name]; return name; };
    for (const [a, b] of wires) root[find(a)] = find(b);
    for (const name of parts) if (isSwitch(name) && closed[name]) root[find(`${name}.a`)] = find(`${name}.b`);
    return find;
  }

  // 节点电压法：灯泡都一样（10Ω），电源 3V；导线和闭合的开关给很小的电阻，这样每根导线里的电流方向也能算出来
  function solve(parts, wires, closed = {}) {
    const find = points(parts, wires, closed);
    if (find("E.+") === find("E.-")) return { short: true, lamps: Object.fromEntries(LAMPS.map(name => [name, 0])), wires: wires.map(() => 0) };
    const names = terminalsOf(parts), at = Object.fromEntries(names.map((name, index) => [name, index])), size = names.length;
    const matrix = Array.from({ length: size }, () => new Float64Array(size + 1));
    const link = (a, b, g) => { const i = at[a], j = at[b]; matrix[i][i] += g; matrix[j][j] += g; matrix[i][j] -= g; matrix[j][i] -= g; };
    const WIRE = 1e4;
    for (const [a, b] of wires) link(a, b, WIRE);
    for (const name of parts) {
      if (isLamp(name)) link(`${name}.a`, `${name}.b`, 0.1);
      if (isSwitch(name) && closed[name]) link(`${name}.a`, `${name}.b`, WIRE);
    }
    link("E.+", "E.-", WIRE);
    matrix[at["E.+"]][size] += 3 * WIRE; matrix[at["E.-"]][size] -= 3 * WIRE;
    for (let i = 0; i < size; i++) matrix[i][i] += 1e-7; // 没接入电路的部分也有确定的解
    for (let i = 0; i < size; i++) {
      let pivot = i;
      for (let k = i + 1; k < size; k++) if (Math.abs(matrix[k][i]) > Math.abs(matrix[pivot][i])) pivot = k;
      [matrix[i], matrix[pivot]] = [matrix[pivot], matrix[i]];
      for (let k = 0; k < size; k++) {
        if (k === i || !matrix[k][i]) continue;
        const ratio = matrix[k][i] / matrix[i][i];
        for (let c = i; c <= size; c++) matrix[k][c] -= ratio * matrix[i][c];
      }
    }
    const volt = name => matrix[at[name]][size] / matrix[at[name]][at[name]];
    const small = value => Math.abs(value) < 1e-3 ? 0 : value;
    return {
      short: false,
      lamps: Object.fromEntries(LAMPS.map(name => [name, small((volt(`${name}.a`) - volt(`${name}.b`)) * 0.1)])),
      wires: wires.map(([a, b]) => small((volt(a) - volt(b)) * WIRE))
    };
  }
  const litOf = result => LAMPS.filter(name => result.lamps[name] !== 0);
  const allClosed = parts => Object.fromEntries(parts.filter(isSwitch).map(name => [name, true]));

  // 从电源正极出发，依次经过的元件（只用于串联）
  function order(parts, wires) {
    const find = points(parts, wires), left = new Set(parts.filter(name => name !== "E")), path = [];
    let here = find("E.+");
    for (;;) {
      const next = [...left].find(name => endsOf(name).some(end => find(end) === here));
      if (!next) return path;
      left.delete(next); path.push(next);
      const [a, b] = endsOf(next);
      here = find(a) === here ? find(b) : find(a);
    }
  }

  /* ================= 两种电路 ================= */
  const POSITIONS = ["电源正极和灯泡之间", "两个灯泡之间", "灯泡和电源负极之间"];
  const both = "两盏灯";
  const TARGETS = {
    series: () => ({ kind: "series", parts: ["E", "S", "L1", "L2"], controls: { S: LAMPS } }),
    parallel: choice => choice === 2
      ? { kind: "parallel", parts: ["E", "S1", "S2", "L1", "L2"], controls: { S1: ["L1"], S2: ["L2"] } }
      : { kind: "parallel", parts: ["E", "S", "S1", "S2", "L1", "L2"], controls: { S: LAMPS, S1: ["L1"], S2: ["L2"] } }
  };
  const say = lamps => lamps.length === 2 ? both : lamps.length ? lamps[0] : "哪盏灯都没有";
  const endName = terminal => {
    const [name, end] = terminal.split(".");
    return name === "E" ? `电源${end === "+" ? "正极" : "负极"}` : `${name} ${end === "a" ? "左端" : "右端"}`;
  };

  // 检查接线：返回 { ok, text, mark }；mark 是图上要标出的接线柱。按学生最该先改的顺序往下查
  function inspect(target, position, wires) {
    const { parts, controls, kind } = target;
    const switches = parts.filter(isSwitch);
    const bad = (text, mark = []) => ({ ok: false, text, mark });
    if (!wires.length) return bad("还没有连导线。点一个接线柱，再点另一个，就连上一根。");
    const plain = points(parts, wires);
    if (plain("E.+") === plain("E.-")) return bad("短路：导线把电源的正极和负极直接连在一起了，电流不经过灯泡，会损坏电源。先拆掉多余的导线。", endsOf("E"));
    const free = terminalsOf(parts).filter(name => !wires.some(wire => wire.includes(name)));
    if (free.length) return bad(`还有接线柱没接导线：${free.map(endName).join("、")}。`, free);
    for (const name of parts) {
      if (name === "E") continue;
      const [a, b] = endsOf(name);
      if (plain(a) !== plain(b)) continue;
      return bad(isLamp(name) ? `${name} 的两端被导线直接连在一起，${name} 被短路，不会发光。` : `${name} 的两端被导线直接连在一起。${name} 断开时电流照样从导线通过，它不起作用。`, [a, b]);
    }
    for (const name of switches) {
      const joined = points(parts, wires, { [name]: true });
      if (joined("E.+") === joined("E.-")) return bad(`闭合 ${name} 会短路：电流不经过灯泡，从电源正极直接流回负极。${name} 要和灯泡依次相连。`, endsOf(name));
      const lamp = LAMPS.find(item => joined(`${item}.a`) === joined(`${item}.b`));
      if (lamp) return bad(`闭合 ${name} 会把 ${lamp} 短路。${name} 要和灯泡依次相连，不能接在 ${lamp} 的两端。`, endsOf(name));
    }
    const full = solve(parts, wires, allClosed(parts));
    if (full.short) return bad("开关都闭合时会短路：电流不经过灯泡，从电源正极直接流回负极。从正极出发，沿着导线检查一遍。", endsOf("E"));
    const dark = LAMPS.filter(name => !full.lamps[name]);
    if (dark.length) return bad(`开关都闭合时，${dark.length === 2 ? "两盏灯都" : `${dark[0]} `}没有电流：没有接在从电源正极到负极的通路上。`, dark.flatMap(endsOf));
    const shared = Math.abs(full.lamps.L1) < 0.2; // 串联时每盏灯只分到一半电压，电流也小一半
    if (kind === "series" && !shared) return bad("两盏灯现在是并联的：每盏灯各有自己的通路。串联要把它们依次相连，电流先后经过两盏灯。", LAMPS.flatMap(endsOf));
    if (kind === "parallel" && shared) return bad("两盏灯现在是串联的：电流先后经过两盏灯。并联要把两盏灯的两端分别连在一起，每盏灯各走一条支路。", LAMPS.flatMap(endsOf));
    for (const name of switches) {
      const lit = litOf(solve(parts, wires, { ...allClosed(parts), [name]: false }));
      const off = LAMPS.filter(lamp => !lit.includes(lamp));
      if (off.join() === controls[name].join()) continue;
      const place = controls[name].length === 2 ? "接在干路上" : `接在 ${controls[name][0]} 的支路上`;
      return bad(off.length ? `${name} 现在控制${off.length === 2 ? "" : " "}${say(off)}。按电路图，${name} 应该${place}。` : `断开 ${name}，两盏灯都还亮，${name} 没有起作用。按电路图，${name} 应该${place}。`, endsOf(name));
    }
    if (kind === "series") {
      const now = order(parts, wires).indexOf("S") + 1;
      if (now !== position) return bad(`串联连对了，但开关现在接在${POSITIONS[now - 1]}。电路图里开关在${POSITIONS[position - 1]}。`, endsOf("S"));
    }
    return { ok: true, text: "电路连接无误，可以闭合开关了。", mark: [] };
  }

  /* ================= 器材摆法 =================
     每种摆法给出各元件的格子（列、行），flip 表示电源正极朝右 */
  const COLUMNS = [150, 410], ARM = 58;
  const LAYOUTS = {
    series: [
      { E: [0, 0], S: [1, 0], L1: [0, 1], L2: [1, 1] },
      { L1: [0, 0], E: [1, 0], L2: [0, 1], S: [1, 1], flip: true },
      { S: [0, 0], L2: [1, 0], E: [0, 1], L1: [1, 1] },
      { L2: [0, 0], L1: [1, 0], S: [0, 1], E: [1, 1], flip: true }
    ],
    parallel: [
      { E: [0, 0], S: [1, 0], S1: [0, 1], L1: [1, 1], S2: [0, 2], L2: [1, 2] },
      { S1: [0, 0], E: [1, 0], L1: [0, 1], S: [1, 1], L2: [0, 2], S2: [1, 2], flip: true },
      { L1: [0, 0], S2: [1, 0], E: [0, 1], L2: [1, 1], S1: [0, 2], S: [1, 2] },
      { L2: [0, 0], L1: [1, 0], S2: [0, 1], S1: [1, 1], S: [0, 2], E: [1, 2], flip: true }
    ]
  };
  const ROWS = { series: [92, 268], parallel: [84, 222, 360] };
  const HEIGHT = { series: 332, parallel: 428 };
  const spot = (kind, layout, name) => { const [column, line] = layout[name]; return { x: COLUMNS[column], y: ROWS[kind][line] }; };
  function terminalAt(kind, layout, terminal) {
    const [name, end] = terminal.split("."), { x, y } = spot(kind, layout, name);
    const left = name === "E" ? (end === "+") !== Boolean(layout.flip) : end === "a";
    return { x: x + (left ? -ARM : ARM), y, side: left ? -1 : 1 };
  }

  const COLORS = ["#d9412f", "#2f6fed", "#1c8f63", "#b06a00", "#7a4fd0", "#0e86a0", "#c2417c", "#5b6b80"];
  /* 导线横平竖直地走：先从接线柱水平伸到自己一侧的竖道，再沿竖道上下；要换竖道时从两排元件之间的空隙横过去。
     竖道有四条：最左、最右，中间靠左、靠右各一条（左右两列的导线不会叠在同一条横线上，看着像连在一起）。
     同一条竖道、同一条空隙里的导线依次错开 */
  const laneOf = ({ x }) => x < 150 ? "left" : x < 280 ? "innerLeft" : x < 410 ? "innerRight" : "right";
  const LANES = { left: [58, -8], innerLeft: [226, 9], innerRight: [334, -9], right: [502, 8] };
  function routes(kind, layout, s) {
    const count = {};
    const take = (name, limit) => { count[name] = (count[name] ?? -1) + 1; return count[name] % limit; };
    const rows = ROWS[kind];
    return s.wires.map(([a, b]) => {
      const from = terminalAt(kind, layout, a), to = terminalAt(kind, layout, b);
      const start = laneOf(from), end = laneOf(to), first = rows.indexOf(from.y), last = rows.indexOf(to.y);
      if (first === last && Math.abs(from.x - to.x) < 150 && start !== end && from.side !== to.side && start.startsWith("inner")) return [from, to];
      const x = lane => LANES[lane][0] + LANES[lane][1] * take(lane, 6);
      if (start === end) { const lane = x(start); return [from, { x: lane, y: from.y }, { x: lane, y: to.y }, to]; }
      const gap = first === last ? first : Math.max(first, last) - 1;
      const y = rows[gap] + 42 + take(gap, 4) * 9, xa = x(start), xb = x(end);
      return [from, { x: xa, y: from.y }, { x: xa, y }, { x: xb, y }, { x: xb, y: to.y }, to];
    });
  }
  // 折线，拐角处圆一点
  function pathOf(line) {
    let d = `M${n2(line[0].x)} ${n2(line[0].y)}`;
    for (let i = 1; i < line.length - 1; i++) {
      const [before, corner, after] = [line[i - 1], line[i], line[i + 1]];
      const toward = target => { const size = Math.hypot(target.x - corner.x, target.y - corner.y) || 1, r = Math.min(9, size / 2); return `${n2(corner.x + (target.x - corner.x) / size * r)} ${n2(corner.y + (target.y - corner.y) / size * r)}`; };
      d += `L${toward(before)}Q${n2(corner.x)} ${n2(corner.y)} ${toward(after)}`;
    }
    const last = line[line.length - 1];
    return `${d}L${n2(last.x)} ${n2(last.y)}`;
  }
  // 电流方向的箭头画在最长的一段中间
  function middle(line) {
    let best = null;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], size = Math.hypot(b.x - a.x, b.y - a.y);
      if (!best || size > best.size) best = { size, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
    }
    return best;
  }

  const BODY = {
    E: flip => `<rect class="rl-cell" x="-44" y="-20" width="88" height="40" rx="6"/><rect class="rl-cell-tip" x="${flip ? 44 : -51}" y="-8" width="7" height="16" rx="2"/><text class="rl-cell-text" x="${flip ? 28 : -28}" y="8" text-anchor="middle">＋</text><text class="rl-cell-text" x="${flip ? -28 : 28}" y="8" text-anchor="middle">－</text>`,
    lamp: '<path class="rl-lamp-stem" d="M-9 -8V-22H9V-8Z"/><rect class="rl-stand" x="-44" y="-9" width="88" height="20" rx="6"/>',
    switch: '<rect class="rl-stand" x="-44" y="-9" width="88" height="20" rx="6"/><rect class="rl-clip" x="26" y="-20" width="7" height="14" rx="2"/>'
  };
  const bulb = level => `<circle class="rl-bulb-glow" r="40" cy="-42" style="opacity: ${level ? (level > 0.2 ? 0.95 : 0.5) : 0}"/><circle class="rl-bulb-glass${level ? " is-lit" : ""}" r="21" cy="-42"/><path class="rl-bulb-wire" d="M-7 -23L-9 -40L-3 -47L3 -40L9 -47L7 -23"/>`;

  function board(target, layout, s, live) {
    const { kind, parts } = target;
    const bodies = parts.map(name => {
      const { x, y } = spot(kind, layout, name);
      const body = name === "E" ? BODY.E(layout.flip) : isLamp(name) ? BODY.lamp : BODY.switch;
      return `<g transform="translate(${x} ${y})"><path class="rl-lug" d="M-${ARM} 0H-40M40 0H${ARM}"/>${body}<text class="rl-part-name" y="${name === "E" ? -29 : 32}" text-anchor="middle">${name === "E" ? "电源" : name}</text></g>`;
    }).join("");
    const lamps = parts.filter(isLamp).map(name => { const { x, y } = spot(kind, layout, name); return part(`lamp-${name}`, bulb(Math.abs(live.lamps[name])), "g", `transform="translate(${x} ${y})"`); }).join("");
    const levers = parts.filter(isSwitch).map(name => {
      const { x, y } = spot(kind, layout, name);
      return `<g transform="translate(${x} ${y})">${part(`lever-${name}`, '<path class="rl-lever" d="M-28 -12H32"/><circle class="rl-knob" cx="36" cy="-12" r="6"/>', "g", `class="rl-lever-group" data-live-style style="transform: rotate(${s.closed[name] ? 0 : -32}deg)"`)}<circle class="rl-pin" cx="-28" cy="-12" r="4.5"/></g>`;
    }).join("");
    const lines = routes(kind, layout, s);
    const wires = s.wires.map(([a, b], index) => {
      const line = lines[index], d = pathOf(line);
      const flow = s.solved ? live.wires[index] : 0, mid = middle(line);
      return `<g class="rl-lead-wire${s.wire === index ? " is-picked" : ""}" data-reading-action="wire" data-value="${index}" role="button" tabindex="0" aria-label="导线：${endName(a)}到${endName(b)}"><path class="rl-hit" d="${d}"/><path class="rl-halo" d="${d}"/><path class="rl-strand" d="${d}" style="stroke: ${COLORS[s.colors[index] % COLORS.length]}"/>${flow ? `<path class="rl-flow" d="M-8 -7L8 0L-8 7Z" transform="translate(${n2(mid.x)} ${n2(mid.y)}) rotate(${n2(mid.angle + (flow < 0 ? 180 : 0))})"/>` : ""}</g>`;
    }).join("");
    const posts = terminalsOf(parts).map(terminal => {
      const { x, y } = terminalAt(kind, layout, terminal);
      const used = s.wires.some(wire => wire.includes(terminal));
      return `<g class="rl-tap${used ? " is-used" : ""}${s.pick === terminal ? " is-picked" : ""}${s.mark.includes(terminal) ? " is-marked" : ""}" data-reading-action="terminal" data-value="${terminal}" role="button" tabindex="0" aria-pressed="${s.pick === terminal}" aria-label="${endName(terminal)}接线柱" transform="translate(${x} ${y})"><circle class="rl-hit" r="31"/><circle class="rl-ring" r="16"/><circle class="rl-post-dot" r="9"/></g>`;
    }).join("");
    return `<svg class="rl-meter rl-board" viewBox="0 0 560 ${HEIGHT[kind]}" role="group" aria-label="实物图：${parts.map(name => name === "E" ? "电源" : isLamp(name) ? `小灯泡 ${name}` : `开关 ${name}`).join("、")}。点接线柱连导线">
        ${bodies}${lamps}${levers}${part("wires", wires, "g")}${part("posts", posts, "g")}
      </svg>`;
  }

  /* ================= 电路图 ================= */
  const symbol = {
    lamp: (x, y, name, below = false) => `<g transform="translate(${x} ${y})"><circle class="rl-symbol" r="14"/><path class="rl-symbol-line" d="M-10 -10L10 10M-10 10L10 -10"/><text class="rl-symbol-text" y="${below ? 34 : -25}" text-anchor="middle">${name}</text></g>`,
    switch: (x, y, name) => `<g transform="translate(${x} ${y})"><path class="rl-gap" d="M-18 -14H18V6H-18Z"/><circle class="rl-node" cx="-17" r="3.5"/><circle class="rl-node" cx="17" r="3.5"/><path class="rl-symbol-line" d="M-17 0L13 -13"/><text class="rl-symbol-text" y="-24" text-anchor="middle">${name}</text></g>`,
    cell: (x, y) => `<g transform="translate(${x} ${y})"><path class="rl-gap" d="M-7 -20H7V20H-7Z"/><path class="rl-symbol-line" d="M-6 -18V18"/><path class="rl-battery" d="M6 -10V10"/><text class="rl-symbol-text" x="-20" y="-8" text-anchor="middle">＋</text><text class="rl-symbol-text" x="21" y="-8" text-anchor="middle">－</text></g>`
  };
  const mark = (x, y, angle) => `<path class="rl-flow" d="M-8 -7L8 0L-8 7Z" transform="translate(${x} ${y}) rotate(${angle})"/>`;
  function diagram(target, position, showFlow) {
    const { kind, parts } = target;
    if (kind === "series") {
      const items = ["L1", "L2"]; items.splice(position - 1, 0, "S");
      return `<svg class="rl-circuit" viewBox="0 0 460 172" role="img" aria-label="串联电路图：从电源正极出发，依次经过 ${items.join("、")}，回到负极"><path class="rl-wire" d="M40 32H420V126H40Z"/>${symbol.cell(230, 32)}${items.map((name, index) => symbol[isLamp(name) ? "lamp" : "switch"](120 + index * 110, 126, name)).join("")}${part("flow", showFlow ? mark(40, 82, 90) + mark(420, 82, -90) + mark(175, 126, 0) + mark(130, 32, 180) : "", "g")}</svg>`;
    }
    const main = parts.includes("S");
    return `<svg class="rl-circuit" viewBox="0 0 460 236" role="img" aria-label="并联电路图：${main ? "S 在干路，S1 和 L1、S2 和 L2 各在一条支路" : "S1 和 L1、S2 和 L2 各在一条支路，没有干路开关"}"><path class="rl-wire" d="M40 32H420V140H380M40 32V140H150M150 98H380V190H150Z"/>${symbol.cell(230, 32)}${main ? symbol.switch(92, 140, "S") : ""}<circle class="rl-node" cx="150" cy="140" r="5"/><circle class="rl-node" cx="380" cy="140" r="5"/>${symbol.switch(210, 98, "S1")}${symbol.lamp(310, 98, "L1")}${symbol.switch(210, 190, "S2")}${symbol.lamp(310, 190, "L2", true)}${part("flow", showFlow ? mark(40, 88, 90) + mark(420, 88, -90) + mark(260, 98, 0) + mark(260, 190, 0) : "", "g")}</svg>`;
  }

  /* ================= 两个模板 ================= */
  const live = (target, s) => solve(target.parts, s.wires, s.closed);
  const stateText = (target, s) => {
    const result = live(target, s), switches = target.parts.filter(isSwitch);
    return `${switches.map(name => `${name} ${s.closed[name] ? "闭合" : "断开"}`).join("，")}：${LAMPS.map(name => `${name} ${result.lamps[name] ? "亮" : "不亮"}`).join("，")}。`;
  };
  const initial = () => ({ wires: [], colors: [], pick: "", wire: -1, mark: [], checked: false, closed: {}, seen: {}, picks: {} });

  function act(target, position, s, action, value) {
    const switches = target.parts.filter(isSwitch);
    const changed = text => { s.checked = false; s.closed = {}; s.seen = {}; s.picks = {}; s.mark = []; s.feedback = null; s.note = text ? { text } : null; };
    if (switches.includes(action)) {
      if (!s.checked) { s.note = { tone: "bad", text: "连接电路时开关要断开。先检查电路，确认连接无误再闭合开关。" }; return; }
      const before = litOf(live(target, s)).join();
      s.closed = { ...s.closed, [action]: value === "closed" };
      if (litOf(live(target, s)).join() !== before) s.seen = { ...s.seen, [action]: true };
      s.note = null;
      return;
    }
    if (s.solved) return;
    if (action === "terminal") {
      s.wire = -1; s.mark = [];
      if (!s.pick) { s.pick = value; s.note = { text: `已选中${endName(value)}，再点另一个接线柱。` }; return; }
      const from = s.pick;
      s.pick = "";
      if (from === value) { s.note = null; return; }
      if (s.wires.some(wire => sameWire(wire, from, value))) { s.note = { text: "这两个接线柱已经用导线连好了。" }; return; }
      const color = COLORS.findIndex((_, index) => !s.colors.includes(index));
      s.wires = [...s.wires, [from, value]]; s.colors = [...s.colors, color < 0 ? s.wires.length : color];
      changed("");
    } else if (action === "wire") {
      const index = Number(value);
      s.pick = "";
      if (s.wire !== index) { s.wire = index; s.note = { text: `选中了${s.wires[index].map(endName).join("和")}之间的导线。再点一次就拆掉它。` }; return; }
      s.wires = s.wires.filter((_, at) => at !== index); s.colors = s.colors.filter((_, at) => at !== index); s.wire = -1;
      changed("导线拆掉了。");
    } else if (action === "clear") {
      s.wires = []; s.colors = []; s.pick = ""; s.wire = -1;
      changed("导线都拆掉了，重新连。");
    } else if (action === "check") {
      const result = inspect(target, position, s.wires);
      s.pick = ""; s.wire = -1; s.checked = result.ok; s.mark = result.mark;
      s.note = { tone: result.ok ? "good" : "bad", text: result.text };
    } else if (action.startsWith("say-")) {
      s.picks = { ...s.picks, [action.slice(4)]: value };
      s.feedback = null;
    }
  }
  const waiting = (target, s) => target.parts.filter(name => isSwitch(name) && !s.seen[name]);
  function judge(target, s) {
    const names = target.parts.filter(isSwitch);
    if (names.some(name => !s.picks[name])) return { counted: false, message: "每个开关都要选。" };
    const wrong = names.find(name => s.picks[name] !== say(target.controls[name]));
    if (!wrong) return { counted: true, ok: true, message: "" };
    return { counted: true, ok: false, message: names.length === 1 ? `再断开、闭合一次 ${wrong}，看哪盏灯跟着变。` : `${wrong} 不对。让别的开关都闭合，只断开 ${wrong}，看哪盏灯熄灭。` };
  }

  function visual(lab, model) {
    const { s, target, position, layout, p1, p2 } = model;
    const now = live(target, s), switches = target.parts.filter(isSwitch), left = waiting(target, s);
    const locked = !s.checked || left.length > 0;
    return `<section class="reading-lab" data-lab="${lab.id}" data-key="${p1}:${p2}" data-solved="${s.solved}" aria-label="${lab.menuTitle}">
      <div class="rl-stage">${board(target, layout, s, now)}</div>
      <div class="rl-panel">
        <div><h4>1. 按电路图连线</h4>${diagram(target, position, s.solved)}<p class="rl-help rl-tip">点一个接线柱，再点另一个，连上一根导线。点两次导线可以拆掉它。</p>
        ${part("wiring", `<div class="rl-actions">${button("check", s.checked ? "已检查，连接无误" : "检查电路", { primary: !s.checked && s.wires.length > 0, disabled: s.checked || s.solved })}${button("clear", "全部拆掉", { disabled: !s.wires.length || s.solved })}</div>`)}</div>
        <div role="status">${part("note", note(s.note))}</div>
        ${part("switches", `<h4>2. 闭合开关，观察灯泡</h4>${switches.map(name => row(name, `开关 ${name}`, [["open", "断开"], ["closed", "闭合"]], s.closed[name] ? "closed" : "open", !s.checked)).join("")}${s.checked ? `<p class="rl-help rl-state">${stateText(target, s)}</p>` : ""}`)}
        <div class="rl-answer">${part("form", `<h4>3. 说出开关的控制作用</h4>${s.checked && left.length ? `<p class="rl-help">先看清${left.join("、")} 断开和闭合时，哪盏灯跟着变。</p>` : ""}${switches.map(name => row(`say-${name}`, `${name} 控制`, [["L1", "L1"], ["L2", "L2"], [both, both]], s.solved ? say(target.controls[name]) : s.picks[name], locked || s.solved)).join("")}${s.solved ? "" : `<div class="rl-actions rl-submit">${button("answer", "核对", { primary: true, disabled: locked })}</div>`}`)}</div>
        <div role="status">${part("feedback", feedback(s, { solution: s.solved ? lab.solution(model) : "", hint: "", praise: "答对了。" }))}</div>
        ${part("footer", footer(s, "换一题：换电路，或者换器材的摆法", "做对"), "div", 'class="rl-footer"')}
      </div>
    </section>`;
  }

  function make(lab) {
    const kind = lab.kind, choices = lab.choices.length, layouts = LAYOUTS[kind].length;
    const clamp = (value, max) => Math.min(max, Math.max(1, Math.round(value) || 1));
    const open = (p1, p2) => {
      const position = clamp(p1, choices), placed = clamp(p2, layouts);
      return { p1: position, p2: placed, position, layout: LAYOUTS[kind][placed - 1], target: TARGETS[kind](position), s: Reading.session(lab.id, position, placed, initial) };
    };
    Reading.labs[lab.id] = Object.freeze({
      act(action, value, p1, p2) {
        const { s, target, position, p1: first, p2: second } = open(p1, p2);
        if (action === "redo") {
          if (!s.solved) return {};
          Reading.clear(lab.id, first, second);
          open(p1, p2).s.again = true;
          return { full: true };
        }
        if (action === "reveal") {
          if (s.solved || s.tries < 2) return {};
          Reading.reveal(s);
          return { full: true };
        }
        if (action === "answer") {
          if (s.solved || !s.checked || waiting(target, s).length) return {};
          return { full: Reading.submit(s, judge(target, s)) };
        }
        act(target, position, s, action, value);
        return {};
      },
      frame: () => null,
      leave() {},
      // “换一题”：先换电路，再换摆法
      next: (p1, p2) => p1 < choices ? [p1 + 1, p2] : [1, p2 < layouts ? p2 + 1 : 1]
    });
    const need = `${lab.menuTitle}：可以直接写“${lab.menuTitle}”，也可以写明${lab.example}。`;
    return {
      id: lab.id, subject: "物理", level: "junior", menuTitle: lab.menuTitle, menuMeta: lab.menuMeta, stage: "初中核心", block: "电学", title: lab.title,
      textbook: [{ edition: "2024 年审核通过", book: "人教版 物理 九年级全一册", chapter: "第十五章 电流和电路", section: "第3节 串联电路和并联电路", pages: lab.pages }],
      defaults: [1, 1],
      keywords: lab.keywords,
      params: [
        { label: lab.choiceLabel, desc: lab.choiceDesc, unit: "", min: 1, max: choices, step: 1, value: 1, valueText: value => lab.choices[clamp(value, choices) - 1], control: "select", options: lab.choices.map((label, index) => ({ value: index + 1, label })) },
        { label: "器材摆法", desc: "器材换个位置，电路图不变", unit: "", min: 1, max: layouts, step: 1, value: 1, valueText: value => `摆法 ${clamp(value, layouts)}`, control: "select", options: LAYOUTS[kind].map((_, index) => ({ value: index + 1, label: `摆法 ${index + 1}` })) }
      ],
      strict: {
        intent: { require: lab.require, forbid: [lab.forbid] },
        sameConditions: true,
        values(source, tokens) {
          if (tokens.length) return miss(need);
          const placed = [...source.matchAll(/摆法\s*(\d+)/g)].map(match => Number(match[1]));
          if (placed.length > 1 || placed.some(value => value < 1 || value > layouts)) return miss(need);
          return { ok: true, p1: lab.of(source), p2: placed[0] ?? 1 };
        },
        used: () => [],
        asks: { supported: lab.supported }
      },
      failMessage: need,
      question: (p1, p2) => `${lab.ask(clamp(p1, choices))}（器材摆法 ${clamp(p2, layouts)}）。`,
      given: (p1, p2) => `${lab.choices[clamp(p1, choices) - 1]}；器材摆法 ${clamp(p2, layouts)}`,
      model(p1, p2) {
        const base = open(p1, p2), { s, target, position } = base;
        const all = s.solved && lab.choices.every((_, index) => LAYOUTS[kind].some((__, at) => Reading.peek(lab.id, index + 1, at + 1)?.solved));
        const model = { ...base, all, visual: "visual-reading" };
        const check = inspect(target, position, s.wires);
        return Object.assign(model, {
          metrics: [position, base.p2, s.checked ? 1 : 0],
          metricUnit: "",
          facts: [fact("电路", s.solved ? "已连好" : "待连接"), fact("连接方式", kind === "series" ? "串联" : "并联")],
          conclusion: s.solved ? lab.solution(model) : lab.intro,
          formula: lab.how,
          formulaDetail: lab.howDetail,
          readout: s.solved ? "电路连接无误" : "电路待连接",
          badge: "连接电路",
          contextParameters: `学生在实物图上连接${kind === "series" ? "串联" : "并联"}电路，已连 ${s.wires.length} 根导线。程序检查结果：${check.text}${s.solved ? "学生已说出各开关的控制作用。" : "学生还没有说出各开关控制哪盏灯，不要直接告诉他，只引导他操作开关、观察灯泡。"}`
        });
      },
      visual: model => visual(lab, model),
      updateVisual: Reading.patch,
      formatMetric: (value, index) => index === 2 ? (value ? "已连好" : "待连接") : String(value),
      recognition: model => `${lab.menuTitle}｜${lab.choices[model.p1 - 1]}`,
      copy: lab.copy
    };
  }

  const ASK = "如图|为什么|怎样|如何|怎么|什么|哪些|哪个|注意|规则|区别|不同|能否|是否|判断|故障|断路|熄灭|不亮|规律|关系|特点|电流表|电压表|电压|电阻|阻值|定值|变阻器|功率|家庭|楼道|光控|声控|电动机|铃|三盏|三个|三只|R1|R2|R₁|R₂|\\d+(?:\\.\\d+)?\\s*(?:Ω|欧|V|伏|A|安|W|瓦|mA|kΩ)";
  const series = {
    id: "seriesWiring", kind: "series", menuTitle: "连接串联电路", menuMeta: "点接线柱连导线 · 换开关位置", title: "连接串联电路", pages: [50, 51],
    keywords: /串联电路/,
    require: [/串联电路/, /连接|连成|接成|组成|连好/],
    forbid: new RegExp(`${ASK}|混联|探究|电流(?!方向)`),
    supported: /连接|连成|接成|组成|连好|控制|观察/,
    choices: POSITIONS, choiceLabel: "开关的位置", choiceDesc: "换三个位置，看控制作用变不变",
    example: "开关的位置，例如“连接串联电路，开关接在两个灯泡之间”",
    of: source => /负极(?:之间|一侧|旁)/.test(source) ? 3 : /(?:两[个盏只]?小?灯泡?|L[1₁]\s*和\s*L[2₂])\s*(?:之间|中间)/.test(source) ? 2 : 1,
    ask: position => `连接串联电路：用导线把电源、开关 S 和小灯泡 L1、L2 依次相连，开关接在${POSITIONS[position - 1]}`,
    solution: ({ all }) => `断开 S，两盏灯都不亮；闭合 S，两盏灯都亮，S 控制两盏灯。${all ? "开关换了三个位置，都是这样：在串联电路中，开关位置的改变并不影响它对用电器的控制作用。" : "把开关改接到别的位置再试一次，看控制作用变不变。"}`,
    intro: "先按电路图连好导线，检查无误后再闭合开关。",
    how: "从正极出发，依次相连，回到负极", howDetail: "电流只有一条路径，先后经过每个用电器",
    copy: model => ({
      steps: [
        ["看懂电路图", "从电源正极出发，看电流依次经过哪些元件", "两个小灯泡依次相连，接到电路中，就是串联。"],
        ["连接导线", "从电源正极开始，一个接一个连到负极", "连接时开关要断开。"],
        ["检查后闭合开关", "先确认电路连接无误，然后才能闭合开关", "用导线把电源两极直接连起来是短路，会损坏电源。"],
        ["说出控制作用", model.s.solved ? model.conclusion : "断开、闭合开关，看两盏灯怎样变", "再把开关改接到不同位置，比较控制作用。"]
      ],
      mentor: "开关换到两个灯泡<strong>之间</strong>，还能控制两盏灯吗？",
      hint: "小提示：串联电路里电流有<strong>几条</strong>路径？",
      challenge: "试试看：把开关换<strong>三个位置</strong>各连一次。"
    })
  };
  const parallel = {
    id: "parallelWiring", kind: "parallel", menuTitle: "连接并联电路", menuMeta: "干路开关 · 支路开关各控制谁", title: "连接并联电路", pages: [50, 51, 52],
    keywords: /并联电路|分别控制/,
    require: [/并联电路|分别控制/, /连接|连成|接成|组成|连好/],
    forbid: new RegExp(`${ASK}|混联|探究|串联|电流(?!方向)`),
    supported: /连接|连成|接成|组成|连好|控制|观察/,
    choices: ["干路、支路都有开关", "只有两个支路开关"], choiceLabel: "开关的接法", choiceDesc: "先接三个开关，再试只用两个",
    example: "开关的接法，例如“连接并联电路，两个开关分别控制两个小灯泡”",
    of: source => /分别控制/.test(source) && !/干路/.test(source) ? 2 : 1,
    ask: choice => choice === 2 ? "连接并联电路：小灯泡 L1、L2 并联，开关 S1、S2 分别控制 L1、L2" : "连接并联电路：小灯泡 L1、L2 并联，开关 S 接在干路上，S1、S2 分别接在两条支路上",
    solution: ({ position }) => position === 2
      ? "S1 只控制 L1，S2 只控制 L2，断开一个，另一盏灯照样亮。支路开关只能控制它所在支路的用电器。"
      : "干路开关 S 控制两盏灯；支路开关 S1 只控制 L1，S2 只控制 L2。并联电路中，干路开关可以控制所有用电器，支路开关只能控制其所在支路的用电器。",
    intro: "先按电路图连好导线，检查无误后再闭合开关。",
    how: "两盏灯的两端分别连在一起，再接到电源", howDetail: "电流分成两条支路，各经过一盏灯",
    copy: model => ({
      steps: [
        ["看懂电路图", "找出干路和两条支路", "两个用电器共用的那部分电路叫干路，单独使用的叫支路。"],
        ["连接导线", "先连好一条支路，再把另一条支路接到同样的两点上", "连接时开关要断开。"],
        ["检查后闭合开关", "先确认电路连接无误，然后才能闭合开关", "用导线把电源两极直接连起来是短路，会损坏电源。"],
        ["说出控制作用", model.s.solved ? model.conclusion : "让开关都闭合，再依次断开，看哪盏灯熄灭", "干路开关和支路开关的控制作用不同。"]
      ],
      mentor: "家里的灯和电视机能各开各的，它们是<strong>串联还是并联</strong>？",
      hint: "小提示：断开一条<strong>支路</strong>，另一条还通不通？",
      challenge: "试试看：换成<strong>两个开关分别控制两盏灯</strong>，再连一次。"
    })
  };

  kit.register({ [series.id]: make(series), [parallel.id]: make(parallel) });
  window.MasterLabWiring = Object.freeze({ TARGETS, LAYOUTS, inspect, solve, order, points, terminalsOf });
})();
