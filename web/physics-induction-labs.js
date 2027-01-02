/* 高中选择性必修第二册两个电磁感应实验（2027-01-02）：探究影响感应电流方向的因素；探究变压器原、副线圈电压与匝数的关系。
   教材依据：第二章第1节 24～26 页（条形磁体的 N 极或 S 极插入、抽出线圈，记下四种情况，由右手螺旋定则判断感应电流的磁场方向，
   分磁通量增大和减小两种情况，与磁体的磁场比较）；实验前先用电池查清电流表指针的偏转方向与电流方向的关系。
   第三章第3节 58～60 页（可拆变压器；先保持原线圈匝数不变改副线圈，再反过来；只用低压交流电源，不超过 12 V；
   先用最大量程的交流电压挡试测；实际变压器有漏磁和发热，电压之比略大于匝数之比）。数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  if (!kit || !Explore) return;
  const { n2 } = kit.helpers;
  const { part, button, row } = Reading.ui;
  const range = count => Array.from({ length: count }, (_, index) => index);
  const round = (value, places) => Number(value.toFixed(places));
  const wide = html => html.replace('class="rl-row"', 'class="rl-row rl-row-wrap"');
  const SOURCE = "人教版 物理 选择性必修第二册";
  const EXAM = "如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|误差|原因|求|计算|已知";

  /* ================= 探究影响感应电流方向的因素 ================= */
  const WINDS = [{ name: "甲", text: "从上往下看，导线由上端起顺时针绕下来" }, { name: "乙", text: "从上往下看，导线由上端起逆时针绕下来" }];
  const PACES = [{ name: "较慢", time: 1.4, swing: 15 }, { name: "较快", time: 0.55, swing: 38 }]; // swing 跟速度成正比
  const MOVES = { in: "插入", out: "抽出" }, TURN = { ccw: "逆时针", cw: "顺时针" }, WAY = { up: "向上", down: "向下" };
  const flip = way => way === "up" ? "down" : "up";
  const poleField = pole => pole === "N" ? "down" : "up"; // 下端是 N 极，线圈中的磁场向下
  // 楞次定律：插入时感应电流的磁场与磁体的磁场相反，抽出时相同；再由右手螺旋定则得到电流方向（俯视）
  const induced = (pole, move) => move === "in" ? flip(poleField(pole)) : poleField(pole);
  const turnOf = field => field === "up" ? "ccw" : "cw";
  // 线圈上端接电流表左接线柱：电流从哪个接线柱流进电流表，指针就偏向哪边
  const swingOf = (p1, pole, move) => (turnOf(induced(pole, move)) === "ccw") === (p1 === 1) ? "left" : "right";
  const SIDE = { left: "左", right: "右" };
  const ALL = ["N-in", "N-out", "S-in", "S-out"];
  const OUT = 118, IN = 262; // 磁体下端在线圈外、线圈内的纵坐标
  const nameOf = key => `${key[0]} 极${MOVES[key.slice(2)]}`;
  const lenzLab = {
    id: "lenzLab", level: "senior", stageName: "选择性必修2", menuTitle: "探究影响感应电流方向的因素", menuMeta: "插入抽出磁体 · 看指针 · 比较磁场方向", block: "电磁学",
    textbook: [{ book: SOURCE, chapter: "第二章 电磁感应", section: "1 楞次定律", pages: [24, 25, 26] }],
    keywords: /感应电流.{0,4}方向|楞次/,
    require: [/感应电流.{0,4}方向|楞次/, /探究|实验|研究|验证/],
    forbid: new RegExp(`${EXAM}|判断|右手定则|导体棒|金属棒|导轨|铝环|铝框|圆环|电动势|自感|\\d+(?:\\.\\d+)?\\s*(?:T\\b|V|A\\b|m\\b|Ω)`),
    supported: /方向|因素|楞次|感应电流/,
    params: [
      { label: "线圈的绕法", desc: "从上往下看导线的绕向", options: WINDS.map(item => `线圈${item.name}`) },
      { label: "磁体动得", desc: "插入和抽出的快慢", options: PACES.map(item => item.name) }
    ],
    example: "线圈和磁体运动的快慢，例如“探究影响感应电流方向的因素，用线圈乙，磁体动得较快”",
    of: source => [/线圈\s*乙/.test(source) ? 2 : 1, /较快|快速/.test(source) ? 2 : 1],
    ask: (p1, p2) => `探究影响感应电流方向的因素：线圈${WINDS[p1 - 1].name}与电流表相连，条形磁体的 N 极或 S 极插入、抽出线圈，磁体动得${PACES[p2 - 1].name}，记录指针偏转的方向，比较感应电流的磁场和磁体的磁场`,
    setup: (p1, p2) => ({ wind: WINDS[p1 - 1], pace: PACES[p2 - 1] }),
    noteAt: { cell: "note", cellOff: "note", pole: "note-move", go: "note-move", stop: "note-move", hold: "note-move", turn: "note-judge", field: "note-judge" },
    initial: () => ({ tested: {}, cell: "", pole: "N", inside: false, run: null, rows: [], still: false, turn: "", judged: 0 }),
    act(c, action, value) {
      const { s, p1, setup: { pace } } = c;
      if (s.run && action !== "stop") return { keep: true };
      if (s.cell && action !== "cellOff") return { keep: true };
      if (action === "cell") {
        s.cell = value; s.tested = { ...s.tested, [value]: true };
        s.note = { tone: "good", text: `电流从${SIDE[value]}接线柱流入，指针向${SIDE[value]}偏转。` };
        return { later: "cellOff", delay: 900 };
      }
      if (action === "cellOff") { s.cell = ""; return; }
      const ready = s.tested.left && s.tested.right, pending = s.rows[s.judged] && s.judged < 2;
      if (!ready) return;
      if (action === "pole") {
        if (s.inside) { s.note = { text: "磁体还在线圈里，先抽出来再换磁极。" }; return; }
        s.pole = value; s.note = null; return;
      }
      if (action === "go") {
        if (pending) { s.note = { text: "先判断这一次感应电流的方向和它的磁场方向。" }; return; }
        s.run = { move: s.inside ? "out" : "in", pole: s.pole }; s.note = null;
        return { later: "stop", delay: pace.time * 1000 + 120, motion: true };
      }
      if (action === "stop" && s.run) {
        const { move, pole } = s.run, key = `${pole}-${move}`, side = swingOf(p1, pole, move);
        s.run = null; s.inside = move === "in";
        const fresh = !s.rows.some(item => item.key === key);
        if (fresh) { s.rows = [...s.rows, { key, side }]; if (s.rows.length > 2) s.judged = s.rows.length; s.turn = ""; }
        s.last = key;
        s.note = { tone: "good", text: `${nameOf(key)}：指针向${SIDE[side]}偏转，磁体停下后回到中间。${fresh && s.rows.length > 2 ? `照前两次的方法判断，感应电流俯视为${TURN[turnOf(induced(pole, move))]}，已记入表中。` : ""}` };
        return;
      }
      if (action === "hold") {
        if (!s.inside) { s.note = { text: "先把磁体插入线圈。" }; return; }
        s.still = true; s.note = { tone: "good", text: "磁体在线圈中静止：穿过线圈的磁通量很大，但指针不动，没有感应电流。" }; return;
      }
      if (!pending) return;
      const now = s.rows[s.judged], [pole, move] = now.key.split("-"), field = induced(pole, move);
      if (action === "turn" && !s.turn) {
        if (value !== turnOf(field)) { s.note = { tone: "bad", text: `指针向${SIDE[now.side]}偏，电流从${SIDE[now.side]}接线柱流进电流表，也就是从线圈的${now.side === "left" ? "上" : "下"}端流出来。再顺着图中正面的导线看它怎样绕。` }; return; }
        s.turn = value; s.note = { tone: "good", text: `从上往下看，感应电流沿${TURN[value]}方向。图中箭头画出了正面导线中的电流。` }; return;
      }
      if (action === "field" && s.turn) {
        if (value !== field) { s.note = { tone: "bad", text: "右手弯曲的四指指向电流的方向，伸直的拇指所指的就是线圈中磁场的方向。再比一比。" }; return; }
        s.judged += 1; s.turn = "";
        s.note = { tone: "good", text: `感应电流在线圈中的磁场${WAY[value]}，已记入表中。${s.judged < 2 ? "再换一种情况做。" : "后面的由程序照同样的方法判断。"}` };
      }
    },
    leave(s) { s.run = null; s.cell = ""; },
    // 磁体匀速移动；磁通量在磁极进出线圈时变化最快，指针的偏转先变大再变小
    frame({ s, p1, setup: { pace } }, elapsed) {
      if (!s.run) return null;
      const share = Math.min(1, elapsed / 1000 / pace.time), from = s.run.move === "in" ? OUT : IN, to = s.run.move === "in" ? IN : OUT, sign = swingOf(p1, s.run.pole, s.run.move) === "left" ? -1 : 1;
      return { magnet: `transform: translate(0, ${n2(from + (to - from) * share)}px)`, needle: `transform: rotate(${n2(sign * pace.swing * Math.sin(Math.PI * share))}deg); transform-box: view-box; transform-origin: 446px 190px` };
    },
    waiting({ s }) {
      if (!(s.tested.left && s.tested.right)) return "先查清指针偏转方向与电流方向的关系。";
      if (s.rows[s.judged] && s.judged < 2) return "先判断这一次感应电流的方向。";
      const left = ALL.filter(key => !s.rows.some(item => item.key === key));
      if (left.length) return `还要做：${left.map(nameOf).join("、")}。`;
      return s.still ? "" : "再看磁体在线圈中静止时，有没有感应电流。";
    },
    questionTitle: "4. 得出结论",
    questions: () => [
      { key: "more", label: "磁通量增大时，感应电流的磁场与磁体的磁场方向", wrap: true, options: [["same", "相同"], ["against", "相反"]], answer: "against", hint: "看表中“插入”的两行。" },
      { key: "less", label: "磁通量减小时，感应电流的磁场与磁体的磁场方向", wrap: true, options: [["same", "相同"], ["against", "相反"]], answer: "same", hint: "看表中“抽出”的两行。" },
      { key: "all", label: "合起来说，感应电流的磁场总要", wrap: true, options: [["change", "阻碍磁通量的变化"], ["flux", "阻碍磁通量"], ["help", "与磁体的磁场相反"]], answer: "change", hint: "增大时它不让增大，减小时它不让减小。" }
    ],
    stage(c) {
      const { s, p1, setup: { wind, pace } } = c, top = 196, turns = 8, gap = 15, pending = s.rows[s.judged] && s.judged < 2;
      const shown = pending ? s.rows[s.judged] : s.rows.find(item => item.key === s.last), known = shown && !s.run && (!pending || s.turn), [pole, move] = (shown?.key || "N-in").split("-"), turn = turnOf(induced(pole, move));
      const wires = range(turns).map(index => { const y = top + index * gap; return p1 === 1 ? `M278 ${y}C250 ${y + 16} 178 ${y + 20} 150 ${y + 10}` : `M150 ${y}C178 ${y + 16} 250 ${y + 20} 278 ${y + 10}`; }).join("");
      const arrows = known ? [1, 4, 6].map(index => `<path class="rl-flow" d="${turn === "ccw" ? "M-9 -8L9 0L-9 8Z" : "M9 -8L-9 0L9 8Z"}" transform="translate(214 ${top + index * gap + 15})"/>`).join("") : "";
      const fieldArrow = (x, way, tone, text) => `<path class="${tone}" d="M${x} ${way === "up" ? 322 : 210}V${way === "up" ? 210 : 322}m-9 ${way === "up" ? 13 : -13}l9 ${way === "up" ? -13 : 13} 9 ${way === "up" ? 13 : -13}"/><text class="rl-caption" x="${x}" y="${way === "up" ? 200 : 344}" text-anchor="middle">${text}</text>`;
      const ends = `M278 ${top}H340V278H398V246M278 ${top + turns * gap}H494V246`;
      return `<svg class="rl-meter" viewBox="0 0 560 380" role="img" aria-label="线圈${wind.name}，${wind.text}，上端接电流表的左接线柱，下端接右接线柱。磁体下端是 ${s.pole} 极，在线圈${s.inside ? "里" : "外"}${shown && !s.run ? `。上一次${nameOf(shown.key)}，指针向${SIDE[shown.side]}偏转` : ""}">
        <text class="rl-caption" x="14" y="24">线圈${wind.name}</text><text class="rl-caption" x="546" y="24" text-anchor="end">${part("tag", "模拟数据", "tspan")}</text>
        <path class="rl-wire" d="${ends}"/><ellipse class="rl-coil-back" cx="214" cy="${top}" rx="64" ry="14"/>
        ${part("magnet", part("bar", `<rect class="${s.pole === "N" ? "rl-south" : "rl-north"}" x="188" y="-112" width="52" height="56"/><rect class="${s.pole === "N" ? "rl-north" : "rl-south"}" x="188" y="-56" width="52" height="56"/><text class="rl-pole-text" x="214" y="-74" text-anchor="middle">${s.pole === "N" ? "S" : "N"}</text><text class="rl-pole-text" x="214" y="-18" text-anchor="middle">${s.pole}</text>`, "g"), "g", `data-live-style style="transform: translate(0, ${s.inside ? IN : OUT}px)"`)}
        <rect class="rl-coil-tube" x="150" y="${top}" width="128" height="${turns * gap + 10}"/><path class="rl-coil-wire" d="${wires}"/>${part("flow", arrows, "g")}
        ${part("fields", known ? fieldArrow(118, poleField(pole), "rl-force", "磁体") + (s.judged && !pending ? fieldArrow(52, induced(pole, move), "rl-force-green", "感应电流") : "") : "", "g")}
        <rect class="rl-case" x="366" y="72" width="160" height="170" rx="16"/><path class="rl-face" d="M378 204V96a12 12 0 0 1 12 -12H502a12 12 0 0 1 12 12V204Z"/>
        ${[-45, -30, -15, 0, 15, 30, 45].map(deg => { const a = deg * Math.PI / 180; return `<path class="${deg === 0 ? "rl-major" : "rl-minor"}" d="M${n2(446 + 78 * Math.sin(a))} ${n2(190 - 78 * Math.cos(a))}L${n2(446 + 90 * Math.sin(a))} ${n2(190 - 90 * Math.cos(a))}"/>`; }).join("")}
        ${part("needle", '<path class="rl-pointer" d="M446 190V112"/>', "g", `data-live-style style="transform: rotate(${s.cell ? (s.cell === "left" ? -26 : 26) : 0}deg); transform-box: view-box; transform-origin: 446px 190px; transition: transform .25s ease-out"`)}<circle class="rl-hub" cx="446" cy="190" r="7"/>
        <text class="rl-caption" x="446" y="228" text-anchor="middle">电流表</text><circle class="rl-post-dot" cx="398" cy="242" r="7"/><circle class="rl-post-dot" cx="494" cy="242" r="7"/><text class="rl-caption" x="416" y="266" text-anchor="middle">左</text><text class="rl-caption" x="512" y="266" text-anchor="middle">右</text>
        ${part("cellMark", s.cell ? `<text class="rl-force-text" x="446" y="348" text-anchor="middle">电流从${SIDE[s.cell]}接线柱流入</text>` : `<text class="rl-caption" x="446" y="348" text-anchor="middle">磁体动得${pace.name}</text>`, "g")}
        <text class="rl-caption" x="214" y="${top + turns * gap + 42}" text-anchor="middle">线圈</text>
      </svg>`;
    },
    panel(c) {
      const { s } = c, ready = s.tested.left && s.tested.right, busy = Boolean(s.run), pending = s.rows[s.judged] && s.judged < 2 ? s.rows[s.judged] : null;
      const every = ALL.every(key => s.rows.some(item => item.key === key));
      return `${part("cellBox", `<h4>1. 查清指针偏转与电流方向的关系</h4>${ready ? '<p class="rl-help">电流从哪个接线柱流入，指针就偏向哪边。</p>' : `<p class="rl-help">用干电池和大电阻短时间接触接线柱，分别试两个方向。</p><div class="rl-actions rl-weights">${Reading.ui.choice("cell", "left", "从左接线柱流入", Boolean(s.tested.left), Boolean(s.cell))}${Reading.ui.choice("cell", "right", "从右接线柱流入", Boolean(s.tested.right), Boolean(s.cell))}</div>`}`)}
        ${Explore.noteBox(s)}
        ${part("moveBox", Explore.step("2. 插入和抽出磁体", ready, `${row("pole", "下端", [["N", "N 极"], ["S", "S 极"]], s.pole, busy || s.inside || Boolean(pending))}<div class="rl-actions rl-submit">${button("go", busy ? "正在移动…" : s.inside ? "从线圈中抽出" : "插入线圈", { primary: !pending && !(every && s.still), disabled: busy || Boolean(pending) })}${button("hold", "停在线圈中", { disabled: busy || !s.inside || Boolean(pending) })}</div>`, "两个方向都试过以后再做。"))}
        ${Explore.noteBox(s, "note-move")}
        ${part("judgeBox", Explore.step("3. 判断感应电流和它的磁场", s.rows.length, pending ? `<p class="rl-help">${nameOf(pending.key)}，指针向${SIDE[pending.side]}偏转。线圈上端接左接线柱。</p>${wide(row("turn", "从上往下看，感应电流沿", Object.entries(TURN), s.turn, Boolean(s.turn)))}${s.turn ? wide(row("field", "感应电流在线圈中的磁场", Object.entries(WAY), "")) : ""}` : "", "做完第一次再判断。"))}
        ${Explore.noteBox(s, "note-judge")}
        ${part("record", s.judged ? Explore.table(["操作", "磁通量", "磁体的<br>磁场", "感应电流<br>（俯视）", "感应电流<br>的磁场"], s.rows.slice(0, s.judged).map(({ key }) => { const [pole, move] = key.split("-"), field = induced(pole, move); return [nameOf(key), move === "in" ? "增大" : "减小", WAY[poleField(pole)], TURN[turnOf(field)], WAY[field]]; })) : "")}`;
    },
    solution: ({ p2 }) => `磁通量增大时，感应电流的磁场与磁体的磁场方向相反；磁通量减小时，方向相同。感应电流的磁场总要阻碍引起感应电流的磁通量的变化，这就是楞次定律。磁体静止时磁通量不变，没有感应电流。${p2 === 2 ? "磁体动得快，磁通量变化得快，指针偏转得多，但方向的规律不变。" : ""}`,
    law: "增反减同",
    facts: ({ s, p1 }) => [["线圈", WINDS[p1 - 1].name], ["记录", `${s.rows.length} 种情况`]],
    intro: "先查清指针偏转方向与电流方向的关系，再把磁体插入、抽出线圈。",
    how: "比较两个磁场的方向", howDetail: "由指针看电流方向，再用右手螺旋定则判断感应电流的磁场",
    readout: "分磁通量增大和减小两种情况",
    context: ({ s, setup: { wind, pace } }) => `学生在做“探究影响感应电流方向的因素”。线圈${wind.name}（${wind.text}），上端接电流表左接线柱，电流从哪个接线柱流入指针就偏向哪边；磁体动得${pace.name}。已做：${s.rows.map(item => `${nameOf(item.key)}，指针向${SIDE[item.side]}偏`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["查清指针", "用电池试出电流从左、右接线柱流入时指针的偏转方向", "要串联一个大电阻，短时间接触，防止损坏电流表。"],
        ["插入、抽出", "N 极和 S 极各插入、抽出一次，记下指针的偏转方向", "磁体停在线圈中时也看一看。"],
        ["判断方向", "由指针和绕向判断感应电流的方向，再用右手螺旋定则判断它的磁场方向", "不要急着找电流方向与磁通量的直接关系，先找两个磁场的关系。"],
        ["得出结论", model.s.solved ? model.conclusion : "分磁通量增大、减小两种情况，比较两个磁场的方向", "用一句话把四种情况概括起来。"]
      ],
      mentor: "把线圈的<strong>绕向</strong>换一下，指针的偏转方向会变，<strong>规律</strong>会变吗？",
      hint: "小提示：绕向变了，电流从线圈的<strong>哪一端流出</strong>就变了。",
      challenge: model.p1 === 1 ? "试试看：换成<strong>线圈乙</strong>再做一遍，结论一样吗？" : "试试看：磁体<strong>动得快些</strong>，指针有什么不同？"
    })
  };

  /* ================= 探究变压器原、副线圈电压与匝数的关系 ================= */
  const KEEP = 400, TURNS = [[100, 200, 400, 800], [200, 400, 800, 1400]], INPUT = [3, 6], LIMITS = [2.5, 10, 50];
  const FOCUS = ["副线圈的匝数", "原线圈的匝数"];
  const turnsOf = (p1, n) => p1 === 1 ? [KEEP, n] : [n, KEEP];
  // 实际变压器有漏磁和发热：副线圈电压比理想值低 2%～4%
  const outputOf = (p1, p2, n) => { const [n1, n2of] = turnsOf(p1, n); return round(INPUT[p2 - 1] * n2of / n1 * (0.97 + (Reading.series(`transformerLab-${p1}-${p2}`, n)() - 0.5) * 0.02), 2); };
  const fitLimit = volts => LIMITS.find(limit => volts <= limit);
  const nowVolts = ({ s, p1, p2 }) => !s.power || s.source === "dc" ? 0 : outputOf(p1, p2, s.n) * (s.core === "closed" ? 1 : 0.3);
  const transformerLab = {
    id: "transformerLab", level: "senior", stageName: "选择性必修2", menuTitle: "探究变压器原、副线圈电压与匝数的关系", menuMeta: "换匝数 · 选量程 · 比较电压", block: "电磁学",
    textbook: [{ book: SOURCE, chapter: "第三章 交变电流", section: "3 变压器", pages: [58, 59, 60] }],
    keywords: /变压器/,
    require: [/变压器/, /探究|实验|研究/, /匝数|电压/],
    forbid: new RegExp(`${EXAM}|判断|功率|电流(?!表)|输电|自耦|互感器|灯泡|负载|效率|\\d+\\s*(?:匝|[:：∶]\\s*\\d)|\\d+(?:\\.\\d+)?\\s*(?:A\\b|W|Ω|Hz)`),
    supported: /电压|匝数|关系/,
    params: [
      { label: "改变什么", desc: "控制变量，另一个线圈的匝数不变", options: FOCUS.map(name => `改变${name}`) },
      { label: "原线圈的电压", desc: "低压交流电源", options: INPUT.map(volts => `${volts} V`) }
    ],
    example: "改变哪个线圈和原线圈的电压，例如“探究变压器原、副线圈电压与匝数的关系，改变原线圈的匝数，原线圈电压为 6V”",
    tokens: ["voltage"], used: (p1, p2) => [{ cls: "voltage", value: INPUT[p2 - 1] }],
    of(source) {
      const volts = source.match(/(\d+(?:\.\d+)?)\s*(?:V|伏)/);
      return [/改变原线圈/.test(source) ? 2 : 1, volts ? INPUT.indexOf(Number(volts[1])) + 1 : 1];
    },
    ask: (p1, p2) => `探究变压器原、副线圈电压与匝数的关系：用可拆变压器，原线圈接低压交流电源，电压为 ${INPUT[p2 - 1]}V，改变${FOCUS[p1 - 1]}，另一个线圈的匝数不变，测出副线圈的电压`,
    setup: (p1, p2) => ({ list: TURNS[p1 - 1], volts: INPUT[p2 - 1] }),
    noteAt: { core: "note", source: "note", turns: "note-run", power: "note-run", limit: "note-run", read: "note-run", ratio: "note-calc", direct: "note-more" },
    initial: ({ setup }) => ({ core: "", source: "", n: setup.list[0], power: false, limit: 0, tried: false, rows: [], ratio: false, direct: false }),
    act(c, action, value) {
      const { s, p1, p2, setup } = c;
      if ((action === "core" || action === "source") && !s.power && !s.rows.length) { s[action] = value; s.note = value === "dc" ? { text: "直流电源也可以先试一试，看副线圈有没有电压。" } : null; return; }
      if (action === "turns") {
        if (s.power) { s.note = { tone: "bad", text: "先断开电源，再换接线柱。通电时不能用手接触裸露的导线和接线柱。" }; return; }
        s.n = Number(value); s.note = null; return;
      }
      if (action === "power") {
        if (!s.core || !s.source) { s.note = { tone: "bad", text: "先装好铁芯，选好电源。" }; return; }
        s.power = !s.power;
        if (!s.power) s.note = { text: "电源已断开。" };
        else if (!s.limit) s.note = { text: "电路检查过了，已通电。再选多用电表的交流电压挡。" };
        else s.note = null;
        return;
      }
      if (action === "limit") { s.limit = Number(value); s.note = null; return; }
      if (action === "read" && s.power) {
        const volts = nowVolts(c), [n1, n2of] = turnsOf(p1, s.n);
        if (!s.limit) { s.note = { tone: "bad", text: "先选交流电压挡的量程。" }; return; }
        if (!s.tried && s.limit !== LIMITS[2]) { s.note = { tone: "bad", text: "还不知道电压大约多大。先用最大量程试测，再换合适的量程，才不会损坏电表。" }; return; }
        s.tried = true;
        if (s.source === "dc") { s.note = { tone: "bad", text: "副线圈没有电压。原线圈接直流，铁芯中的磁场不变，副线圈中不产生感应电动势。断开电源，换成交流。" }; return; }
        if (s.core !== "closed") { s.note = { tone: "bad", text: `只有 ${volts.toFixed(1)} V 左右，比预计的小得多：铁芯没有闭合，大部分磁场漏到了外面。断开电源，把铁芯装成闭合的。` }; return; }
        if (s.rows.some(item => item.n === s.n)) { s.note = { text: "这个匝数已经测过了。断开电源，换一个匝数。" }; return; }
        if (s.rows.length && !s.ratio) { s.note = { text: "先算出第一次的电压之比。" }; return; }
        const fits = fitLimit(volts);
        if (!s.rows.length && s.limit !== fits) { s.note = s.limit < fits ? { tone: "bad", text: "超过了量程，要换大一些的。" } : { text: `大约 ${volts.toFixed(0)} V。量程太大，读不准，换用小一些又够用的量程再读。` }; return; }
        s.limit = fits;
        s.rows = [...s.rows, { n: s.n, n1, n2: n2of, u2: volts }].sort((a, b) => a.n - b.n);
        s.note = { tone: "good", text: `n₁ = ${n1}，n₂ = ${n2of}，用 ${fits} V 挡测得副线圈的电压 U₂ = ${volts.toFixed(2)} V。${s.rows.length === 1 ? "" : "量程由程序照同样的方法选好。"}` };
        return;
      }
      if (action === "ratio" && s.rows.length && !s.ratio) {
        const one = s.rows[0], truth = setup.volts / one.u2, result = Explore.checkCalc(value, { truth, gap: Math.max(0.011, truth * 0.006), mistakes(read, near) {
          if (near(1 / truth)) return "除反了：要用原线圈的电压除以副线圈的电压。";
          if (near(one.n1 / one.n2)) return "这是匝数之比。用测得的电压来算，看两者是不是相等。";
          return `U₁/U₂ = ${setup.volts} V ÷ ${one.u2.toFixed(2)} V，保留两位小数。`;
        } });
        s.ratio = result.ok;
        s.note = result.ok ? { tone: "good", text: `U₁/U₂ ≈ ${truth.toFixed(2)}，n₁/n₂ = ${round(one.n1 / one.n2, 2)}，已填入表中。再换匝数。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "direct" && s.rows.length === setup.list.length && !s.direct) { s.direct = true; s.power = false; s.note = { tone: "good", text: `把原线圈改接 ${setup.volts} V 的直流电源：电流稳定以后，副线圈的电压是 0。` }; }
    },
    waiting({ s, setup }) {
      if (!s.rows.length) return "先装好变压器，测出第一组电压。";
      if (!s.ratio) return "先算出第一次的电压之比。";
      if (s.rows.length < setup.list.length) return `四种匝数都要测（已有 ${s.rows.length} 种）。`;
      return s.direct ? "" : "再看原线圈接直流时，副线圈有没有电压。";
    },
    questionTitle: "5. 得出结论",
    questions: ({ p1 }) => [
      p1 === 1 ? { key: "law", label: "原线圈的匝数和电压不变，副线圈的电压", wrap: true, options: [["direct", "跟副线圈的匝数成正比"], ["inverse", "跟副线圈的匝数成反比"]], answer: "direct", hint: "副线圈的匝数加倍，电压怎样变？" }
        : { key: "law", label: "原线圈的电压和副线圈的匝数不变，副线圈的电压", wrap: true, options: [["direct", "跟原线圈的匝数成正比"], ["inverse", "跟原线圈的匝数成反比"]], answer: "inverse", hint: "原线圈的匝数加倍，副线圈的电压怎样变？" },
      { key: "ratio", label: "在误差范围内，原、副线圈的电压之比", wrap: true, options: [["same", "等于匝数之比"], ["turn", "等于匝数之比的倒数"]], answer: "same", hint: "比较表中 n₁/n₂ 和 U₁/U₂ 两列。" },
      { key: "loss", label: "测得的 U₁/U₂ 总是略大于 n₁/n₂，是因为", wrap: true, options: [["leak", "有漏磁，铁芯和线圈发热"], ["luck", "每次读数都凑巧偏小"]], answer: "leak", hint: "磁场能全部局限在铁芯里吗？铁芯为什么会热？" },
      { key: "direct", label: "变压器不能改变直流的电压，是因为", wrap: true, options: [["steady", "铁芯中的磁场不变，副线圈没有感应电动势"], ["weak", "直流的电压太低"]], answer: "steady", hint: "变压器工作的基础是互感现象。" }
    ],
    stage(c) {
      const { s, p1, setup } = c, [n1, n2of] = turnsOf(p1, s.n), volts = nowVolts(c), over = s.limit && volts > s.limit, seen = s.power && s.limit && (s.tried || s.limit === LIMITS[2]);
      const coil = (x, n) => { const count = Math.round(3 + Math.sqrt(n / 100) * 2.6), step = 132 / count; return range(count).map(index => `<path class="rl-turn" d="M${x - 30} ${n2(132 + index * step)}q30 ${n2(Math.min(12, step * 0.8))} 60 0"/>`).join(""); };
      return `<svg class="rl-meter" viewBox="0 0 560 360" role="img" aria-label="可拆变压器，铁芯${s.core === "closed" ? "闭合" : "没有闭合"}。原线圈 ${n1} 匝，副线圈 ${n2of} 匝，原线圈接 ${setup.volts} 伏${s.source === "dc" ? "直流" : "交流"}电源，${s.power ? "已通电" : "没有通电"}${seen ? `，多用电表示数 ${over ? "超过量程" : `${volts.toFixed(s.limit === LIMITS[2] ? 1 : 2)} 伏`}` : ""}">
        <text class="rl-caption" x="14" y="24">模拟数据</text>
        <path class="rl-iron-core" d="M150 86V306H380V86H336V262H194V86Z"/>${part("yoke", s.core ? `<rect class="rl-iron-core" x="150" y="${s.core === "closed" ? 62 : 34}" width="230" height="38"${s.core === "closed" ? "" : ' transform="rotate(-9 150 60)"'}/>` : "", "g")}
        <text class="rl-caption" x="265" y="330" text-anchor="middle">铁芯</text>
        ${part("flux", s.power && s.source === "ac" && s.core === "closed" ? '<path class="rl-flux" d="M172 82H358V284H172Z"/>' : "", "g")}
        <rect class="rl-bobbin" x="140" y="124" width="64" height="150" rx="4"/><rect class="rl-bobbin" x="326" y="124" width="64" height="150" rx="4"/>
        ${part("coils", coil(172, n1) + coil(358, n2of), "g")}${part("turnsText", `<text class="rl-unit-text" x="172" y="330" text-anchor="middle">n₁ = ${n1}</text><text class="rl-unit-text" x="358" y="330" text-anchor="middle">n₂ = ${n2of}</text>`, "g")}
        <path class="rl-wire" d="M140 146H62V180M140 252H62V220"/><circle class="rl-symbol" cx="62" cy="200" r="21"/>${part("sourceMark", s.source === "dc" || s.direct ? '<path class="rl-symbol-line" d="M50 195H74M50 205h5m4.500 0h5m4.500 0h5"/>' : '<path class="rl-symbol-line" d="M50 200q6 -12 12 0t12 0"/>', "g")}<text class="rl-unit-text" x="62" y="276" text-anchor="middle">U₁ = ${setup.volts} V</text>
        ${part("lamp", `<circle class="${s.power ? "rl-lamp-on" : "rl-lamp-off"}" cx="62" cy="120" r="8"/><text class="rl-caption" x="62" y="104" text-anchor="middle">${s.power ? "已通电" : "电源断开"}</text>`, "g")}
        <path class="rl-wire" d="M390 146H478V160M390 252H478V238"/><rect class="rl-case" x="418" y="160" width="130" height="78" rx="10"/><rect class="rl-face" x="428" y="170" width="110" height="36" rx="4"/>
        ${part("meterText", `<text class="rl-timer-text" x="483" y="196" text-anchor="middle">${!seen ? "— —" : over ? "超量程" : `${volts.toFixed(s.limit === LIMITS[2] ? 1 : 2)} V`}</text><text class="rl-caption" x="483" y="228" text-anchor="middle">${s.limit ? `交流 ${s.limit} V 挡` : "多用电表"}</text>`, "g")}
      </svg>`;
    },
    panel(c) {
      const { s, p1, setup } = c, locked = s.power || s.rows.length > 0, one = s.rows[0], every = s.rows.length === setup.list.length, off = s.direct || s.solved;
      return `${part("build", `<h4>1. 装变压器，接电源</h4>${s.rows.length ? "" : `${row("core", "铁芯", [["open", "不盖横铁"], ["closed", "装成闭合"]], s.core, locked)}${row("source", "电源", [["ac", `交流 ${setup.volts} V`], ["dc", `直流 ${setup.volts} V`]], s.source, locked)}`}<p class="rl-help rl-tip">为了安全，只用不超过 12 V 的低压电源。</p>`)}
        ${Explore.noteBox(s)}
        ${part("run", `<h4>2. 改变${FOCUS[p1 - 1]}，测副线圈的电压</h4><p class="rl-help">${p1 === 1 ? "原" : "副"}线圈一直是 ${KEEP} 匝。</p>${wide(row("turns", p1 === 1 ? "副线圈匝数" : "原线圈匝数", setup.list.map(n => [String(n), `${n} 匝`]), String(s.n), off))}<div class="rl-actions rl-submit">${button("power", s.power ? "断开电源" : "检查后通电", { primary: !s.power && !every, disabled: off })}</div>${s.rows.length ? "" : wide(row("limit", "交流电压挡", LIMITS.map(limit => [String(limit), `${limit} V`]), String(s.limit || "")))}<div class="rl-actions rl-submit">${button("read", "测副线圈的电压", { primary: s.power && !every, disabled: !s.power || off })}</div>`)}
        ${Explore.noteBox(s, "note-run")}
        ${part("calc", Explore.step("3. 比较电压之比和匝数之比", one, s.ratio ? `${Explore.table(["n₁", "n₂", "U₂/V", "n₁/n₂", "U₁/U₂"], s.rows.map(item => [item.n1, item.n2, item.u2.toFixed(2), round(item.n1 / item.n2, 2), (setup.volts / item.u2).toFixed(2)]))}` : one ? `<p class="rl-help">第一次：U₁ = ${setup.volts} V，U₂ = ${one.u2.toFixed(2)} V，n₁ = ${one.n1}，n₂ = ${one.n2}。算出电压之比，保留两位小数。</p>${Explore.calcForm("ratio", { label: "U₁ ∶ U₂", unit: "" })}` : "", "测出第一次以后再算。"))}
        ${Explore.noteBox(s, "note-calc")}
        ${part("directBox", Explore.step("4. 换成直流再看", every && s.ratio, s.direct ? "" : `<div class="rl-actions">${button("direct", "原线圈改接直流电源", { primary: true })}</div>`, "四种匝数都测完以后再做。"))}
        ${Explore.noteBox(s, "note-more")}`;
    },
    solution: ({ p1 }) => `${p1 === 1 ? "原线圈的匝数和电压不变时，副线圈的电压跟副线圈的匝数成正比。" : "原线圈的电压和副线圈的匝数不变时，副线圈的电压跟原线圈的匝数成反比。"}在误差范围内，原、副线圈的电压之比等于匝数之比。有漏磁，铁芯和线圈也发热，所以副线圈的电压总比按匝数算的略低；没有能量损耗的叫理想变压器。原线圈接稳定的直流时，铁芯中的磁场不变，副线圈没有电压。`,
    law: "U₁/U₂ = n₁/n₂",
    facts: ({ s, p1 }) => [["改变的量", FOCUS[p1 - 1]], ["测了", `${s.rows.length} 组`]],
    intro: "先装好可拆变压器，再改变一个线圈的匝数，测副线圈的电压。",
    how: "控制变量：一次只改变一个线圈的匝数", howDetail: "先用最大量程试测，再换合适的量程",
    readout: "比较电压之比和匝数之比",
    context: ({ s, p1, setup }) => `学生在做“探究变压器原、副线圈电压与匝数的关系”，数据是模拟的，原线圈电压 ${setup.volts}V，这次改变${FOCUS[p1 - 1]}，已测 ${s.rows.length} 组：${s.rows.map(item => `n1=${item.n1}、n2=${item.n2}、U2=${item.u2}V`).join("；") || "还没有"}。`,
    copy: model => ({
      steps: [
        ["装变压器", "铁芯装成闭合的，原线圈接低压交流电源", "电压不要超过 12 V，通电时不用手接触裸露的导线和接线柱。"],
        ["测电压", "先用交流电压挡的最大量程试测，再换合适的量程，读出副线圈的电压", "换匝数以前先断开电源。"],
        ["列表比较", "算出匝数之比和电压之比", "一次只改变一个线圈的匝数。"],
        ["得出结论", model.s.solved ? model.conclusion : "看电压随匝数怎样变化，两个比值有什么关系", "没有严格相等，想一想为什么。"]
      ],
      mentor: "铁芯为什么要用<strong>闭合</strong>的？",
      hint: "小提示：试一试<strong>不盖横铁</strong>，副线圈的电压会小很多。",
      challenge: model.p1 === 1 ? "试试看：换成<strong>改变原线圈</strong>的匝数，匝数越多，副线圈的电压越高还是越低？" : "试试看：换成<strong>改变副线圈</strong>的匝数，再比较一次。"
    })
  };

  kit.register({ [lenzLab.id]: Explore.define(lenzLab), [transformerLab.id]: Explore.define(transformerLab) });
  window.MasterLabInduction = Object.freeze({ lenz: lenzLab, transformer: transformerLab, induced, poleField, turnOf, swingOf, outputOf, fitLimit, turnsOf, TURNS, INPUT, PACES });
})();
