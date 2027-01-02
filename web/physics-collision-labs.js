/* 高中选择性必修第一册：验证动量守恒定律（2027-01-02）。
   教材依据：第一章第4节 17～19 页参考案例 1（气垫导轨调成水平；数字计时器测滑块通过光电门的时间；
   三种情况：装弹性碰撞架碰后分开、装撞针和橡皮泥碰后粘连、压缩的弹簧使静止的滑块分开；速度方向相反时怎样记录）；
   第5节 21 页“研究小车碰撞前后动能的变化”（装弹性碰撞架减少动能的损失，和粘在一起的情况比较）。
   数据是模拟的，画面里写明；滑块的运动按这次的速度算出。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  if (!kit || !Explore) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const round = (value, places) => Number(value.toFixed(places));
  const range = count => Array.from({ length: count }, (_, index) => index);
  const signed = (value, places) => `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(places)}`;
  const SOURCE = "人教版 物理 选择性必修第一册";
  const KINDS = [
    { name: "碰撞后分开", tool: "弹性碰撞架", ask: "两滑块碰撞端装弹性碰撞架，碰撞后随即分开" },
    { name: "碰撞后粘在一起", tool: "撞针和橡皮泥", ask: "两滑块碰撞端装撞针和橡皮泥，碰撞后粘在一起" },
    { name: "由静止弹开", tool: "轻质弹簧和细线", ask: "两滑块间压缩一根轻质弹簧，烧断细线后由静止弹开" }
  ];
  const MASSES = [[0.4, 0.2], [0.2, 0.4]]; // kg
  const PUSH = { soft: { name: "轻", v: 0.4, p: 0.06 }, mid: { name: "中", v: 0.55, p: 0.09 }, hard: { name: "重", v: 0.7, p: 0.12 } };
  const FLAG = 1; // 遮光片宽度，cm
  const BOUNCE = 0.97; // 弹性碰撞架：分开的速度与靠近的速度之比
  const NEED = 3;
  // 导轨上的位置（m）：碰撞时两滑块中心相距 TOUCH
  const START = 0.13, GATES = [0.32, 0.8], REST = 0.62, TOUCH = 0.13, ENDS = [0.08, 1.12];

  // 一次实验：真实速度（u，用来画运动）和由遮光时间算出的速度（v）。速度以向右为正，单位 m/s
  function collide(p1, p2, push) {
    const [m1, m2] = MASSES[p2 - 1], { v, p } = PUSH[push], shake = Reading.series(`momentumLab-${p1}-${p2}`, Object.keys(PUSH).indexOf(push));
    const u = p1 === 1 ? [v, (m1 - BOUNCE * m2) / (m1 + m2) * v, (1 + BOUNCE) * m1 / (m1 + m2) * v]
      : p1 === 2 ? [v, m1 / (m1 + m2) * v, m1 / (m1 + m2) * v] : [0, -p / m1, p / m2];
    // 计时器读数（ms）：误差不超过 0.5%；粘在一起的两个滑块各自的遮光片都计时，结果几乎相同
    const ms = u.map(value => value ? round(FLAG / 100 / Math.abs(value) * 1000 * (1 + (shake() - 0.5) * 0.01), 2) : 0);
    if (p1 === 2) ms[2] = ms[1];
    const speeds = u.map((value, index) => value ? round(Math.sign(value) * FLAG * 10 / ms[index], 3) : 0);
    const before = round(m1 * speeds[0], 3), after = round(m1 * speeds[1] + m2 * speeds[2], 3);
    return { push, u, ms, v: speeds, before, after, energy: [round(m1 * speeds[0] ** 2 / 2 * 1000, 1), round((m1 * speeds[1] ** 2 + m2 * speeds[2] ** 2) / 2 * 1000, 1)] };
  }
  // 两滑块在 t 秒时的位置（m）；碰到导轨两端的挡板就停下
  const inside = x => Math.min(ENDS[1], Math.max(ENDS[0], x));
  const hitAt = (p1, run) => p1 === 3 ? 0 : (REST - TOUCH - START) / run.u[0];
  function placeAt(p1, run, time) {
    const hit = hitAt(p1, run), rest = p1 === 3 ? [0.495, 0.625] : [START, REST];
    if (time < hit) return [START + run.u[0] * time, REST];
    const from = p1 === 3 ? rest : [REST - TOUCH, REST], gone = time - hit, b = inside(from[1] + run.u[2] * gone);
    return [p1 === 2 ? b - TOUCH : inside(from[0] + run.u[1] * gone), b];
  }
  // 放到两个滑块都通过光电门为止
  function lengthOf(p1, run) {
    const hit = hitAt(p1, run), a = p1 === 3 ? 0.495 : REST - TOUCH, b = p1 === 3 ? 0.625 : REST;
    const goal = run.u[1] < 0 ? GATES[0] : GATES[1];
    return hit + Math.max((goal - a) / run.u[1], (GATES[1] - b) / run.u[2]) + 0.25;
  }
  const levelOf = (p1, p2) => [3, -2, 2, -3, 3, -3][(p1 - 1) * 2 + p2 - 1]; // 一开始导轨没有调平；正数表示右端高
  const TRACK = { x: 48, scale: 388, y: 226 };
  const px = value => n2(TRACK.x + value * TRACK.scale);

  const lab = {
    id: "momentumLab", level: "senior", stageName: "选择性必修1", menuTitle: "验证动量守恒定律", menuMeta: "气垫导轨 · 光电门测速度 · 比较总动量", block: "力学", badge: "验证实验",
    textbook: [
      { book: SOURCE, chapter: "第一章 动量守恒定律", section: "4 实验：验证动量守恒定律", pages: [17, 18, 19] },
      { book: SOURCE, chapter: "第一章 动量守恒定律", section: "5 弹性碰撞和非弹性碰撞", pages: [21] }
    ],
    keywords: /动量守恒|碰撞.{0,6}动能|动能.{0,8}碰撞/,
    require: [/动量守恒|碰撞.{0,6}动能|动能.{0,8}碰撞/, /验证|实验|探究|研究/],
    forbid: /如图|某|下列|说法|分析|说明|回答|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|正确|误差|原因|判断|求|计算|已知|斜槽|小球|平抛|落点|纸带|打点|木板|子弹|爆炸|人船|火箭|反冲|冲量|\d+(?:\.\d+)?\s*(?:m\/s|cm|m\b|N|牛|J|焦)/,
    supported: /动量|动能|碰撞|弹开|守恒/,
    params: [
      { label: "哪种情况", desc: "课本参考案例 1 的三种情况", options: KINDS.map(item => item.name) },
      { label: "两个滑块", desc: "用天平测出的质量，可以添加物块改变", options: MASSES.map(([a, b]) => `A ${a} kg，B ${b} kg`) }
    ],
    example: "哪种情况和两个滑块的质量，例如“验证动量守恒定律，滑块 A 质量 0.4kg，滑块 B 质量 0.2kg，碰撞后粘在一起”",
    tokens: ["mass"], used: (p1, p2) => MASSES[p2 - 1].map(value => ({ cls: "mass", value })),
    of(source) {
      const mass = source.match(/A\s*(?:的)?\s*(?:质量)?\s*(?:为|是)?\s*(\d+(?:\.\d+)?)\s*(kg|g|千克|克)/);
      const kilo = mass ? Number(mass[1]) * (/^(?:g|克)$/.test(mass[2]) ? 0.001 : 1) : null;
      return [/粘|连成一体|橡皮泥|撞针/.test(source) ? 2 : /弹开|弹簧|由静止/.test(source) ? 3 : 1, mass ? MASSES.findIndex(([a]) => Math.abs(a - kilo) < 1e-9) + 1 : /\d\s*(?:kg|g|千克|克)/.test(source) ? 0 : 1];
    },
    ask: (p1, p2) => `用气垫导轨验证动量守恒定律：滑块 A 质量 ${MASSES[p2 - 1][0]}kg，滑块 B 质量 ${MASSES[p2 - 1][1]}kg，${KINDS[p1 - 1].ask}，比较前后的总动量和总动能`,
    setup: (p1, p2) => ({ kind: KINDS[p1 - 1], m: MASSES[p2 - 1] }),
    noteAt: { push: "note-run", go: "note-run", done: "note-run", speed: "note-calc", total: "note-calc" },
    initial: ({ p1, p2 }) => ({ air: false, level: levelOf(p1, p2), flat: "", push: "mid", run: null, last: null, runs: [], speed: false, total: false }),
    act(c, action, value) {
      const { s, p1, p2, setup: { m } } = c;
      if (s.run && action !== "done") return { keep: true };
      if (action === "air" && !s.air) { s.air = true; s.note = { tone: "good", text: "压缩空气从导轨的小孔喷出，滑块浮起来了，和导轨不接触。" }; return; }
      if (action === "level" && s.flat !== "flat") { s.level = value; s.flat = ""; s.note = null; return; }
      if (action === "test" && s.flat !== "flat") {
        if (!s.air) { s.note = { tone: "bad", text: "还没有打开气源。滑块压在导轨上，有摩擦，静止也不能说明导轨水平。" }; return; }
        s.flat = s.level === 0 ? "flat" : s.level > 0 ? "left" : "right";
        s.note = { flat: { tone: "good", text: "滑块放在哪里都能静止，导轨已经水平。" }, left: { tone: "bad", text: "滑块自己向左滑，说明右端高了。" }, right: { tone: "bad", text: "滑块自己向右滑，说明左端高了。" } }[s.flat];
        return;
      }
      if (action === "push") { s.push = value; s.last = null; s.note = null; return; }
      if (action === "go" && s.flat === "flat") {
        if (s.runs.length && !s.total) { s.note = { text: "先把这一次的速度和总动量算出来，再做下一次。" }; return; }
        if (s.runs.some(item => item.push === s.push)) { s.note = { text: `“${PUSH[s.push].name}”的一次已经做过了，换一种再做。` }; return; }
        s.run = collide(p1, p2, s.push); s.last = null; s.note = null;
        return { later: "done", delay: lengthOf(p1, s.run) * 1000, motion: true };
      }
      if (action === "done" && s.run) {
        s.last = s.run; s.run = null; s.runs = [...s.runs, s.last];
        s.note = { tone: "good", text: `${[["碰撞后两滑块分开。", "碰撞后两滑块粘在一起运动。", "细线烧断，弹簧把两滑块向相反方向弹开。"][p1 - 1], s.last.u[1] < 0 && p1 === 1 ? "A 被弹回，向左运动。" : ""].join("")}计时器记下了遮光片通过光电门的时间。` };
        return;
      }
      const run = s.runs[0];
      if (action === "speed" && run && !s.speed) {
        const at = p1 === 3 ? 2 : 0, truth = Math.abs(run.v[at]), result = Explore.checkCalc(value, { truth, gap: 0.006, mistakes(read, near) {
          if (near(truth * 100)) return "遮光片的宽度要从厘米换成米。";
          if (near(truth / 1000) || near(truth / 10) || near(truth * 10) || near(truth * 1000)) return "数字对，单位没有换算好：1 cm = 0.01 m，1 ms = 0.001 s。";
          if (near(1 / truth)) return "除反了：v = 遮光片的宽度 ÷ 遮光时间。";
          return `v = d/Δt，d = ${FLAG.toFixed(1)} cm，Δt = ${run.ms[at].toFixed(2)} ms。`;
        } });
        s.speed = result.ok;
        s.note = result.ok ? { tone: "good", text: `v = 0.010 m ÷ ${round(run.ms[at] / 1000, 5)} s ≈ ${truth.toFixed(3)} m/s。遮光片很窄，平均速度可以当作这一时刻的速度。其余的速度由程序照同样的方法算出。` } : { tone: "bad", text: result.message };
        return;
      }
      if (action === "total" && s.speed && !s.total) {
        const parts = p1 === 3 ? [0, m[1] * run.v[2]] : [m[0] * run.v[1], m[1] * run.v[2]], truth = parts[0] + parts[1];
        const result = Explore.checkCalc(value, { truth, gap: 0.0025, mistakes(read, near) {
          if (parts[0] < 0 && near(parts[1] - parts[0])) return "A 碰撞后向左运动，它的动量要取负值，不能把两个大小直接相加。";
          if (p1 !== 3 && (near(parts[0]) || near(parts[1]))) return "这只是一个滑块的动量，要把两个滑块的加起来。";
          if (near(p1 === 3 ? run.v[2] : run.v[1] + run.v[2])) return "动量是质量乘速度，不要漏乘质量。";
          if (near(truth * 1000)) return "质量用 kg，速度用 m/s。";
          return p1 === 3 ? `滑块 B 的动量 p = m₂v₂′ = ${m[1]} kg × ${run.v[2].toFixed(3)} m/s。` : `总动量 = m₁v₁′ + m₂v₂′，m₁ = ${m[0]} kg，m₂ = ${m[1]} kg，速度带上正负号。`;
        } });
        s.total = result.ok;
        s.note = result.ok ? { tone: "good", text: p1 === 3 ? `B 的动量约为 ${truth.toFixed(3)} kg·m/s。A 向左运动，动量取负值，已填入表中。换一种压缩程度再做。` : `碰撞后的总动量约为 ${truth.toFixed(3)} kg·m/s，已填入表中。和碰撞前的比一比，再换一种推法做。` } : { tone: "bad", text: result.message };
      }
    },
    leave(s) { s.run = null; },
    frame({ s, p1 }, elapsed) {
      if (!s.run) return null;
      const [a, b] = placeAt(p1, s.run, Math.min(elapsed / 1000, lengthOf(p1, s.run)));
      return { gliderA: `transform: translate(${px(a)}px, ${TRACK.y}px)`, gliderB: `transform: translate(${px(b)}px, ${TRACK.y}px)` };
    },
    waiting({ s }) {
      if (s.flat !== "flat") return "先打开气源，把导轨调成水平。";
      if (!s.runs.length) return "还没有做实验。";
      if (!s.total) return "先算出第一次的速度和动量。";
      return s.runs.length < NEED ? `换几种力度，至少做 ${NEED} 次（已有 ${s.runs.length} 次）。` : "";
    },
    questionTitle: "5. 得出结论",
    questions: ({ p1, p2 }) => [
      { key: "law", label: p1 === 3 ? "弹开前后，两滑块的总动量" : "碰撞前后，两滑块的总动量", wrap: true, options: [["same", "在误差范围内相等"], ["less", "明显减少"], ["more", "明显增加"]], answer: "same", hint: "看表中“总动量”的两列，每一次都比一比。" },
      { key: "energy", label: p1 === 3 ? "弹开前后，两滑块的总动能" : "碰撞前后，两滑块的总动能", wrap: true, options: [["same", "几乎不变"], ["less", "明显减少"], ["more", "增加"]], answer: ["same", "less", "more"][p1 - 1], hint: "看表中“总动能”的两列。" },
      p1 === 1 && p2 === 2 || p1 === 3
        ? { key: "sign", label: "滑块 A 后来向左运动，它的速度应记为", wrap: true, options: [["minus", "负值"], ["plus", "正值"]], answer: "minus", hint: "动量是矢量。规定向右为正方向，向左呢？" }
        : { key: "sign", label: "计算总动量时，速度的方向", wrap: true, options: [["need", "要考虑，用正负号表示"], ["skip", "不用考虑，只看大小"]], answer: "need", hint: "动量是矢量。" },
      { key: "track", label: "用气垫导轨并调成水平，是为了", wrap: true, options: [["force", "使滑块受到的合外力近似为 0"], ["fast", "使滑块运动得更快"]], answer: "force", hint: "动量守恒定律的适用条件是什么？" }
    ],
    stage(c) {
      const { s, p1, setup: { kind, m } } = c, run = s.run || s.last, [a, b] = s.last ? placeAt(p1, s.last, lengthOf(p1, s.last)) : placeAt(p1, collide(p1, c.p2, s.push), 0);
      const tilt = -s.level * 0.9, y = TRACK.y;
      const glider = (name, tone, mass, side) => `<path class="${tone}" d="M-22 -4L-14 -30H14L22 -4Z"/><rect class="rl-flag" x="-3" y="-48" width="6" height="18"/><text class="rl-cart-text" x="0" y="-12" text-anchor="middle">${name}</text>${p1 === 1 ? `<path class="rl-hook" d="${side > 0 ? "M18 -18h7M25 -25v14" : "M-18 -18h-7M-25 -25v14"}"/>` : p1 === 2 ? (side > 0 ? '<path class="rl-hook" d="M18 -18h10"/>' : '<rect class="rl-clay" x="-27" y="-24" width="9" height="12" rx="2"/>') : ""}`;
      const gate = (at, name) => `<path class="rl-gate" d="M${px(at) - 17} ${y - 36}V${y - 74}H${px(at) + 17}V${y - 36}"/><text class="rl-caption" x="${px(at)}" y="${y - 82}" text-anchor="middle">${name}</text>`;
      const read = s.last ? [p1 !== 3 && `A ${p1 === 3 ? "" : "碰前"} ${s.last.ms[0].toFixed(2)}`, p1 === 2 ? `A、B 碰后 ${s.last.ms[1].toFixed(2)}` : `A ${p1 === 3 ? "弹开后" : "碰后"} ${s.last.ms[1].toFixed(2)}`, p1 !== 2 && `B ${p1 === 3 ? "弹开后" : "碰后"} ${s.last.ms[2].toFixed(2)}`].filter(Boolean) : [];
      return `<svg class="rl-meter" viewBox="0 0 560 312" role="img" aria-label="气垫导轨${s.flat === "flat" ? "已调平" : "还没有调平"}，上面有滑块 A 和滑块 B，${kind.tool}。两个光电门接数字计时器${s.last ? `，${read.map(text => `${text} 毫秒`).join("，")}` : ""}">
        <rect class="rl-case" x="14" y="12" width="532" height="76" rx="12"/><text class="rl-caption" x="28" y="36" data-no-formula>数字计时器 Δt/ms</text><text class="rl-caption" x="532" y="36" text-anchor="end">${part("tag", s.run ? "正在计时…" : "模拟数据", "tspan")}</text>
        ${part("timer", read.length ? read.map((text, index) => `<text class="rl-timer-text" x="${n2(28 + index * (read.length > 2 ? 174 : 250))}" y="70">${text}</text>`).join("") : '<text class="rl-timer-text" x="28" y="70">— —</text>', "g")}
        ${part("track", `<rect class="rl-body" x="${px(0)}" y="${y}" width="${n2(1.2 * TRACK.scale)}" height="16" rx="3"/>${s.air ? range(23).map(index => `<path class="rl-air" d="M${px(0.05 + index * 0.05)} ${y - 1}v-5"/>`).join("") : ""}<path class="rl-stand-rod" d="M${px(0.02)} ${y - 22}V${y}M${px(1.18)} ${y - 22}V${y}"/>`, "g", `data-live-style style="transform: rotate(${n2(tilt)}deg); transform-box: view-box; transform-origin: 280px ${y + 8}px"`)}
        <path class="rl-stand-rod" d="M110 ${y + 24}V${y + 48}M450 ${y + 24}V${y + 48}"/><path class="rl-table" d="M30 ${y + 52}H530"/>
        ${gate(GATES[0], "光电门 1")}${gate(GATES[1], "光电门 2")}
        ${part("spring", p1 === 3 && !run ? `<path class="rl-coil-line" d="M${px(a) + 20} ${y - 18}l4 -6 5 12 5 -12 4 6"/>` : "", "g")}
        ${part("gliderA", glider("A", "rl-cart", m[0], 1), "g", `data-live-style style="transform: translate(${px(a)}px, ${y}px)"`)}
        ${part("gliderB", glider("B", "rl-glider-b", m[1], -1), "g", `data-live-style style="transform: translate(${px(b)}px, ${y}px)"`)}
        <text class="rl-unit-text" x="110" y="${y + 74}" text-anchor="middle">A：${m[0]} kg</text><text class="rl-unit-text" x="450" y="${y + 74}" text-anchor="middle">B：${m[1]} kg</text><text class="rl-caption" x="274" y="${y + 74}" text-anchor="end">正方向</text><path class="rl-arrow" d="M282 ${y + 69}h40m-10 -6l10 6l-10 6"/>
      </svg>`;
    },
    panel(c) {
      const { s, p1, setup: { kind } } = c, flat = s.flat === "flat", busy = Boolean(s.run), first = s.runs[0], done = s.runs.length >= NEED && s.total;
      return `${part("air", `<h4>1. 调平气垫导轨</h4><p class="rl-help">滑块浮在空气层上，摩擦力很小。${kind.tool}已装好。</p>${s.air ? "" : `<div class="rl-actions">${button("air", "打开气源", { primary: true })}</div>`}`)}
        ${part("level", flat ? "" : `${slider("level", "右端高低", { min: -4, max: 4, value: s.level })}<div class="rl-actions">${button("test", "放上滑块试一试", { primary: s.air })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("runs", Explore.step(p1 === 3 ? "2. 烧断细线" : "2. 推动滑块 A", flat, `<p class="rl-help">${p1 === 3 ? "两滑块原来静止，中间压着弹簧，用细线连着。" : "滑块 B 原来静止。A 通过光电门 1 后与 B 碰撞。"}</p>${row("push", p1 === 3 ? "弹簧压缩" : "推的力度", Object.entries(PUSH).map(([key, item]) => [key, p1 === 3 ? { soft: "少", mid: "中", hard: "多" }[key] : item.name]), s.push, busy || done)}<div class="rl-actions rl-submit">${button("go", busy ? "正在运动…" : p1 === 3 ? "烧断细线" : "推动 A", { primary: !done && (!s.runs.length || s.total), disabled: busy || done })}</div>`, "调平以后再做。"))}
        ${Explore.noteBox(s, "note-run")}
        ${part("calc", Explore.step("3. 算速度和动量", first, s.total ? '<p class="rl-help">第一次已经算好，后面几次由程序照同样的方法算。</p>' : !s.speed ? `<p class="rl-help">遮光片宽 d = ${FLAG.toFixed(1)} cm。第一次，${p1 === 3 ? "B 弹开后" : "A 碰撞前"}的遮光时间是 ${first?.ms[p1 === 3 ? 2 : 0].toFixed(2)} ms。算出这时的速度，保留三位小数。</p>${Explore.calcForm("speed", { label: "v", unit: "m/s", disabled: busy })}` : `<p class="rl-help">${p1 === 3 ? `v₂′ = ${first.v[2].toFixed(3)} m/s。算出 B 的动量` : `以向右为正方向，v₁′ = ${signed(first.v[1], 3)} m/s，v₂′ = ${signed(first.v[2], 3)} m/s。算出碰撞后的总动量`}，保留三位小数。</p>${Explore.calcForm("total", { label: p1 === 3 ? "p₂′" : "p′", unit: "kg·m/s", disabled: busy })}`, "做完第一次再算。"))}
        ${Explore.noteBox(s, "note-calc")}
        ${part("record", Explore.step("4. 比较前后的总动量和总动能", s.total, `${Explore.table(["v₁", "v₁′", "v₂′", "p 前", "p 后"], s.runs.map(item => [signed(item.v[0], 3), signed(item.v[1], 3), signed(item.v[2], 3), signed(item.before, 3), signed(item.after, 3)]))}${Explore.table(["总动能 前", "总动能 后"], s.runs.map(item => item.energy.map(value => value.toFixed(1))))}<p class="rl-help rl-tip">速度单位 m/s，动量单位 kg·m/s，动能单位 10⁻³ J。</p>`, "算出第一次以后，这里列出每一次的结果。"))}`;
    },
    solution({ p1, p2 }) {
      const law = p1 === 3 ? "两滑块原来静止，总动量为 0；弹开后两个动量大小相等、方向相反，总动量仍然是 0。" : "碰撞前后，两滑块的总动量在误差范围内相等：m₁v₁ = m₁v₁′ + m₂v₂′。";
      const energy = ["装弹性碰撞架时，总动能几乎不变，接近弹性碰撞。", "粘在一起时，总动能明显减少，是非弹性碰撞，但总动量仍然守恒。", "增加的动能来自弹簧的弹性势能。"][p1 - 1];
      return `${law}${p1 === 1 && p2 === 2 ? "A 的质量小，碰撞后被弹回，它的速度和动量要取负值。" : ""}${energy}气垫导轨调成水平，摩擦力很小，滑块受到的合外力近似为 0，满足动量守恒的条件。`;
    },
    law: "m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′",
    facts: ({ s, p1 }) => [["做了", `${s.runs.length} 次`], ["情况", KINDS[p1 - 1].name]],
    intro: "先调平气垫导轨，再让两个滑块相互作用，由遮光时间算出速度，比较前后的总动量。",
    how: "v = d / Δt，p = mv", howDetail: "规定正方向，速度和动量都带正负号",
    readout: "动量是矢量，要带正负号",
    context: ({ s, p1, p2, setup: { m } }) => `学生在用气垫导轨做“验证动量守恒定律”，数据是模拟的。情况：${KINDS[p1 - 1].name}，A ${m[0]}kg、B ${m[1]}kg${p1 === 1 && p2 === 2 ? "（A 会被弹回）" : ""}。已做 ${s.runs.length} 次${s.total ? `：${s.runs.map(item => `v1=${item.v[0]}、v1′=${item.v[1]}、v2′=${item.v[2]} m/s`).join("；")}` : ""}。`,
    copy: model => ({
      steps: [
        ["调平导轨", "打开气源，把滑块放在导轨上，调节支脚，使滑块能在任何位置静止", "导轨倾斜时，重力沿导轨方向的分力会改变系统的动量。"],
        [["碰撞", "碰撞", "弹开"][model.p1 - 1], `${KINDS[model.p1 - 1].ask}，用光电门和数字计时器记下遮光时间`, "换几种力度，多做几次。"],
        ["算速度和动量", "v = d/Δt，先规定正方向，方向相反的速度取负值，再算总动量", "遮光片越窄，算出的速度越接近瞬时速度。"],
        ["得出结论", model.s.solved ? model.conclusion : "比较前后的总动量，再比较总动能", "误差来自没有完全消除的摩擦和空气阻力，以及时间的测量。"]
      ],
      mentor: "总动量不变，总动能也一定<strong>不变</strong>吗？",
      hint: "小提示：换成<strong>粘在一起</strong>的情况，再比较一次动能。",
      challenge: ["试试看：换成<strong>碰撞后粘在一起</strong>，总动能还一样吗？", "试试看：换成<strong>弹性碰撞架</strong>，总动能损失多少？", "试试看：交换两个滑块的<strong>质量</strong>，弹开后谁更快？"][model.p1 - 1]
    })
  };
  kit.register({ [lab.id]: Explore.define(lab) });
  window.MasterLabCollision = Object.freeze({ lab, collide, placeAt, lengthOf, GATES, MASSES, PUSH });
})();
