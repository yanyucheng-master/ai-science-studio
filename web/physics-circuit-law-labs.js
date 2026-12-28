/* 初中电学“探究……规律”的动手版（2026-12-28）：串联、并联电路中电流和电压的规律。
   题目没有给数据时用这里的实验：把电表依次接到各处，闭合开关读数，换一组灯泡再测，看够了再得出结论。
   给了灯泡电阻和电源电压的题仍由 physics-circuit-laws.js 直接算出各处示数。
   教材依据：人教版九年级第十五章第5节、第十六章第2节。灯泡按定值电阻模拟，电源电压 3 V，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  const refs = window.MASTER_LAB_TEMPLATES?.seriesLaws?.textbook;
  if (!kit || !Explore || !refs) return;
  const { n2 } = kit.helpers;
  const { part, button, row } = Reading.ui;
  const VOLTS = 3, PAIRS = [[10, 5], [5, 20], [10, 20]];
  const FOCUS = ["电流", "电压", "电流和电压"];
  const asksFor = p1 => ({ current: p1 !== 2, voltage: p1 !== 1 });
  // 各处的示数：电流表接 A、B、C，电压表接 1（L₁）、2（L₂）、U（电源）
  function readings(kind, [r1, r2]) {
    if (kind === "series") { const i = VOLTS / (r1 + r2); return { A: i, B: i, C: i, 1: i * r1, 2: i * r2, U: VOLTS }; }
    return { A: VOLTS / r1, B: VOLTS / r2, C: VOLTS / r1 + VOLTS / r2, 1: VOLTS, 2: VOLTS, U: VOLTS };
  }
  const isVolt = place => ["1", "2", "U"].includes(place);
  const text = (place, value) => `${n2(value)} ${isVolt(place) ? "V" : "A"}`;
  const NAMES = { series: { A: "A 处", B: "B 处", C: "C 处", 1: "L₁ 两端", 2: "L₂ 两端", U: "电源两端" }, parallel: { A: "支路 A", B: "支路 B", C: "干路 C", 1: "L₁ 两端", 2: "L₂ 两端", U: "电源两端" } };

  const BRIGHT = VOLTS * VOLTS / 5; // 最亮的一只：5 Ω 灯泡单独接在电源两端，其他灯泡按电功率比它暗
  const lamp = (x, y, name, power, below = 44) => `<circle class="rl-bulb-glow" cx="${x}" cy="${y}" r="30" style="opacity: ${n2(power ? Math.min(1, 0.12 + 0.88 * Math.pow(power / BRIGHT, 0.6)) : 0)}"/><circle class="rl-bulb-glass" cx="${x}" cy="${y}" r="17"/><path class="rl-wire" d="M${x - 12} ${y - 12}L${x + 12} ${y + 12}M${x + 12} ${y - 12}L${x - 12} ${y + 12}"/><text class="rl-caption" x="${x}" y="${y + below}" text-anchor="middle">${name}</text>`;
  const cell = (x, y) => `<rect class="rl-gap" x="${x - 7}" y="${y - 20}" width="14" height="40"/><path class="rl-wire" d="M${x - 7} ${y - 18}V${y + 18}"/><path class="rl-cell-short" d="M${x + 7} ${y - 9}V${y + 9}"/>`;
  const gate = (x, y, closed) => `<rect class="rl-gap" x="${x - 22}" y="${y - 24}" width="44" height="30"/><path class="rl-wire" d="M${x - 22} ${y}L${closed ? `${x + 22} ${y}` : `${x + 16} ${y - 20}`}"/><circle class="rl-pin" cx="${x - 22}" cy="${y}" r="4"/><circle class="rl-pin" cx="${x + 22}" cy="${y}" r="4"/><text class="rl-caption" x="${x}" y="${y + 28}" text-anchor="middle">S</text>`;
  const meter = (x, y, letter) => `<circle class="rl-meter-dot" cx="${x}" cy="${y}" r="18"/><text class="rl-scale-text" x="${x}" y="${y + 7}" text-anchor="middle">${letter}</text>`;
  // 电流越大，小点沿导线走得越快；小点间隔 18，速度和电流成正比
  const flow = (d, current) => `<path class="rl-run" d="${d}" style="animation-duration: ${n2(18 / (150 * current))}s"/>`;

  const LAYOUT = {
    series: {
      wires: "M40 100H520V250H40Z", lamps: [[190, 100], [390, 100]], cell: [330, 250], gate: [170, 250],
      points: { A: [92, 100], B: [290, 100], C: [488, 100] },
      volt: { 1: ["M146 100V40H234V100", 190, 40], 2: ["M346 100V40H434V100", 390, 40], U: ["M286 250V312H374V250", 330, 312] },
      runs: () => [["M330 250H40V100H520V250H330", "A"]]
    },
    parallel: {
      wires: "M60 86H500V288H60ZM60 188H500", lamps: [[320, 188], [320, 288]], cell: [320, 86], gate: [180, 86],
      points: { A: [160, 188], B: [160, 288], C: [440, 86] },
      volt: { 1: ["M276 188V138H364V188", 320, 138], 2: ["M276 288V350H364V288", 320, 350], U: ["M276 86V34H364V86", 320, 34] },
      runs: () => [["M320 86H60V188", "C"], ["M500 188V86H320", "C"], ["M60 188H500", "A"], ["M60 188V288H500V188", "B"]]
    }
  };

  function makeLab(kind) {
    const word = kind === "series" ? "串联" : "并联", other = kind === "series" ? "并联" : "串联", names = NAMES[kind], layout = LAYOUT[kind];
    const places = p1 => [...(asksFor(p1).current ? ["A", "B", "C"] : []), ...(asksFor(p1).voltage ? ["1", "2", "U"] : [])];
    const full = (s, p1, pair) => places(p1).every(place => s.data[pair]?.[place] !== undefined);
    const lab = {
      id: `${kind}LawsLab`, menuTitle: `探究${word}电路的规律`, menuMeta: "电表依次接各处 · 换灯泡再测", title: `探究${word}电路中电流、电压的规律`, block: "电学",
      textbook: refs.map(item => ({ ...item })),
      keywords: new RegExp(word),
      require: [new RegExp(`${word}电路`), /电流|电压/, /探究|实验|研究/, /规律|关系|特点/],
      forbid: new RegExp(`${other}|如图|表中|某|下列|说法|为什么|怎样|原因|判断|故障|短路|断路|变阻器|滑片|电阻|功率|电能|电热|发光|亮度|更亮|熄灭|三只|三个灯|量程|误差|内阻|电动势|电池组|之比|步骤|器材|求|计算|已知|\\d`),
      supported: /电流|电压|规律|关系/,
      params: [
        { label: "研究什么", desc: "先测一种，再测另一种", options: FOCUS.map(item => `${item}的规律`) },
        { label: "先用的灯泡", desc: "两只灯泡规格不同，后面还要换", options: PAIRS.map(([a, b]) => `${a} Ω 和 ${b} Ω`) }
      ],
      example: `研究电流还是电压，例如“探究${word}电路中电流的规律”`,
      of: source => [/电流/.test(source) ? /电压/.test(source) ? 3 : 1 : 2, /第二组/.test(source) ? 2 : /第三组/.test(source) ? 3 : 1],
      ask: (p1, p2) => `探究${word}电路中${FOCUS[p1 - 1]}的规律，先用第${"一二三"[p2 - 1]}组灯泡`,
      initial: ({ p2 }) => ({ pair: p2 - 1, place: "", closed: false, data: {} }),
      act({ s }, action, value) {
        if (action === "pair") { if (Number(value) !== s.pair) { s.pair = Number(value); s.closed = false; s.note = { text: "断开开关，换好了灯泡。" }; } return; }
        if (action === "place") {
          if (value === s.place) return;
          const was = s.closed;
          s.place = value; s.closed = false;
          s.note = { text: `${was ? "先断开开关，再改接。" : ""}${isVolt(value) ? "电压表并联在" : "电流表串联在"}${names[value]}。闭合开关读数。` };
          return;
        }
        if (action !== "power") return;
        if (value === "open") { s.closed = false; s.note = null; return; }
        if (!s.place) { s.note = { tone: "bad", text: "先选电表接在哪里。" }; return; }
        const read = n2(readings(kind, PAIRS[s.pair])[s.place]);
        s.closed = true;
        s.data = { ...s.data, [s.pair]: { ...s.data[s.pair], [s.place]: read } };
        s.note = { tone: "good", text: `${names[s.place]}${/[A-C]$/.test(names[s.place]) ? " " : ""}的${isVolt(s.place) ? "电压" : "电流"}是 ${text(s.place, read)}，已记入表中。` };
      },
      waiting({ s, p1 }) {
        const done = PAIRS.filter((_, index) => full(s, p1, index)).length;
        if (done >= 2) return "";
        const rest = places(p1).filter(place => s.data[s.pair]?.[place] === undefined);
        return rest.length ? `这组灯泡还要测：${rest.map(place => names[place]).join("、")}。` : "只测一组不能得出规律，换一组灯泡再测一遍。";
      },
      questionTitle: "3. 得出结论",
      questions({ p1 }) {
        const { current, voltage } = asksFor(p1), series = kind === "series";
        return [
          current && { key: "current", label: series ? "A、B、C 三处的电流" : "干路电流 I 和支路电流", wrap: true, options: series ? [["same", "处处相等"], ["less", "越来越小"], ["more", "越来越大"]] : [["sum", "I = I_A + I_B"], ["same", "I = I_A = I_B"], ["less", "I 比每个支路都小"]], answer: series ? "same" : "sum", hint: series ? "看表里同一行的 A、B、C 三格。" : "把表里同一行的支路 A、支路 B 加起来，再和干路 C 比较。" },
          voltage && { key: "voltage", label: "电源两端电压 U 和两只灯泡两端的电压", wrap: true, options: [["sum", "U = U₁ + U₂"], ["same", "U = U₁ = U₂"], ["less", "U 比 U₁、U₂ 都小"]], answer: series ? "sum" : "same", hint: "看表里同一行的三个电压：是相等，还是两个加起来等于第三个？" },
          { key: "why", label: "要换用规格不同的灯泡再测，是为了", wrap: true, options: [["law", "避免把巧合当成规律"], ["light", "使灯泡更亮"]], answer: "law", hint: "如果只用两只相同的灯泡测一次，会看到哪些“相等”？" }
        ].filter(Boolean);
      },
      stage({ s }) {
        const pair = PAIRS[s.pair], now = readings(kind, pair), on = s.closed, power = [now.A * now[1], (kind === "series" ? now.A : now.B) * now[2]];
        const spots = Object.entries(layout.points).map(([name, [x, y]]) => s.place === name ? meter(x, y, "A") : `<circle class="rl-pin" cx="${x}" cy="${y}" r="4"/><text class="rl-caption" x="${x}" y="${y - 14}" text-anchor="middle">${name}</text>`).join("");
        const volt = isVolt(s.place) ? layout.volt[s.place] : null, at = volt ? [volt[1], volt[2]] : layout.points[s.place];
        const value = on && at ? `<text class="rl-scale-text rl-now" x="${volt ? at[0] + 52 : at[0]}" y="${volt ? at[1] + 7 : at[1] - 26}" text-anchor="${volt ? "start" : "middle"}">${text(s.place, now[s.place])}</text>` : "";
        return `<svg class="rl-meter" viewBox="0 0 560 ${kind === "series" ? 344 : 382}" role="img" aria-label="${word}电路：L₁ ${pair[0]} 欧，L₂ ${pair[1]} 欧，开关${on ? "闭合" : "断开"}${s.place ? `，${isVolt(s.place) ? "电压表" : "电流表"}接在${names[s.place]}${on ? `，示数 ${text(s.place, now[s.place])}` : ""}` : ""}">
            <path class="rl-wire" d="${layout.wires}"/>${kind === "parallel" ? '<circle class="rl-pin" cx="60" cy="188" r="5"/><circle class="rl-pin" cx="500" cy="188" r="5"/>' : ""}
            ${part("volt", volt ? `<path class="rl-wire" d="${volt[0]}"/>` : "", "g")}
            ${part("run", on ? layout.runs().map(([d, name]) => flow(d, now[name])).join("") : "", "g")}
            ${cell(...layout.cell)}${part("gate", gate(...layout.gate, on), "g")}
            ${part("lamps", layout.lamps.map(([x, y], index) => lamp(x, y, `L${"₁₂"[index]} ${pair[index]} Ω`, on ? power[index] : 0)).join(""), "g")}
            ${part("spots", spots + (volt ? meter(volt[1], volt[2], "V") : "") + value, "g")}
            <text class="rl-caption" x="546" y="24" text-anchor="end">模拟数据</text>
          </svg>`;
      },
      panel({ s, p1 }) {
        const { current, voltage } = asksFor(p1), cells = list => list.map(place => [place, names[place]]);
        // 电流、电压分成两张表，手机上不用左右滑动
        const tables = [current && ["A", "B", "C"], voltage && ["1", "2", "U"]].filter(Boolean).map(list => Explore.table(
          ["灯泡", ...list.map(place => isVolt(place) ? `${{ 1: "U₁", 2: "U₂", U: "U" }[place]}/V` : `${names[place]}<br>I/A`)],
          PAIRS.map((pair, index) => [pair, s.data[index]]).filter(([, data]) => data && list.some(place => data[place] !== undefined)).map(([pair, data]) => [`${pair[0]}、${pair[1]} Ω`, ...list.map(place => data[place] ?? "")])));
        return `${part("lamps-pick", `<h4>1. 选灯泡，接电表</h4>${row("pair", "灯泡/Ω", PAIRS.map(([a, b], index) => [String(index), `${a}、${b}`]), String(s.pair), s.solved)}${current ? row("place", "电流表接", cells(["A", "B", "C"]), s.place, s.solved) : ""}${voltage ? row("place", "电压表接", cells(["1", "2", "U"]), s.place, s.solved) : ""}`)}
          ${part("power", `<h4>2. 闭合开关，读数</h4>${row("power", "开关 S", [["open", "断开"], ["closed", "闭合"]], s.closed ? "closed" : "open", s.solved)}`)}
          ${Explore.noteBox(s)}
          ${part("record", tables.join(""))}`;
      },
      solution({ p1 }) {
        const { current, voltage } = asksFor(p1), series = kind === "series";
        return [current && (series ? "串联电路中的电流处处相等。" : "并联电路中，干路电流等于各支路电流之和。"), voltage && (series ? "串联电路两端的总电压等于各部分电路两端电压之和。" : "并联电路的总电压与各支路两端的电压相等。")].filter(Boolean).join("");
      },
      law: kind === "series" ? "I 处处相等；U = U₁ + U₂" : "I = I_A + I_B；U = U₁ = U₂",
      facts: ({ s, p1 }) => [["测了几组灯泡", `${PAIRS.filter((_, index) => full(s, p1, index)).length} 组`]],
      intro: `先把电表依次接到${word}电路的各处，读出示数，再换一组灯泡测一遍。`,
      how: "一次接一处，读完再改接", howDetail: "改接电表前要断开开关；电源电压 3 V，灯泡按定值电阻模拟",
      readout: kind === "series" ? "电流处处相等，电压相加" : "电压相等，电流相加",
      context: ({ s, p1 }) => `学生在做“探究${word}电路中${FOCUS[p1 - 1]}的规律”，数据是模拟的，已完整测了 ${PAIRS.filter((_, index) => full(s, p1, index)).length} 组灯泡。`,
      copy: model => ({
        steps: [
          ["连接电路", `两只规格不同的小灯泡${word}`, "电流表和被测的部分串联，电压表和被测的部分并联。"],
          ["依次测量", "把电表依次接在各处，闭合开关读数", "改接电表前先断开开关。"],
          ["换灯泡再测", "换用另一组规格的灯泡，重复一遍", "多测几组，结论才有普遍性。"],
          ["得出结论", model.s.solved ? model.conclusion : "比较同一行的几个示数，说出规律", "每一行是同一组灯泡的数据。"]
        ],
        mentor: "两只灯泡为什么要选<strong>规格不同</strong>的？",
        hint: "小提示：先看<strong>同一行</strong>的几个示数有什么关系，再看换灯泡以后还成不成立。",
        challenge: "试试看：换一题，研究另一个量的规律。"
      })
    };
    return lab;
  }

  const series = makeLab("series"), parallel = makeLab("parallel");
  kit.register({ [series.id]: Explore.define(series), [parallel.id]: Explore.define(parallel) });
  window.MasterLabCircuitLaws = Object.freeze({ series, parallel, readings });
})();
