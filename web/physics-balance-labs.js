/* 探究二力平衡的条件、探究杠杆的平衡条件（2026-12-22）。
   教材依据：人教版八年级下册第八章第2节 24、25 页（小车两端托盘加钩码；不相等、相等、扭转一个角度后释放）；
   第十二章第1节 105、106 页（调螺母到水平平衡；先保持左侧不变改右侧，再保持右侧不变改左侧；F1l1 = F2l2）。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  if (!kit || !Explore) return;
  const { n2 } = kit.helpers;
  const { part, button, row, slider } = Reading.ui;
  const range = count => Array.from({ length: count }, (_, index) => index);

  /* ================= 二力平衡 ================= */
  const RIGHT = [1, 2, 3, 4, 5];
  const KINDS = [
    { key: "unequal", text: "两个力不相等", hit: (left, right, twist) => left !== right && !twist },
    { key: "equal", text: "两个力相等、小车摆正", hit: (left, right, twist) => left === right && !twist },
    { key: "twist", text: "两个力相等、小车扭转一个角度", hit: (left, right, twist) => left === right && twist }
  ];
  const force = {
    id: "twoForceBalance", menuTitle: "探究二力平衡的条件", menuMeta: "加钩码 · 扭转小车 · 放手看", block: "力学",
    textbook: [{ book: "人教版 物理 八年级下册", chapter: "第八章 运动和力", section: "第2节 二力平衡", pages: [24, 25] }],
    keywords: /二力平衡/,
    require: [/二力平衡/, /探究|实验|条件|研究|观察/],
    forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|原因|判断|相互作用|作用力|反作用|测力计|重力|支持力|摩擦|浮力|阻力|牵引|卡片|木块|跳伞|吊灯|\d+\s*(?:N|牛|g|kg)/,
    supported: /二力平衡|条件/,
    params: [
      { label: "左盘的钩码", desc: "换一个数再做一次", options: ["2 个", "3 个", "4 个"] },
      { label: "扭转的方向", desc: "小车转哪边，放手后怎样", options: ["顺时针转", "逆时针转"] }
    ],
    example: "左盘的钩码数，例如“探究二力平衡的条件，左盘放 3 个钩码”",
    tokens: ["hooks"], used: p1 => [{ cls: "hooks", value: p1 + 1 }],
    of(source) {
      const count = source.match(/左盘(?:里)?(?:放|有)?\s*(\d+)\s*个/);
      return [count ? Number(count[1]) - 1 : 1, /逆时针/.test(source) ? 2 : 1];
    },
    ask: (p1, p2) => `探究二力平衡的条件：小车放在光滑的水平桌面上，左盘放 ${p1 + 1} 个相同的钩码，改变右盘的钩码数，再把小车${p2 === 1 ? "顺时针" : "逆时针"}扭转一个角度后释放，观察小车的运动状态`,
    setup: (p1, p2) => ({ left: p1 + 1, turn: p2 === 1 ? 1 : -1 }),
    initial: () => ({ right: 1, twist: false, result: "", rows: [] }),
    act({ s, setup: { left } }, action, value) {
      const change = () => { s.result = ""; s.note = null; };
      if (action === "right") { s.right = Number(value); change(); }
      else if (action === "twist") { s.twist = value === "yes"; change(); }
      else if (action === "hold") change();
      else if (action === "release") {
        const diff = s.right - left;
        s.result = diff ? (diff > 0 ? "right" : "left") : s.twist ? "turn" : "still";
        const text = { right: "小车向右运动，运动状态改变。", left: "小车向左运动，运动状态改变。", turn: "小车转动起来，直到两个力在同一直线上，运动状态改变。", still: "小车保持静止，运动状态不变。" }[s.result];
        s.note = { tone: s.result === "still" ? "good" : "info", text };
        const cells = [diff ? "不相等" : "相等", "相反", s.twist ? "不在" : "在", s.result === "still" ? "不变" : "改变"];
        const key = `${left}-${s.right}-${s.twist}`;
        if (!s.rows.some(item => item.key === key)) s.rows = [...s.rows, { key, right: s.right, twist: s.twist, cells }];
      }
    },
    waiting({ s, setup: { left } }) {
      const rest = KINDS.filter(kind => !s.rows.some(item => kind.hit(left, item.right, item.twist)));
      return rest.length ? `还要试：${rest.map(kind => kind.text).join("；")}。` : "";
    },
    questionTitle: "3. 二力平衡的条件",
    questions: () => [
      { key: "size", label: "大小", options: [["same", "相等"], ["diff", "不相等"]], answer: "same", hint: "看两盘钩码数不同时，放手后小车还静止吗？" },
      { key: "way", label: "方向", options: [["same", "相同"], ["back", "相反"]], answer: "back", hint: "看小车两端的绳子，一个向左拉，一个向右拉。" },
      { key: "line", label: "作用线", wrap: true, options: [["on", "在同一直线上"], ["off", "不在同一直线上也行"]], answer: "on", hint: "钩码数相等，但把小车扭转以后放手，小车保持静止了吗？" }
    ],
    stage({ s, setup: { left, turn } }) {
      const shift = s.result === "right" ? 66 : s.result === "left" ? -66 : 0;
      const angle = s.twist && !s.result ? turn * 32 : s.twist && s.result !== "turn" ? turn * 8 : 0;
      const pile = count => range(count).map(index => `<rect class="rl-weight" x="-13" y="${-15 - index * 14}" width="26" height="12" rx="3"/>`).join("");
      const pan = '<path class="rl-string" d="M0 -190V-74M0 -74L-28 0M0 -74L28 0"/><path class="rl-pan" d="M-34 0H34L26 9H-26Z"/>';
      const wheel = x => `<circle class="rl-pulley" cx="${x}" cy="232" r="16"/><circle class="rl-hub" cx="${x}" cy="232" r="3"/>`;
      const arrow = (x1, y1, size, name, side) => `<path class="rl-force" d="M${x1} ${y1}h${side * size}m${-side * 9} -7l${side * 9} 7l${-side * 9} 7"/><text class="rl-force-text" x="${x1 + side * (size + 4)}" y="${y1 - 11}" text-anchor="middle">${name}</text>`;
      // 从上面看：绳子拴在小车两端，扭转后两个力平行但不在一条直线上
      const turnPart = angle * Math.PI / 180, ax = 34 * Math.cos(turnPart), ay = 34 * Math.sin(turnPart);
      return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="光滑桌面上的小车，左盘 ${left} 个钩码，右盘 ${s.right} 个钩码，${s.twist ? "小车被扭转一个角度" : "小车摆正"}，${s.result ? "已放手" : "用手按住"}">
          <defs><clipPath id="rl-pull-clip"><rect x="64" y="180" width="432" height="60"/></clipPath><clipPath id="rl-pan-clip"><rect x="0" y="232" width="560" height="168"/></clipPath></defs>
          <text class="rl-caption" x="14" y="26">从上面看</text><rect class="rl-table-top" x="96" y="12" width="368" height="120" rx="8"/>
          ${part("top", `<path class="rl-string" d="M96 ${n2(72 - ay)}H${n2(280 + shift - ax)}M${n2(280 + shift + ax)} ${n2(72 + ay)}H464"/>${arrow(n2(280 + shift - ax), n2(72 - ay), 18 + left * 13, "F₁", -1)}${arrow(n2(280 + shift + ax), n2(72 + ay), 18 + s.right * 13, "F₂", 1)}`, "g")}
          ${part("cartTop", '<rect class="rl-cart" x="-40" y="-20" width="80" height="40" rx="6"/><circle class="rl-hub" r="3"/>', "g", `class="rl-cart-move" data-live-style style="transform: translate(${280 + shift}px, 72px) rotate(${angle}deg)"`)}
          <text class="rl-caption" x="14" y="166">从侧面看</text>
          <path class="rl-table" d="M84 246H476"/><path class="rl-table-leg" d="M120 250V392M440 250V392"/>
          <g clip-path="url(#rl-pull-clip)">${part("cartSide", '<path class="rl-string" d="M-420 0H420"/><rect class="rl-cart" x="-40" y="-14" width="80" height="24" rx="6"/><circle class="rl-wheel" cx="-22" cy="16" r="8"/><circle class="rl-wheel" cx="22" cy="16" r="8"/>', "g", `class="rl-cart-move" data-live-style style="transform: translate(${280 + shift}px, 216px)"`)}</g>
          ${wheel(68)}${wheel(492)}
          <g clip-path="url(#rl-pan-clip)">
          ${part("panLeft", `${pan}${part("pileLeft", pile(left), "g")}`, "g", `class="rl-cart-move" data-live-style style="transform: translate(52px, ${340 - shift * 0.5}px)"`)}
          ${part("panRight", `${pan}${part("pileRight", pile(s.right), "g")}`, "g", `class="rl-cart-move" data-live-style style="transform: translate(508px, ${340 + shift * 0.5}px)"`)}</g>
          ${part("hand", s.result ? "" : '<text class="rl-caption" x="280" y="194" text-anchor="middle">用手按住</text>', "g")}
        </svg>`;
    },
    panel({ s, setup: { left, turn } }) {
      return `${part("set", `<h4>1. 设置两个力</h4><p class="rl-help">左盘放了 ${left} 个钩码。每个钩码的质量相同。</p>${row("right", "右盘钩码", RIGHT.map(count => [String(count), String(count)]), String(s.right), s.solved)}${row("twist", "小车", [["no", "摆正"], ["yes", `${turn > 0 ? "顺时针" : "逆时针"}扭转`]], s.twist ? "yes" : "no", s.solved)}`)}
        ${part("go", `<h4>2. 放手，看运动状态</h4><div class="rl-actions">${button("release", "放手", { primary: !s.result, disabled: Boolean(s.result) || s.solved })}${button("hold", "拉回来按住", { disabled: !s.result || s.solved })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["大小", "方向", "同一直线上", "运动状态"], s.rows.map(item => item.cells), "每放手一次，这里记下一行。"))}`;
    },
    solution: () => "作用在同一个物体上的两个力，如果大小相等、方向相反，并且在同一直线上，这两个力就彼此平衡。",
    law: "大小相等、方向相反、同一直线",
    intro: "先改变两盘的钩码数，再扭转小车，看小车什么时候能保持静止。",
    how: "小车保持静止，两个力就平衡", howDetail: "钩码对小车的拉力大小等于钩码受到的重力",
    readout: "等大、反向、同一直线",
    context: ({ s, setup: { left } }) => `学生在做“探究二力平衡的条件”，左盘 ${left} 个钩码，已试 ${s.rows.length} 次。`,
    copy: model => ({
      steps: [
        ["装好器材", "小车放在光滑的水平桌面上，两端的绳子跨过滑轮挂上托盘", "桌面要光滑，摩擦才不会影响结果。"],
        ["改变大小", "让两盘钩码数不相等，再相等，分别放手", "看小车的运动状态是否改变。"],
        ["改变作用线", "钩码数相等，把小车扭转一个角度后放手", "这时两个力不在同一直线上。"],
        ["得出条件", model.s.solved ? model.conclusion : "比较每一次放手后的结果", "两个力要作用在同一个物体上。"]
      ],
      mentor: "如果两个力作用在<strong>两个不同的物体</strong>上，还能说它们平衡吗？",
      hint: "小提示：钩码数<strong>相等</strong>时，扭转小车再放手会怎样？",
      challenge: "试试看：左盘换成<strong>4 个钩码</strong>，右盘放几个才平衡？"
    })
  };

  /* ================= 杠杆的平衡条件 ================= */
  const UNIT = 0.5, CELL = 0.05, MAX = 6; // 每个钩码重 0.5N；杠杆上每格 5cm
  const COUNTS = [2, 3, 5], CELLS = [2, 4, 6]; // 每种搭配在右侧都至少有两组解，才能“保持左侧不变”记两组
  const PX = 38, BEAM_Y = 96;
  const newton = count => Number((count * UNIT).toFixed(1)), metre = cells => Number((cells * CELL).toFixed(2));
  const lever = {
    id: "leverBalance", menuTitle: "探究杠杆的平衡条件", menuMeta: "调平 · 挂钩码 · 记几组数据", block: "力学",
    textbook: [{ book: "人教版 物理 八年级下册", chapter: "第十二章 简单机械", section: "第1节 杠杆", pages: [105, 106] }],
    keywords: /杠杆/,
    require: [/杠杆/, /平衡条件/, /探究|实验|研究/],
    forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|原因|判断|测力计|斜|滑轮|动滑轮|撬|剪刀|支点在一端|自重|\d+(?:\.\d+)?\s*(?:N|牛|cm|m|厘米|米|g|kg)/,
    supported: /平衡条件|关系/,
    params: [
      { label: "左侧先挂", desc: "先保持左侧不变", options: COUNTS.map(count => `${count} 个钩码`) },
      { label: "挂在左侧", desc: "从支点往左数", options: CELLS.map(cell => `第 ${cell} 格`) }
    ],
    example: "左侧先挂几个钩码，例如“探究杠杆的平衡条件，左侧挂 3 个钩码，第 4 格”",
    tokens: ["hooks"], used: p1 => [{ cls: "hooks", value: COUNTS[p1 - 1] }],
    of(source) {
      const count = source.match(/(\d+)\s*个钩码/), cell = source.match(/第\s*(\d+)\s*格/);
      return [count ? COUNTS.indexOf(Number(count[1])) + 1 : 1, cell ? CELLS.indexOf(Number(cell[1])) + 1 : 1];
    },
    ask: (p1, p2) => `探究杠杆的平衡条件：左侧先挂 ${COUNTS[p1 - 1]} 个钩码，挂在第 ${CELLS[p2 - 1]} 格，改变右侧钩码的个数和位置，使杠杆在水平位置平衡，记录动力、动力臂、阻力、阻力臂`,
    setup: (p1, p2) => ({ ln: COUNTS[p1 - 1], lx: CELLS[p2 - 1], tilt: (p1 + p2) % 2 ? 2 : -2 }),
    initial: ({ setup: { ln, lx, tilt } }) => ({ nut: tilt, leveled: false, ln, lx, rn: 0, rx: 3, rows: [] }),
    act({ s }, action, value) {
      if (action === "nut" && !s.leveled) {
        s.nut += value === "right" ? 1 : -1; // 正数表示右端偏重
        s.leveled = s.nut === 0;
        s.note = s.leveled ? { tone: "good", text: "杠杆在水平位置平衡，可以挂钩码了。" } : { text: `${s.nut > 0 ? "右" : "左"}端下沉，螺母向${s.nut > 0 ? "左" : "右"}调。` };
      } else if (["ln", "lx", "rn", "rx"].includes(action) && s.leveled && !s.solved) { s[action] = value; s.note = null; }
      else if (action === "record" && s.leveled) {
        const left = s.ln * s.lx, right = s.rn * s.rx;
        if (!s.rn || !s.ln) { s.note = { tone: "bad", text: "两侧都要挂上钩码。" }; return; }
        if (left !== right) { s.note = { tone: "bad", text: `${left > right ? "左" : "右"}端下沉。要让杠杆在水平位置平衡，再读力臂。` }; return; }
        const key = [s.rn, s.rx, s.ln, s.lx].join("-");
        if (s.rows.some(item => item.key === key)) { s.note = { text: "这一组已经记过了，换一组再记。" }; return; }
        if (s.rows.length >= 6) return;
        s.rows = [...s.rows, { key, rn: s.rn, rx: s.rx, ln: s.ln, lx: s.lx }];
        s.note = { tone: "good", text: `第 ${s.rows.length} 组记好了。` };
      }
    },
    waiting({ s, setup: { ln, lx } }) {
      if (!s.leveled) return "先调平衡螺母，使杠杆在水平位置平衡。";
      const first = s.rows.filter(item => item.ln === ln && item.lx === lx);
      if (first.length < 2) return `保持左侧 ${ln} 个钩码、第 ${lx} 格不变，改变右侧，记下两组平衡的数据（已记 ${first.length} 组）。`;
      const second = s.rows.some(item => (item.ln !== ln || item.lx !== lx) && first.some(base => base.rn === item.rn && base.rx === item.rx));
      return second ? "" : "再保持右侧和前面某一组相同，改变左侧的钩码数和位置，记下一组。";
    },
    questionTitle: "3. 找出四个量的关系",
    questions({ setup: { ln, lx } }) {
      // 用没有做过的一组检验：两侧乘积相等的位置
      const [an, ax, count] = [[ln + 1, lx], [ln + 1, lx + 1], [ln, lx + 1], [ln - 1, lx]].filter(([, x]) => x <= MAX).flatMap(([n, x]) => [4, 3, 2, 5, 6].map(other => [n, x, other]))
        .find(([n, x, other]) => other !== n && n * x % other === 0 && n * x / other >= 2 && n * x / other <= MAX);
      const right = an * ax / count, wrong = [right - 1, right + 1].map(item => item > MAX ? right - 2 : item);
      return [
        { key: "law", label: "平衡条件", wrap: true, options: [["sum", "F₁ + l₁ = F₂ + l₂"], ["product", "F₁l₁ = F₂l₂"], ["ratio", "F₁ / l₁ = F₂ / l₂"]], answer: "product", hint: "把表里每一组的数据分别代进去算一算，看哪个式子每一组都成立。" },
        { key: "use", label: `左侧 ${an} 个挂第 ${ax} 格，右侧 ${count} 个挂`, wrap: true, options: [...new Set([...wrong, right])].sort((a, b) => a - b).map(item => [String(item), `第 ${item} 格`]), answer: String(right), hint: "用平衡条件算：左侧的个数乘格数，等于右侧的个数乘格数。" }
      ];
    },
    stage({ s }) {
      const torque = s.leveled ? s.rn * s.rx - s.ln * s.lx : s.nut * 3;
      const angle = torque ? Math.sign(torque) * Math.min(13, 4 + Math.abs(torque) * 0.9) : 0;
      const spin = angle * Math.PI / 180;
      const marks = range(MAX).flatMap(index => [-1, 1].map(side => `<path class="rl-minor" d="M${side * (index + 1) * PX} -7V7"/><text class="rl-beam-text" x="${side * (index + 1) * PX}" y="-12" text-anchor="middle">${index + 1}</text>`)).join("");
      const stack = count => count ? `<path class="rl-string" d="M0 0V18"/>${range(count).map(index => `<rect class="rl-weight" x="-13" y="${18 + index * 27}" width="26" height="21" rx="4"/><path class="rl-string" d="M0 ${39 + index * 27}V${45 + index * 27}"/>`).join("")}` : "";
      const hang = (name, side, count, cell) => part(name, part(`${name}Stack`, s.leveled ? stack(count) : "", "g"), "g", `class="rl-tip-move" data-live-style style="transform: translate(${n2(280 + side * cell * PX * Math.cos(spin))}px, ${n2(BEAM_Y + side * cell * PX * Math.sin(spin) + 6)}px)"`);
      return `<svg class="rl-meter" viewBox="0 0 560 340" role="img" aria-label="杠杆，支点两侧各 6 格，左侧第 ${s.lx} 格挂 ${s.ln} 个钩码，右侧第 ${s.rx} 格挂 ${s.rn} 个钩码，${torque ? `${torque > 0 ? "右" : "左"}端下沉` : "在水平位置平衡"}">
          <path class="rl-stand-rod" d="M280 ${BEAM_Y}V318"/><path class="rl-base" d="M196 318H364L376 332H184Z"/>
          ${part("beam", `<rect class="rl-lever-beam" x="-252" y="-7" width="504" height="14" rx="4"/>${marks}<rect class="rl-nut" x="-272" y="-9" width="14" height="18" rx="2"/><rect class="rl-nut" x="258" y="-9" width="14" height="18" rx="2"/><path class="rl-stand-rod" d="M-262 0H-252M252 0H262"/>`, "g", `class="rl-tip-move" data-live-style style="transform: translate(280px, ${BEAM_Y}px) rotate(${n2(angle)}deg)"`)}
          <path class="rl-fulcrum" d="M280 ${BEAM_Y - 9}a9 9 0 1 1 0 18a9 9 0 1 1 0 -18Z"/><text class="rl-part-name" x="280" y="${BEAM_Y - 26}" text-anchor="middle">O</text>
          ${hang("hangLeft", -1, s.ln, s.lx)}${hang("hangRight", 1, s.rn, s.rx)}
          <text class="rl-caption" x="14" y="26">每格 0.05 m</text><text class="rl-caption" x="546" y="26" text-anchor="end">每个钩码重 0.5 N</text>
        </svg>`;
    },
    panel({ s }) {
      const off = !s.leveled || s.solved;
      return `${part("level", `<h4>1. 调平衡螺母</h4>${row("nut", "两端螺母", [["left", "向左调"], ["right", "向右调"]], "", s.leveled)}`)}
        ${part("weights", `<h4>2. 挂钩码，记录平衡的数据</h4>${slider("ln", "左侧个数", { min: 1, max: MAX, value: s.ln, disabled: off })}${slider("lx", "左侧格数", { min: 1, max: MAX, value: s.lx, disabled: off })}${slider("rn", "右侧个数", { min: 0, max: MAX, value: s.rn, disabled: off })}${slider("rx", "右侧格数", { min: 1, max: MAX, value: s.rx, disabled: off })}`)}
        ${part("now", s.leveled ? `<p class="rl-help rl-state">左侧 ${s.ln} 个，第 ${s.lx} 格；右侧 ${s.rn} 个，第 ${s.rx} 格。</p>` : "")}
        ${part("save", `<div class="rl-actions">${button("record", "记录这一组", { primary: s.leveled && s.rn > 0 && s.rn * s.rx === s.ln * s.lx, disabled: off })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.table(["动力<br>F₁ (N)", "动力臂<br>l₁ (m)", "阻力<br>F₂ (N)", "阻力臂<br>l₂ (m)"], s.rows.map(item => [newton(item.rn), metre(item.rx), newton(item.ln), metre(item.lx)]), "右侧是动力 F₁，左侧是阻力 F₂。平衡后点“记录这一组”。"))}`;
    },
    solution: () => "要使杠杆平衡，需要满足：动力 × 动力臂 = 阻力 × 阻力臂，即 F₁l₁ = F₂l₂。",
    law: "F₁l₁ = F₂l₂",
    intro: "先把杠杆调到水平平衡，再挂钩码，记下几组平衡时的数据。",
    how: "每次都让杠杆在水平位置平衡再记录", howDetail: "这样力臂正好等于支点到钩码悬挂点的距离",
    readout: "F₁l₁ = F₂l₂",
    context: ({ s }) => `学生在做“探究杠杆的平衡条件”，已记录 ${s.rows.length} 组平衡的数据。`,
    copy: model => ({
      steps: [
        ["调平杠杆", "不挂钩码时，调节两端的螺母，使杠杆在水平位置平衡", "水平平衡时，力臂可以直接从杠杆上读出来。"],
        ["改变动力", "保持阻力和阻力臂不变，改变动力，再调节动力臂", "钩码对杠杆的力等于钩码受到的重力。"],
        ["改变阻力", "保持动力和动力臂不变，改变阻力，再调节阻力臂", "多记几组，结论才可靠。"],
        ["找出关系", model.s.solved ? model.conclusion : "用每一组数据检验四个量的关系", "只有一组数据，不能得出规律。"]
      ],
      mentor: "实验开始后，杠杆倾斜了，还能靠<strong>调螺母</strong>使它平衡吗？",
      hint: "小提示：挂上钩码以后，只能改变钩码的<strong>个数和位置</strong>。",
      challenge: "试试看：左侧挂在<strong>第 4 格</strong>，右侧挂几个、第几格能平衡？"
    })
  };

  kit.register({ [force.id]: Explore.define(force), [lever.id]: Explore.define(lever) });
  window.MasterLabBalance = Object.freeze({ force, lever });
})();
